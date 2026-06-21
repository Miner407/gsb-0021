let myBookings = [];
let statusFilter = '';

async function loadMyBookings() {
  const currentUser = getCurrentUser();
  const alertDiv = document.getElementById('userSelectAlert');
  
  if (!currentUser) {
    alertDiv.style.display = 'block';
    alertDiv.innerHTML = '请先选择登录用户 <a href="index.html" style="color: #92400e; font-weight: bold;">去首页选择</a>';
    document.getElementById('myBookingsList').innerHTML = '';
    return;
  }
  
  alertDiv.style.display = 'none';
  
  try {
    const container = document.getElementById('myBookingsList');
    showLoading(container);
    
    let url = `/bookings?user_id=${currentUser.id}`;
    if (statusFilter) {
      url += `&status=${statusFilter}`;
    }
    
    myBookings = await apiRequest(url);
    renderMyBookings();
  } catch (error) {
    showAlert('加载预约记录失败: ' + error.message, 'error');
  }
}

function renderMyBookings() {
  const container = document.getElementById('myBookingsList');
  
  if (myBookings.length === 0) {
    container.innerHTML = '<div class="alert alert-info">暂无预约记录</div>';
    return;
  }
  
  container.innerHTML = `
    <div class="table-responsive">
      <table>
        <thead>
          <tr>
            <th>预约ID</th>
            <th>设备</th>
            <th>分类</th>
            <th>开始时间</th>
            <th>结束时间</th>
            <th>用途</th>
            <th>状态</th>
            <th>审批意见</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          ${myBookings.map(booking => `
            <tr>
              <td>${booking.id}</td>
              <td>${booking.equipment_name}</td>
              <td>${booking.equipment_category}</td>
              <td>${formatDateTime(booking.start_time)}</td>
              <td>${formatDateTime(booking.end_time)}</td>
              <td>${booking.purpose || '-'}</td>
              <td>${getStatusBadge(booking.status)}</td>
              <td>${booking.review_note || '-'}</td>
              <td>
                <div class="action-buttons">
                  <button class="btn btn-secondary btn-sm" onclick="showDetail(${booking.id})">详情</button>
                  ${(booking.status === 'pending' || booking.status === 'rejected') 
                    ? `<button class="btn btn-danger btn-sm" onclick="deleteBooking(${booking.id})">删除</button>`
                    : ''
                  }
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
        <p><strong>设备:</strong> ${booking.equipment_name}</p>
        <p><strong>分类:</strong> ${booking.equipment_category}</p>
        <p><strong>申请人:</strong> ${booking.applicant_name}</p>
        <p><strong>开始时间:</strong> ${formatDateTime(booking.start_time)}</p>
        <p><strong>结束时间:</strong> ${formatDateTime(booking.end_time)}</p>
        <p><strong>用途:</strong> ${booking.purpose || '-'}</p>
        <p><strong>状态:</strong> ${getStatusBadge(booking.status)}</p>
        <p><strong>提交时间:</strong> ${formatDateTime(booking.created_at)}</p>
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

async function deleteBooking(bookingId) {
  if (!confirm('确定要删除这条预约记录吗？')) {
    return;
  }
  
  try {
    await apiRequest(`/bookings/${bookingId}`, {
      method: 'DELETE'
    });
    
    showAlert('预约记录已删除', 'success');
    loadMyBookings();
  } catch (error) {
    showAlert('删除失败: ' + error.message, 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  setActiveNav('my-bookings.html');
  
  loadMyBookings();
  
  document.getElementById('statusFilter').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    loadMyBookings();
  });
});
