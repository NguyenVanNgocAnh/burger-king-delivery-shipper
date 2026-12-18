# Burger King Delivery Shipper PWA

Ứng dụng PWA dành cho tài xế giao hàng (**Shipper**) và màn hình điều phối **Admin** (`/admin/shippers`), kết nối trực tiếp với dự án Firebase hiện có **`ngocanh-7e564`** (Firebase Authentication & Cloud Firestore).

---

## 1. Biến môi trường Firebase

Ứng dụng Shipper PWA và trang Quản trị (`/admin/shippers`) chỉ cần 7 biến **Firebase Web SDK** công khai của dự án `ngocanh-7e564`. Tạo file `.env.local` từ `.env.example` (không commit file `.env.local` lên Git):

```env
VITE_FIREBASE_API_KEY="YOUR_FIREBASE_WEB_API_KEY"
VITE_FIREBASE_AUTH_DOMAIN="ngocanh-7e564.firebaseapp.com"
VITE_FIREBASE_PROJECT_ID="ngocanh-7e564"
VITE_FIREBASE_STORAGE_BUCKET="ngocanh-7e564.firebasestorage.app"
VITE_FIREBASE_MESSAGING_SENDER_ID="718031496578"
VITE_FIREBASE_APP_ID="1:718031496578:web:39f05a756a86807d281b9b"
VITE_FIREBASE_MEASUREMENT_ID="G-Z4PL987H4S"
```

### Tùy chọn: Endpoint thanh toán tin cậy phía Server (`api/checkout.ts`)
- **Không bắt buộc** cho bản xem trước (preview), chạy cục bộ, kiểm thử Emulator hay toàn bộ nghiệp vụ Shipper / Admin.
- Chỉ khi triển khai và kích hoạt `/api/checkout` trên Vercel/Server, bạn mới cấu hình thêm biến bí mật phía server (`FIREBASE_SERVICE_ACCOUNT` hoặc `FIREBASE_SERVICE_ACCOUNT_KEY`) trong **Vercel Project Settings -> Environment Variables**.
- Nếu thiếu biến server này, chỉ riêng `/api/checkout` trả về lỗi cấu hình `503 CHECKOUT_ENDPOINT_DISABLED`; toàn bộ Shipper PWA và Admin vẫn hoạt động bình thường.
- **Tuyệt đối không** đưa thông tin Service Account vào biến `VITE_*`, mã frontend, `localStorage`/`IndexedDB` hoặc log.

---

## 2. Cài đặt và chạy phát triển

Yêu cầu: **Node.js 20+** (hoặc 22+) và **Java JDK 17/21** (nếu chạy Firestore Emulator).

```bash
npm install
npm run dev
```

Kiểm tra TypeScript & build production (tạo PWA manifest và Workbox service worker trong `dist/`):

```bash
npm run lint
npm run build
```

---

## 3. Kiểm thử Firestore Security Rules (Emulator)

Tất cả kiểm thử chạy cô lập trên project ảo `demo-bk-shipper`, **không cần Service Account production** và không chạm vào dữ liệu production `ngocanh-7e564`.

Trong **Windows PowerShell**:

```powershell
npm install -g firebase-tools
$env:FIRESTORE_EMULATOR_PROJECT_ID = "demo-bk-shipper"
firebase emulators:exec --only firestore --project demo-bk-shipper "npm run test:rules"
```

Kiểm tra ESLint cho `firestore.rules`:

```bash
npx eslint firestore.rules
```

---

## 4. Triển khai lên Vercel

1. Import repository lên **Vercel** (Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`).
2. `vercel.json` đã cấu hình sẵn SPA rewrite cho mọi route bao gồm `/admin/shippers`, `/lich-su`, `/tai-khoan` và passthrough cho `/api/*`, `/sw.js`, `/manifest.webmanifest`.
3. Thêm toàn bộ 7 biến `VITE_FIREBASE_*` vào **Vercel Project Settings -> Environment Variables**.
4. Thêm domain Vercel vào **Firebase Console -> Authentication -> Settings -> Authorized domains**.

---

## 5. Bảo mật & Quy trình giao hàng

- **Bảo mật thiết bị dùng chung:** Firestore sử dụng `memoryLocalCache()` (không lưu dữ liệu PII của khách hàng xuống IndexedDB) và tự dọn cache phiên khi đăng xuất.
- **Quy trình Shipper:** Admin xác nhận đơn (`confirmed`) -> Admin điều phối (`assignedAt`) -> Shipper xác nhận nhận đơn (`acceptedAt`) -> Shipper lấy món & giao (`delivering`, `pickedUpAt`) -> Shipper xác nhận thu đủ tiền COD (`codCollectedConfirmed`) -> Hoàn thành (`completed`).
- **Xử lý sự cố giao hàng:** Shipper chỉ được gửi báo cáo sự cố (`pending_review`); Quản trị viên duyệt điều phối lại, tiếp tục giao hoặc hủy đơn.
- **Thanh toán tin cậy (`api/checkout.ts`):** Khởi tạo `firebase-admin` theo cơ chế lazy-load phía server khi sẵn sàng chuyển giao dịch checkout từ website khách hàng sang server (tương thích gói Spark).
