let users = [];

async function loadUsers() {
  try {
    users = await apiRequest('/users');
    const select = document.getElementById('userSelect');
    
    users.forEach(user => {
      const option = document.createElement('option');
      option.value = JSON.stringify(user);
      option.textContent = `${user.name} (${user.role === 'admin' ? '管理员' : '普通用户'})`;
      select.appendChild(option);
    });
    
    const currentUser = getCurrentUser();
    if (currentUser) {
      select.value = JSON.stringify(currentUser);
      showUserInfo(currentUser);
    }
  } catch (error) {
    showAlert('加载用户列表失败: ' + error.message, 'error');
  }
}

function showUserInfo(user) {
  const infoDiv = document.getElementById('currentUserInfo');
  const quickActions = document.getElementById('quickActions');
  const adminLink = document.getElementById('adminLink');
  
  infoDiv.style.display = 'block';
  infoDiv.innerHTML = `
    <strong>当前登录:</strong> ${user.name} 
    <span class="badge ${user.role === 'admin' ? 'badge-approved' : 'badge-pending'}" style="margin-left: 10px;">
      ${user.role === 'admin' ? '管理员' : '普通用户'}
    </span>
  `;
  
  quickActions.style.display = 'block';
  
  if (user.role === 'admin') {
    adminLink.style.display = 'inline-block';
  } else {
    adminLink.style.display = 'none';
  }
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  setActiveNav('index.html');
  
  loadUsers();
  
  document.getElementById('userSelect').addEventListener('change', (e) => {
    if (e.target.value) {
      const user = JSON.parse(e.target.value);
      setCurrentUser(user);
      showUserInfo(user);
      showAlert(`已切换到用户: ${user.name}`, 'success');
      renderNav();
    } else {
      clearCurrentUser();
      document.getElementById('currentUserInfo').style.display = 'none';
      document.getElementById('quickActions').style.display = 'none';
      renderNav();
    }
  });
});
