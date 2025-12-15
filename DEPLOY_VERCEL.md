# Hướng dẫn Deploy lên Vercel

## Cách 1: Deploy qua Vercel CLI (Khuyến nghị)

### Bước 1: Cài đặt Vercel CLI
```bash
npm install -g vercel
```

### Bước 2: Đăng nhập Vercel
```bash
vercel login
```

### Bước 3: Deploy
```bash
# Deploy lần đầu (sẽ hỏi một số câu hỏi)
vercel

# Deploy production
vercel --prod
```

---

## Cách 2: Deploy qua GitHub (Dễ nhất)

### Bước 1: Đẩy code lên GitHub
```bash
# Nếu chưa có git repo
git init
git add .
git commit -m "Initial commit"

# Tạo repo trên GitHub, sau đó:
git remote add origin https://github.com/username/repo-name.git
git branch -M main
git push -u origin main
```

### Bước 2: Kết nối với Vercel
1. Truy cập [vercel.com](https://vercel.com)
2. Đăng nhập bằng GitHub
3. Click **"Add New Project"**
4. Chọn repository của bạn
5. Vercel sẽ tự động detect Vite và cấu hình:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
   - **Install Command:** `npm install`

### Bước 3: Cấu hình Environment Variables (Nếu có)
Nếu bạn dùng API keys (như GEMINI_API_KEY):
1. Vào **Settings** > **Environment Variables**
2. Thêm biến:
   - **Name:** `GEMINI_API_KEY`
   - **Value:** (giá trị API key của bạn)
   - Chọn **Production**, **Preview**, **Development**

### Bước 4: Deploy
Click **"Deploy"** và đợi build xong!

---

## Cách 3: Deploy trực tiếp từ Vercel Dashboard

1. Truy cập [vercel.com](https://vercel.com)
2. Click **"Add New Project"**
3. Chọn **"Import Git Repository"** hoặc **"Upload"**
4. Nếu upload:
   - Zip folder project
   - Upload file zip
   - Vercel sẽ tự động build

---

## Lưu ý quan trọng:

### 1. Environment Variables
Nếu có file `.env`, cần thêm vào Vercel:
- Vào **Project Settings** > **Environment Variables**
- Thêm các biến cần thiết

### 2. Build Settings
Vercel sẽ tự động detect Vite, nhưng nếu cần chỉnh:
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Install Command:** `npm install`

### 3. Firebase Configuration
Đảm bảo Firebase URL trong code đúng và không bị chặn CORS.

### 4. Custom Domain (Tùy chọn)
Sau khi deploy, bạn có thể:
- Vào **Settings** > **Domains**
- Thêm domain tùy chỉnh

---

## Troubleshooting

### Lỗi Build
- Kiểm tra `package.json` có đầy đủ dependencies
- Kiểm tra `vite.config.ts` cấu hình đúng
- Xem logs trong Vercel Dashboard

### Lỗi Runtime
- Kiểm tra Environment Variables đã được set
- Kiểm tra Firebase URL và permissions
- Xem console logs trong browser

### Lỗi 404 khi refresh
- File `vercel.json` đã có rewrite rules
- Nếu vẫn lỗi, kiểm tra routing trong React

---

## Sau khi deploy thành công:

1. Bạn sẽ nhận được URL dạng: `https://your-project.vercel.app`
2. Mỗi lần push code lên GitHub, Vercel sẽ tự động deploy lại
3. Có thể xem logs và analytics trong Vercel Dashboard

