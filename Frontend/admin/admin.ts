interface AdminProductItem { id: number; name: string; price: number; sale: number; stock: number; image: string; categoryId: number; }
let danhSachAdmin: AdminProductItem[] = []; 
let dsUser: any[] = [];
let myAdminModal: any;
let myChartInstance: any = null;
const LINK_API_ADMIN = 'http://localhost:3000';

const fmtVND = (val: number) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(val);
const fixLinkAnh = (url: string) => (!url ? 'https://placehold.co/50' : (url.startsWith('http') || url.startsWith('data:') ? url : '../' + url));

// --- NAVIGATION ---
(window as any).switchTab = (tab: string) => {
    ['dashboardSection', 'productSection', 'userSection'].forEach(id => document.getElementById(id)!.style.display = 'none');
    ['menuDashboard', 'menuProduct', 'menuUser'].forEach(id => document.getElementById(id)?.classList.remove('active'));

    if (tab === 'dashboard') {
        document.getElementById('dashboardSection')!.style.display = 'block';
        document.getElementById('menuDashboard')?.classList.add('active');
        loadDashboard();
    } else if (tab === 'product') {
        document.getElementById('productSection')!.style.display = 'block';
        document.getElementById('menuProduct')?.classList.add('active');
        (document.getElementById('filterCategory') as HTMLSelectElement).value = 'all';
        taiDuLieuAdmin();
    } else if (tab === 'user') {
        document.getElementById('userSection')!.style.display = 'block';
        document.getElementById('menuUser')?.classList.add('active');
        taiDanhSachUser();
    }
};

(window as any).xemHangSapHet = async () => {
    (window as any).switchTab('product');
    await taiDuLieuAdmin();
    const hangSapHet = danhSachAdmin.filter(p => p.stock < 10);
    renderTableAdmin(hangSapHet);
};

