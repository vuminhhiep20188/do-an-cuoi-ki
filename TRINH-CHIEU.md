# NỘI DUNG TRÌNH CHIẾU ĐỒ ÁN CUỐI KỲ
## Hệ thống Thương mại điện tử — Perfume Shop

> **Dự án:** Hệ thống bán nước hoa Omnichannel (E-commerce + ERP mini + POS)
> **Stack:** NestJS · MongoDB · Redis · Elasticsearch · React 18 · VNPay

---

# CHƯƠNG 1 — TỔNG QUAN VỀ TMĐT VÀ MẠNG XÃ HỘI

## Slide 1.1 — Thương mại điện tử là gì?

**Định nghĩa:**
- TMĐT (E-commerce) là hoạt động mua bán hàng hóa/dịch vụ thông qua mạng Internet và các phương tiện điện tử
- Bao gồm: giao dịch tài chính, trao đổi thông tin, quảng cáo, marketing trực tuyến

**4 loại hình cơ bản:**
| Mô hình | Mô tả |
|---------|-------|
| B2C | Doanh nghiệp → Người tiêu dùng |
| B2B | Doanh nghiệp → Doanh nghiệp |
| C2C | Người tiêu dùng → Người tiêu dùng |
| G2C | Chính phủ → Người dân |

---

## Slide 1.2 — Lợi ích của TMĐT

**Với doanh nghiệp:**
- Mở rộng thị trường không giới hạn địa lý
- Giảm chi phí vận hành (mặt bằng, nhân sự)
- Hoạt động 24/7 không gián đoạn
- Thu thập dữ liệu khách hàng dễ dàng

**Với khách hàng:**
- Mua sắm mọi lúc mọi nơi
- So sánh giá cả minh bạch
- Nhiều phương thức thanh toán
- Giao hàng tận nơi

---

## Slide 1.3 — Dự án Perfume Shop áp dụng TMĐT như thế nào?

**Mô hình kinh doanh:** B2C + Omnichannel

```
Khách hàng online ──► Website (React) ──► API (NestJS) ──► MongoDB
Khách hàng tại quầy ──► POS system ──► API (NestJS) ──► MongoDB
                                              │
                                         Redis (cache)
                                         Elasticsearch (search)
```

**Ứng dụng thực tế trong dự án:**
- Storefront: `http://localhost:5173` — khách hàng mua sắm trực tuyến
- Admin Panel: `http://localhost:5173/admin` — quản lý doanh nghiệp
- API Docs: `http://localhost:3000/api/docs` — tích hợp đa kênh

---

## Slide 1.4 — TMĐT và Mạng xã hội

**Xu hướng Social Commerce:**
- MXH trở thành kênh bán hàng trực tiếp (Facebook Shop, TikTok Shop, Instagram)
- Influencer marketing → tác động đến quyết định mua hàng
- User-generated content (UGC) → đánh giá, review sản phẩm

**Trong dự án (Phase 2):**
- Module đánh giá sản phẩm (Review & Rating)
- Chia sẻ sản phẩm lên MXH
- Loyalty program — điểm tích lũy khuyến khích quay lại

---

# CHƯƠNG 2 — CƠ SỞ HẠ TẦNG KỸ THUẬT CỦA TMĐT

## Slide 2.1 — Các thành phần hạ tầng TMĐT

```
┌─────────────────────────────────────────────────┐
│              HẠ TẦNG TMĐT                       │
├──────────────┬──────────────┬───────────────────┤
│   Internet   │   Web Server │   Cơ sở dữ liệu   │
│   Protocol   │   & API      │   & Lưu trữ       │
├──────────────┼──────────────┼───────────────────┤
│  HTTP/HTTPS  │   NestJS     │   MongoDB          │
│  TCP/IP      │   REST API   │   Redis (cache)   │
│  DNS         │   WebSocket  │   Elasticsearch   │
└──────────────┴──────────────┴───────────────────┘
```

---

## Slide 2.2 — Bảo mật trong TMĐT

**Các lớp bảo mật dự án áp dụng:**

| Lớp | Giải pháp | Chi tiết |
|-----|-----------|---------|
| Xác thực | JWT | Access Token 15 phút + Refresh Token 7 ngày |
| Cookie | HttpOnly | Chống XSS attack |
| Phân quyền | RBAC | 6 vai trò: Admin, Manager, Sales, Warehouse, Accountant, Customer |
| Mật khẩu | bcrypt | Hash không lưu plain text |
| API | Swagger | Tài liệu hóa và kiểm soát endpoint |

