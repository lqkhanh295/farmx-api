# GrowerLink (FarmX Packages 1B & 1C) — Scope, Cross-Team IDs & Architecture Spec

**Chương trình:** Capstone FIS – FPTU (FPT Information System)  
**Phạm vi chính thức:** FarmX **Package 1B** (Grower & Spatial Plot Register) + **Package 1C** (Cooperative Portal, Offtake Contracts, Advances & QR Input Custody) + Core **1A** nền tảng (Org Tree, Master Data, RBAC/Geo-Scope, OTP, Notifications).  
**Cây trồng mục tiêu:** Chanh leo (*Passion fruit*), Thanh long (*Dragon fruit*), Dứa (*Pineapple*).

---

## 1. Kiến trúc & Tech Stack thống nhất

- **Backend (`farmx-api`):** NestJS (TypeScript · Modular Monolith) + PostgreSQL 16 + PostGIS (`ST_AsMVT`, `pg_trgm`, `unaccent`) + Redis 7.
- **Web Console & Cooperative Portal (`farmx-web`):** Next.js / React + TailwindCSS + **MapLibre GL JS** (render Vector Tiles MVT).
- **Mobile App (`farmx-mobile`):** **React Native (Expo)** cho Cán bộ vùng trồng (Field Officer) & Nông hộ (Grower) — **Offline-first** (Delta sync + `Idempotency-Key`, xác nhận nhận vật tư QR trong **3 chạm** trên máy RAM 2GB).
- **Nguyên tắc UX (theo mentor FIS):** Giao diện doanh nghiệp gọn gàng, rõ ràng, tốc độ cao; ưu tiên giảm thao tác cho người dùng thay vì hiệu ứng cầu kỳ.

---

## 2. Chuẩn Định danh Liên nhóm (Fixed Cross-Team Identifiers — WP1)

Các gói hạ lưu (`1D` Monitoring, `1E` Purchasing) phụ thuộc trực tiếp vào 3 định danh sau, do đó được cố định ngay từ đầu:

| Đối tượng | Trường DB | Format chuẩn | Ví dụ | Ghi chú |
| :--- | :--- | :--- | :--- | :--- |
| **Nông hộ (Grower)** | `growers.grower_code` | `GRW-{PROV}-{SEQ6}` | `GRW-DLK-000142` | Mã nghiệp vụ bất biến theo `tenant_id` |
| **Thẻ QR Nông hộ** | `growers.qr_code` | `FXG1:{UUID_NO_DASH}` | `FXG1:9f1c2e...` | Chuẩn ISO/IEC 18004, **không chứa PII** (CCCD/SĐT/Tên) |
| **Thửa đất (Plot)** | `plots.plot_code` | `PLT-{PROV}-{COOP3}-{SEQ5}` | `PLT-DLK-HTX01-00421` | Gắn polygon `SRID 4326` + diện tích đo thực tế |
| **Lô vật tư (Input Lot)** | `input_lots.lot_code` | `LOT-{TYPE}-{YYMM}-{SEQ5}` | `LOT-SDL-2601-00089` | `TYPE`: `SDL` (Giống), `FRT` (Phân bón) |
| **Tem QR Lô vật tư** | `input_lots.qr_code` | `FXL1:{LOT_CODE}:{CHK4}` | `FXL1:LOT-SDL-2601-00089:7A3F` | ISO/IEC 18004, dùng cho chuỗi bàn giao 3 chặng |

---

## 3. Phân rã 5 Gói Công việc (Work Packages · 5 Thành viên)

| WP | Vai trò | Phạm vi & Deliverables chính |
| :---: | :--- | :--- |
| **WP1** | PM / BA | Chốt phạm vi `1B + 1C` với mentor FIS, cố định chuẩn ID liên nhóm, tài liệu SRS/SDD/Test Plan/User Manual, điều phối tiến độ. |
| **WP2** | Backend Dev (Growers & Coops) | Org tree, Master Data, RBAC + Geographic Data Scope, Hồ sơ nông hộ pháp lý, **Chống trùng tiếng Việt có/không dấu (`unaccent` + `pg_trgm`) + Duyệt ngoại lệ**, Portal HTX (quản lý xã viên, nhập hộ). |
| **WP3** | GIS Developer (Spatial) | Vẽ polygon trên Web & đi bộ GPS trên Mobile, PostGIS validation (`ST_IsValid`, `ST_Area`), **Kiểm tra chồng lấn theo ngưỡng dung sai + Duyệt ngoại lệ**, **Mapbox Vector Tiles (`ST_AsMVT`)** render **5.000 thửa < 3 giây**. |
| **WP4** | Backend Dev (Contracts & Inputs) | Hợp đồng bao tiêu theo mùa vụ & thửa đất, **Chuyển nhượng/cho thuê lại hợp đồng khi nông hộ gián đoạn giữa vụ (`contract_handovers`, bài toán khó mentor)**, Cấp phát lô vật tư QR, **Chuỗi bàn giao QR (`Kho → HTX → Nông hộ`) gắn trực tiếp vào Tạm ứng (`advances`)**. |
| **WP5** | Mobile Dev / QA | App React Native (Field Officer & Grower), **Offline-first registration & delta sync không sinh trùng (`Idempotency-Key`)**, luồng **3 chạm** xác nhận QR trên máy RAM 2GB, bộ dữ liệu mẫu (**1 vùng, 5 HTX, 2.000 nông hộ** + benchmark 5.000 thửa), CI/CD & Test Report. |

---

## 4. 4 Chỉ tiêu Phi chức năng Bắt buộc (NFRs) + Bài toán khó của Mentor

1. **Functionality (Chống trùng & Chống chồng lấn):**
   - Từ chối thửa đất chồng lấn vượt ngưỡng dung sai (`overlap_tolerance_pct`, mặc định 2%) và nông hộ trùng (bao gồm biến thể có/không dấu tiếng Việt, lỗi chính tả mờ `similarity >= 0.80`), trừ khi có phê duyệt ngoại lệ lưu tại `plot_overlap_exceptions` / `duplicate_exceptions`.
2. **Reliability (Offline-first):**
   - CBVT đăng ký nông hộ, chụp giấy tờ, đi bộ GPS đo thửa đất khi không có mạng; đồng bộ delta kèm `Idempotency-Key` không tạo bản ghi trùng.
3. **Usability (3 chạm · RAM 2GB):**
   - Nông hộ đăng nhập OTP và xác nhận nhận lô vật tư bằng cách quét QR trong tối đa **3 chạm** trên thiết bị Android RAM 2GB.
4. **Efficiency (Vector Tiles MVT):**
   - Bản đồ render **5.000 thửa đất trong ≤ 3 giây** nhờ endpoint PostGIS `ST_AsMVT` (`/api/v1/spatial/tiles/{z}/{x}/{y}.mvt`).
5. **Mentor Business Rule (Không xóa cứng khi gián đoạn canh tác):**
   - Khi nông hộ gặp sự cố giữa vụ (vi phạm pháp luật, bỏ rẫy, bất khả kháng), tuyệt đối không xóa hồ sơ/hợp đồng; thực hiện quy trình `contract_handovers` (đóng băng công nợ hộ cũ, bàn giao/chuyển nhượng/cho thuê lại thửa đất và phần công nợ liên quan có phê duyệt).
