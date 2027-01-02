# Nhật ký Kiểm thử & Xác minh GrowerLink (`farmx-api`)

[Mục lục Docs](README.md)

> **Quy tắc ghi chép:** Chỉ ghi kết quả đã chạy thực tế (kèm số ca đạt/trượt, môi trường chạy và phần chưa kiểm chứng). Mọi PR vào `dev` cập nhật thêm 1 mục ở đầu file này.

---

## Sprint 1 · PR 4 — Mobile OTP (Redis 5m, 3/15m) & Consent NĐ 13 (`SCRUM-1716`, `1803`, `1801`) — 02/01/2027

| Hạng mục | Kết quả | Ghi chú |
| :--- | :--- | :--- |
| **NestJS Build (`npm run build`)** | **PASS (`exit code 0`)** | `OtpService` + endpoints `/auth/otp/request`, `/auth/otp/verify`, `/auth/consent-nd13` |
| **Vitest Unit Tests (`otp.service.spec.ts`)** | **PASS (3/3)** | Kiểm tra Redis TTL 300s, rate limit 3 lần/15p (`429`), chống brute-force OTP & lưu `consent_nd13`/`consent_at` |

- **Chưa kiểm chứng:** Chưa kết nối SMS Gateway thật (dev/test trả `devOtp` khi `NODE_ENV !== 'production'`).

---

## Sprint 1 · PR 3 — Auth JWT + Lockout 5 Lần Sai & Users CRUD (`SCRUM-1715`, `1797`, `1798`, `1799`) — 02/01/2027

| Hạng mục | Kết quả | Ghi chú |
| :--- | :--- | :--- |
| **NestJS Build (`npm run build`)** | **PASS (`exit code 0`)** | `AuthModule` (login/refresh/logout/me) & `UsersModule` (list/create/update/lock/reset-password) |
| **Vitest Unit Tests (`auth-and-users.spec.ts`)** | **PASS (4/4)** | Kiểm tra bcrypt + JWT/Refresh rotation Redis, khóa 15p ở lần sai thứ 5, Users CRUD & reset password |

- **Chưa kiểm chứng:** Chưa chạy E2E trên PostgreSQL 16 + Redis 7 thật (chờ `docker compose up`).

---

## Sprint 1 · PR 2 — RBAC 6 Vai trò & Geographic Scope Guards (`SCRUM-1718`, `1804`, `1805`) — 02/01/2027

| Hạng mục | Kết quả | Ghi chú |
| :--- | :--- | :--- |
| **NestJS Build (`npm run build`)** | **PASS (`exit code 0`)** | `AuthCommonModule`, `JwtAuthGuard`, `PermissionsGuard`, `GeographicScopeGuard` |
| **Vitest Unit Tests (`rbac-and-scope.guards.spec.ts`)** | **PASS (3/3)** | Kiểm tra phân quyền 6 vai trò RBAC, CTE mở rộng vùng trồng & chặn truy cập chéo vùng/HTX (`403`) |

- **Chưa kiểm chứng:** Chưa chạy E2E matrix trên DB thật có dữ liệu `user_role_scopes` & `org_units` nhiều cấp.

---

## Baseline Phạm vi GrowerLink 1B+1C & Schema 22 Bảng — 30/12/2026

| Hạng mục | Kết quả | Ghi chú |
| :--- | :--- | :--- |
| **NestJS Build (`npm run build`)** | **PASS (`exit code 0`)** | Sau khi dọn toàn bộ file `.NET` thừa và cập nhật `package.json` |
| **Database Schema (`01_schema.sql`)** | **22 bảng + PostGIS MVT + `pg_trgm`** | Đã đồng bộ `docker/init/01_schema.sql`, `prisma/schema.sql`, `GrowerLink_1B_1C_Schema.dbml` |
| **Jira Sync (`SCRUM`)** | **5 Epic · 8 Sprint · 60 Task · 185 Subtask** | Cân đều 8-8-8-8-8-8-8-4, 0 lỗi |
| **Figma Prototype** | **Web/Coop 100% · Mobile 13 màn** | Đã thêm `W-07`, `W-09`, `W-11`, `H-03`, `W-12` |

- **Chưa kiểm chứng ở giai đoạn Baseline (sẽ đo từ Sprint 1–8):**
  - Chưa chạy `docker compose up` khởi tạo PostgreSQL 16 + PostGIS thật với `01_schema.sql` trên CI.
  - Chưa chạy benchmark MVT 5.000 thửa đất (`≤ 3s`), test Fuzzy Dedup tiếng Việt (`pg_trgm`), và test Offline Sync trên thiết bị Android RAM 2GB.
