let calendarData = [];
let equipmentList = [];
let selectedEquipmentId = '';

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
    showAlert('加载设备列表失败: ' + error.message, 'error');
  }
}

async function loadCalendar() {
  try {
    const container = document.getElementById('calendarContainer');
    showLoading(container);
    
    const url = selectedEquipmentId 
      ? `/bookings/calendar?equipment_id=${selectedEquipmentId}`
      : '/bookings/calendar';
    calendarData = await apiRequest(url);
    
    renderCalendar();
  } catch (error) {
    showAlert('加载日历数据失败: ' + error.message, 'error');
  }
}

function renderCalendar() {
  const container = document.getElementById('calendarContainer');
  const today = new Date().toISOString().substring(0, 10);
  
  container.innerHTML = `
    <div class="calendar">
      ${calendarData.map(day => `
        <div class="calendar-day ${day.date === today ? 'today' : ''}">
          <div class="calendar-day-header">
            <div class="date">${formatDate(day.date)}</div>
            <div class="weekday">${day.weekday}</div>
          </div>
          ${day.bookings.length === 0 
            ? '<div style="text-align: center; color: #999; font-size: 12px; margin-top: 20px;">暂无预约</div>'
            : day.bookings.map(booking => `
                <div class="booking-item" onclick="showBookingDetail(${booking.id})">
                  <div class="time">${formatTime(booking.start_time)} - ${formatTime(booking.end_time)}</div>
                  <div class="equipment">${booking.equipment_name}</div>
                  <div class="applicant">申请人: ${booking.applicant_name}</div>
                  <div style="margin-top: 4px;">${getStatusBadge(booking.status)}</div>
                </div>
              `).join('')
          }
        </div>
      `).join('')}
    </div>
  `;
}

async function showBookingDetail(bookingId) {
  try {
    const booking = await apiRequest(`/bookings/${bookingId}`);
    showModal(`
      <h3>预约详情</h3>
      <div class="booking-detail">
        <p><strong>设备:</strong> ${booking.equipment_name}</p>
        <p><strong>分类:</strong> ${booking.equipment_category}</p>
        <p><strong>申请人:</strong> ${booking.applicant_name}</p>
        <p><strong>开始时间:</strong> ${formatDateTime(booking.start_time)}</p>
        <p><strong>结束时间:</strong> ${formatDateTime(booking.end_time)}</p>
        <p><strong>用途:</strong> ${booking.purpose || '-'}</p>
        <p><strong>状态:</strong> ${getStatusBadge(booking.status)}</p>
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

function refreshCalendar() {
  loadCalendar();
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  setActiveNav('calendar.html');
  
  loadEquipment().then(() => loadCalendar());
  
  document.getElementById('equipmentFilter').addEventListener('change', (e) => {
    selectedEquipmentId = e.target.value;
    loadCalendar();
  });
});
