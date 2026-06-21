const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const path = require('path');

const dbPath = path.join(__dirname, 'equipment.db');

if (fs.existsSync(dbPath)) {
  fs.unlinkSync(dbPath);
  console.log('已删除旧数据库文件');
}

const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE equipment (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT,
      location TEXT,
      status TEXT NOT NULL DEFAULT 'available',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      equipment_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      applicant_name TEXT NOT NULL,
      start_time DATETIME NOT NULL,
      end_time DATETIME NOT NULL,
      purpose TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      review_note TEXT,
      reviewed_by INTEGER,
      reviewed_at DATETIME,
      returned_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (equipment_id) REFERENCES equipment(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  const stmtUser = db.prepare('INSERT INTO users (username, name, role) VALUES (?, ?, ?)');
  const users = [
    ['admin', '系统管理员', 'admin'],
    ['zhangsan', '张三', 'user'],
    ['lisi', '李四', 'user'],
    ['wangwu', '王五', 'user'],
    ['zhaoliu', '赵六', 'user'],
    ['qianqi', '钱七', 'user']
  ];
  users.forEach(u => stmtUser.run(u));
  stmtUser.finalize();
  console.log('已插入 6 条用户数据');

  const stmtEq = db.prepare('INSERT INTO equipment (name, category, description, location, status) VALUES (?, ?, ?, ?, ?)');
  const equipment = [
    ['投影仪A', '投影仪', '爱普生CB-X05，3300流明，1024×768分辨率', '教学楼A-301', 'available'],
    ['投影仪B', '投影仪', '明基MS531，3300流明，SVGA分辨率', '教学楼A-302', 'available'],
    ['佳能相机', '相机', 'Canon EOS 80D，含18-135mm镜头', '设备管理室', 'available'],
    ['索尼相机', '相机', 'Sony A7M3，含24-70mm镜头', '设备管理室', 'available'],
    ['录音笔A', '录音笔', '索尼ICD-PX470，4GB内存', '设备管理室', 'available'],
    ['录音笔B', '录音笔', '飞利浦VTR5100，8GB内存', '设备管理室', 'available'],
    ['便携音箱', '音响设备', 'JBL Charge 4，蓝牙便携音箱', '活动中心', 'available']
  ];
  equipment.forEach(e => stmtEq.run(e));
  stmtEq.finalize();
  console.log('已插入 7 条设备数据');

  const stmtBooking = db.prepare(`
    INSERT INTO bookings (equipment_id, user_id, applicant_name, start_time, end_time, purpose, status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const now = new Date();
  const fmt = (d) => d.toISOString().replace('T', ' ').substring(0, 19);
  const addDays = (d, days, h = 9, m = 0) => {
    const nd = new Date(d);
    nd.setDate(nd.getDate() + days);
    nd.setHours(h, m, 0, 0);
    return nd;
  };

  const bookings = [
    [1, 2, '张三', fmt(addDays(now, 1, 9)), fmt(addDays(now, 1, 11)), '计算机课使用投影仪', 'approved'],
    [1, 3, '李四', fmt(addDays(now, 2, 14)), fmt(addDays(now, 2, 16)), '毕业设计答辩', 'pending'],
    [3, 4, '王五', fmt(addDays(now, 1, 10)), fmt(addDays(now, 1, 15)), '校园活动拍摄', 'approved'],
    [5, 5, '赵六', fmt(addDays(now, 3, 8)), fmt(addDays(now, 3, 10)), '学术讲座录音', 'pending'],
    [2, 6, '钱七', fmt(addDays(now, -1, 9)), fmt(addDays(now, -1, 12)), '会议使用', 'returned'],
    [7, 2, '张三', fmt(addDays(now, 2, 13)), fmt(addDays(now, 2, 17)), '校园歌手大赛', 'rejected'],
    [4, 3, '李四', fmt(addDays(now, 4, 9)), fmt(addDays(now, 4, 17)), '摄影课程实践', 'approved']
  ];
  bookings.forEach(b => stmtBooking.run(b));
  stmtBooking.finalize();
  console.log('已插入 7 条预约数据');
});

db.close((err) => {
  if (err) {
    console.error('关闭数据库失败:', err.message);
  } else {
    console.log('数据库初始化完成！');
  }
});
