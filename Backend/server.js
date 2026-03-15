// ==============================================
// 1. KHAI BÁO THƯ VIỆN
// ==============================================
require('dotenv').config(); 
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const fs = require('fs'); 
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser'); 
const nodemailer = require('nodemailer'); 
const path = require('path'); // 👈 Thư viện xử lý đường dẫn file

const app = express();
const PORT = 3000;

// CẤU HÌNH SECRET KEY
const ACCESS_TOKEN_SECRET = process.env.ACCESS_TOKEN_SECRET || 'khoa_bi_mat_access_123';
const REFRESH_TOKEN_SECRET = process.env.REFRESH_TOKEN_SECRET || 'khoa_bi_mat_refresh_456';

// ==============================================
// 2. MIDDLEWARE & CẤU HÌNH SERVER
// ==============================================

// Cấu hình CORS: Cho phép truy cập từ chính nó (localhost:3000)
app.use(cors({
    origin: 'http://localhost:3000', 
    credentials: true
}));

app.use(bodyParser.json({ limit: '10mb' })); // Cho phép gửi ảnh to
app.use(cookieParser());

// 🔥 QUAN TRỌNG: CẤU HÌNH PHỤC VỤ FILE TĨNH (THAY THẾ LIVE SERVER) 🔥
// Dòng này bảo Server: "Hãy lấy các file trong thư mục ../Frontend để hiển thị ra web"
app.use(express.static(path.join(__dirname, '../Frontend')));


// ==============================================
// 3. KẾT NỐI DATABASE & EMAIL
// ==============================================

// Kết nối MongoDB
mongoose.connect('mongodb://127.0.0.1:27017/fashion_elite')
    .then(() => console.log('✅ Đã kết nối MongoDB thành công!'))
    .catch(err => console.error('❌ Lỗi kết nối MongoDB:', err));

// Cấu hình gửi Mail (BẠN PHẢI ĐIỀN THÔNG TIN VÀO ĐÂY)
const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: 'vinhle15890@gmail.com',  // <--- ⚠️ Thay Email của bạn
        pass: 'shrfrwjksdshjorh'         // <--- ⚠️ Thay Mật khẩu ứng dụng 16 ký tự
    }
});

// ==============================================
// 4. SCHEMAS (KHUÔN MẪU DỮ LIỆU)
// ==============================================

const productSchema = new mongoose.Schema({
    id: { type: Number, unique: true }, 
    name: String,
    price: Number,
    sale: Number,
    stock: Number,
    image: String,
    categoryId: Number
});
const Product = mongoose.model('Product', productSchema);

const categorySchema = new mongoose.Schema({
    id: { type: Number, unique: true },
    name: String
});
const Category = mongoose.model('Category', categorySchema);

const userSchema = new mongoose.Schema({
    id: Number,
    name: String,
    email: { type: String, unique: true },
    password: String,
    role: { type: String, default: 'user' },
    joinedDate: { type: Date, default: Date.now },
    resetToken: { type: String, default: null } // Mã OTP quên mật khẩu
});
const User = mongoose.model('User', userSchema);

// Hàm lấy ID tiếp theo (Tự tăng)
const getNextId = async (model) => {
    const lastItem = await model.findOne().sort({ id: -1 });
    return lastItem ? lastItem.id + 1 : 1;
};

// ==============================================
// 5. API ROUTES - AUTH (ĐĂNG NHẬP/ĐĂNG KÝ)
// ==============================================

