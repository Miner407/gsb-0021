let allBookings = [];
let equipmentList = [];
let statusFilter = '';
let applicantSearch = '';
let equipmentFilter = '';
let stats = { pending: 0, approved: 0, rejected: 0, returned: 0 };

async function checkAdminPermission() {
  const currentUser = getCurrentUser();
  const alertDiv = document.getElementById('adminAlert');
  
  if (!currentUser || currentUser.role !== 'admin') {
    alertDiv.style.display = 'block';
    alertDiv.innerHTML = '此功能需要管理员权限 <a href="index.html" style="color: #92400e; font-weight: bold;">去首页选择管理员账号</a>';
    document.getElementById('bookingsList').innerHTML = '';
    document.getElementById('statsContainer').innerHTML = '';
    return false;
  }
  
  alertDiv.style.display = 'none';
  return true;
}

async function loadEquipment() {
  try {
    equipmentList = await apiRequest('/equipment');
    const select = document.getElementById('equipmentFilter');
    equipmentList.forEach(eq => {
      const option = document.createElement('option');
      option.value = eq.id;
      option.textContent = eq.name;
      select.appendChild(option);
    });
  } catch (error) {
    console.error('加载设备列表失败:', error);
  }
}

async function loadAllBookings() {
  if (!await checkAdminPermission()) return;
  
  try {
    const container = document.getElementById('bookingsList');
    showLoading(container);
    
    let url = '/bookings';
    const params = [];
    
    if (statusFilter) {
      params.push(`status=${statusFilter}`);
    }
    if (applicantSearch) {
      params.push(`applicant_name=${encodeURIComponent(applicantSearch)}`);
    }
    if (equipmentFilter) {
      params.push(`equipment_id=${equipmentFilter}`);
    }
    
    if (params.length > 0) {
      url += '?' + params.join('&');
    }
    
    allBookings = await apiRequest(url);
    calculateStats();
    renderStats();
    renderBookings();
  } catch (error) {
    showAlert('加载预约列表失败: ' + error.message, 'error');
  }
}

function calculateStats() {
  stats = { pending: 0, approved: 0, rejected: 0, returned: 0 };
  allBookings.forEach(b => {
    if (stats[b.status] !== undefined) {
      stats[b.status]++;
    }
  });
}

function renderStats() {
  const container = document.getElementById('statsContainer');
  container.innerHTML = `
    <div class="stat-card">
      <div class="number" style="color: #f59e0b;">${stats.pending}</div>
      <div class="label">待审批</div>
    </div>
    <div class="stat-card">
      <div class="number" style="color: #10b981;">${stats.approved}</div>
      <div class="label">已批准</div>
    </div>
    <div class="stat-card">
      <div class="number" style="color: #ef4444;">${stats.rejected}</div>
      <div class="label">已驳回</div>
    </div>
    <div class="stat-card">
      <div class="number" style="color: #3b82f6;">${stats.returned}</div>
      <div class="label">已归还</div>
    </div>
  `;
}

function renderBookings() {
  const container = document.getElementById('bookingsList');
  
  if (allBookings.length === 0) {
    container.innerHTML = '<div class="alert alert-info">暂无符合条件的预约记录</div>';
    return;
  }
  
  container.innerHTML = `
    <div class="table-responsive">
      <table>
        <thead>
          <tr>
            <th>预约ID</th>
            <th>设备</th>
            <th>申请人</th>
            <th>开始时间</th>
            <th>结束时间</th>
            <th>用途</th>
            <th>状态</th>
            <th>审批意见</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          ${allBookings.map(booking => `
            <tr>
              <td>${booking.id}</td>
              <td>${booking.equipment_name}</td>
              <td>${booking.applicant_name}</td>
              <td>${formatDateTime(booking.start_time)}</td>
              <td>${formatDateTime(booking.end_time)}</td>
              <td>${booking.purpose || '-'}</td>
              <td>${getStatusBadge(booking.status)}</td>
              <td>${booking.review_note || '-'}</td>
              <td>
                <div class="action-buttons">
                  <button class="btn btn-secondary btn-sm" onclick="showDetail(${booking.id})">详情</button>
                  ${booking.status === 'pending' ? `
                    <button class="btn btn-success btn-sm" onclick="showApproveModal(${booking.id})">通过</button>
                    <button class="btn btn-danger btn-sm" onclick="showRejectModal(${booking.id})">驳回</button>
                  ` : ''}
                  ${booking.status === 'approved' ? `
                    <button class="btn btn-warning btn-sm" onclick="confirmReturn(${booking.id})">标记归还</button>
                  ` : ''}
                </div>
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;
}

