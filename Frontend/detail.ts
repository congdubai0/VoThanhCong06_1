// interface Product {
//     id: number;
//     name: string;
//     price: number;
//     sale: number;
//     stock: number;
//     image: string;
//     categoryId: number;
// }

// // --- 1. TIỆN ÍCH ---
// const formatCurrency = (amount: number): string => {
//     return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
// };

// const calculateSale = (price: number, sale: number): number => {
//     if (!sale || sale <= 0) return price;
//     return price * (100 - sale) / 100;
// };

// // --- 2. NHẬN DỮ LIỆU ---
// const storedData = sessionStorage.getItem('selectedProduct');
// let currentProduct: Product | null = null;

// if (storedData) {
//     const parsed = JSON.parse(storedData);
//     console.log("📦 Dữ liệu nhận được:", parsed); // Xem log này trong Console F12

//     const allProducts: Product[] = parsed.products || [];
//     const targetId = parsed.id;

//     // QUAN TRỌNG: Dùng so sánh lỏng (==) để 1 bằng "1" vẫn nhận
//     currentProduct = allProducts.find((p: Product) => p.id == targetId) || null;
// }

// // --- 3. KIỂM TRA & RENDER ---
// if (!currentProduct) {
//     console.error("❌ Lỗi: Không tìm thấy sản phẩm khớp ID");
//     // Tạm thời comment dòng chuyển trang để bạn kịp xem lỗi (nếu cần)
//     // alert("Không tìm thấy sản phẩm! Quay về trang chủ...");
//     // window.location.href = 'index.html'; 
// } else {
//     console.log("✅ Đã tìm thấy:", currentProduct.name);
//     renderProductDetail();
//     setupEvents();
// }

// // --- 4. RENDER GIAO DIỆN ---
// function renderProductDetail() {
//     if (!currentProduct) return;

//     // Tiêu đề & Breadcrumb
//     document.title = `${currentProduct.name} - Chi tiết`;
//     const breadName = document.getElementById('breadcrumb-name');
//     const prodName = document.getElementById('product-name');
//     if (breadName) breadName.textContent = currentProduct.name;
//     if (prodName) prodName.textContent = currentProduct.name;
    
//     // Giá & Sale
//     const finalPrice = calculateSale(currentProduct.price, currentProduct.sale);
//     const salePriceEl = document.getElementById('sale-price');
//     const oldPriceEl = document.getElementById('original-price');
//     const saveTextEl = document.getElementById('save-amount');
//     const saleBadge = document.getElementById('sale-badge');

//     if (salePriceEl) salePriceEl.textContent = formatCurrency(finalPrice);

//     if (currentProduct.sale > 0) {
//         if (oldPriceEl) {
//             oldPriceEl.textContent = formatCurrency(currentProduct.price);
//             oldPriceEl.style.display = 'block';
//         }
//         if (saveTextEl) {
//             saveTextEl.textContent = `Tiết kiệm: ${formatCurrency(currentProduct.price - finalPrice)}`;
//             saveTextEl.style.display = 'block';
//         }
//         if (saleBadge) {
//             saleBadge.textContent = `-${currentProduct.sale}%`;
//             saleBadge.style.display = 'block';
//         }
//     } else {
//         if (oldPriceEl) oldPriceEl.style.display = 'none';
//         if (saveTextEl) saveTextEl.style.display = 'none';
//         if (saleBadge) saleBadge.style.display = 'none';
//     }

//     // Hình ảnh
//     const mainImg = document.getElementById('main-img') as HTMLImageElement;
//     if (mainImg) mainImg.src = currentProduct.image;
    
//     // Tồn kho
//     const stockText = document.getElementById('stock-text');
//     if (stockText) stockText.textContent = `${currentProduct.stock} sản phẩm có sẵn`;
// }

// // --- 5. SỰ KIỆN ---
// function setupEvents() {
//     if (!currentProduct) return;

//     // Nút tăng giảm số lượng
//     const qtyInput = document.getElementById('quantity') as HTMLInputElement;
//     const btnDecrease = document.getElementById('decrease-btn');
//     const btnIncrease = document.getElementById('increase-btn');

//     if (btnDecrease && qtyInput) {
//         btnDecrease.addEventListener('click', () => {
//             let val = parseInt(qtyInput.value) || 1;
//             if (val > 1) qtyInput.value = (val - 1).toString();
//         });
//     }

//     if (btnIncrease && qtyInput) {
//         btnIncrease.addEventListener('click', () => {
//             let val = parseInt(qtyInput.value) || 1;
//             if (val < currentProduct!.stock) qtyInput.value = (val + 1).toString();
//             else alert("Đã đạt giới hạn tồn kho!");
//         });
//     }

//     // Nút Quay lại
//     const backBtn = document.getElementById('back-btn');
//     if (backBtn) backBtn.addEventListener('click', () => window.history.back());
    
//     // Nút Mua
//     const addBtn = document.getElementById('add-cart-btn');
//     if (addBtn) addBtn.addEventListener('click', () => alert(`Đã thêm ${currentProduct?.name} vào giỏ!`));
// }