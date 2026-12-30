# Chuỗi Bàn giao Vật tư QR 3 Chặng & Tạm ứng Hợp đồng

[Mục lục Docs](../README.md) · [Hợp đồng & Chuyển nhượng](contracts-and-handovers.md)

## 1. Bất biến nghiệp vụ (Invariants)
- **Định danh lô vật tư cố định (cho gói `1D` & `1E`):**
  - `input_lots.lot_code`: `LOT-{TYPE}-{YYMM}-{SEQ5}` (`SDL` = cây giống, `FRT` = phân bón).
  - `input_lots.qr_code`: `FXL1:{LOT_CODE}:{CHK4}` (ISO/IEC 18004, **không chứa PII**).
- **Chuỗi bàn giao có xác nhận QR (Chain of Custody):**
  - **Chặng 1 (`WAREHOUSE_TO_COOP`):** Thủ kho phát hành lô QR (`input_lots`), in nhãn PDF dán thùng/bao. Quản lý HTX quét QR xác nhận nhận hàng → `custody_handovers.status = CONFIRMED`, lô chuyển `IN_COOP_CUSTODY`.
  - **Chặng 2 (`COOP_TO_GROWER` hoặc `WAREHOUSE_TO_GROWER`):** HTX phân bổ số lượng từ lô đã nhận cho từng xã viên gắn `contract_id` (tổng phân bổ không vượt số lượng HTX đã nhận). Nông hộ quét QR xác nhận trong **≤ 3 chạm** trên app React Native (hoặc HTX xác nhận hộ có `entered_on_behalf_by` nếu nông hộ không có smartphone).
- **Liên kết nguyên tử với Tạm ứng (`advances`):**
  - Ngay trong cùng DB Transaction khi bàn giao Chặng 2 chuyển `CONFIRMED`: hệ thống tự động tạo bản ghi `advances` (`advance_type = INPUT_CREDIT`, gắn `contract_id` + `custody_handover_id`, `principal_amount = quantity * unit_price`).
  - **Chống vượt hạn mức:** Nếu tổng `advances` (vật tư + tiền mặt `CASH`) vượt `contracts.advance_limit` → chặn hoặc yêu cầu duyệt vượt hạn mức.
  - **Chống quét trùng:** Mỗi phiếu bàn giao chỉ được xác nhận `CONFIRMED` đúng **1 lần** (bảo vệ bằng `Idempotency-Key` + `version` optimistic locking).

## 2. Dữ liệu & API Contract
- **Bảng:** `input_catalog`, `input_lots`, `custody_handovers`, `advances`.
- **Endpoints:**
  - `POST /api/v1/input-lots` · `GET /api/v1/input-lots/:id/labels.pdf`.
  - `POST /api/v1/custody-handovers` · `POST /api/v1/custody-handovers/:id/confirm-qr` (header `Idempotency-Key`).
  - `GET /api/v1/input-lots/:lotCode/timeline` (trả đủ chuỗi 3 chặng Kho → HTX → Nông hộ → Advances).
  - `GET /api/v1/advances/reconciliation-export` (xuất đối chiếu công nợ chuẩn bị cho gói `1E`).

## 3. Tiêu chuẩn kiểm thử
- Test phân bổ vượt `qty_remaining` của lô → trả `422`.
- Test quét xác nhận 2 lần đồng thời trên cùng `custody_handover_id` → chỉ sinh đúng **1** bản ghi `advances`.
- Test truy vết ngược từ 1 dòng `advances` về đúng `lot_code`, thủ kho xuất và tọa độ GPS lúc bàn giao.
