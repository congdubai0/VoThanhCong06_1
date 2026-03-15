"use strict";
// 2. State Management
let productsData = [];
let displayedProducts = [];
// 3. Các hàm tiện ích (Utils)
const formatMoney = (amount) => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};
const getRealPrice = (p) => {
    return p.sale > 0 ? p.price * (100 - p.sale) / 100 : p.price;
};
// 4. Hàm render ra HTML
const renderProducts = (list) => {
    const container = document.getElementById('all-products-grid');
    const countSpan = document.getElementById('count-product');
    if (!container)
        return;
    // Cập nhật số lượng
    if (countSpan)
        countSpan.textContent = `(${list.length})`;
    if (list.length === 0) {
        container.innerHTML = `<p style="grid-column: 1/-1; text-align: center;">Không tìm thấy sản phẩm phù hợp.</p>`;
        return;
    }
    const html = list.map(p => {
        const realPrice = getRealPrice(p);
        return `
        <div class="product-card" onclick="goToDetail(${p.id})">
            <div class="product-image">
                <img src="${p.image}" alt="${p.name}" />
                ${p.sale > 0 ? `<span class="product-sale-badge">-${p.sale}%</span>` : ''}
            </div>
            <div class="product-content">
                <h3 class="product-title">${p.name}</h3>
                <div class="product-price">
                    <span class="price-current">${formatMoney(realPrice)}</span>
                    ${p.sale > 0 ? `<span class="price-old">${formatMoney(p.price)}</span>` : ''}
                </div>
                <button class="product-btn btn-cart">Xem chi tiết</button>
            </div>
        </div>
        `;
    }).join('');
    container.innerHTML = html;
};
// 5. Logic Lọc và Sắp xếp
const handleFilterAndSort = () => {
    // A. Lọc theo danh mục (Checkbox)
    const checkedCats = Array.from(document.querySelectorAll('.cat-filter:checked'))
        .map((input) => parseInt(input.value));
    // B. Lọc theo giá (Radio)
    const priceRange = document.querySelector('input[name="price"]:checked')?.value || 'all';
    // C. Lấy kiểu sắp xếp
    const sortType = document.getElementById('sort-select')?.value;
    // --- XỬ LÝ ---
    let result = productsData.filter(p => {
        // 1. Check danh mục
        const matchCat = checkedCats.length === 0 || checkedCats.includes(p.categoryId);
        // 2. Check giá
        let matchPrice = true;
        const realPrice = getRealPrice(p);
        if (priceRange !== 'all') {
            const [min, max] = priceRange.split('-').map(Number);
            matchPrice = realPrice >= min && realPrice <= max;
        }
        return matchCat && matchPrice;
    });
    // 3. Sắp xếp
    if (sortType === 'price-asc') {
        result.sort((a, b) => getRealPrice(a) - getRealPrice(b));
    }
    else if (sortType === 'price-desc') {
        result.sort((a, b) => getRealPrice(b) - getRealPrice(a));
    }
    // Update state hiển thị và render
    displayedProducts = result;
    renderProducts(displayedProducts);
};
// 6. Chức năng chuyển trang (giống main.js)
// Gán vào window để HTML gọi được
window.goToDetail = (id) => {
    const product = productsData.find(p => p.id === id);
    if (product) {
        sessionStorage.setItem('selectedProduct', JSON.stringify({
            id: id,
            products: productsData
        }));
        window.location.href = 'detail.html';
    }
};
// 7. Khởi tạo (Fetch Data)
const initPage = async () => {
    try {
        const res = await fetch('http://localhost:3000/products');
        const data = await res.json();
        productsData = data;
        displayedProducts = data;
        renderProducts(productsData);
        // Gắn sự kiện cho nút Lọc
        document.getElementById('btn-apply-filter')?.addEventListener('click', handleFilterAndSort);
        // Gắn sự kiện cho Sort
        document.getElementById('sort-select')?.addEventListener('change', handleFilterAndSort);
    }
    catch (error) {
        console.error("Lỗi tải dữ liệu:", error);
    }
};
// Chạy
initPage();
