// =============================================================================
// 1. ĐỊNH NGHĨA INTERFACE & BIẾN TOÀN CỤC
// =============================================================================

interface Product {
    id: number;
    name: string;
    price: number;
    sale: number;
    stock: number;
    image: string;
    categoryId: number;
}

interface User {
    id?: number;
    name: string;
    email: string;
    password?: string;
    role: 'user' | 'admin';
    joinedDate?: string;
}

const API_URL = 'http://localhost:3000';
let allProducts: Product[] = [];       // Chứa toàn bộ sản phẩm tải từ server
let displayedProducts: Product[] = []; // Chứa danh sách đang hiển thị (sau khi lọc)

// =============================================================================
// 2. CÁC HÀM TIỆN ÍCH (UTILS)
// =============================================================================

const formatMoney = (amount: number): string => {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(amount);
};

const calculateSale = (price: number, sale: number): number => {
    return sale > 0 ? price * (100 - sale) / 100 : price;
};

/**
 * Hàm gọi API tự động làm mới Token khi hết hạn (Refresh Token)
 * Dùng cho các chức năng cần đăng nhập như: Giỏ hàng, Đổi MK, Admin...
 */
const fetchWithAuth = async (url: string, options: any = {}) => {
    let token = localStorage.getItem('accessToken');
    
    if (!options.headers) options.headers = {};
    if (token) options.headers['Authorization'] = `Bearer ${token}`;
    
    // Quan trọng: Luôn gửi Cookie (chứa Refresh Token) đi
    options.credentials = 'include'; 

    try {
        let response = await fetch(url, options);

        // Nếu server trả về 403 (Token hết hạn), tự động xin cấp lại
        if (response.status === 403) {
            console.log("🔄 Token hết hạn. Đang tự động lấy lại...");
            const refreshRes = await fetch(`${API_URL}/refresh`, {
                method: 'POST',
                credentials: 'include' 
            });

            if (refreshRes.ok) {
                const data = await refreshRes.json();
                localStorage.setItem('accessToken', data.accessToken); // Lưu vé mới
                
                // Gọi lại API cũ với vé mới
                options.headers['Authorization'] = `Bearer ${data.accessToken}`;
                response = await fetch(url, options);
            } else {
                // Nếu refresh cũng lỗi -> Hết cứu -> Đăng xuất
                (window as any).handleLogout();
            }
        }
        return response;
    } catch (err) {
        console.error("Lỗi mạng:", err);
        throw err;
    }
};

// Public hàm này ra Window để admin.js (nếu có) dùng chung
(window as any).fetchWithAuth = fetchWithAuth;

