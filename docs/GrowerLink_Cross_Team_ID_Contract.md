# HỢP ĐỒNG ĐỊNH DANH LIÊN NHÓM GROWERLINK (`1B/1C` ↔ `1D/1E`)

- **Jira Reference:** `SCRUM-1705` (`GL-1A-01`), `SCRUM-1765`, `SCRUM-1766`, `SCRUM-1767`, `SCRUM-1768`, `SCRUM-1830`
- **Code Reference:** `src/common/identifiers/identifier.constants.ts`, `src/common/identifiers/identifier-generator.service.ts`
- **Chuẩn QR:** ISO/IEC 18004 (ECC Level M, tuyệt đối **không chứa PII** theo NĐ 13/2023/NĐ-CP)

---

## 1. Quy chuẩn Mã định danh & Biểu thức chính quy (Regex)

| Thực thể | Cột DB (`01_schema.sql`) | Format | Regex chuẩn | Ví dụ |
| :--- | :--- | :--- | :--- | :--- |
| **Nông hộ** | `growers.grower_code` | `GRW-{PROV}-{SEQ6}` | `^GRW-[A-Z0-9]{2,6}-\d{6}$` | `GRW-DLK-000142` |
| **Thửa đất** | `plots.plot_code` | `PLT-{PROV}-{COOP3}-{SEQ5}` | `^PLT-[A-Z0-9]{2,6}-[A-Z0-9]{3,10}-\d{5}$` | `PLT-DLK-HTX01-00421` |
| **Lô vật tư** | `input_lots.lot_code` | `LOT-{TYPE}-{YYMM}-{SEQ5}` | `^LOT-(SDL\|FRT)-\d{4}-\d{5}$` | `LOT-SDL-2601-00089` |
| **QR Nông hộ** | `growers.qr_code` | `FXG1:{UUID_NO_DASH}` | `^FXG1:[a-f0-9]{32}$` | `FXG1:9f1c2e3a4b5d4e6f8a9b0c1d2e3f4a5b` |
| **QR Lô vật tư** | `input_lots.qr_code` | `FXL1:{LOT_CODE}:{CHK4}` | `^FXL1:(LOT-(?:SDL\|FRT)-\d{4}-\d{5}):([0-9A-F]{4})$` | `FXL1:LOT-SDL-2601-00089:7A3F` |

---

## 2. Quy tắc An toàn Đồng thời & Checksum

1. **Chống trùng khi ghi đồng thời (Concurrency-safe):** `IdentifierGeneratorService` sử dụng transaction PostgreSQL kết hợp `pg_advisory_xact_lock(hashtext(tenantId || ':' || prefix))` trước khi lấy `MAX(seq) + 1`, đảm bảo không sinh trùng mã ngay cả khi nhiều CBVT sync offline cùng lúc.
2. **Thuật toán `CHK4` cho `FXL1`:** `CRC-16/CCITT-FALSE` (init `0xFFFF`, polynomial `0x1021`), xuất 4 ký tự hex viết hoa (`0000`–`FFFF`) trên chuỗi `LOT_CODE`. Cho phép Mobile/Web/1D/1E kiểm tra tính toàn vẹn QR offline trước khi gửi server.
3. **Bất biến không PII:** Mọi QR sinh ra đi qua `isPiiFreeQrPayload()`; cấm nhúng CCCD, số điện thoại, họ tên hoặc địa chỉ nông hộ vào chuỗi QR.

---

## 3. Biên bản Ký chốt Liên nhóm (Pending Sign-off)

| Đại diện | Vai trò / Gói | Trạng thái | Ngày ký |
| :--- | :--- | :---: | :---: |
| Lê Quốc Khánh | PM / BA — GrowerLink (`1B` & `1C`) | Draft Ready | — |
| Đại diện nhóm `1D` | Farm Monitoring / Diary | Chờ xác nhận | — |
| Đại diện nhóm `1E` | Purchasing / Weighbridge | Chờ xác nhận | — |
| Mentor FIS | FPT Information System | Chờ phê duyệt | — |
