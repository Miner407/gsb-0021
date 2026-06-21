const http = require('http');

const BASE_URL = 'http://localhost:3000';

let passed = 0;
let failed = 0;
let testResults = [];

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const request = async (options, data = null, retries = 3) => {
  for (let i = 0; i < retries; i++) {
    try {
      const result = await new Promise((resolve, reject) => {
        const url = new URL(options.path, BASE_URL);
        const reqOptions = {
          hostname: url.hostname,
          port: url.port,
          path: url.pathname + url.search,
          method: options.method,
          headers: {
            'Content-Type': 'application/json',
            'Connection': 'keep-alive'
          },
          agent: new http.Agent({ keepAlive: true, maxSockets: 1 })
        };

        const req = http.request(reqOptions, (res) => {
          let body = '';
          res.on('data', (chunk) => body += chunk);
          res.on('end', () => {
            try {
              body = body ? JSON.parse(body) : {};
            } catch (e) {}
            resolve({ status: res.statusCode, body, headers: res.headers });
          });
        });

        req.on('error', reject);
        req.setTimeout(10000, () => req.destroy(new Error('Request timeout')));

        if (data) {
          req.write(JSON.stringify(data));
        }
        req.end();
      });
      await sleep(50);
      return result;
    } catch (err) {
      if (i === retries - 1) throw err;
      await sleep(200 * (i + 1));
    }
  }
};

const assert = (name, condition, detail = '') => {
  if (condition) {
    passed++;
    testResults.push({ name, status: 'PASS', detail });
    console.log(`  ✓ ${name}`);
  } else {
    failed++;
    testResults.push({ name, status: 'FAIL', detail });
    console.log(`  ✗ ${name}${detail ? ' - ' + detail : ''}`);
  }
};

const addDays = (days, h = 9, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(h, m, 0, 0);
  return d.toISOString().replace('T', ' ').substring(0, 19);
};