---

## Slide 2.3 — Kiến trúc hệ thống Perfume Shop

```
                    ┌─────────────────┐
                    │   Client/Browser │
                    │  React 18 + Vite │
                    └────────┬────────┘
                             │ HTTPS / REST API
                    ┌────────▼────────┐
                    │   NestJS Server  │
                    │   Port :3000    │
                    └──┬──────────┬──┘
              ┌────────┘          └────────┐
    ┌─────────▼────────┐      ┌────────────▼──────┐
    │    MongoDB        │      │      Redis         │
    │  Port :27017      │      │   Port :6379       │
    │  Dữ liệu chính   │      │  Cache + Queue     │
    └──────────────────┘      └───────────────────┘
                    ┌────────────────────┐
                    │   Elasticsearch    │
                    │   Port :9200       │
                    │   Full-text Search │
                    └────────────────────┘
```

---

## Slide 2.4 — Docker và Containerization

**Triển khai bằng Docker Compose:**
```yaml
services:
  mongodb:  port 27017  # Cơ sở dữ liệu chính
  redis:    port 6379   # Cache & Message Queue
  elasticsearch: port 9200  # Tìm kiếm nâng cao
```

**Lợi ích:**
- Môi trường nhất quán (dev = staging = production)
- Dễ dàng scale từng service độc lập
- Khởi chạy 1 lệnh: `docker compose up -d`

---

# CHƯƠNG 3 — WEB VÀ CƠ SỞ DỮ LIỆU

## Slide 3.1 — Kiến trúc Web hiện đại

**Từ Web tĩnh → Web động → SPA (Single Page Application):**

```
Web 1.0: HTML tĩnh
   ↓
Web 2.0: PHP/JSP render server-side
   ↓
Web 3.0: SPA + REST API (kiến trúc tách biệt Frontend/Backend)
   ↓
Dự án: React SPA + NestJS REST API ✓
```

**Lợi ích kiến trúc SPA:**
- Trải nghiệm người dùng mượt mà (không reload trang)
- Frontend và Backend phát triển độc lập
- API có thể phục vụ nhiều client (Web, Mobile, POS)

---

## Slide 3.2 — RESTful API

**25 modules trong dự án:**

| Nhóm | Modules |
|------|---------|
| **Người dùng** | auth, users |
| **Sản phẩm** | products, categories, brands |
| **Bán hàng** | cart, orders, payments |
| **Kho** | inventory |
| **Quản trị** | dashboard, reports |
| **Nâng cao** | search, notifications, reviews, loyalty |

**Ví dụ API Products:**
```
GET    /api/products          → Danh sách sản phẩm (có filter, search)
GET    /api/products/:id      → Chi tiết sản phẩm
POST   /api/products          → Tạo sản phẩm mới (Admin)
PATCH  /api/products/:id      → Cập nhật (Admin)
DELETE /api/products/:id      → Xóa (Admin)
```

---

## Slide 3.3 — Cơ sở dữ liệu MongoDB

**Tại sao chọn MongoDB (NoSQL)?**

| Tiêu chí | SQL (MySQL) | NoSQL (MongoDB) |
|----------|-------------|-----------------|
| Schema | Cố định | Linh hoạt |
| Quan hệ | JOIN phức tạp | Embed document |
| Scale | Vertical | Horizontal |
| Phù hợp | Dữ liệu có cấu trúc | Sản phẩm đa dạng thuộc tính |

**Sản phẩm nước hoa cần lưu nhiều thuộc tính khác nhau:**
```json
{
  "name": "Chanel No.5",
  "price": 2500000,
  "category": "Nước hoa nữ",
  "attributes": {
    "volume": "100ml",
    "concentration": "EDP",
    "fragrance_notes": ["Rose", "Ylang-ylang", "Sandalwood"],
    "longevity": "8-10 giờ"
  }
}
```

---

## Slide 3.4 — Redis Cache & Elasticsearch

**Redis — Bộ nhớ đệm:**
- Cache danh sách sản phẩm hot → giảm tải MongoDB
- Lưu session / Refresh Token
- Message Queue (BullMQ) → xử lý email, notification bất đồng bộ