app.post('/register', async (req, res) => {
    try {
        const { email, password, name } = req.body;
        const exists = await User.findOne({ email });
        if (exists) return res.status(400).json({ message: "Email đã tồn tại" });

        const newId = await getNextId(User);
        const newUser = new User({ id: newId, name, email, password, role: 'user' });
        await newUser.save();
        res.status(201).json(newUser);
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const user = await User.findOne({ email, password });

        if (!user) return res.status(400).json({ message: "Sai thông tin đăng nhập" });

        const accessToken = jwt.sign({ id: user.id, role: user.role }, ACCESS_TOKEN_SECRET, { expiresIn: '15m' });
        const refreshToken = jwt.sign({ id: user.id, role: user.role }, REFRESH_TOKEN_SECRET, { expiresIn: '7d' });

        res.cookie('refreshToken', refreshToken, {
            httpOnly: true,
            secure: false,
            sameSite: 'Lax',
            maxAge: 7 * 24 * 60 * 60 * 1000
        });

        res.json({ user, accessToken });
    } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/refresh', (req, res) => {
    const refreshToken = req.cookies.refreshToken;
    if (!refreshToken) return res.status(401).json({ message: "Hết hạn" });

    jwt.verify(refreshToken, REFRESH_TOKEN_SECRET, (err, user) => {
        if (err) return res.status(403).json({ message: "Token lỗi" });
        const newAccessToken = jwt.sign({ id: user.id, role: user.role }, ACCESS_TOKEN_SECRET, { expiresIn: '30m' });
        res.json({ accessToken: newAccessToken });
    });
});

app.post('/logout', (req, res) => {
    res.clearCookie('refreshToken');
    res.json({ message: "Đăng xuất thành công" });
});

app.post('/change-password', async (req, res) => {
    const { email, oldPassword, newPassword } = req.body;
    const user = await User.findOne({ email, password: oldPassword });
    if (!user) return res.status(400).json({ message: "Mật khẩu cũ sai" });
    user.password = newPassword;
    await user.save();
    res.json({ message: "Đổi mật khẩu thành công" });
});

// ==============================================
// 6. API ROUTES - QUÊN MẬT KHẨU (GỬI MAIL)
// ==============================================

app.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        const user = await User.findOne({ email });

        if (!user) return res.status(404).json({ message: "Email không tồn tại!" });

        // Tạo OTP 6 số
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        user.resetToken = otp;
        await user.save();
        
        // Gửi mail
        await transporter.sendMail({
            from: '"Shop Admin" <no-reply@shop.com>',
            to: email,
            subject: 'Mã xác nhận quên mật khẩu',
            text: `Mã OTP của bạn là: ${otp}`
        });

        res.json({ message: "Đã gửi mã xác nhận về email!" });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Lỗi gửi mail (Kiểm tra lại Pass Ứng dụng)" });
    }
});

app.post('/reset-password', async (req, res) => {
    try {
        const { email, otp, newPassword } = req.body;
        const user = await User.findOne({ email });

        if (!user) return res.status(404).json({ message: "User không tồn tại" });
        if (user.resetToken !== otp) return res.status(400).json({ message: "Mã xác nhận sai!" });

        user.password = newPassword;
        user.resetToken = null;
        await user.save();

        res.json({ message: "Đổi mật khẩu thành công!" });
    } catch (err) {
        res.status(500).json({ message: "Lỗi Server" });
    }
});

// ==============================================
// 7. API ROUTES - SẢN PHẨM (CRUD)
// ==============================================

// Lấy danh sách
app.get('/products', async (req, res) => {
    try {
        const products = await Product.find().sort({ id: -1 });
        res.json(products);
    } catch (err) { res.status(500).json({ message: "Lỗi server" }); }
});

// Lấy 1 sản phẩm
app.get('/products/:id', async (req, res) => {
    try {
        const p = await Product.findOne({ id: req.params.id });
        if(p) res.json(p);
        else res.status(404).json({ message: "Không tìm thấy" });
    } catch(err) { res.status(500).json({ error: err.message }); }
});

// Thêm sản phẩm
app.post('/products', async (req, res) => {
    try {
        const { name, price, sale, stock, categoryId, image } = req.body;
        const newId = await getNextId(Product);

        const newProduct = new Product({ id: newId, name, price, sale, stock, categoryId, image });
        await newProduct.save();
        res.json({ message: "Thêm thành công!", product: newProduct });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Lỗi lưu dữ liệu" });
    }
});

