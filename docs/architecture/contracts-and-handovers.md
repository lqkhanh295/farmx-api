# Hợp đồng Bao tiêu & Chuyển nhượng Giữa vụ (Mentor Hard Problem #1)

[Mục lục Docs](../README.md) · [Chuỗi QR & Tạm ứng](qr-input-custody-and-advances.md)

## 1. Bất biến nghiệp vụ (Invariants)
- **Ràng buộc ký hợp đồng theo thửa đất & mùa vụ:**
  - Mỗi hợp đồng (`contracts`) gắn chặt 1 `grower_id`, 1 `plot_id`, 1 `season_code`, `committed_tons > 0`, `advance_limit >= 0`.
  - Tại cùng 1 thời điểm, **1 `plot_id` chỉ có tối đa 1 hợp đồng `ACTIVE` trong cùng 1 `season_code`**.
  - Thửa đất phải có `overlap_status IN ('CLEAR', 'EXCEPTION_APPROVED')`.
- **Bài toán khó #1 của Mentor FIS — Gián đoạn canh tác giữa vụ (`contract_handovers`):**
  - Khi nông hộ gặp sự cố giữa vụ (vi phạm pháp luật/tạm giữ, bỏ rẫy, bất khả kháng), **tuyệt đối KHÔNG xóa cứng** nông hộ, thửa đất, hợp đồng hay khoản tạm ứng cũ (để không mất lịch sử công sức nông hộ và vốn công ty đã bỏ ra).
  - Quy trình xử lý chuẩn trong 1 **Database Transaction nguyên tử**:
    1. Tạo yêu cầu `contract_handovers` chọn loại: `TRANSFER` (chuyển nhượng), `SUBLEASE` (cho thuê lại), `COOP_TAKEOVER` (HTX tiếp quản), hoặc `COMPANY_TAKEOVER` (công ty tiếp quản).
    2. Phân tách minh bạch tổng dư nợ `advances` hiện tại thành: `frozen_advance_amount` (đóng băng dưới tên hộ cũ để đối chiếu pháp lý/quyết toán) + `transferred_advance_amount` (chuyển sang hộ/HTX tiếp nhận).
    3. Khi `CONTRACT_OFFICER` / `COMPANY_ADMIN` phê duyệt:
       - Hợp đồng cũ đổi sang `HANDED_OVER`; các khoản `advances` đóng băng đổi sang `FROZEN_HANDOVER`.
       - Sinh hợp đồng kế tiếp (`new_contract_id`) gắn với `to_grower_id` trên cùng `plot_id`, chuyển `transferred_advance_amount` sang hợp đồng mới, cập nhật `plots.grower_id`, ghi đầy đủ `audit_logs`.
    4. **Bất biến bảo toàn công nợ:** `frozen_advance_amount + transferred_advance_amount == tổng remaining_amount cũ` (chênh lệch = `0`).

## 2. Dữ liệu & API Contract
- **Bảng:** `contracts`, `contract_handovers`, `advances`, `plots`.
- **Endpoints:**
  - `POST /api/v1/contracts` · `PATCH /api/v1/contracts/:id/approve`.
  - `POST /api/v1/contracts/:id/handovers` (khởi tạo yêu cầu bàn giao giữa vụ).
  - `PATCH /api/v1/contract-handovers/:id/approve` (thực thi transaction bàn giao & sinh hợp đồng kế tiếp).

## 3. Tiêu chuẩn kiểm thử
- Test ký trùng 2 hợp đồng `ACTIVE` trên cùng `plot_id` + `season_code` → trả `409`.
- Test luồng chuyển nhượng giữa vụ khi hộ cũ đang nợ `18.500.000 đ` (đóng băng `12.500.000 đ`, chuyển giao `6.000.000 đ`) → tổng công nợ hệ thống vẫn đúng `18.500.000 đ`, hồ sơ cũ không bị xóa.