**Elasticsearch — Tìm kiếm nâng cao:**
- Full-text search: tìm "Chanel" → ra tất cả sản phẩm Chanel
- Tìm kiếm mờ (fuzzy): gõ sai chính tả vẫn ra kết quả
- Filter nhanh theo: giá, thương hiệu, dung tích, mùi hương

---

# CHƯƠNG 4 — MÔ HÌNH B2C VÀ B2B

## Slide 4.1 — Mô hình B2C (Business to Consumer)

**Định nghĩa:** Doanh nghiệp bán hàng trực tiếp đến người tiêu dùng cuối

**Đặc điểm B2C:**
- Số lượng khách hàng lớn, giá trị đơn hàng nhỏ
- Quyết định mua hàng cảm tính, nhanh
- Tập trung vào UX/UI, trải nghiệm mua sắm
- Marketing đại chúng

**Perfume Shop — Kênh B2C:**
```
Khách hàng truy cập → Browse sản phẩm → Thêm vào giỏ →
Checkout → Chọn thanh toán → Xác nhận đơn hàng → Nhận hàng
```

---

## Slide 4.2 — Storefront B2C của dự án

**Luồng mua hàng (Customer Journey):**

```
[Trang chủ]
    │
    ├── [Danh mục] → Nước hoa nam / nữ / unisex
    │
    ├── [Tìm kiếm] → Elasticsearch full-text
    │
    ├── [Chi tiết SP] → Ảnh, mô tả, thành phần, đánh giá
    │
    ├── [Giỏ hàng] → Thêm/xóa, cập nhật số lượng
    │
    └── [Checkout] → Địa chỉ giao hàng → Thanh toán → Xác nhận
```

**Theo dõi đơn hàng:** Pending → Confirmed → Shipping → Delivered

---

## Slide 4.3 — Mô hình B2B (Business to Business)

**Định nghĩa:** Giao dịch giữa doanh nghiệp với doanh nghiệp

**Đặc điểm B2B:**
- Số lượng ít, giá trị đơn hàng lớn
- Quyết định mua lý trí, quy trình phê duyệt nhiều bước
- Hợp đồng, báo giá, chiết khấu theo volume
- Quan hệ dài hạn

**Perfume Shop — Yếu tố B2B (Admin Panel):**
| Tính năng | Mô tả |
|-----------|-------|
| Quản lý nhà cung cấp | Nhập hàng từ đại lý |
| Quản lý kho | Nhập/xuất, kiểm kê |
| Báo cáo doanh thu | Dashboard cho manager |
| RBAC | Phân quyền theo bộ phận |

---

## Slide 4.4 — So sánh B2C vs B2B trong dự án

```
┌─────────────────────┬────────────────────┬──────────────────────┐
│ Tiêu chí            │ B2C (Storefront)   │ B2B (Admin Panel)    │
├─────────────────────┼────────────────────┼──────────────────────┤
│ Người dùng          │ Customer           │ Admin/Manager/Staff  │
│ Giao diện           │ Đẹp, cảm xúc       │ Chức năng, hiệu quả  │
│ Luồng chính         │ Mua → Thanh toán   │ Nhập hàng → Duyệt    │
│ Dữ liệu hiển thị    │ Sản phẩm, giá      │ Doanh thu, tồn kho   │
│ URL                 │ :5173/             │ :5173/admin          │
└─────────────────────┴────────────────────┴──────────────────────┘
```

---

## Slide 4.5 — RBAC — Phân quyền 6 vai trò

```
Admin ──────────────────► Toàn quyền
Manager ────────────────► Xem báo cáo, duyệt đơn
Sales Staff ────────────► Quản lý đơn hàng, POS
Warehouse Staff ────────► Quản lý kho, nhập hàng
Accountant ─────────────► Báo cáo tài chính
Customer ───────────────► Mua hàng, xem đơn của mình
```

---

# CHƯƠNG 5 — TMĐT TRÊN MẠNG XÃ HỘI

## Slide 5.1 — Social Commerce là gì?

**Định nghĩa:** Sử dụng MXH như một kênh thương mại trực tiếp

**Các hình thức:**
- **F-commerce:** Facebook Shop, Facebook Marketplace
- **s-commerce:** Instagram Shopping, TikTok Shop
- **Live-streaming commerce:** bán hàng qua livestream
- **Social login:** đăng nhập bằng tài khoản MXH
- **Social proof:** lượt thích, chia sẻ, bình luận ảnh hưởng mua hàng

