const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

const dbPath = path.join(__dirname, 'equipment.db');
const db = new sqlite3.Database(dbPath);

const checkConflict = (equipmentId, startTime, endTime, excludeBookingId = null) => {
  return new Promise((resolve, reject) => {
    let sql = `
      SELECT id, applicant_name, start_time, end_time, status
      FROM bookings
      WHERE equipment_id = ?
        AND status != 'rejected'
        AND (
          (start_time < ? AND end_time > ?) OR
          (start_time < ? AND end_time > ?) OR
          (start_time >= ? AND end_time <= ?)
        )
    `;
    let params = [equipmentId, endTime, startTime, endTime, startTime, startTime, endTime];

    if (excludeBookingId) {
      sql += ' AND id != ?';
      params.push(excludeBookingId);
    }

    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

const formatDateTime = (d) => {
  const date = new Date(d);
  return date.toISOString().replace('T', ' ').substring(0, 19);
};

app.get('/api/users', (req, res) => {
  db.all('SELECT id, username, name, role FROM users ORDER BY id', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/equipment', (req, res) => {
  const { category } = req.query;
  let sql = 'SELECT * FROM equipment WHERE 1=1';
  const params = [];

  if (category) {
    sql += ' AND category = ?';
    params.push(category);
  }
  sql += ' ORDER BY id';

  db.all(sql, params, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/equipment/categories', (req, res) => {
  db.all('SELECT DISTINCT category FROM equipment ORDER BY category', (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows.map(r => r.category));
  });
});

app.get('/api/equipment/:id/availability', (req, res) => {
  const { id } = req.params;
  const { date } = req.query;

  const baseDate = date ? new Date(date) : new Date();
  baseDate.setHours(0, 0, 0, 0);

  const dayStart = formatDateTime(baseDate);
  const dayEnd = new Date(baseDate);
  dayEnd.setDate(dayEnd.getDate() + 1);
  const dayEndStr = formatDateTime(dayEnd);

  const slots = [];
  for (let h = 8; h <= 20; h += 2) {
    const s = new Date(baseDate);
    s.setHours(h, 0, 0, 0);
    const e = new Date(baseDate);
    e.setHours(h + 2, 0, 0, 0);
    slots.push({ start: formatDateTime(s), end: formatDateTime(e) });
  }

  const sql = `
    SELECT id, applicant_name, start_time, end_time, status
    FROM bookings
    WHERE equipment_id = ?
      AND status != 'rejected'
      AND end_time > ? AND start_time < ?
    ORDER BY start_time
  `;

  db.all(sql, [id, dayStart, dayEndStr], (err, bookings) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }

    const availableSlots = slots.map(slot => {
      const conflicts = bookings.filter(b => {
        return new Date(slot.start) < new Date(b.end_time) &&
               new Date(slot.end) > new Date(b.start_time);
      });
      return {
        ...slot,
        available: conflicts.length === 0,
        conflictBookings: conflicts
      };
    });

    res.json({
      date: baseDate.toISOString().substring(0, 10),
      equipment_id: id,
      slots: availableSlots
    });
  });
});

app.get('/api/bookings', (req, res) => {
  const { equipment_id, applicant_name, status, user_id } = req.query;

  let sql = `
    SELECT b.*, e.name AS equipment_name, e.category AS equipment_category
    FROM bookings b
    JOIN equipment e ON b.equipment_id = e.id
    WHERE 1=1
  `;
  const params = [];

  if (equipment_id) {
    sql += ' AND b.equipment_id = ?';
    params.push(equipment_id);
  }
  if (user_id) {
    sql += ' AND b.user_id = ?';
    params.push(user_id);
  }
  if (applicant_name) {
    sql += ' AND b.applicant_name LIKE ?';
    params.push(`%${applicant_name}%`);
  }
  if (status) {
    const statuses = status.split(',').map(s => s.trim()).filter(s => s);
    if (statuses.length > 0) {
      sql += ` AND b.status IN (${statuses.map(() => '?').join(',')})`;
      params.push(...statuses);
    }
  }
  sql += ' ORDER BY b.start_time DESC';

  db.all(sql, params, (err, rows) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    res.json(rows);
  });
});

app.get('/api/bookings/calendar', (req, res) => {
  const { equipment_id } = req.query;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    days.push(d);
  }

  const startStr = formatDateTime(days[0]);
  const end = new Date(days[6]);
  end.setDate(end.getDate() + 1);
  const endStr = formatDateTime(end);

  let sql = `
    SELECT b.*, e.name AS equipment_name, e.category AS equipment_category
    FROM bookings b
    JOIN equipment e ON b.equipment_id = e.id
    WHERE b.status != 'rejected'
      AND b.end_time > ? AND b.start_time < ?
  `;
  const params = [startStr, endStr];

  if (equipment_id) {
    sql += ' AND b.equipment_id = ?';
    params.push(equipment_id);
  }
  sql += ' ORDER BY b.start_time';

  db.all(sql, params, (err, bookings) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }

    const calendar = days.map(day => {
      const dateStr = day.toISOString().substring(0, 10);
      const nextDay = new Date(day);
      nextDay.setDate(nextDay.getDate() + 1);
      const dayBookings = bookings.filter(b => {
        return new Date(b.start_time) < nextDay && new Date(b.end_time) > day;
      });
      return {
        date: dateStr,
        weekday: ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][day.getDay()],
        bookings: dayBookings
      };
    });

    res.json(calendar);
  });
});

app.get('/api/bookings/:id', (req, res) => {
  const sql = `
    SELECT b.*, e.name AS equipment_name, e.category AS equipment_category
    FROM bookings b
    JOIN equipment e ON b.equipment_id = e.id
    WHERE b.id = ?
  `;
  db.get(sql, [req.params.id], (err, row) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!row) {
      res.status(404).json({ error: '预约记录不存在' });
      return;
    }
    res.json(row);
  });
});

