let equipmentList = [];
let availabilityData = null;
let selectedEquipmentId = '';
let selectedDate = '';
let selectedSlot = null;
let miniCalendarData = [];

async function loadEquipment() {
  try {
    equipmentList = await apiRequest('/equipment');
    const select = document.getElementById('equipmentSelect');
    
    equipmentList.forEach(eq => {
      const option = document.createElement('option');
      option.value = eq.id;
      option.textContent = `${eq.name} (${eq.category})`;
      select.appendChild(option);
    });
    
    const urlParams = new URLSearchParams(window.location.search);
    const preselectedEq = urlParams.get('equipment_id');
    if (preselectedEq) {
      select.value = preselectedEq;
      selectedEquipmentId = preselectedEq;
      updateAvailability();
      updateMiniCalendar();
    }
  } catch (error) {
    showAlert('加载设备列表失败: ' + error.message, 'error');
  }
}

async function loadUsers() {
  try {
    const users = await apiRequest('/users');
    const currentUser = getCurrentUser();
    
    if (currentUser) {
      document.getElementById('applicantName').value = currentUser.name;
    }
    
    const userAlert = document.getElementById('userSelectAlert');
    if (!currentUser) {
      userAlert.style.display = 'block';
      userAlert.innerHTML += ' <a href="index.html" style="color: #92400e; font-weight: bold;">去首页选择用户</a>';
    }
  } catch (error) {
    console.error('加载用户列表失败:', error);
  }
}

async function updateAvailability() {
  if (!selectedEquipmentId || !selectedDate) {
    document.getElementById('timeSlots').innerHTML = '';
    document.getElementById('timeSlotsContainer').style.display = 'block';
    document.getElementById('timeSlotsContainer').textContent = '请先选择设备和日期以查看可用时间段';
    return;
  }
  
  try {
    availabilityData = await apiRequest(`/equipment/${selectedEquipmentId}/availability?date=${selectedDate}`);
    renderTimeSlots();
  } catch (error) {
    showAlert('加载可用时间段失败: ' + error.message, 'error');
  }
}

function renderTimeSlots() {
  const container = document.getElementById('timeSlots');
  const infoContainer = document.getElementById('timeSlotsContainer');
  
  if (!availabilityData || !availabilityData.slots) {
    container.innerHTML = '';
    infoContainer.style.display = 'block';
    infoContainer.textContent = '暂无时间段数据';
    return;
  }
  
  infoContainer.style.display = 'none';
  
  container.innerHTML = availabilityData.slots.map((slot, index) => {
    const timeRange = `${formatTime(slot.start)} - ${formatTime(slot.end)}`;
    const className = slot.available 
      ? (selectedSlot && selectedSlot.start === slot.start ? 'time-slot available selected' : 'time-slot available')
      : 'time-slot unavailable';
    
    const conflictInfo = !slot.available && slot.conflictBookings && slot.conflictBookings.length > 0
      ? ` title="冲突: ${slot.conflictBookings.map(b => `${b.applicant_name} ${formatTime(b.start_time)}-${formatTime(b.end_time)}`).join(', ')}"`
      : '';
    
    return `<div class="${className}"${conflictInfo} data-index="${index}" onclick="${slot.available ? `selectSlot(${index})` : ''}">
      ${timeRange}
      ${!slot.available ? '<br><small>已占用</small>' : ''}
    </div>`;
  }).join('');
}

function selectSlot(index) {
  if (!availabilityData || !availabilityData.slots[index]) return;
  
  const slot = availabilityData.slots[index];
  if (!slot.available) return;
  
  selectedSlot = slot;
  
  document.getElementById('startTime').value = formatInputDateTime(slot.start);
  document.getElementById('endTime').value = formatInputDateTime(slot.end);
  
  renderTimeSlots();
  hideConflictAlert();
}

