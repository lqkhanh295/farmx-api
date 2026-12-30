# GROWERLINK (PACKAGES 1B & 1C) — MASTER TRACEABILITY MATRIX (JIRA ↔ FIGMA ↔ DB)

- **Jira Board:** [SCRUM Backlog (Filter: `GrowerLink`)](https://lqkhanh292005-1797240271216.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog)
- **Figma Prototype:** [FarmX / GrowerLink UI Prototype](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x)
- **Database Schema:** `farmx-api/docker/init/01_schema.sql` (22 bảng PostgreSQL 16 + PostGIS + `pg_trgm` + `unaccent`)
- **Tổng hợp kiểm tra:** **5 Epics (`SCRUM-1700`–`1704`) · 8 Sprints (`ID 43`–`50`) · 60 Tasks (`SCRUM-1705`–`1764`) · 185 Subtasks · 22 Bảng DB**

---

## 1. Tóm tắt Kết quả Rà soát Chéo

| Hạng mục | Chỉ tiêu | Hiện trạng | Ghi chú |
| :--- | :---: | :---: | :--- |
| **Jira Epics (`WP1`–`WP5`)** | 5 | **5/5 ✅** | 11 Epic cũ (`SCRUM-5`..`15`) đã gắn `[ARCHIVE]` |
| **Jira Sprints (`GL Sprint 1`–`8`)** | 8 | **8/8 ✅** | Cân đều **8-8-8-8-8-8-8-4** (= 60 tasks) |
| **Jira Subtasks nhỏ** | ~180+ | **185/185 ✅** | Tách theo đầu việc kỹ thuật thực tế (0.5–1 ngày) |
| **Figma Web & Coop Portal (`Page 01`)** | 100% Web FR | **28/28 màn ✅** | Đã thêm `W-07`, `W-09`, `W-11`, `H-03`, `W-12`; ẩn toàn bộ `1D`/`1E`/`1B-03` |
| **Figma Mobile React Native (`Page 02`)** | 100% Mobile FR | **13 màn sẵn có ⚠️** | `M-03` & `M-09` dùng tạm (chỉnh nhẹ tiêu đề thành *3 chạm QR* & *Delta Sync CBVT* khi hết giới hạn Figma Starter MCP) |
| **Database PostGIS Schema** | 22 bảng | **22/22 ✅** | Đã push `farmx-api` nhánh `feat/growerlink-1b-1c-schema` (`npm run build` PASS) |

---

## 2. Bảng Đối chiếu 60 FR (Jira Key ↔ Sprint ↔ Figma Node Link ↔ DB Table)

### GL Sprint 1 (W1–2 · `ID 43`) — Core 1A, Auth & Fixed IDs (8 Tasks)

| Jira Key | Mã FR | Epic | Mô tả ngắn | Figma Screen (Direct Link) | Bảng DB |
| :--- | :--- | :-: | :--- | :--- | :--- |
| [SCRUM-1705](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1705) | `GL-1A-01` | WP1 | Chuẩn định danh liên nhóm (`grower_code`, `plot_code`, `lot_qr`) | *(Spec / Non-UI)* | `growers`, `plots`, `input_lots` |
| [SCRUM-1707](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1707) | `GL-1A-02` | WP1 | Cây tổ chức (`Company -> Region -> Area`) | [1A-02 · Tổ chức](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=5-104) | `org_units` |
| [SCRUM-1711](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1711) | `GL-1A-06` | WP1 | Cấu hình tham số ngưỡng Overlap 2% & Fuzzy 0.80 | [1A-04 · Tham số](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-36) | `tenants` |
| [SCRUM-1713](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1713) | `GL-1A-09` | WP1 | Nhật ký kiểm toán bất biến (Audit Log) | [1A-05 · Audit Log](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-70) | `audit_logs` |
| [SCRUM-1715](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1715) | `GL-1A-11` | WP2 | Quản lý người dùng & Đăng nhập Web (JWT) | [1A-03 · Đăng nhập](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-2) | `users` |
| [SCRUM-1716](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1716) | `GL-1A-12` | WP2 | Đăng nhập Mobile SĐT + OTP + Consent NĐ13 | [M-01 · OTP & NĐ13](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-1705) | `users` |
| [SCRUM-1718](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1718) | `GL-1A-13` | WP2 | Phân quyền RBAC (6 vai trò) & Geographic Scope | [1A-01 · RBAC & Scope](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=5-4) | `roles`, `user_role_scopes` |
| [SCRUM-1753](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1753) | `GL-MOB-01` | WP5 | Khung App React Native (Expo) tối ưu RAM 2GB | [03 · Mobile Home](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=3-210) | *(Mobile Shell)* |

### GL Sprint 2 (W3–4 · `ID 44`) — Master Data, Legal Profile & Vi Dedup (8 Tasks)

| Jira Key | Mã FR | Epic | Mô tả ngắn | Figma Screen (Direct Link) | Bảng DB |
| :--- | :--- | :-: | :--- | :--- | :--- |
| [SCRUM-1706](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1706) | `GL-1A-03` | WP1 | Danh mục cây trồng & giống (Chanh leo/Thanh long/Dứa) | [1A-02 · Master Data](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=5-104) | `crops_and_varieties` |
| [SCRUM-1708](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1708) | `GL-1A-04` | WP1 | Danh mục vật tư đầu vào (Giống & Phân bón) | [1A-02 · Master Data](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=5-104) | `input_catalog` |
| [SCRUM-1709](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1709) | `GL-1A-05` | WP1 | Bảng giá thu mua theo vùng & mùa vụ | [HTX-03 · Bảng giá](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-478) | `price_lists` |
| [SCRUM-1710](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1710) | `GL-1A-07` | WP1 | Đính kèm CCCD/Giấy tờ đất & ảnh GPS | [1B-02 · Hồ sơ Pháp lý](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-138) | `attachments` |
| [SCRUM-1717](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1717) | `GL-1A-14` | WP2 | Mã hóa AES-256 & che dữ liệu nhạy cảm (Masking) | [02 · Hồ sơ 360°](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=3-107) | `growers` |
| [SCRUM-1719](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1719) | `GL-1B-01` | WP2 | Đăng ký hồ sơ nông hộ pháp lý | [1B-02 · Đăng ký Nông hộ](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-138) | `growers` |
| [SCRUM-1720](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1720) | `GL-1B-02` | WP2 | Chống trùng CCCD hash & Fuzzy Tiếng Việt (`pg_trgm`) | [W-07 · Duyệt Trùng (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=17-2) | `growers` |
| [SCRUM-1756](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1756) | `GL-MOB-02` | WP5 | Mobile Auth: OTP Nông hộ & Login CBVT | [M-01 · Mobile Login](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-1705) | `users` |

### GL Sprint 3 (W5–6 · `ID 45`) — Spatial PostGIS, Overlap & Vector Tiles MVT (8 Tasks)

| Jira Key | Mã FR | Epic | Mô tả ngắn | Figma Screen (Direct Link) | Bảng DB |
| :--- | :--- | :-: | :--- | :--- | :--- |
| [SCRUM-1721](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1721) | `GL-1B-03` | WP2 | Luồng duyệt ngoại lệ trùng nông hộ | [W-07 · Duyệt Trùng (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=17-2) | `duplicate_exceptions` |
| [SCRUM-1722](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1722) | `GL-1B-04` | WP2 | Sinh thẻ QR định danh nông hộ (không PII) | [M-08 · Thẻ QR Nông hộ](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1142) | `growers` |
| [SCRUM-1723](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1723) | `GL-1B-05` | WP2 | Hồ sơ 360° nông hộ & trạng thái (không xóa cứng) | [02 · Hồ sơ 360°](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=3-107) | `growers` |
| [SCRUM-1729](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1729) | `GL-1B-07` | WP3 | Quản lý hồ sơ thửa đất & giấy tờ đất | [1B-01 · Thửa đất GIS](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=5-204) | `plots` |
| [SCRUM-1730](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1730) | `GL-1B-08` | WP3 | Vẽ & chỉnh sửa Polygon trên Web (MapLibre) | [1B-04 · Vẽ Polygon GIS](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-206) | `plots` |
| [SCRUM-1732](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1732) | `GL-1B-09` | WP3 | PostGIS Validation (`ST_IsValid` & diện tích) | [1B-04 · Vẽ Polygon GIS](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-206) | `plots` |
| [SCRUM-1731](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1731) | `GL-1B-10` | WP3 | Phát hiện chồng lấn `ST_Intersection` theo dung sai 2% | [W-09 · Chồng lấn (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=17-94) | `plots` |
| [SCRUM-1734](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1734) | `GL-1B-12` | WP3 | API PostGIS Vector Tiles MVT (`ST_AsMVT`) | [W-09 · MVT Preview](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=17-94) | `plots`, `get_plots_mvt()` |

### GL Sprint 4 (W7–8 · `ID 46`) — Coop Portal, Visits & Spatial UI (8 Tasks)

| Jira Key | Mã FR | Epic | Mô tả ngắn | Figma Screen (Direct Link) | Bảng DB |
| :--- | :--- | :-: | :--- | :--- | :--- |
| [SCRUM-1733](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1733) | `GL-1B-11` | WP3 | Luồng duyệt ngoại lệ chồng lấn thửa đất | [W-09 · Duyệt Chồng lấn (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=17-94) | `plot_overlap_exceptions` |
| [SCRUM-1735](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1735) | `GL-1B-13` | WP3 | Bản đồ Web render 5.000 thửa đất <= 3 giây | [1B-01 · Bản đồ Vùng trồng](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=5-204) | `plots` |
| [SCRUM-1736](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1736) | `GL-1B-14` | WP3 | Xử lý tọa độ GPS Walking từ Mobile | [C-03 · Đo GPS Walking](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1331) | `plots` |
| [SCRUM-1737](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1737) | `GL-1B-15` | WP3 | Cảnh báo sai lệch diện tích khai báo vs đo thực tế | [1B-01 · Thửa đất GIS](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=5-204) | `plots` |
| [SCRUM-1724](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1724) | `GL-1B-06` | WP2 | Ghi nhận lượt viếng thăm & kiểm chứng thực địa | [M-05 · Kiểm chứng Thực địa](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-1804) | `field_visits` |
| [SCRUM-1725](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1725) | `GL-1C-01` | WP2 | Quản lý danh mục Hợp tác xã theo vùng | [1C-01 · Quản lý HTX](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-2) | `cooperatives` |
| [SCRUM-1726](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1726) | `GL-1C-02` | WP2 | Portal HTX: Quản lý xã viên & thửa đất thành viên | [HTX-02 · Xã viên HTX](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-444) | `cooperatives`, `growers` |
| [SCRUM-1727](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1727) | `GL-1C-03` | WP2 | Portal HTX: Nhập hộ xã viên không smartphone | [H-03 · Nhập hộ HTX (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=22-2) | `growers`, `custody_handovers` |

### GL Sprint 5 (W9–10 · `ID 47`) — Seasonal Contracts & Mentor Handovers (8 Tasks)

| Jira Key | Mã FR | Epic | Mô tả ngắn | Figma Screen (Direct Link) | Bảng DB |
| :--- | :--- | :-: | :--- | :--- | :--- |
| [SCRUM-1712](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1712) | `GL-1A-08` | WP1 | Thông báo SMS & App Notification | [1A-06 · Thông báo](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-104) | `notifications` |
| [SCRUM-1728](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1728) | `GL-1C-04` | WP2 | Dashboard Vùng trồng & Portal HTX | [01 · Dashboard](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=3-2) / [HTX-01](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-410) | *(Aggregate)* |
| [SCRUM-1739](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1739) | `GL-1C-05` | WP4 | Tạo hợp đồng bao tiêu theo mùa vụ & thửa đất | [1C-02](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-89) / [1C-05](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-240) | `contracts` |
| [SCRUM-1740](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1740) | `GL-1C-06` | WP4 | Phê duyệt hợp đồng & chống trùng thửa/vụ | [1C-05 · Lập Hợp đồng](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-240) | `contracts` |
| [SCRUM-1741](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1741) | `GL-1C-07` | WP4 | Theo dõi sản lượng cam kết & hạn mức tạm ứng | [1C-02 · Hợp đồng](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-89) | `contracts`, `advances` |
| [SCRUM-1742](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1742) | `GL-1C-08` | WP4 | **[Mentor]** Chuyển nhượng / cho thuê lại giữa vụ | [W-11 · Chuyển nhượng (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=17-166) | `contract_handovers` |
| [SCRUM-1744](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1744) | `GL-1C-09` | WP4 | **[Mentor]** Duyệt bàn giao & đóng băng/chuyển công nợ | [W-11 · Chuyển nhượng (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=17-166) | `contract_handovers`, `advances` |
| [SCRUM-1754](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1754) | `GL-MOB-03` | WP5 | Mobile CBVT: Đăng ký nông hộ & ảnh Offline | [C-08 · CBVT Đăng ký](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1436) | `growers`, `attachments` |

### GL Sprint 6 (W11–12 · `ID 48`) — QR Input Custody 3-Hop & Advances (8 Tasks)

| Jira Key | Mã FR | Epic | Mô tả ngắn | Figma Screen (Direct Link) | Bảng DB |
| :--- | :--- | :-: | :--- | :--- | :--- |
| [SCRUM-1743](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1743) | `GL-1C-10` | WP4 | Kho phát hành lô vật tư QR (`input_lots`) | [1C-03](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-180) / [W-12 (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=22-47) | `input_lots` |
| [SCRUM-1745](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1745) | `GL-1C-11` | WP4 | In nhãn PDF tem QR lô vật tư | [W-12 · Chuỗi QR (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=22-47) | `input_lots` |
| [SCRUM-1746](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1746) | `GL-1C-12` | WP4 | Chặng 1: Kho → HTX xác nhận QR | [HTX-04 · Check-in QR](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-512) | `custody_handovers` |
| [SCRUM-1747](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1747) | `GL-1C-13` | WP4 | Portal HTX: Phân bổ lô vật tư cho xã viên | [HTX-05 · Cấp phát QR](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-546) | `custody_handovers` |
| [SCRUM-1748](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1748) | `GL-1C-14` | WP4 | Chặng 2: HTX → Nông hộ xác nhận QR | [1C-04](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-271) / [M-03](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-1756) | `custody_handovers` |
| [SCRUM-1750](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1750) | `GL-1C-15` | WP4 | Tự sinh khoản Tạm ứng `INPUT_CREDIT` khi QR confirmed | [W-12 · Chuỗi QR (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=22-47) | `advances` |
| [SCRUM-1749](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1749) | `GL-1C-16` | WP4 | Phê duyệt tạm ứng tiền mặt (`CASH`) theo hạn mức | [1C-06 · Giải ngân Tạm ứng](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-274) | `advances` |
| [SCRUM-1755](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1755) | `GL-MOB-04` | WP5 | Mobile CBVT: Đi bộ GPS Walking Offline | [C-03 · GPS Walking](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1331) | `plots` |

### GL Sprint 7 (W13 · `ID 49`) — Mobile 3-Tap, Delta Sync & Custody Reports (8 Tasks)

| Jira Key | Mã FR | Epic | Mô tả ngắn | Figma Screen (Direct Link) | Bảng DB |
| :--- | :--- | :-: | :--- | :--- | :--- |
| [SCRUM-1751](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1751) | `GL-1C-17` | WP4 | Chain of Custody Timeline 3 chặng theo lô QR | [W-12 · Chuỗi QR (MỚI)](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=22-47) | `input_lots`, `custody_handovers` |
| [SCRUM-1752](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1752) | `GL-1C-18` | WP4 | Báo cáo dư nợ tạm ứng bàn giao cho gói 1E | [W-12 · Export 1E](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=22-47) | `advances`, `contracts` |
| [SCRUM-1738](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1738) | `GL-1B-16` | WP3 | Xuất dữ liệu bản đồ GeoJSON/CSV | [1B-01 · Bản đồ](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=5-204) | `plots` |
| [SCRUM-1757](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1757) | `GL-MOB-05` | WP5 | Mobile CBVT: Ghi nhận Field Visits Offline | [M-05 · Check-in GPS](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-1804) | `field_visits` |
| [SCRUM-1758](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1758) | `GL-MOB-06` | WP5 | Delta Sync Offline → Online & Conflict (`Idempotency-Key`) | [M-09 · Đồng bộ Offline](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1163) *(chỉnh nhẹ tiêu đề cho CBVT)* | `growers`, `plots`, `field_visits` |
| [SCRUM-1759](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1759) | `GL-MOB-07` | WP5 | Mobile Nông hộ: Xem hợp đồng, thẻ QR & dư nợ | [M-10](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1184) / [M-11](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1205) / [M-08](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1142) | `contracts`, `advances` |
| [SCRUM-1760](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1760) | `GL-MOB-08` | WP5 | Mobile Nông hộ: Quét QR nhận vật tư **≤ 3 chạm (RAM 2GB)** | [M-03 · Quét QR](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=6-1756) *(tối giản thành 3 chạm)* | `custody_handovers` |
| [SCRUM-1761](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1761) | `GL-MOB-09` | WP5 | Mobile Thông báo & lịch sử nhận vật tư | [M-12 · Thông báo](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x?node-id=8-1226) | `notifications`, `custody_handovers` |

### GL Sprint 8 (W14–15 · `ID 50`) — Sample Dataset, 4 NFR Benchmark & Defense (4 Tasks)

| Jira Key | Mã FR | Epic | Mô tả ngắn | Figma Screen | Bảng DB |
| :--- | :--- | :-: | :--- | :--- | :--- |
| [SCRUM-1762](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1762) | `GL-QA-01` | WP5 | Script sinh Sample Dataset (1 vùng, 5 HTX, 2.000 hộ, 5.000 thửa) | *(Seed Script)* | Toàn bộ 22 bảng |
| [SCRUM-1763](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1763) | `GL-QA-02` | WP5 | Benchmark & Test Report 4 NFR (MVT < 3s, Dedup, Offline, 3 chạm) | *(QA Report)* | Toàn bộ 22 bảng |
| [SCRUM-1764](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1764) | `GL-QA-03` | WP5 | CI/CD, Full Regression Test & Video Demo bảo vệ | *(CI / Video)* | — |
| [SCRUM-1714](https://lqkhanh292005-1797240271216.atlassian.net/browse/SCRUM-1714) | `GL-1A-10` | WP1 | Bộ tài liệu SRS, SDD, DB Design, Deployment Guide & User Manual | *(Docs)* | — |