// --- DASHBOARD ---
const loadDashboard = async () => {
    try {
        // 1. Lấy thống kê
        const resStats = await (window as any).fetchWithAuth(`${LINK_API_ADMIN}/stats`);
        const data = await resStats.json();

        document.getElementById('statProduct')!.innerText = data.totalProducts;
        document.getElementById('centerTotal')!.innerText = data.totalProducts; // Số ở giữa biểu đồ
        document.getElementById('statUser')!.innerText = data.totalUsers;
        document.getElementById('statLowStock')!.innerText = data.lowStock;

        // 2. Lấy 3 sản phẩm mới nhất để hiện ở bảng bên phải
        const resProd = await (window as any).fetchWithAuth(`${LINK_API_ADMIN}/products`);
        const allProds = await resProd.json();
        const top3 = allProds.slice(0, 3); // Lấy 3 cái đầu (vì server đã sort id -1)
        
        document.getElementById('recentProductTable')!.innerHTML = top3.map((p: any) => `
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
        const ctx = document.getElementById('myChart') as HTMLCanvasElement;
        if (ctx) {
            if (myChartInstance) myChartInstance.destroy();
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
    } catch (err) { console.error(err); }
};

// --- PRODUCT ---
const taiDuLieuAdmin = async () => {
    try {
        const res = await (window as any).fetchWithAuth(`${LINK_API_ADMIN}/products`);
        danhSachAdmin = await res.json();
        renderTableAdmin(danhSachAdmin);
    } catch (err) {}
};

const renderTableAdmin = (list: AdminProductItem[]) => {
    const tbody = document.getElementById('adminProductTableBody');
    if (!tbody) return;
    if (list.length === 0) { tbody.innerHTML = `<tr><td colspan="7" class="text-center py-5 text-muted">Trống.</td></tr>`; return; }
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

(window as any).filterProducts = () => {
    const catId = (document.getElementById('filterCategory') as HTMLSelectElement).value;
    renderTableAdmin(catId === 'all' ? danhSachAdmin : danhSachAdmin.filter(p => p.categoryId == parseInt(catId)));
};

(window as any).xoaSp = async (id: number) => {
    if (confirm("Xóa nhé?")) { await (window as any).fetchWithAuth(`${LINK_API_ADMIN}/products/${id}`, { method: 'DELETE' }); taiDuLieuAdmin(); }
};

(window as any).editSp = (id: number) => {
    const p = danhSachAdmin.find(x => x.id == id);
    if (!p) return;
    (document.getElementById('editProductId') as HTMLInputElement).value = p.id.toString();
    (document.getElementById('productName') as HTMLInputElement).value = p.name;
    (document.getElementById('productCategory') as HTMLSelectElement).value = p.categoryId.toString();
    (document.getElementById('productPrice') as HTMLInputElement).value = p.price.toString();
    (document.getElementById('productStock') as HTMLInputElement).value = p.stock.toString();
    const imgPreview = document.getElementById('imagePreview') as HTMLImageElement;
    imgPreview.src = fixLinkAnh(p.image);
    imgPreview.style.display = 'block';
    (document.getElementById('imageBase64') as HTMLInputElement).value = p.image;
    myAdminModal.show();
};

(window as any).openModal = () => {
    (document.getElementById('productForm') as HTMLFormElement).reset();
    (document.getElementById('editProductId') as HTMLInputElement).value = "";
    (document.getElementById('imagePreview') as HTMLImageElement).style.display = 'none';
    (document.getElementById('imageBase64') as HTMLInputElement).value = "";
    myAdminModal.show();
};

(window as any).saveProduct = async () => {
    const id = (document.getElementById('editProductId') as HTMLInputElement).value;
    const name = (document.getElementById('productName') as HTMLInputElement).value;
    const price = parseInt((document.getElementById('productPrice') as HTMLInputElement).value);
    if (!name || !price) return alert("Thiếu tên hoặc giá!");

    const payload = {
        name, categoryId: parseInt((document.getElementById('productCategory') as HTMLSelectElement).value),
        price, stock: parseInt((document.getElementById('productStock') as HTMLInputElement).value) || 0,
        image: (document.getElementById('imageBase64') as HTMLInputElement).value || ""
    };

    const url = id ? `${LINK_API_ADMIN}/products/${id}` : `${LINK_API_ADMIN}/products`;
    const method = id ? 'PUT' : 'POST';
    await (window as any).fetchWithAuth(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    myAdminModal.hide(); taiDuLieuAdmin(); loadDashboard(); // Load lại dashboard để cập nhật số liệu
};

document.getElementById('imageFile')?.addEventListener('change', function(this: HTMLInputElement) {
    const file = this.files?.[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = (e) => {
            const res = e.target?.result as string;
            (document.getElementById('imagePreview') as HTMLImageElement).src = res;
            (document.getElementById('imagePreview') as HTMLImageElement).style.display = 'block';
            (document.getElementById('imageBase64') as HTMLInputElement).value = res;
        };
        reader.readAsDataURL(file);
    }
});

// --- USER ---
const taiDanhSachUser = async () => {
    try {
        const res = await (window as any).fetchWithAuth(`${LINK_API_ADMIN}/users`);
        dsUser = await res.json();
        const tbody = document.getElementById('adminUserTableBody');
        if (tbody) tbody.innerHTML = dsUser.map((u:any) => `
            <tr>
                <td>#${u.id}</td><td class="fw-bold">${u.name}</td><td>${u.email}</td>
                <td><span class="badge ${u.role==='admin'?'bg-primary':'bg-secondary'}">${u.role}</span></td>
                <td class="text-end"><button class="btn btn-sm btn-danger" onclick="xoaUser(${u.id})"><i class="fas fa-trash"></i></button></td>
            </tr>`).join('');
    } catch (err) {}
};
(window as any).xoaUser = async (id: number) => {
    if(confirm("Xóa user?")) { await (window as any).fetchWithAuth(`${LINK_API_ADMIN}/users/${id}`, { method: 'DELETE' }); taiDanhSachUser(); }
};

// --- INIT ---
document.addEventListener('DOMContentLoaded', () => {
    if (JSON.parse(localStorage.getItem('currentUser')||'{}').role !== 'admin') return window.location.href = '../index.html';
    if (document.getElementById('productModal')) myAdminModal = new (window as any).bootstrap.Modal(document.getElementById('productModal'));
    (window as any).switchTab('dashboard');
});