async function checkAvailability() {
  const equipmentId = document.getElementById('equipmentSelect').value;
  const startTime = document.getElementById('startTime').value;
  const endTime = document.getElementById('endTime').value;
  
  if (!equipmentId || !startTime || !endTime) {
    showAlert('请先选择设备和时间段', 'warning');
    return;
  }
  
  const startDate = parseInputDateTime(startTime);
  const endDate = parseInputDateTime(endTime);
  
  if (startDate >= endDate) {
    showConflictAlert('开始时间必须早于结束时间');
    return;
  }
  
  try {
    const startStr = toDbDateTime(startDate);
    const endStr = toDbDateTime(endDate);
    
    const testBooking = {
      equipment_id: parseInt(equipmentId),
      user_id: 999,
      applicant_name: '检测用户',
      start_time: startStr,
      end_time: endStr,
      purpose: '冲突检测'
    };
    
    const response = await fetch(API_BASE + '/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testBooking)
    });
    
    const data = await response.json();
    
    if (response.status === 409 && data.conflicts) {
      const conflictInfo = data.conflicts.map(c => 
        `${c.applicant_name} (${formatDateTime(c.start_time)} - ${formatDateTime(c.end_time)})`
      ).join('<br>');
      showConflictAlert(`该时间段存在冲突:<br>${conflictInfo}`);
    } else if (response.status === 201) {
      await apiRequest(`/bookings/${data.id}`, { method: 'DELETE' });
      hideConflictAlert();
      showAlert('该时间段可用，可以提交预约', 'success');
    } else if (response.status === 400) {
      showConflictAlert(data.error);
    } else {
      hideConflictAlert();
      showAlert('该时间段可用', 'success');
    }
  } catch (error) {
    showAlert('检查可用性失败: ' + error.message, 'error');
  }
}

async function submitBooking(e) {
  e.preventDefault();
  
  const equipmentId = document.getElementById('equipmentSelect').value;
  const startTime = document.getElementById('startTime').value;
  const endTime = document.getElementById('endTime').value;
  const applicantName = document.getElementById('applicantName').value.trim();
  const purpose = document.getElementById('purpose').value.trim();
  
  if (!equipmentId || !startTime || !endTime || !applicantName) {
    showAlert('请填写所有必填项', 'warning');
    return;
  }
  
  const currentUser = getCurrentUser();
  if (!currentUser) {
    showAlert('请先在首页选择登录用户', 'warning');
    return;
  }
  
  const startDate = parseInputDateTime(startTime);
  const endDate = parseInputDateTime(endTime);
  
  if (startDate >= endDate) {
    showConflictAlert('开始时间必须早于结束时间');
    return;
  }
  
  const now = new Date();
  if (startDate < now) {
    showConflictAlert('预约开始时间不能早于当前时间');
    return;
  }
  
  try {
    const bookingData = {
      equipment_id: parseInt(equipmentId),
      user_id: currentUser.id,
      applicant_name: applicantName,
      start_time: toDbDateTime(startDate),
      end_time: toDbDateTime(endDate),
      purpose: purpose
    };
    
    const result = await apiRequest('/bookings', {
      method: 'POST',
      body: JSON.stringify(bookingData)
    });
    
    showAlert(`预约申请提交成功！预约ID: ${result.id}`, 'success');
    
    await updateAvailability();
    await updateMiniCalendar();
    
    setTimeout(() => {
      window.location.href = 'my-bookings.html';
    }, 1500);
    
  } catch (error) {
    if (error.message.includes('已被预约') || error.message.includes('冲突')) {
      showConflictAlert(error.message);
      updateAvailability();
      updateMiniCalendar();
    } else {
      showAlert('提交失败: ' + error.message, 'error');
    }
  }
}

function showConflictAlert(message) {
  const alertDiv = document.getElementById('conflictAlert');
  alertDiv.innerHTML = message;
  alertDiv.style.display = 'block';
}

function hideConflictAlert() {
  const alertDiv = document.getElementById('conflictAlert');
  alertDiv.style.display = 'none';
}

function resetForm() {
  document.getElementById('bookingForm').reset();
  document.getElementById('timeSlots').innerHTML = '';
  document.getElementById('timeSlotsContainer').style.display = 'block';
  document.getElementById('timeSlotsContainer').textContent = '请先选择设备和日期以查看可用时间段';
  hideConflictAlert();
  selectedEquipmentId = '';
  selectedDate = '';
  selectedSlot = null;
  availabilityData = null;
  
  const currentUser = getCurrentUser();
  if (currentUser) {
    document.getElementById('applicantName').value = currentUser.name;
  }
}

