const API_BASE = '/api';

const STATUS_MAP = {
  pending: { label: '待审批', class: 'badge-pending' },
  approved: { label: '已批准', class: 'badge-approved' },
  rejected: { label: '已驳回', class: 'badge-rejected' },
  returned: { label: '已归还', class: 'badge-returned' }
};

async function apiRequest(url, options = {}) {
  try {
    const response = await fetch(API_BASE + url, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || `请求失败: ${response.status}`);
    }
    return data;
  } catch (error) {
    console.error('API请求错误:', error);
    throw error;
  }
}

function showAlert(message, type = 'info') {
  const alertDiv = document.createElement('div');
  alertDiv.className = `alert alert-${type}`;
  alertDiv.textContent = message;
  
  const container = document.querySelector('.container') || document.body;
  container.insertBefore(alertDiv, container.firstChild);
  
  setTimeout(() => {
    alertDiv.style.opacity = '0';
    alertDiv.style.transition = 'opacity 0.3s';
    setTimeout(() => alertDiv.remove(), 300);
  }, 3000);
}

function showLoading(container) {
  container.innerHTML = `
    <div class="loading">
      <div class="spinner"></div>
      <p>加载中...</p>
    </div>
  `;
}

function formatDateTime(datetimeStr) {
  if (!datetimeStr) return '-';
  const d = new Date(datetimeStr);
  return d.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function formatDate(dateStr) {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  return d.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
}

function formatTime(datetimeStr) {
  if (!datetimeStr) return '-';
  const d = new Date(datetimeStr);
  return d.toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getStatusBadge(status) {
  const info = STATUS_MAP[status] || { label: status, class: 'badge-secondary' };
  return `<span class="badge ${info.class}">${info.label}</span>`;
}

function getCurrentUser() {
  const userStr = localStorage.getItem('currentUser');
  return userStr ? JSON.parse(userStr) : null;
}

function setCurrentUser(user) {
  localStorage.setItem('currentUser', JSON.stringify(user));
}

function clearCurrentUser() {
  localStorage.removeItem('currentUser');
}

function setActiveNav(page) {
  document.querySelectorAll('nav a').forEach(link => {
    link.classList.remove('active');
    if (link.getAttribute('href') === page) {
      link.classList.add('active');
    }
  });
}

function showModal(content) {
  let overlay = document.querySelector('.modal-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = '<div class="modal"></div>';
    document.body.appendChild(overlay);
    
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        closeModal();
      }
    });
  }
  
  const modal = overlay.querySelector('.modal');
  modal.innerHTML = content;
  overlay.classList.add('active');
}

function closeModal() {
  const overlay = document.querySelector('.modal-overlay');
  if (overlay) {
    overlay.classList.remove('active');
  }
}

function renderNav() {
  const header = document.querySelector('header .container');
  if (!header) return;
  
  const user = getCurrentUser();
  const isAdmin = user && user.role === 'admin';
  
  const links = [
    { href: 'index.html', label: '首页' },
    { href: 'equipment.html', label: '设备列表' },
    { href: 'calendar.html', label: '预约日历' },
    { href: 'booking.html', label: '我要预约' },
    { href: 'my-bookings.html', label: '我的预约' }
  ];
  
  if (isAdmin) {
    links.push({ href: 'admin.html', label: '审批管理' });
  }
  
  const nav = document.createElement('nav');
  nav.innerHTML = links.map(link => 
    `<a href="${link.href}">${link.label}</a>`
  ).join('');
  
  const existingNav = header.querySelector('nav');
  if (existingNav) {
    existingNav.remove();
  }
  header.appendChild(nav);
  
  const userInfo = document.createElement('div');
  userInfo.style.marginTop = '10px';
  userInfo.style.fontSize = '13px';
  userInfo.innerHTML = user 
    ? `当前用户: ${user.name} (${isAdmin ? '管理员' : '普通用户'})`
    : '未登录 - 请先选择用户';
  
  const existingUserInfo = header.querySelector('.user-info');
  if (existingUserInfo) {
    existingUserInfo.remove();
  }
  userInfo.className = 'user-info';
  header.appendChild(userInfo);
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function formatInputDateTime(date) {
  const d = new Date(date);
  const pad = (n) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function parseInputDateTime(str) {
  if (!str) return null;
  return new Date(str.replace('T', ' ') + ':00');
}

function toDbDateTime(date) {
  const d = new Date(date);
  return d.toISOString().replace('T', ' ').substring(0, 19);
}
