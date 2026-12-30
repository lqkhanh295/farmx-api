# Đồng bộ Offline Delta Sync & Khóa Chống trùng (`Idempotency-Key`)

[Mục lục Docs](../README.md) · [Chống trùng Nông hộ](grower-deduplication.md) · [Bản đồ PostGIS](spatial-plots-and-mvt.md)

## 1. Bất biến nghiệp vụ (Invariants — NFR Reliability & Usability)
- **Offline-first bắt buộc cho CBVT (Field Officer):** Các thao tác ngoài vùng trồng mất sóng 4G phải lưu thành công 100% vào SQLite cục bộ trên React Native:
  1. Đăng ký hồ sơ nông hộ mới + ảnh nén (`≤ 300 KB`) giấy tờ tùy thân / sổ đỏ (`C-08`).
  2. Đi bộ GPS đo ranh giới thửa đất (`GPS Walking`, `C-03`).
  3. Ghi nhận lượt viếng thăm kiểm chứng (`field_visits`, `M-05`).
- **Chống tạo trùng tuyệt đối (`Idempotency-Key`):**
  - Mỗi bản ghi tạo offline sinh sẵn 1 UUID `idempotency_key` ở phía Mobile và gửi trong header `Idempotency-Key` khi đồng bộ.
  - Server lưu unique constraint `(tenant_id, idempotency_key)` trên các bảng `growers`, `plots`, `field_visits`, `custody_handovers`. Nếu mạng chập chờn khiến client retry nhiều lần, Server trả về kết quả bản ghi đã tạo (`200 OK`) thay vì tạo bản sao mới.
- **Xử lý xung đột minh bạch (Conflict Resolution):**
  - Nếu bản ghi offline đồng bộ lên bị Server trả `409` (Fuzzy Duplicate) hoặc `422` (Plot Overlap > 2%), bản ghi đó trên màn hình Hàng đợi Đồng bộ (`C-09`) chuyển sang trạng thái `CONFLICT` kèm thông báo rõ ràng để CBVT gửi yêu cầu duyệt ngoại lệ hoặc chỉnh lại ranh giới — **không làm tắc các bản ghi hợp lệ khác trong hàng đợi**.
- **Giới hạn thiết bị Nông hộ (`RAM 2GB · 3 chạm`):**
  - App cho Nông hộ chỉ tải dữ liệu tối thiểu (hợp đồng, dư nợ, thẻ QR); luồng xác nhận nhận vật tư QR phải hoàn thành trong **≤ 3 chạm** kể từ màn hình chính.

## 2. Dữ liệu & API Contract
- **Endpoint Delta Sync:** `POST /api/v1/sync/batch` (nhận mảng operations theo thứ tự phụ thuộc `grower -> plot -> field_visit`, trả về kết quả từng item `SYNCED | DUPLICATE_CONFLICT | OVERLAP_CONFLICT | ERROR`).
- **Header bắt buộc:** `Idempotency-Key`, `X-Correlation-ID`, `Authorization: Bearer <jwt>`.

## 3. Tiêu chuẩn kiểm thử
- Bật chế độ máy bay → tạo 2 nông hộ + 2 thửa GPS Walking → tắt/mở lại app → bật mạng → đồng bộ thành công, ngắt mạng giữa chừng rồi sync lại xác nhận **0 bản ghi trùng** trong PostgreSQL.
- Đo thực tế trên máy Android RAM 2GB: xác nhận nhận lô QR hoàn tất trong **≤ 3 chạm**, không OOM crash khi chụp ảnh.
