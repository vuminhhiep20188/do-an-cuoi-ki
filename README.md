# 🌸 Perfume Shop — Hệ thống bán nước hoa

E-commerce + ERP mini + POS | Omnichannel

## Tech Stack
| Layer | Tech |
|-------|------|
| Backend | NestJS · MongoDB · Redis · Elasticsearch |
| Frontend | React 18 · Vite · Ant Design · Tailwind CSS |
| Auth | JWT (Access 15m + Refresh 7d, HttpOnly Cookie) |
| Queue | BullMQ · Redis |
| Search | Elasticsearch 8 |
| Realtime | Socket.io (WebSocket) |

## Cấu trúc dự án
```
do-an-cuoi-ki/
├── backend/          NestJS API (:3000)
├── frontend/         React Vite (:5173)
├── docker-compose.dev.yml
└── bangthietke.txt
```

## Cách chạy

### 1. Khởi động services
```bash
docker compose -f docker-compose.dev.yml up -d
```

### 2. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run dev         # http://localhost:3000
# API docs:         http://localhost:3000/api/docs
```

### 3. Seed dữ liệu mẫu
```bash
cd backend
npm run seed
```

### 4. Frontend
```bash
cd frontend
npm install
npm run dev         # http://localhost:5173
```

## Tài khoản test
| Role | Email | Password |
|------|-------|----------|
| Admin | admin@perfumeshop.vn | Admin@123456 |
| Manager | manager@perfumeshop.vn | Manager@123 |
| Staff Sales | sales@perfumeshop.vn | Sales@123 |
| Staff Warehouse | warehouse@perfumeshop.vn | Warehouse@123 |
| Accountant | accountant@perfumeshop.vn | Account@123 |
| Customer | customer@gmail.com | Customer@123 |

## URLs
- 🏪 **Storefront**: http://localhost:5173
- 🔧 **Admin Panel**: http://localhost:5173/admin
- 📚 **Swagger API**: http://localhost:3000/api/docs

## Phase 1 (MVP) — Đã hoàn thiện
- [x] Đăng ký / Đăng nhập / JWT / RBAC
- [x] Quản lý sản phẩm (CRUD, filter, search)
- [x] Danh mục đa cấp
- [x] Giỏ hàng
- [x] Đặt hàng + theo dõi trạng thái
- [x] Thanh toán COD / CK / VNPay
- [x] Quản lý tồn kho realtime
- [x] Dashboard quản trị
- [x] Seed data 10 sản phẩm + 6 tài khoản test

## Phase 2 & 3 — Đang phát triển
- POS tại quầy
- Loyalty / Điểm tích lũy
- Đánh giá sản phẩm
- Báo cáo tài chính
- Elasticsearch full-text search
- WebSocket notifications
