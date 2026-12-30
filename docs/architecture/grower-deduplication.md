# Hồ sơ Nông hộ Pháp lý & Chống trùng Tiếng Việt (Fuzzy Dedup)

[Mục lục Docs](../README.md) · [Đồng bộ Offline](offline-delta-sync.md)

## 1. Bất biến nghiệp vụ (Invariants)
- **Định danh liên nhóm cố định (cho gói `1D` & `1E`):**
  - `growers.grower_code`: `GRW-{PROV}-{SEQ6}` (bất biến theo `tenant_id`).
  - `growers.qr_code`: `FXG1:{UUID_NO_DASH}` (chuẩn ISO/IEC 18004, **tuyệt đối không chứa PII**: không tên, không CCCD, không SĐT).
- **2 lớp chống trùng lặp bắt buộc trước khi kích hoạt hồ sơ (`NFR Functionality`):**
  1. **Trùng chính xác (Exact):** `national_id_hash` (SHA-256 của CCCD) là `UNIQUE (tenant_id, national_id_hash)` → luôn từ chối `409 Conflict`.
  2. **Trùng mờ tiếng Việt (Vietnamese Fuzzy Match):** Chuẩn hóa qua `normalize_vi_text(full_name)` (`unaccent` + lowercase + gộp khoảng trắng) kết hợp chỉ mục GIN `pg_trgm`. Nếu `similarity(normalized_name, $input) >= tenants.fuzzy_dedup_threshold` (mặc định `0.80`) hoặc trùng `phone` trong cùng vùng → chặn kích hoạt, trả `409 Conflict` kèm danh sách hồ sơ nghi trùng.
- **Luồng ngoại lệ (`duplicate_exceptions`):** Nếu thực tế là 2 người khác nhau trùng tên (VD: anh em cùng thôn, CCCD khác hash), CBVT gửi yêu cầu ngoại lệ kèm lý do & ảnh chứng từ; hồ sơ tạm giữ ở trạng thái `DUPLICATE_HOLD` cho tới khi `COMPANY_ADMIN` hoặc `CONTRACT_OFFICER` phê duyệt (`APPROVED` → `VERIFIED`).

## 2. Dữ liệu & API Contract
- **Bảng:** `growers`, `duplicate_exceptions`, `attachments`, `field_visits`.
- **Endpoints:**
  - `POST /api/v1/growers` (bắt buộc header `Idempotency-Key` cho mobile; trả `201`, hoặc `409` kèm `candidates[]` + `similarity_score`).
  - `POST /api/v1/growers/:id/duplicate-exceptions` (tạo yêu cầu duyệt ngoại lệ).
  - `PATCH /api/v1/duplicate-exceptions/:id/review` (`APPROVED` | `REJECTED` + `review_note`).
  - `GET /api/v1/growers/:id/qr-card` (xuất thẻ QR PDF/PNG).

## 3. Tiêu chuẩn kiểm thử
- Đăng ký `"Nguyen Van An"` khi đã có `"Nguyễn Văn An"` cùng vùng → trả `409`, `match_type = DIACRITIC_VARIANT`, `similarity >= 0.80`.
- Gửi lại cùng request với cùng `Idempotency-Key` (mô phỏng mất mạng retry) → trả lại đúng bản ghi đã tạo, **không tạo nông hộ thứ 2**.
- Quét QR `FXG1:...` kiểm tra chuỗi raw không chứa thông tin cá nhân.