const runTests = async () => {
  console.log('\n========================================');
  console.log('  校内设备预约与审批系统 - 接口验证脚本');
  console.log('========================================\n');

  try {
    await request({ method: 'GET', path: '/api/users' });
  } catch (e) {
    console.log('错误: 无法连接到服务。请先运行 "npm start" 启动服务。');
    console.log('详细信息:', e.message);
    process.exit(1);
  }

  console.log('【测试1】获取设备列表');
  let res = await request({ method: 'GET', path: '/api/equipment' });
  assert('状态码 200', res.status === 200);
  assert('返回设备数量 >= 6', Array.isArray(res.body) && res.body.length >= 6, `实际: ${res.body ? res.body.length : 0}`);
  const equipmentList = res.body || [];
  const projectors = equipmentList.filter(e => e.category === '投影仪');
  const cameras = equipmentList.filter(e => e.category === '相机');
  const voiceRecorders = equipmentList.filter(e => e.category === '录音笔');
  assert('包含投影仪设备', projectors.length > 0);
  assert('包含相机设备', cameras.length > 0);
  assert('包含录音笔设备', voiceRecorders.length > 0);

  console.log('\n【测试2】按分类筛选设备');
  res = await request({ method: 'GET', path: '/api/equipment?category=投影仪' });
  assert('状态码 200', res.status === 200);
  assert('只返回投影仪', Array.isArray(res.body) && res.body.every(e => e.category === '投影仪'));

  console.log('\n【测试3】获取设备分类列表');
  res = await request({ method: 'GET', path: '/api/equipment/categories' });
  assert('状态码 200', res.status === 200);
  assert('返回分类数组', Array.isArray(res.body) && res.body.length > 0);

  const equipmentId = equipmentList[0].id;
  console.log(`\n【测试4】获取设备 ID=${equipmentId} 的可预约时间段`);
  res = await request({ method: 'GET', path: `/api/equipment/${equipmentId}/availability` });
  assert('状态码 200', res.status === 200);
  assert('返回日期信息', res.body && res.body.date);
  assert('返回时间段数组', res.body && Array.isArray(res.body.slots) && res.body.slots.length > 0);

  console.log('\n【测试5】获取用户列表');
  res = await request({ method: 'GET', path: '/api/users' });
  assert('状态码 200', res.status === 200);
  assert('返回用户数量 >= 6', Array.isArray(res.body) && res.body.length >= 6);
  const users = res.body || [];
  const admin = users.find(u => u.role === 'admin');
  assert('存在管理员用户', !!admin);

  console.log('\n【测试6】获取预约列表');
  res = await request({ method: 'GET', path: '/api/bookings' });
  assert('状态码 200', res.status === 200);
  assert('返回预约数量 >= 6', Array.isArray(res.body) && res.body.length >= 6, `实际: ${res.body ? res.body.length : 0}`);
  const allBookings = res.body || [];
  const pendingBookings = allBookings.filter(b => b.status === 'pending');
  const approvedBookings = allBookings.filter(b => b.status === 'approved');
  assert('存在待审批预约', pendingBookings.length > 0);
  assert('存在已批准预约', approvedBookings.length > 0);

  console.log('\n【测试7】按状态筛选预约');
  res = await request({ method: 'GET', path: '/api/bookings?status=pending' });
  assert('状态码 200', res.status === 200);
  assert('只返回待审批', Array.isArray(res.body) && res.body.every(b => b.status === 'pending'));

  console.log('\n【测试8】按申请人筛选预约');
  res = await request({ method: 'GET', path: '/api/bookings?applicant_name=张三' });
  assert('状态码 200', res.status === 200);
  assert('只返回张三的预约', Array.isArray(res.body) && res.body.every(b => b.applicant_name.includes('张三')));

  console.log('\n【测试9】按设备筛选预约');
  const eqId = allBookings[0].equipment_id;
  res = await request({ method: 'GET', path: `/api/bookings?equipment_id=${eqId}` });
  assert('状态码 200', res.status === 200);
  assert('只返回指定设备预约', Array.isArray(res.body) && res.body.every(b => b.equipment_id === eqId));

  console.log('\n【测试10】多条件组合筛选');
  res = await request({ method: 'GET', path: '/api/bookings?status=approved,returned&applicant_name=张' });
  assert('状态码 200', res.status === 200);
  assert('组合筛选正确', Array.isArray(res.body) && res.body.every(b =>
    ['approved', 'returned'].includes(b.status) && b.applicant_name.includes('张')
  ));

  console.log('\n【测试11】获取未来7天预约日历');
  res = await request({ method: 'GET', path: '/api/bookings/calendar' });
  assert('状态码 200', res.status === 200);
  assert('返回7天数据', Array.isArray(res.body) && res.body.length === 7, `实际: ${res.body ? res.body.length : 0}`);
  assert('每天都有日期和星期', Array.isArray(res.body) && res.body.every(d => d.date && d.weekday !== undefined));

  console.log('\n【测试12】提交新预约（成功）');
  const futureEq = equipmentList.find(e => e.category === '音响设备') || equipmentList[equipmentList.length - 1];
  const newBookingData = {
    equipment_id: futureEq.id,
    user_id: 4,
    applicant_name: '王五',
    start_time: addDays(5, 10),
    end_time: addDays(5, 12),
    purpose: '班会活动使用'
  };
  res = await request({ method: 'POST', path: '/api/bookings' }, newBookingData);
  assert('状态码 201', res.status === 201, `实际: ${res.status}, ${res.body ? res.body.error : ''}`);
  assert('返回预约ID', res.body && res.body.id);
  assert('状态为 pending', res.body && res.body.booking && res.body.booking.status === 'pending');
  const newBookingId = res.body ? res.body.id : null;

  console.log('\n【测试13】提交预约 - 时间冲突（与已审批预约冲突）');
  const approvedBooking = approvedBookings[0];
  const conflictData = {
    equipment_id: approvedBooking.equipment_id,
    user_id: 5,
    applicant_name: '赵六',
    start_time: approvedBooking.start_time,
    end_time: approvedBooking.end_time,
    purpose: '测试冲突'
  };
  res = await request({ method: 'POST', path: '/api/bookings' }, conflictData);
  assert('状态码 409', res.status === 409, `实际: ${res.status}`);
  assert('返回冲突信息', res.body && res.body.error && res.body.conflicts);

  console.log('\n【测试14】提交预约 - 时间段部分重叠冲突');
  const partialConflictData = {
    equipment_id: approvedBooking.equipment_id,
    user_id: 5,
    applicant_name: '赵六',
    start_time: approvedBooking.start_time,
    end_time: approvedBooking.start_time.substring(0, 10) + ' 12:00:00'
  };
  res = await request({ method: 'POST', path: '/api/bookings' }, partialConflictData);
  assert('状态码 409', res.status === 409, `实际: ${res.status}`);

  console.log('\n【测试15】提交预约 - 缺少必要参数');
  res = await request({ method: 'POST', path: '/api/bookings' }, { equipment_id: 1 });
  assert('状态码 400', res.status === 400);

  console.log('\n【测试16】提交预约 - 开始时间晚于结束时间');
  res = await request({ method: 'POST', path: '/api/bookings' }, {
    equipment_id: 1,
    user_id: 2,
    applicant_name: '测试',
    start_time: addDays(6, 14),
    end_time: addDays(6, 10)
  });
  assert('状态码 400', res.status === 400);

  console.log('\n【测试17】审批预约');
  if (pendingBookings.length > 0) {
    const pendingId = pendingBookings[0].id;
    res = await request({ method: 'POST', path: `/api/bookings/${pendingId}/approve` }, {
      reviewed_by: admin ? admin.id : 1,
      review_note: '同意申请'
    });
    assert('状态码 200', res.status === 200, `实际: ${res.status}, ${res.body ? res.body.error : ''}`);
    assert('状态变为 approved', res.body && res.body.status === 'approved');
  } else {
    console.log('  - 跳过: 没有待审批预约');
  }

  console.log('\n【测试18】驳回预约');
  res = await request({ method: 'GET', path: '/api/bookings?status=pending' });
  const stillPending = res.body || [];
  if (stillPending.length > 0) {
    const rejectId = stillPending[0].id;
    res = await request({ method: 'POST', path: `/api/bookings/${rejectId}/reject` }, {
      reviewed_by: admin ? admin.id : 1,
      review_note: '设备维护中，暂不对外开放'
    });
    assert('状态码 200', res.status === 200, `实际: ${res.status}, ${res.body ? res.body.error : ''}`);
    assert('状态变为 rejected', res.body && res.body.status === 'rejected');
  } else {
    console.log('  - 跳过: 没有待审批预约可驳回');
  }

  console.log('\n【测试19】标记设备归还');
  res = await request({ method: 'GET', path: '/api/bookings?status=approved' });
  const approvedForReturn = res.body || [];
  if (approvedForReturn.length > 0) {
    const returnId = approvedForReturn[0].id;
    res = await request({ method: 'POST', path: `/api/bookings/${returnId}/return` });
    assert('状态码 200', res.status === 200, `实际: ${res.status}, ${res.body ? res.body.error : ''}`);
    assert('状态变为 returned', res.body && res.body.status === 'returned');
  } else {
    console.log('  - 跳过: 没有已批准预约可归还');
  }

  console.log('\n【测试20】重复审批（状态错误）');
  res = await request({ method: 'GET', path: '/api/bookings?status=returned' });
  const returnedList = res.body || [];
  if (returnedList.length > 0) {
    const testId = returnedList[0].id;
    res = await request({ method: 'POST', path: `/api/bookings/${testId}/approve` });
    assert('状态码 400', res.status === 400);
  } else {
    console.log('  - 跳过: 无可测试的归还预约');
  }

  console.log('\n【测试21】获取单条预约详情');
  if (allBookings.length > 0) {
    const detailId = allBookings[0].id;
    res = await request({ method: 'GET', path: `/api/bookings/${detailId}` });
    assert('状态码 200', res.status === 200);
    assert('包含设备名称', res.body && res.body.equipment_name);
  }

  console.log('\n【测试22】删除待审批预约');
  if (newBookingId) {
    res = await request({ method: 'DELETE', path: `/api/bookings/${newBookingId}` });
    assert('状态码 200', res.status === 200, `实际: ${res.status}, ${res.body ? res.body.error : ''}`);
  }

  console.log('\n【测试23】获取不存在的预约详情');
  res = await request({ method: 'GET', path: '/api/bookings/99999' });
  assert('状态码 404', res.status === 404, `实际: ${res.status}`);

  console.log('\n【测试24】删除不存在的预约');
  res = await request({ method: 'DELETE', path: '/api/bookings/99999' });
  assert('状态码 404', res.status === 404, `实际: ${res.status}`);

  console.log('\n【测试25】审批不存在的预约');
  res = await request({ method: 'POST', path: '/api/bookings/99999/approve' }, { reviewed_by: 1 });
  assert('状态码 404', res.status === 404, `实际: ${res.status}`);

  console.log('\n【测试26】驳回不存在的预约');
  res = await request({ method: 'POST', path: '/api/bookings/99999/reject' }, { reviewed_by: 1, review_note: '测试' });
  assert('状态码 404', res.status === 404, `实际: ${res.status}`);

  console.log('\n【测试27】标记不存在的预约归还');
  res = await request({ method: 'POST', path: '/api/bookings/99999/return' });
  assert('状态码 404', res.status === 404, `实际: ${res.status}`);

  console.log('\n【测试28】删除已批准预约（应失败）');
  res = await request({ method: 'GET', path: '/api/bookings?status=approved' });
  const approvedForDelete = res.body || [];
  if (approvedForDelete.length > 0) {
    const deleteId = approvedForDelete[0].id;
    res = await request({ method: 'DELETE', path: `/api/bookings/${deleteId}` });
    assert('状态码 400', res.status === 400, `实际: ${res.status}`);
  } else {
    console.log('  - 跳过: 没有已批准预约');
  }

  console.log('\n【测试29】标记已归还预约归还（应失败）');
  res = await request({ method: 'GET', path: '/api/bookings?status=returned' });
  const returnedForReturn = res.body || [];
  if (returnedForReturn.length > 0) {
    const returnId = returnedForReturn[0].id;
    res = await request({ method: 'POST', path: `/api/bookings/${returnId}/return` });
    assert('状态码 400', res.status === 400, `实际: ${res.status}`);
  } else {
    console.log('  - 跳过: 没有已归还预约');
  }

  console.log('\n【测试30】审批已驳回预约（应失败）');
  res = await request({ method: 'GET', path: '/api/bookings?status=rejected' });
  const rejectedForApprove = res.body || [];
  if (rejectedForApprove.length > 0) {
    const approveId = rejectedForApprove[0].id;
    res = await request({ method: 'POST', path: `/api/bookings/${approveId}/approve` });
    assert('状态码 400', res.status === 400, `实际: ${res.status}`);
  } else {
    console.log('  - 跳过: 没有已驳回预约');
  }

  console.log('\n【测试31】创建预约 - 时间完全包含冲突');
  const equipmentList2 = await request({ method: 'GET', path: '/api/equipment' });
  const eqForTest = equipmentList2.body[0];
  
  const baseBooking = {
    equipment_id: eqForTest.id,
    user_id: 2,
    applicant_name: '冲突测试1',
    start_time: addDays(3, 10),
    end_time: addDays(3, 12),
    purpose: '基础预约'
  };
  res = await request({ method: 'POST', path: '/api/bookings' }, baseBooking);
  const baseId = res.body ? res.body.id : null;
  
  const fullConflictBooking = {
    equipment_id: eqForTest.id,
    user_id: 3,
    applicant_name: '冲突测试2',
    start_time: addDays(3, 9),
    end_time: addDays(3, 13),
    purpose: '完全包含冲突'
  };
  res = await request({ method: 'POST', path: '/api/bookings' }, fullConflictBooking);
  assert('状态码 409（完全包含冲突）', res.status === 409, `实际: ${res.status}`);

  console.log('\n【测试32】创建预约 - 时间部分重叠（左边界）');
  const leftConflictBooking = {
    equipment_id: eqForTest.id,
    user_id: 3,
    applicant_name: '冲突测试3',
    start_time: addDays(3, 9),
    end_time: addDays(3, 11),
    purpose: '左边界冲突'
  };
  res = await request({ method: 'POST', path: '/api/bookings' }, leftConflictBooking);
  assert('状态码 409（左边界冲突）', res.status === 409, `实际: ${res.status}`);

  console.log('\n【测试33】创建预约 - 时间部分重叠（右边界）');
  const rightConflictBooking = {
    equipment_id: eqForTest.id,
    user_id: 3,
    applicant_name: '冲突测试4',
    start_time: addDays(3, 11),
    end_time: addDays(3, 13),
    purpose: '右边界冲突'
  };
  res = await request({ method: 'POST', path: '/api/bookings' }, rightConflictBooking);
  assert('状态码 409（右边界冲突）', res.status === 409, `实际: ${res.status}`);

  console.log('\n【测试34】清理测试预约');
  if (baseId) {
    await request({ method: 'DELETE', path: `/api/bookings/${baseId}` });
  }

  console.log('\n【测试35】获取指定日期设备可用时间段');
  const testDate = addDays(2, 0).substring(0, 10);
  res = await request({ method: 'GET', path: `/api/equipment/${eqForTest.id}/availability?date=${testDate}` });
  assert('状态码 200', res.status === 200);
  assert('返回时间段数组', res.body && Array.isArray(res.body.slots) && res.body.slots.length > 0);
  assert('每个时间段包含available字段', res.body.slots.every(s => typeof s.available === 'boolean'));

  console.log('\n【测试36】审批时冲突检测');
  const pendingList = await request({ method: 'GET', path: '/api/bookings?status=pending' });
  const pendings = pendingList.body || [];
  
  if (pendings.length >= 2) {
    const pending1 = pendings[0];
    const pending2 = pendings.find(p => 
      p.equipment_id === pending1.equipment_id && 
      p.id !== pending1.id &&
      new Date(p.start_time) < new Date(pending1.end_time) &&
      new Date(p.end_time) > new Date(pending1.start_time)
    );
    
    if (pending2) {
      res = await request({ method: 'POST', path: `/api/bookings/${pending1.id}/approve` }, {
        reviewed_by: 1,
        review_note: '先批准第一个'
      });
      
      res = await request({ method: 'POST', path: `/api/bookings/${pending2.id}/approve` }, {
        reviewed_by: 1,
        review_note: '尝试批准冲突的第二个'
      });
      assert('审批冲突预约返回409', res.status === 409, `实际: ${res.status}`);
      assert('返回冲突详情', res.body && res.body.conflicts);
    } else {
      console.log('  - 跳过: 没有找到冲突的待审批预约');
    }
  } else {
    console.log('  - 跳过: 待审批预约数量不足');
  }

  console.log('\n========================================');
  console.log('  测试结果汇总');
  console.log('========================================');
  console.log(`  总测试数: ${passed + failed}`);
  console.log(`  通过: ${passed}`);
  console.log(`  失败: ${failed}`);
  console.log('========================================');

  if (failed > 0) {
    console.log('\n失败测试详情:');
    testResults.filter(t => t.status === 'FAIL').forEach(t => {
      console.log(`  - ${t.name}${t.detail ? ': ' + t.detail : ''}`);
    });
    process.exit(1);
  } else {
    console.log('\n所有测试通过！🎉');
    process.exit(0);
  }
};

runTests().catch(err => {
  console.error('测试执行出错:', err);
  process.exit(1);
});