app.post('/api/bookings', async (req, res) => {
  const { equipment_id, user_id, applicant_name, start_time, end_time, purpose } = req.body;

  if (!equipment_id || !user_id || !applicant_name || !start_time || !end_time) {
    res.status(400).json({ error: '缺少必要参数：equipment_id, user_id, applicant_name, start_time, end_time' });
    return;
  }

  if (new Date(start_time) >= new Date(end_time)) {
    res.status(400).json({ error: '开始时间必须早于结束时间' });
    return;
  }

  try {
    const conflicts = await checkConflict(equipment_id, start_time, end_time);

    if (conflicts.length > 0) {
      res.status(409).json({
        error: '该设备在此时间段已被预约',
        conflicts: conflicts
      });
      return;
    }

    const sql = `
      INSERT INTO bookings (equipment_id, user_id, applicant_name, start_time, end_time, purpose, status)
      VALUES (?, ?, ?, ?, ?, ?, 'pending')
    `;

    db.run(sql, [equipment_id, user_id, applicant_name, start_time, end_time, purpose || ''], function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.status(201).json({
        id: this.lastID,
        message: '预约申请提交成功',
        booking: {
          id: this.lastID,
          equipment_id,
          user_id,
          applicant_name,
          start_time,
          end_time,
          purpose,
          status: 'pending'
        }
      });
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/bookings/:id/approve', (req, res) => {
  const { reviewed_by, review_note } = req.body;
  const now = formatDateTime(new Date());

  const getSql = 'SELECT * FROM bookings WHERE id = ?';
  db.get(getSql, [req.params.id], async (err, booking) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!booking) {
      res.status(404).json({ error: '预约记录不存在' });
      return;
    }
    if (booking.status !== 'pending') {
      res.status(400).json({ error: `当前状态为"${booking.status}"，无法审批` });
      return;
    }

    try {
      const conflicts = await checkConflict(booking.equipment_id, booking.start_time, booking.end_time, booking.id);
      if (conflicts.length > 0) {
        res.status(409).json({
          error: '该时间段已与其他已审批预约冲突',
          conflicts: conflicts
        });
        return;
      }

      const updateSql = `
        UPDATE bookings
        SET status = 'approved', reviewed_by = ?, review_note = ?, reviewed_at = ?
        WHERE id = ?
      `;
      db.run(updateSql, [reviewed_by || null, review_note || null, now, req.params.id], function(err) {
        if (err) {
          res.status(500).json({ error: err.message });
          return;
        }
        res.json({
          id: parseInt(req.params.id),
          message: '预约已批准',
          status: 'approved'
        });
      });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });
});

app.post('/api/bookings/:id/reject', (req, res) => {
  const { reviewed_by, review_note } = req.body;
  const now = formatDateTime(new Date());

  const getSql = 'SELECT * FROM bookings WHERE id = ?';
  db.get(getSql, [req.params.id], (err, booking) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!booking) {
      res.status(404).json({ error: '预约记录不存在' });
      return;
    }
    if (booking.status !== 'pending') {
      res.status(400).json({ error: `当前状态为"${booking.status}"，无法驳回` });
      return;
    }

    const updateSql = `
      UPDATE bookings
      SET status = 'rejected', reviewed_by = ?, review_note = ?, reviewed_at = ?
      WHERE id = ?
    `;
    db.run(updateSql, [reviewed_by || null, review_note || null, now, req.params.id], function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({
        id: parseInt(req.params.id),
        message: '预约已驳回',
        status: 'rejected'
      });
    });
  });
});

app.post('/api/bookings/:id/return', (req, res) => {
  const now = formatDateTime(new Date());

  const getSql = 'SELECT * FROM bookings WHERE id = ?';
  db.get(getSql, [req.params.id], (err, booking) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!booking) {
      res.status(404).json({ error: '预约记录不存在' });
      return;
    }
    if (booking.status !== 'approved') {
      res.status(400).json({ error: `当前状态为"${booking.status}"，只有已批准的预约可以标记归还` });
      return;
    }

    const updateSql = `
      UPDATE bookings
      SET status = 'returned', returned_at = ?
      WHERE id = ?
    `;
    db.run(updateSql, [now, req.params.id], function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({
        id: parseInt(req.params.id),
        message: '设备已标记归还',
        status: 'returned'
      });
    });
  });
});

app.delete('/api/bookings/:id', (req, res) => {
  const getSql = 'SELECT * FROM bookings WHERE id = ?';
  db.get(getSql, [req.params.id], (err, booking) => {
    if (err) {
      res.status(500).json({ error: err.message });
      return;
    }
    if (!booking) {
      res.status(404).json({ error: '预约记录不存在' });
      return;
    }
    if (booking.status !== 'pending' && booking.status !== 'rejected') {
      res.status(400).json({ error: `当前状态为"${booking.status}"，只能删除待审批或已驳回的预约` });
      return;
    }

    db.run('DELETE FROM bookings WHERE id = ?', [req.params.id], function(err) {
      if (err) {
        res.status(500).json({ error: err.message });
        return;
      }
      res.json({
        id: parseInt(req.params.id),
        message: '预约记录已删除'
      });
    });
  });
});

app.use((req, res) => {
  res.status(404).json({ error: '接口不存在' });
});

app.listen(PORT, () => {
  console.log(`校内设备预约与审批系统服务已启动`);
  console.log(`服务地址: http://localhost:${PORT}`);
  console.log(`API 基础路径: http://localhost:${PORT}/api`);
});