---

## Slide 5.2 — Tại sao MXH quan trọng với ngành nước hoa?

**Đặc thù ngành nước hoa:**
- Sản phẩm cảm xúc — không trải nghiệm trực tiếp được qua màn hình
- Phụ thuộc nhiều vào review, recommendation
- Hình ảnh và video mùi hương rất quan trọng
- Influencer/KOL có tác động lớn

**Số liệu (minh họa):**
- 73% người dùng MXH bị ảnh hưởng bởi review khi mua nước hoa
- TikTok #perfume có hàng tỷ lượt xem
- Instagram là kênh số 1 để nước hoa cao cấp tiếp cận khách hàng

---

## Slide 5.3 — Dự án tích hợp yếu tố Social

**Phase 1 (Hoàn thiện):**
- Review & Rating module (stub) — sẵn sàng triển khai
- Social login structure trong auth module

**Phase 2 (Đang phát triển):**
```
┌─────────────────────────────────────────┐
│          SOCIAL FEATURES                │
├─────────────────────────────────────────┤
│ ⭐ Đánh giá sản phẩm (1-5 sao)         │
│ 💬 Bình luận, hỏi đáp                  │
│ 📸 Upload ảnh review của khách          │
│ 🔗 Chia sẻ sản phẩm lên Facebook/Zalo  │
│ 🎁 Loyalty — tích điểm, referral       │
│ 🔔 WebSocket notification realtime     │
└─────────────────────────────────────────┘
```

---

## Slide 5.4 — Marketing trên MXH cho Perfume Shop

**Chiến lược nội dung:**
| Kênh | Nội dung |
|------|---------|
| TikTok | Video review mùi hương, unboxing |
| Instagram | Ảnh sản phẩm aesthetic, story |
| Facebook | Bài viết giới thiệu, livestream |
| Zalo | Chăm sóc khách hàng cũ |

**Tích hợp kỹ thuật:**
- Open Graph tags → preview đẹp khi share link sản phẩm
- Pixel tracking → remarketing khách hàng
- Affiliate links → đo lường hiệu quả từng influencer

---

# CHƯƠNG 6 — THANH TOÁN ĐIỆN TỬ

## Slide 6.1 — Tổng quan thanh toán điện tử

**Định nghĩa:** Thanh toán thông qua phương tiện điện tử, không dùng tiền mặt

**Các hình thức:**
| Loại | Ví dụ |
|------|-------|
| Chuyển khoản ngân hàng | Internet Banking |
| Ví điện tử | VNPay, MoMo, ZaloPay |
| Thẻ tín dụng/ghi nợ | Visa, Mastercard |
| Tiền mặt khi nhận hàng | COD |
| QR Code | VietQR |
| BNPL | Trả góp 0% |

---

## Slide 6.2 — Hệ thống thanh toán trong dự án

**3 phương thức được tích hợp:**

```
┌────────────────────────────────────────────┐
│          PAYMENT MODULE                    │
├────────────┬───────────────┬───────────────┤
│    COD     │      CK       │    VNPay      │
│ (Tiền mặt  │ (Chuyển       │ (Cổng thanh   │
│  khi nhận) │  khoản ngân   │  toán quốc    │
│            │  hàng)        │  gia VN)      │
└────────────┴───────────────┴───────────────┘
```

**File:** `backend/src/modules/payments/`

---

## Slide 6.3 — VNPay Integration

**VNPay là gì?**
- Cổng thanh toán điện tử phổ biến nhất Việt Nam
- Kết nối với hầu hết ngân hàng nội địa
- Hỗ trợ: ATM, thẻ quốc tế, QR Code, Ví VNPay

**Luồng thanh toán VNPay:**
```
Khách chọn VNPay
    │
    ▼
Backend tạo URL thanh toán có chữ ký (HMAC-SHA512)
    │
    ▼
Redirect sang cổng VNPay
    │
    ▼
Khách nhập OTP / xác thực ngân hàng
    │
    ▼
VNPay gọi callback URL về backend (IPN)
    │
    ▼
Backend verify chữ ký → cập nhật trạng thái đơn hàng
    │
    ▼
Redirect khách về trang kết quả
```

---

## Slide 6.4 — Bảo mật thanh toán

**Các cơ chế bảo mật dự án áp dụng:**

