# FarmX API — Agent & Developer Coding Rules (`farmx-api`)

## 1. Tech Stack bắt buộc
- **Framework:** NestJS (TypeScript), kiến trúc **Modular Monolith** (mỗi gói/phân hệ là 1 module trong `src/modules/`).
- **Database:** PostgreSQL 16 + PostGIS (`farmx_db`, 42 bảng chuẩn) qua **Prisma**. Với query không gian (`ST_Intersects`, `ST_DWithin`), dùng `prisma.$queryRaw`.
- **Cache / Queue:** Redis 7 (OTP, Refresh Token, cache danh mục `MDM`, `Idempotency-Key`, BullMQ jobs).
- **KHÔNG** tự ý cài thêm ORM/thư viện ngoài stack (không cài TypeORM, Sequelize, Mongoose...) nếu chưa được Khánh/Trung duyệt.

## 2. Bảo mật & Phân quyền (Bắt buộc trên mọi Endpoint)
- Mọi endpoint (trừ `/auth/login`, `/auth/otp`, `/public/trace/:code`) **bắt buộc** gắn `@UseGuards(JwtAuthGuard, PermissionsGuard)`.
- Mọi truy vấn dữ liệu nghiệp vụ **bắt buộc** áp dụng bộ lọc phạm vi dữ liệu **ABAC (`S1–S8`)** từ `req.user.scope` (`tenant_id`, `factory_id`, `station_id`, `area_id`, `coop_id`, `grower_id`).
- Vai trò `R6_CTV`: bắt buộc mask (che) CCCD, SĐT đầy đủ và thông tin công nợ/tài chính trước khi trả response.
- Mọi thao tác ghi quan trọng phải ghi `audit_logs` và kiểm tra Business Rules (`BR-01`–`BR-22`).

## 3. Quy ước API & Code
- Mọi DTO request phải dùng `class-validator` + `@ApiProperty()` để Swagger (`/api/docs`) luôn đồng bộ cho FE/Mobile.
- Không hardcode URL, mật khẩu, hoặc API key; đọc qua `ConfigService` (`.env`).
- Trước khi mở PR vào `dev`, bắt buộc chạy `npm run build` pass 100%.
