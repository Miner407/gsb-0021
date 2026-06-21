let allEquipment = [];
let categories = [];
let selectedCategory = '';
let searchKeyword = '';

async function loadCategories() {
  try {
    categories = await apiRequest('/equipment/categories');
    const select = document.getElementById('categoryFilter');
    categories.forEach(cat => {
      const option = document.createElement('option');
      option.value = cat;
      option.textContent = cat;
      select.appendChild(option);
    });
  } catch (error) {
    showAlert('加载分类失败: ' + error.message, 'error');
  }
}

async function loadEquipment() {
  try {
    const url = selectedCategory 
      ? `/equipment?category=${encodeURIComponent(selectedCategory)}`
      : '/equipment';
    allEquipment = await apiRequest(url);
    
    if (searchKeyword) {
      const keyword = searchKeyword.toLowerCase();
      allEquipment = allEquipment.filter(e => 
        e.name.toLowerCase().includes(keyword) ||
        (e.description && e.description.toLowerCase().includes(keyword))
      );
    }
    
    renderEquipment();
  } catch (error) {
    showAlert('加载设备列表失败: ' + error.message, 'error');
  }
}

function renderEquipment() {
  const container = document.getElementById('equipmentList');
  
  if (allEquipment.length === 0) {
    container.innerHTML = '<div class="alert alert-info">暂无符合条件的设备</div>';
    return;
  }
  
  container.innerHTML = `
    <div class="equipment-grid">
      ${allEquipment.map(eq => `
        <div class="equipment-card" onclick="goToBooking(${eq.id})">
          <h3>${eq.name}</h3>
          <span class="category">${eq.category}</span>
          <p class="description">${eq.description || '暂无描述'}</p>
          <p class="location">📍 ${eq.location || '位置未设置'}</p>
          <div style="margin-top: 10px;">
            <button class="btn btn-primary btn-sm">立即预约</button>
          </div>
        </div>
      `).join('')}
    </div>
  `;
}

function goToBooking(equipmentId) {
  window.location.href = `booking.html?equipment_id=${equipmentId}`;
}

document.addEventListener('DOMContentLoaded', () => {
  renderNav();
  setActiveNav('equipment.html');
  
  loadCategories().then(() => loadEquipment());
  
  document.getElementById('categoryFilter').addEventListener('change', (e) => {
    selectedCategory = e.target.value;
    loadEquipment();
  });
  
  let searchTimeout;
  document.getElementById('searchInput').addEventListener('input', (e) => {
    clearTimeout(searchTimeout);
    searchTimeout = setTimeout(() => {
      searchKeyword = e.target.value.trim();
      loadEquipment();
    }, 300);
  });
});