// Sửa sản phẩm
app.put('/products/:id', async (req, res) => {
    try {
        await Product.findOneAndUpdate({ id: req.params.id }, req.body);
        res.json({ message: "Cập nhật thành công!" });
    } catch (err) { res.status(500).json({ message: "Lỗi cập nhật" }); }
});

// Xóa sản phẩm
app.delete('/products/:id', async (req, res) => {
    try {
        await Product.findOneAndDelete({ id: req.params.id });
        res.json({ message: "Đã xóa!" });
    } catch (err) { res.status(500).json({ message: "Lỗi xóa" }); }
});

// API Seed Data (Nạp dữ liệu mẫu)
app.post('/seed', async (req, res) => {
    try {
        await Product.deleteMany({});
        await Category.deleteMany({});
        await User.deleteMany({});
        
        if (fs.existsSync('./db.json')) {
            const data = JSON.parse(fs.readFileSync('./db.json', 'utf8'));
            if(data.products) await Product.insertMany(data.products);
            if(data.categories) await Category.insertMany(data.categories);
            if(data.users) await User.insertMany(data.users);
            res.json({ message: "✅ Đã nạp dữ liệu thành công!" });
        } else {
            res.status(404).json({ message: "Không tìm thấy file db.json" });
        }
    } catch (error) { res.status(500).json({ error: error.message }); }
});

// ==============================================
// 8. CHẠY SERVER
// ==============================================
app.listen(PORT, () => {
    console.log(`🚀 Web Khách:  http://localhost:${PORT}`);
    console.log(`🔧 Web Admin:  http://localhost:${PORT}/admin/admin.html`);
});
// ==============================================
// 9. API QUẢN LÝ USER (Dành cho Admin)
// ==============================================

// Lấy danh sách User
app.get('/users', async (req, res) => {
    try {
        const users = await User.find().sort({ id: -1 });
        res.json(users);
    } catch (err) { res.status(500).json({ message: "Lỗi server" }); }
});

// Xóa User
app.delete('/users/:id', async (req, res) => {
    try {
        await User.findOneAndDelete({ id: req.params.id });
        res.json({ message: "Đã xóa User!" });
    } catch (err) { res.status(500).json({ message: "Lỗi xóa" }); }
});

// Sửa quyền User (Nâng lên Admin hoặc hạ xuống User)
app.put('/users/:id/role', async (req, res) => {
    try {
        const { role } = req.body; // role sẽ là 'admin' hoặc 'user'
        await User.findOneAndUpdate({ id: req.params.id }, { role });
        res.json({ message: "Đã cập nhật quyền!" });
    } catch (err) { res.status(500).json({ message: "Lỗi cập nhật" }); }
});
// ==============================================
// 10. API THỐNG KÊ DASHBOARD
// ==============================================
app.get('/stats', async (req, res) => {
    try {
        // 1. Đếm số lượng cơ bản
        const totalProducts = await Product.countDocuments();
        const totalUsers = await User.countDocuments();
        
        // 2. Đếm sản phẩm sắp hết hàng (Stock < 10)
        const lowStock = await Product.countDocuments({ stock: { $lt: 10 } });

        // 3. Đếm theo danh mục (Để vẽ biểu đồ)
        const cat1 = await Product.countDocuments({ categoryId: 1 }); // Nam
        const cat2 = await Product.countDocuments({ categoryId: 2 }); // Nữ
        const cat3 = await Product.countDocuments({ categoryId: 3 }); // Giày

        res.json({
            totalProducts,
            totalUsers,
            lowStock,
            chartData: [cat1, cat2, cat3] // Mảng dữ liệu vẽ biểu đồ
        });
    } catch (err) {
        res.status(500).json({ message: "Lỗi server thống kê" });
    }
});