async function updateMiniCalendar() {
  if (!selectedEquipmentId) {
    document.getElementById('calendarPreview').style.display = 'none';
    return;
  }
  
  try {
    miniCalendarData = await apiRequest(`/bookings/calendar?equipment_id=${selectedEquipmentId}`);
    renderMiniCalendar();
    document.getElementById('calendarPreview').style.display = 'block';
  } catch (error) {
    console.error('加载日历预览失败:', error);
  }
}

function renderMiniCalendar() {
  const container = document.getElementById('miniCalendar');
  const today = new Date().toISOString().substring(0, 10);
  
  container.innerHTML = `
    <div class="calendar" style="grid-template-columns: repeat(7, 1fr); font-size: 12px;">
      ${miniCalendarData.map(day => `
        <div class="calendar-day ${day.date === today ? 'today' : ''}" style="min-height: 120px; padding: 10px;">
          <div class="calendar-day-header" style="padding-bottom: 5px; margin-bottom: 5px;">
            <div class="date" style="font-size: 12px;">${formatDate(day.date).substring(5)}</div>
            <div class="weekday" style="font-size: 11px;">${day.weekday}</div>
          </div>
          ${day.bookings.length === 0 
            ? '<div style="text-align: center; color: #999; font-size: 11px; margin-top: 10px;">空闲</div>'
            : day.bookings.map(booking => `
                <div style="background: ${booking.status === 'approved' ? '#d1fae5' : booking.status === 'pending' ? '#fef3c7' : '#fee2e2'}; 
                            padding: 3px 5px; margin-bottom: 3px; border-radius: 3px; font-size: 10px;
                            border-left: 2px solid ${booking.status === 'approved' ? '#10b981' : booking.status === 'pending' ? '#f59e0b' : '#ef4444'};">
                  ${formatTime(booking.start_time).substring(0, 5)}-${formatTime(booking.end_time).substring(0, 5)}
                </div>
              `).join('')
          }
        </div>
      `).join('')}
    </div>
    <div style="margin-top: 10px; font-size: 12px; color: #666;">
      <span style="display: inline-block; margin-right: 15px;">
        <span style="display: inline-block; width: 12px; height: 12px; background: #d1fae5; border-left: 2px solid #10b981; margin-right: 3px;"></span>已批准
      </span>
      <span style="display: inline-block; margin-right: 15px;">
        <span style="display: inline-block; width: 12px; height: 12px; background: #fef3c7; border-left: 2px solid #f59e0b; margin-right: 3px;"></span>待审批
      </span>
      <span style="display: inline-block;">
        <span style="display: inline-block; width: 12px; height: 12px; background: #fee2e2; border-left: 2px solid #ef4444; margin-right: 3px;"></span>已驳回
      </span>
    </div>
  `;
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  setActiveNav('booking.html');
  
  const today = new Date();
  document.getElementById('dateSelect').min = today.toISOString().substring(0, 10);
  document.getElementById('dateSelect').value = today.toISOString().substring(0, 10);
  selectedDate = today.toISOString().substring(0, 10);
  
  loadEquipment();
  loadUsers();
  
  document.getElementById('equipmentSelect').addEventListener('change', (e) => {
    selectedEquipmentId = e.target.value;
    updateAvailability();
    updateMiniCalendar();
    hideConflictAlert();
  });
  
  document.getElementById('dateSelect').addEventListener('change', (e) => {
    selectedDate = e.target.value;
    updateAvailability();
    hideConflictAlert();
  });
  
  document.getElementById('startTime').addEventListener('change', () => {
    selectedSlot = null;
    renderTimeSlots();
    hideConflictAlert();
  });
  
  document.getElementById('endTime').addEventListener('change', () => {
    selectedSlot = null;
    renderTimeSlots();
    hideConflictAlert();
  });
  
  document.getElementById('bookingForm').addEventListener('submit', submitBooking);
});