| Cơ chế | Mô tả |
|--------|-------|
| HMAC-SHA512 | Ký số URL thanh toán VNPay, chống giả mạo |
| HTTPS | Mã hóa toàn bộ dữ liệu truyền tải |
| IPN Verification | Xác thực callback từ VNPay trước khi xử lý |
| JWT Authorization | Chỉ user đã đăng nhập mới thanh toán được |
| Idempotency | Tránh trừ tiền 2 lần khi callback bị gọi lại |

**Không lưu thông tin thẻ** — tuân thủ PCI-DSS

---

## Slide 6.5 — Quản lý đơn hàng & Thanh toán

**Trạng thái đơn hàng:**
```
PENDING ──► CONFIRMED ──► PROCESSING ──► SHIPPED ──► DELIVERED
    │                                                      │
    └──────────────────── CANCELLED ◄───────────────────────┘
```

**Trạng thái thanh toán:**
```
PENDING ──► PAID ──► REFUNDED
    │
    └──► FAILED
```

**Dashboard theo dõi realtime:**
- Doanh thu theo ngày/tháng/năm
- Tỷ lệ thanh toán thành công/thất bại
- Phương thức thanh toán phổ biến nhất

---

# TỔNG KẾT — ÁP DỤNG LÝ THUYẾT VÀO THỰC TẾ

## Slide KL.1 — Bảng liên kết Lý thuyết ↔ Thực tiễn

| Chương | Lý thuyết | Áp dụng trong dự án |
|--------|-----------|---------------------|
| Chap 1 | Tổng quan TMĐT | Hệ thống B2C Perfume Shop |
| Chap 2 | Hạ tầng kỹ thuật | NestJS + MongoDB + Redis + Docker |
| Chap 3 | Web & CSDL | React SPA + REST API + MongoDB |
| Chap 4 | Mô hình B2C/B2B | Storefront + Admin Panel + RBAC |
| Chap 5 | TMĐT trên MXH | Review, Rating, Loyalty, Sharing |
| Chap 6 | Thanh toán điện tử | COD + CK + VNPay + HMAC bảo mật |

---

## Slide KL.2 — Demo thực tế

**Thứ tự demo đề xuất:**

1. **Trang chủ Storefront** — `http://localhost:5173`
   - Hiển thị sản phẩm, danh mục, tìm kiếm

2. **Luồng mua hàng** — Đăng nhập → Giỏ hàng → Checkout → VNPay

3. **Admin Panel** — `http://localhost:5173/admin`
   - Dashboard doanh thu, quản lý sản phẩm, đơn hàng

4. **Swagger API** — `http://localhost:3000/api/docs`
   - Tài liệu API đầy đủ, test trực tiếp

5. **Phân quyền RBAC** — Demo 6 tài khoản khác nhau

---

## Slide KL.3 — Thông tin kỹ thuật

**Cách khởi chạy dự án:**
```bash
# 1. Khởi động database services
docker compose -f docker-compose.dev.yml up -d

# 2. Chạy Backend API
cd backend && npm run dev    # → http://localhost:3000

# 3. Seed dữ liệu mẫu
cd backend && npm run seed

# 4. Chạy Frontend
cd frontend && npm run dev   # → http://localhost:5173
```

**Tài khoản demo:**
| Vai trò | Email | Mật khẩu |
|---------|-------|---------|
| Admin | admin@perfumeshop.vn | Admin@123456 |
| Manager | manager@perfumeshop.vn | Manager@123 |
| Customer | customer@gmail.com | Customer@123 |

---

## Slide KL.4 — Kết luận & Hướng phát triển

**Đã hoàn thiện (Phase 1):**
- ✅ Hệ thống TMĐT B2C đầy đủ luồng mua hàng
- ✅ Tích hợp thanh toán VNPay + COD + Chuyển khoản
- ✅ Phân quyền RBAC 6 vai trò
- ✅ Quản lý kho realtime
- ✅ Dashboard quản trị

**Hướng phát triển (Phase 2 & 3):**
- 🔄 POS tại quầy (Omnichannel hoàn chỉnh)
- 🔄 Loyalty & Điểm tích lũy (Social Commerce)
- 🔄 Elasticsearch full-text search
- 🔄 WebSocket notification realtime
- 🔄 Báo cáo tài chính nâng cao
- 🔄 Mobile App (React Native)

---

*Cảm ơn thầy/cô và các bạn đã lắng nghe!*
