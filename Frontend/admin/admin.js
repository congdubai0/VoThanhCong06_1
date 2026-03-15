"use strict";
let danhSachAdmin = [];
let dsUser = [];
let myAdminModal;
let myChartInstance = null;
const LINK_API_ADMIN = 'http://localhost:3000';
const fmtVND = (val) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
const fixLinkAnh = (url) => (!url ? 'https://placehold.co/50' : (url.startsWith('http') || url.startsWith('data:') ? url : '../' + url));
// --- NAVIGATION ---
window.switchTab = (tab) => {
    ['dashboardSection', 'productSection', 'userSection'].forEach(id => document.getElementById(id).style.display = 'none');
    ['menuDashboard', 'menuProduct', 'menuUser'].forEach(id => document.getElementById(id)?.classList.remove('active'));
    if (tab === 'dashboard') {
        document.getElementById('dashboardSection').style.display = 'block';
        document.getElementById('menuDashboard')?.classList.add('active');
        loadDashboard();
    }
    else if (tab === 'product') {
        document.getElementById('productSection').style.display = 'block';
        document.getElementById('menuProduct')?.classList.add('active');
        document.getElementById('filterCategory').value = 'all';
        taiDuLieuAdmin();
    }
    else if (tab === 'user') {
        document.getElementById('userSection').style.display = 'block';
        document.getElementById('menuUser')?.classList.add('active');
        taiDanhSachUser();
    }
};
window.xemHangSapHet = async () => {
    window.switchTab('product');
    await taiDuLieuAdmin();
    const hangSapHet = danhSachAdmin.filter(p => p.stock < 10);
    renderTableAdmin(hangSapHet);
};
// --- DASHBOARD ---
const loadDashboard = async () => {
    try {
        // 1. Lấy thống kê
        const resStats = await window.fetchWithAuth(`${LINK_API_ADMIN}/stats`);
        const data = await resStats.json();
        document.getElementById('statProduct').innerText = data.totalProducts;
        document.getElementById('centerTotal').innerText = data.totalProducts; // Số ở giữa biểu đồ
        document.getElementById('statUser').innerText = data.totalUsers;
        document.getElementById('statLowStock').innerText = data.lowStock;
        // 2. Lấy 3 sản phẩm mới nhất để hiện ở bảng bên phải
        const resProd = await window.fetchWithAuth(`${LINK_API_ADMIN}/products`);
        const allProds = await resProd.json();
        const top3 = allProds.slice(0, 3); // Lấy 3 cái đầu (vì server đã sort id -1)
        document.getElementById('recentProductTable').innerHTML = top3.map((p) => `
            <tr>
                <td><img src="${fixLinkAnh(p.image)}" class="table-img"></td>
                <td>
                    <div class="fw-bold">${p.name}</div>
                    <div style="font-size: 11px; color: #71717a;">#${p.id}</div>
                </td>
                <td style="color: #4ade80;">${fmtVND(p.price)}</td>
                <td><span class="badge bg-dark border border-secondary">${p.stock}</span></td>
            </tr>
        `).join('');
        // 3. Vẽ biểu đồ NEON
        const ctx = document.getElementById('myChart');
        if (ctx) {
            if (myChartInstance)
                myChartInstance.destroy();
            // @ts-ignore
            myChartInstance = new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: ['Nam', 'Nữ', 'Giày'],
                    datasets: [{
                            data: data.chartData,
                            backgroundColor: ['#3b82f6', '#ec4899', '#8b5cf6'], // Xanh, Hồng, Tím
                            borderWidth: 0,
                            hoverOffset: 10
                        }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    cutout: '80%', // Mỏng
                    plugins: { legend: { display: true, position: 'bottom', labels: { color: '#a1a1aa', usePointStyle: true, padding: 20 } } }
                }
            });
        }
    }
    catch (err) {
        console.error(err);
    }
};
// --- PRODUCT ---
const taiDuLieuAdmin = async () => {
    try {
        const res = await window.fetchWithAuth(`${LINK_API_ADMIN}/products`);
        danhSachAdmin = await res.json();
        renderTableAdmin(danhSachAdmin);
    }
    catch (err) { }
};
const renderTableAdmin = (list) => {
    const tbody = document.getElementById('adminProductTableBody');
    if (!tbody)
        return;
    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted">Trống.</td></tr>`;
        return;
    }
    tbody.innerHTML = list.map(p => `
        <tr>
            <td><span class="text-muted">#${p.id}</span></td>
            <td><img src="${fixLinkAnh(p.image)}" class="table-img"></td>
            <td class="fw-bold">${p.name}</td>
            <td style="color: #4ade80;">${fmtVND(p.price)}</td>
            <td>${p.stock < 10 ? `<span class="badge bg-danger">Sắp hết: ${p.stock}</span>` : `<span class="badge bg-dark border border-secondary">${p.stock}</span>`}</td>
            <td><span class="badge bg-secondary">${p.categoryId === 1 ? 'Nam' : p.categoryId === 2 ? 'Nữ' : 'Giày'}</span></td>
            <td class="text-end">
                <button class="btn btn-sm btn-primary me-1" onclick="editSp(${p.id})"><i class="fas fa-pen"></i></button>
                <button class="btn btn-sm btn-danger" onclick="xoaSp(${p.id})"><i class="fas fa-trash"></i></button>
            </td>
        </tr>
    `).join('');
};
window.filterProducts = () => {
    const catId = document.getElementById('filterCategory').value;
    renderTableAdmin(catId === 'all' ? danhSachAdmin : danhSachAdmin.filter(p => p.categoryId == parseInt(catId)));
};
window.xoaSp = async (id) => {
    if (confirm("Xóa nhé?")) {
        await window.fetchWithAuth(`${LINK_API_ADMIN}/products/${id}`, { method: 'DELETE' });
        taiDuLieuAdmin();
    }
};
window.editSp = (id) => {
    const p = danhSachAdmin.find(x => x.id == id);
    if (!p)
        return;
    document.getElementById('editProductId').value = p.id.toString();
    document.getElementById('productName').value = p.name;
    document.getElementById('productCategory').value = p.categoryId.toString();
    document.getElementById('productPrice').value = p.price.toString();
    document.getElementById('productStock').value = p.stock.toString();
    const imgPreview = document.getElementById('imagePreview');
    imgPreview.src = fixLinkAnh(p.image);
    imgPreview.style.display = 'block';
    document.getElementById('imageBase64').value = p.image;
    myAdminModal.show();
};
window.openModal = () => {
    document.getElementById('productForm').reset();
    document.getElementById('editProductId').value = "";
    document.getElementById('imagePreview').style.display = 'none';
    document.getElementById('imageBase64').value = "";
    myAdminModal.show();
};
window.saveProduct = async () => {
    const id = document.getElementById('editProductId').value;
    const name = document.getElementById('productName').value;
    const price = parseInt(document.getElementById('productPrice').value);
    if (!name || !price)
        return alert("Thiếu tên hoặc giá!");
    const payload = {
        name, categoryId: parseInt(document.getElementById('productCategory').value),
        price, stock: parseInt(document.getElementById('productStock').value) || 0,
        image: document.getElementById('imageBase64').value || ""
    };
    const url = id ? `${LINK_API_ADMIN}/products/${id}` : `${LINK_API_ADMIN}/products`;
    const method = id ? 'PUT' : 'POST';
    await window.fetchWithAuth(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    myAdminModal.hide();
    taiDuLieuAdmin();
    loadDashboard(); // Load lại dashboard để cập nhật số liệu
};
document.getElementById('imageFile')?.addEventListener('change', function () {
    const file = this.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const res = e.target?.result;
            document.getElementById('imagePreview').src = res;
            document.getElementById('imagePreview').style.display = 'block';
            document.getElementById('imageBase64').value = res;
        };
        reader.readAsDataURL(file);
    }
});
// --- USER ---
const taiDanhSachUser = async () => {
    try {
        const res = await window.fetchWithAuth(`${LINK_API_ADMIN}/users`);
        dsUser = await res.json();
        const tbody = document.getElementById('adminUserTableBody');
        if (tbody)
            tbody.innerHTML = dsUser.map((u) => `
            <tr>
                <td>#${u.id}</td><td class="fw-bold">${u.name}</td><td>${u.email}</td>
                <td><span class="badge ${u.role === 'admin' ? 'bg-primary' : 'bg-secondary'}">${u.role}</span></td>
                <td class="text-end"><button class="btn btn-sm btn-danger" onclick="xoaUser(${u.id})"><i class="fas fa-trash"></i></button></td>
            </tr>`).join('');
    }
    catch (err) { }
};
window.xoaUser = async (id) => {
    if (confirm("Xóa user?")) {
        await window.fetchWithAuth(`${LINK_API_ADMIN}/users/${id}`, { method: 'DELETE' });
        taiDanhSachUser();
    }
};
// --- INIT ---
document.addEventListener('DOMContentLoaded', () => {
    if (JSON.parse(localStorage.getItem('currentUser') || '{}').role !== 'admin')
        return window.location.href = '../index.html';
    if (document.getElementById('productModal'))
        myAdminModal = new window.bootstrap.Modal(document.getElementById('productModal'));
    window.switchTab('dashboard');
});