async function showDetail(bookingId) {
  try {
    const booking = await apiRequest(`/bookings/${bookingId}`);
    showModal(`
      <h3>预约详情</h3>
      <div class="booking-detail">
        <p><strong>预约ID:</strong> ${booking.id}</p>
        <p><strong>设备:</strong> ${booking.equipment_name} (${booking.equipment_category})</p>
        <p><strong>申请人:</strong> ${booking.applicant_name}</p>
        <p><strong>用户ID:</strong> ${booking.user_id}</p>
        <p><strong>开始时间:</strong> ${formatDateTime(booking.start_time)}</p>
        <p><strong>结束时间:</strong> ${formatDateTime(booking.end_time)}</p>
        <p><strong>用途:</strong> ${booking.purpose || '-'}</p>
        <p><strong>状态:</strong> ${getStatusBadge(booking.status)}</p>
        <p><strong>提交时间:</strong> ${formatDateTime(booking.created_at)}</p>
        ${booking.reviewed_by ? `<p><strong>审批人ID:</strong> ${booking.reviewed_by}</p>` : ''}
        ${booking.review_note ? `<p><strong>审批意见:</strong> ${booking.review_note}</p>` : ''}
        ${booking.reviewed_at ? `<p><strong>审批时间:</strong> ${formatDateTime(booking.reviewed_at)}</p>` : ''}
        ${booking.returned_at ? `<p><strong>归还时间:</strong> ${formatDateTime(booking.returned_at)}</p>` : ''}
      </div>
      <div class="modal-actions">
        <button class="btn btn-secondary" onclick="closeModal()">关闭</button>
      </div>
    `);
  } catch (error) {
    showAlert('加载预约详情失败: ' + error.message, 'error');
  }
}

function showApproveModal(bookingId) {
  showModal(`
    <h3>批准预约 #${bookingId}</h3>
    <div class="form-group">
      <label for="approveNote">审批意见（可选）</label>
      <textarea id="approveNote" rows="3" placeholder="请输入审批意见..."></textarea>
    </div>
    <div class="modal-actions">
      <button class="btn btn-secondary" onclick="closeModal()">取消</button>
      <button class="btn btn-success" onclick="approveBooking(${bookingId})">确认批准</button>
    </div>
  `);
}

async function approveBooking(bookingId) {
  const currentUser = getCurrentUser();
  const reviewNote = document.getElementById('approveNote').value.trim();
  
  try {
    await apiRequest(`/bookings/${bookingId}/approve`, {
      method: 'POST',
      body: JSON.stringify({
        reviewed_by: currentUser.id,
        review_note: reviewNote
      })
    });
    
    closeModal();
    showAlert('预约已批准', 'success');
    loadAllBookings();
  } catch (error) {
    if (error.message.includes('冲突')) {
      showAlert('批准失败: ' + error.message, 'error');
    } else {
      showAlert('批准失败: ' + error.message, 'error');
    }
  }
}

function showRejectModal(bookingId) {
  showModal(`
    <h3>驳回预约 #${bookingId}</h3>
    <div class="form-group">
      <label for="rejectNote">驳回原因 *</label>
      <textarea id="rejectNote" rows="3" placeholder="请输入驳回原因..." required></textarea>
    </div>
    <div class="modal-actions">
      <button class="btn btn-secondary" onclick="closeModal()">取消</button>
      <button class="btn btn-danger" onclick="rejectBooking(${bookingId})">确认驳回</button>
    </div>
  `);
}

async function rejectBooking(bookingId) {
  const currentUser = getCurrentUser();
  const reviewNote = document.getElementById('rejectNote').value.trim();
  
  if (!reviewNote) {
    showAlert('请输入驳回原因', 'warning');
    return;
  }
  
  try {
    await apiRequest(`/bookings/${bookingId}/reject`, {
      method: 'POST',
      body: JSON.stringify({
        reviewed_by: currentUser.id,
        review_note: reviewNote
      })
    });
    
    closeModal();
    showAlert('预约已驳回', 'success');
    loadAllBookings();
  } catch (error) {
    showAlert('驳回失败: ' + error.message, 'error');
  }
}

async function confirmReturn(bookingId) {
  if (!confirm('确定要将此预约标记为已归还吗？')) {
    return;
  }
  
  try {
    await apiRequest(`/bookings/${bookingId}/return`, {
      method: 'POST'
    });
    
    showAlert('设备已标记为归还', 'success');
    loadAllBookings();
  } catch (error) {
    showAlert('操作失败: ' + error.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  setActiveNav('admin.html');
  
  loadEquipment().then(() => loadAllBookings());
  
  document.getElementById('statusFilter').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    loadAllBookings();
  });
  
  let searchTimeout;
  document.getElementById('applicantSearch').addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      applicantSearch = e.target.value.trim();
      loadAllBookings();
    }, 300);
  });
  
  document.getElementById('equipmentFilter').addEventListener('change', (e) => {
    equipmentFilter = e.target.value;
    loadAllBookings();
  });
});
