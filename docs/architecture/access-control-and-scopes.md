# Phân quyền RBAC, Geographic Scope & Bảo mật NĐ 13

[Mục lục Docs](../README.md) · [Nhật ký kiểm thử](../validation.md)

## 1. Bất biến nghiệp vụ (Invariants)
- **6 vai trò duy nhất trong GrowerLink:** `COMPANY_ADMIN`, `FIELD_OFFICER`, `COOP_MANAGER`, `CONTRACT_OFFICER`, `WAREHOUSE_KEEPER`, `GROWER`. Không tự sinh vai trò thuộc `1D`/`1E`/FarmOps.
- **Kiểm tra 2 lớp bắt buộc trên mọi endpoint** (trừ `/auth/login`, `/auth/otp/*`):
  1. `PermissionsGuard` (RBAC): kiểm tra quyền thao tác trên resource.
  2. `GeographicScopeGuard` (ABAC): tự động chèn bộ lọc `tenant_id` + phạm vi địa lý (`org_unit_ids[]` / `coop_id` / `grower_id`). Không bao giờ tin tưởng `region_id` hoặc `coop_id` do client gửi lên nếu ngoài phạm vi của token.
- **Bảo vệ dữ liệu cá nhân (NĐ 13/2023):**
  - Nông hộ bắt buộc xác nhận `consent_nd13 = true` trước khi truy cập dữ liệu lần đầu.
  - `national_id_enc` (CCCD) và `bank_account_enc` lưu bằng **AES-256**; không lưu plaintext trong DB hay log.
  - Response masking tự động che CCCD (`0660****4419`) và số tài khoản ngân hàng với các vai trò không đủ quyền xem tài chính/pháp lý.
- **Chống xóa cứng (No Hard Delete):** Mọi bảng nghiệp vụ dùng `is_deleted = FALSE`; mọi thao tác tạo/sửa/duyệt ngoại lệ/bàn giao phải ghi `audit_logs` kèm `before_data`, `after_data`, `correlation_id`.

## 2. Dữ liệu & API Contract
- **Bảng:** `tenants`, `org_units`, `roles`, `users`, `user_role_scopes`, `audit_logs`.
- **Auth:**
  - Web Console / Coop Portal: `POST /api/v1/auth/login` (bcrypt + JWT Access `15m` + Refresh Token lưu Redis; khóa 15 phút sau 5 lần sai).
  - Mobile Nông hộ: `POST /api/v1/auth/otp/request` & `POST /api/v1/auth/otp/verify` (OTP 6 số Redis TTL 5 phút, rate limit 3 lần/15 phút).
- **Mã lỗi chuẩn RFC 7807:** `401` (hết hạn/sai token), `403` (truy cập chéo vùng/HTX hoặc sai vai trò), `429` (vượt giới hạn OTP/rate limit).

## 3. Tiêu chuẩn kiểm thử
- Test ma trận truy cập chéo: `COOP_MANAGER` của HTX A gọi `GET /growers/:id` của HTX B bắt buộc trả `403`.
- Test DB raw xác nhận `national_id_enc` không chứa chuỗi số CCCD gốc.
- Test khóa tài khoản ở lần đăng nhập sai thứ 5 và ghi đủ `audit_logs`.