// --- Hàm Render danh sách sản phẩm chung ---
// Dùng cho cả Trang chủ và Trang danh sách
const renderList = (list: Product[], elementId: string) => {
    const container = document.getElementById(elementId);
    if (!container) return; 

    if (list.length === 0) {
        container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: #888; padding: 20px;">Không tìm thấy sản phẩm nào.</p>`;
        return;
    }

    container.innerHTML = list.map(p => {
        const realPrice = calculateSale(p.price, p.sale);
        return `
        <div class="product-card" onclick="viewProduct(${p.id})">
            <div class="product-image">
                <img src="${p.image}" alt="${p.name}" loading="lazy" />
                ${p.sale > 0 ? `<span class="product-sale-badge">-${p.sale}%</span>` : ''}
            </div>
            <div class="product-content">
                <div class="product-category">${p.categoryId === 1 ? 'Nam' : p.categoryId === 2 ? 'Nữ' : 'Giày'}</div>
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
    
    // Cập nhật số lượng (nếu đang ở trang danh sách)
    const countEl = document.getElementById('count-product');
    if (countEl) countEl.textContent = `(${list.length})`;
};

// Hàm chuyển hướng sang trang chi tiết
(window as any).viewProduct = (id: number) => {
    // Chuyển hướng kèm ID trên URL (Query String)
    window.location.href = `detail.html?id=${id}`;
};
// Alias để tương thích code cũ nếu có gọi goToDetail
(window as any).goToDetail = (window as any).viewProduct;


// =============================================================================
// 3. MODULE AUTH (ĐĂNG NHẬP, ĐĂNG KÝ, QUÊN MK)
// =============================================================================

const checkUserStatus = (): void => {
    const user = localStorage.getItem('currentUser');
    if (user) {
        window.location.href = 'profile.html';
    } else {
        window.location.href = 'auth.html';
    }
};
(window as any).checkUserStatus = checkUserStatus;

(window as any).handleLogout = async () => {
    if (confirm("Bạn có chắc muốn đăng xuất?")) {
        try {
            await fetch(`${API_URL}/logout`, { method: 'POST', credentials: 'include' });
        } catch (e) { console.log("Lỗi mạng khi logout server"); }
        
        localStorage.removeItem('currentUser');
        localStorage.removeItem('accessToken');
        window.location.href = 'auth.html';
    }
};

const initAuthPage = () => {
    // Toggle giữa form Đăng nhập và Đăng ký
    (window as any).toggleAuth = () => {
        const loginForm = document.getElementById('login-form')!;
        const regForm = document.getElementById('register-form')!;
        
        // Reset inputs
        loginForm.querySelectorAll('input').forEach(i => i.value = '');
        regForm.querySelectorAll('input').forEach(i => i.value = '');

        const isLogin = loginForm.style.display !== 'none';
        loginForm.style.display = isLogin ? 'none' : 'block';
        regForm.style.display = isLogin ? 'block' : 'none';
    };

    // --- ĐĂNG KÝ ---
    (window as any).handleRegister = async () => {
        const name = (document.getElementById('reg-name') as HTMLInputElement).value;
        const email = (document.getElementById('reg-email') as HTMLInputElement).value;
        const password = (document.getElementById('reg-pass') as HTMLInputElement).value;
        const confirmPass = (document.getElementById('reg-confirm-pass') as HTMLInputElement).value;

        if (!name || !email || !password || !confirmPass) return alert("Vui lòng nhập đầy đủ thông tin!");
        if (password !== confirmPass) return alert("Mật khẩu xác nhận không khớp!");

        try {
            const res = await fetch(`${API_URL}/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, password })
            });
            const data = await res.json();

            if (res.ok) {
                alert("Đăng ký thành công! Hãy đăng nhập ngay.");
                (window as any).toggleAuth(); 
            } else {
                alert(data.message || "Đăng ký thất bại");
            }
        } catch (error) { alert("Lỗi kết nối Server!"); }
    };

    // --- ĐĂNG NHẬP ---
    (window as any).handleLogin = async () => {
        const email = (document.getElementById('login-email') as HTMLInputElement).value;
        const password = (document.getElementById('login-pass') as HTMLInputElement).value;

        if (!email || !password) return alert("Vui lòng nhập Email và Mật khẩu!");

        try {
            const res = await fetch(`${API_URL}/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password }),
                credentials: 'include' 
            });

            const data = await res.json();

            if (res.ok) {
                localStorage.setItem('accessToken', data.accessToken);
                const userToSave = { ...data.user };
                delete userToSave.password; // Không lưu password
                localStorage.setItem('currentUser', JSON.stringify(userToSave));

                alert("Đăng nhập thành công! 🎉");

                // Điều hướng dựa trên quyền
                if (data.user.role === 'admin') {
                    window.location.href = 'admin/admin.html'; 
                } else {
                    window.location.href = 'profile.html';
                }
            } else {
                alert(data.message || "Sai tài khoản hoặc mật khẩu!");
            }
        } catch (error) {
            console.error(error);
            alert("Lỗi kết nối Server!");
        }
    };

    // --- QUÊN MẬT KHẨU ---
    (window as any).handleForgotPassword = async () => {
        const email = prompt("📧 Nhập email đăng ký của bạn:");
        if (!email) return;

        try {
            alert("⏳ Đang gửi mail, vui lòng đợi...");
            const res1 = await fetch('http://localhost:3000/forgot-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email })
            });
            const data1 = await res1.json();

            if (!res1.ok) {
                alert("❌ Lỗi: " + data1.message);
                return;
            }

            const otp = prompt(`✅ Đã gửi mã đến ${email}.\n👉 Nhập mã 6 số trong mail:`);
            if (!otp) return;

            const newPassword = prompt("🔑 Nhập mật khẩu mới:");
            if (!newPassword) return;

            const res2 = await fetch('http://localhost:3000/reset-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, otp, newPassword })
            });
            const data2 = await res2.json();

            if (res2.ok) {
                alert("🎉 Đổi mật khẩu thành công! Hãy đăng nhập lại.");
            } else {
                alert("❌ Thất bại: " + data2.message);
            }
        } catch (error) {
            alert("❌ Lỗi kết nối Server! Bạn đã bật backend chưa?");
        }
    };
    
    // Thêm nút "Quên mật khẩu" nếu chưa có
    const loginContainer = document.getElementById('login-form');
    if(loginContainer && !document.getElementById('btn-forgot')) {
        const forgotBtn = document.createElement('div');
        forgotBtn.id = 'btn-forgot';
        forgotBtn.innerHTML = `<span style="cursor:pointer; color:#aaa; font-size:13px; display:block; margin-top:10px;" onclick="handleForgotPassword()">Quên mật khẩu?</span>`;
        loginContainer.insertBefore(forgotBtn, loginContainer.querySelector('.switch-link'));
    }
};


// =============================================================================
// 4. MODULE PROFILE (THÔNG TIN CÁ NHÂN & ĐỔI MK)
// =============================================================================

const initProfilePage = () => {
    const userJson = localStorage.getItem('currentUser');
    if (!userJson) return window.location.href = 'auth.html';

    const user: User = JSON.parse(userJson);
    const setTxt = (id: string, txt: string) => { const el = document.getElementById(id); if (el) el.textContent = txt; };

    setTxt('profile-name', user.name);
    setTxt('profile-email', user.email);
    setTxt('profile-date', user.joinedDate ? new Date(user.joinedDate).toLocaleDateString('vi-VN') : 'N/A');

    // Đổi mật khẩu
    (window as any).handleChangePassword = async () => {
        const oldPassword = prompt("Nhập mật khẩu cũ:");
        if (!oldPassword) return;
        const newPassword = prompt("Nhập mật khẩu mới:");
        if (!newPassword) return;

        try {
            const res = await fetch(`${API_URL}/change-password`, {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify({ email: user.email, oldPassword, newPassword }),
                credentials: 'include'
            });
            const data = await res.json();
            if(res.ok) alert("Đổi mật khẩu thành công!");
            else alert(data.message);
        } catch (error) { alert("Lỗi kết nối!"); }
    };

    // Thêm nút đổi MK
    const profileCard = document.querySelector('.profile-card');
    if(profileCard && !document.getElementById('btn-change-pass')) {
        const changePassBtn = document.createElement('button');
        changePassBtn.id = 'btn-change-pass';
        changePassBtn.className = 'btn-primary';
        changePassBtn.style.cssText = 'margin-top: 10px; background: #f59e0b; width: 100%; padding: 10px;';
        changePassBtn.innerText = 'Đổi mật khẩu';
        changePassBtn.onclick = (window as any).handleChangePassword;
        profileCard.appendChild(changePassBtn); 
    }
};


// =============================================================================
// 5. MODULE TRANG CHỦ & TRANG DANH SÁCH (HOME & PRODUCTS)
// =============================================================================

// Hàm lọc và sắp xếp (Dùng cho trang Products)
const handleFilterAndSort = () => {
    // 1. Lọc theo danh mục
    const checkedCats = Array.from(document.querySelectorAll('.cat-filter:checked'))
        .map((input: any) => parseInt(input.value));
    
    // 2. Lọc theo giá
    const priceRange = (document.querySelector('input[name="price"]:checked') as HTMLInputElement)?.value || 'all';

    // 3. Kiểu sắp xếp
    const sortType = (document.getElementById('sort-select') as HTMLSelectElement)?.value;

    let result = allProducts.filter(p => {
        const matchCat = checkedCats.length === 0 || checkedCats.includes(p.categoryId);
        
        let matchPrice = true;
        const realPrice = calculateSale(p.price, p.sale);
        if (priceRange !== 'all') {
            const [min, max] = priceRange.split('-').map(Number);
            matchPrice = realPrice >= min && realPrice <= max;
        }
        return matchCat && matchPrice;
    });

    if (sortType === 'price-asc') result.sort((a, b) => calculateSale(a.price, a.sale) - calculateSale(b.price, b.sale));
    else if (sortType === 'price-desc') result.sort((a, b) => calculateSale(b.price, b.sale) - calculateSale(a.price, a.sale));
    else result.sort((a, b) => b.id - a.id); // Mặc định mới nhất

    displayedProducts = result;
    renderList(displayedProducts, 'all-products-grid');
};

const initProductData = async () => {
    try {
        const res = await fetch(`${API_URL}/products`);
        allProducts = await res.json();
        displayedProducts = [...allProducts];

        // --- A. Render cho TRANG CHỦ (index.html) ---
        // 1. Block Mới (4 ID lớn nhất)
        if (document.getElementById('block-new-products')) {
            const newProducts = [...allProducts].sort((a, b) => b.id - a.id).slice(0, 4);
            renderList(newProducts, 'block-new-products');
        }
        // 2. Block Hot (Có Sale > 0)
        if (document.getElementById('block-hot-products')) {
            const hotProducts = allProducts.filter(p => p.sale > 0).slice(0, 4);
            renderList(hotProducts, 'block-hot-products');
        }
        // 3. Các Block Danh mục (Nam, Nữ, Giày)
        if (document.getElementById('product-list-men')) {
            renderList(allProducts.filter(p => p.categoryId === 1).slice(0, 8), 'product-list-men');
            renderList(allProducts.filter(p => p.categoryId === 2).slice(0, 8), 'product-list-women');
            renderList(allProducts.filter(p => p.categoryId === 3).slice(0, 8), 'product-list-shoes');
        }

        // --- B. Render cho TRANG DANH SÁCH (products.html) ---
        if (document.getElementById('all-products-grid')) {
            renderList(displayedProducts, 'all-products-grid'); // Render ban đầu
            
            // Gắn sự kiện Filter & Sort
            document.getElementById('btn-apply-filter')?.addEventListener('click', handleFilterAndSort);
            document.getElementById('sort-select')?.addEventListener('change', handleFilterAndSort);
        }

    } catch (err) { console.error("Lỗi tải dữ liệu sản phẩm:", err); }
};


// =============================================================================
// 6. MODULE TRANG CHI TIẾT (DETAIL)
// =============================================================================

const initDetailPage = async () => {
    // 1. Lấy ID từ URL (Query String)
    const urlParams = new URLSearchParams(window.location.search);
    const productId = urlParams.get('id');

    if (!productId) {
        alert("Không tìm thấy ID sản phẩm!");
        window.location.href = 'index.html';
        return;
    }

    try {
        console.log(`📡 Đang tải sản phẩm ID: ${productId}...`);
        const res = await fetch(`${API_URL}/products/${productId}`);
        
        if (!res.ok) throw new Error("Sản phẩm không tồn tại");

        const product: Product = await res.json();
        
        // 2. Render Thông tin
        document.title = `${product.name} - Chi tiết`;
        const setTxt = (id: string, val: string) => { 
            const el = document.getElementById(id); 
            if (el) el.textContent = val; 
        };

        setTxt('breadcrumb-name', product.name);
        setTxt('product-name', product.name);

        const finalPrice = calculateSale(product.price, product.sale);
        setTxt('sale-price', formatMoney(finalPrice));

        const oldPriceEl = document.getElementById('original-price');
        const saleBadge = document.getElementById('sale-badge');
        const saveTextEl = document.getElementById('save-amount');

        if (product.sale > 0) {
            if (oldPriceEl) { oldPriceEl.textContent = formatMoney(product.price); oldPriceEl.style.display = 'block'; }
            if (saleBadge) { saleBadge.textContent = `-${product.sale}%`; saleBadge.style.display = 'block'; }
            if (saveTextEl) { saveTextEl.textContent = `Tiết kiệm: ${formatMoney(product.price - finalPrice)}`; saveTextEl.style.display = 'block'; }
        } else {
            if (oldPriceEl) oldPriceEl.style.display = 'none';
            if (saleBadge) saleBadge.style.display = 'none';
            if (saveTextEl) saveTextEl.style.display = 'none';
        }

        const mainImg = document.getElementById('main-img') as HTMLImageElement;
        if (mainImg) mainImg.src = product.image;

        setTxt('stock-text', `${product.stock} sản phẩm có sẵn`);
        const descEl = document.getElementById('product-desc');
        if(descEl) descEl.textContent = `Sản phẩm ${product.name} chính hãng. Chất liệu cao cấp, phù hợp với xu hướng thời trang hiện đại.`;

        // 3. Xử lý sự kiện nút bấm
        setupDetailEvents(product);

    } catch (error) {
        console.error(error);
        alert("Lỗi tải sản phẩm!");
        window.location.href = 'index.html';
    }
};

const setupDetailEvents = (product: Product) => {
    const qtyInput = document.getElementById('quantity') as HTMLInputElement;
    const btnDecrease = document.getElementById('decrease-btn');
    const btnIncrease = document.getElementById('increase-btn');
    const btnAddToCart = document.getElementById('add-cart-btn');

    if (btnDecrease && qtyInput) {
        btnDecrease.onclick = () => {
            let val = parseInt(qtyInput.value) || 1;
            if (val > 1) qtyInput.value = (val - 1).toString();
        };
    }

    if (btnIncrease && qtyInput) {
        btnIncrease.onclick = () => {
            let val = parseInt(qtyInput.value) || 1;
            if (val < product.stock) qtyInput.value = (val + 1).toString();
            else alert("Đã đạt giới hạn tồn kho!");
        };
    }

    if (btnAddToCart) {
        btnAddToCart.onclick = () => {
            const qty = parseInt(qtyInput.value) || 1;
            if (qty > product.stock) return alert("Số lượng mua vượt quá tồn kho!");
            alert(`✅ Đã thêm ${qty} x "${product.name}" vào giỏ hàng!`);
        };
    }
};


// =============================================================================
// 7. ROUTER - ĐIỀU HƯỚNG CHÍNH (CHẠY KHI LOAD TRANG)
// =============================================================================

document.addEventListener('DOMContentLoaded', () => {
    // 1. Kiểm tra xem đang ở trang nào dựa trên ID đặc trưng của trang đó

    if (document.getElementById('login-form')) {
        // -> Đang ở trang auth.html
        initAuthPage();
    } 
    else if (document.getElementById('profile-name')) {
        // -> Đang ở trang profile.html
        initProfilePage();
    } 
    else if (document.getElementById('breadcrumb-name')) {
        // -> Đang ở trang detail.html
        initDetailPage();
    }
    else if (document.getElementById('block-new-products') || document.getElementById('all-products-grid')) {
        // -> Đang ở trang index.html HOẶC products.html
        // (Cả 2 trang này đều cần tải dữ liệu sản phẩm)
        initProductData(); 
    }
});