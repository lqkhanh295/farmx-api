# FarmX API — Agent & Developer Coding Rules (`farmx-api`)

## 1. Tech Stack bắt buộc
- **Framework:** NestJS (TypeScript), kiến trúc **Modular Monolith** (mỗi gói/phân hệ là 1 module trong `src/modules/`).
- **Database:** PostgreSQL 16 + PostGIS + `pg_trgm` + `unaccent` (`farmx_db`, 22 bảng chuẩn GrowerLink Packages 1B & 1C tại `docker/init/01_schema.sql`) qua **Prisma**. Với query không gian (`ST_Intersects`, `ST_AsMVT`, `ST_Area`) và fuzzy match (`similarity`), dùng `prisma.$queryRaw`.
- **Cache / Queue:** Redis 7 (OTP, Refresh Token, cache danh mục `MDM`, `Idempotency-Key`, BullMQ jobs).
- **KHÔNG** tự ý cài thêm ORM/thư viện ngoài stack (không cài TypeORM, Sequelize, Mongoose...) nếu chưa được Khánh/Trung duyệt.

## 2. Bảo mật & Phân quyền (Bắt buộc trên mọi Endpoint)
- Mọi endpoint (trừ `/auth/login`, `/auth/otp`, `/public/trace/:code`) **bắt buộc** gắn `@UseGuards(JwtAuthGuard, PermissionsGuard)`.
- Mọi truy vấn dữ liệu nghiệp vụ **bắt buộc** áp dụng bộ lọc phạm vi dữ liệu **ABAC (`S1–S8`)** từ `req.user.scope` (`tenant_id`, `factory_id`, `station_id`, `area_id`, `coop_id`, `grower_id`).
- Vai trò `R6_CTV`: bắt buộc mask (che) CCCD, SĐT đầy đủ và thông tin công nợ/tài chính trước khi trả response.
- Mọi thao tác ghi quan trọng phải ghi `audit_logs` và kiểm tra Business Rules (`BR-01`–`BR-22`).

## 3. Quy ước API, Scope Guardrails & Code (Bắt buộc)
- **Khóa phạm vi GrowerLink (`1B + 1C` · 60 FR):** Đọc kỹ `docs/README.md` và `docs/architecture/*.md` trước khi code. **CẤM** tự ý code tính năng ngoài phạm vi (`1D` Nhật ký/PHI/Dự báo, `1E` Thu mua/Cân xe, `2A/2B` FarmOps, Blockchain, SAP).
- **Khóa DB Schema & Chuẩn ID liên nhóm:** **KHÔNG** tự ý sửa `docker/init/01_schema.sql` hay đổi format `grower_code`, `plot_code`, `FXG1`, `FXL1` nếu chưa có Khánh (PM/DB) duyệt.
- **1 Subtask Jira = 1 PR nhỏ (`≤ 500 dòng`):** Tuân thủ `docs/GrowerLink_Jira_Agent_Rules.md`. Chỉ làm trên các ticket có label `GrowerLink`, tuyệt đối không đụng `[ARCHIVE]`.
- Mọi DTO request phải dùng `class-validator` + `@ApiProperty()` để Swagger (`/api/docs`) luôn đồng bộ cho FE/Mobile.
- Không hardcode URL, mật khẩu, hoặc API key; đọc qua `ConfigService` (`.env`).
- Trước khi mở PR vào `dev`, bắt buộc chạy `npm run build` pass 100%, tự giải thích ngắn 3 dòng luồng chạy trong PR, và cập nhật kết quả kiểm thử thực tế vào `docs/validation.md`.

## 4. Chế độ Hỗ trợ AI (Bắt buộc — Socratic Gate & Happy-Path Only)
> **Mục tiêu:** Đảm bảo mọi thành viên đều hiểu rõ code mình viết và tự kiểm thử được edge case trước khi bảo vệ đồ án.
1. **Hỏi trước khi code (Socratic Gate):**
   - Nếu lập trình viên chỉ dán link/mã Jira (`SCRUM-xxx`) hoặc yêu cầu *"code hết API/phân hệ này"* mà chưa nêu phương án, AI **KHÔNG viết full code ngay**.
   - AI bắt buộc hỏi lại **2–3 câu ngắn** về hàm sắp viết: *Input/Output cụ thể là gì? Business Rule (`BR-xx`) hoặc phạm vi ABAC (`S1–S8`) nào áp dụng? Các trường hợp biên nào có thể xảy ra?* Chỉ viết tiếp sau khi lập trình viên trả lời.
2. **Chỉ viết Happy-Path (Mức B):**
   - Khi sinh code, AI chỉ viết **luồng xử lý cơ bản (happy-path)** gọn gàng, dễ đọc.
   - **KHÔNG** tự động thêm sẵn toàn bộ xử lý edge case, kiểm tra biên phức tạp, chống race-condition, hoặc xử lý lỗi ngoại lệ — để lập trình viên bắt buộc phải tự chạy test, tự phát hiện thiếu sót và tự bổ sung trước khi mở PR.
3. **Giải thích ngắn gọn:** Sau mỗi hàm được viết, tóm tắt 2–3 dòng luồng dữ liệu để người code nắm chắc logic trước khi commit.
