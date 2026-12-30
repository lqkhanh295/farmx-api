# MA TRẬN 28 MÀN HÌNH UI / FIGMA ↔ 6 VAI TRÒ (GROWERLINK · 1B & 1C)

**File Figma gốc:** [FarmX – UI Prototype v1.0](https://www.figma.com/design/tI6Fe8opEHXcc0Gptwur1x)  
**Cập nhật phạm vi:** Rút gọn từ **82 màn hình** xuống còn **28 màn hình lõi** đúng đề tài **GrowerLink (Packages 1B & 1C)**, tuân thủ nguyên tắc UX của mentor FIS (*gọn, rõ ràng, tốc độ cao, màu trắng/xanh/xám sạch sẽ*) và NFR **3 chạm trên máy RAM 2GB**.

---

## 1. 6 Vai trò chính thức trong GrowerLink

| Mã | Vai trò | Kênh sử dụng | Phạm vi dữ liệu (Geographic Scope) |
| :-: | :--- | :--- | :--- |
| **R1** | Company Administrator | Web Console | Company (Toàn công ty) |
| **R2** | Field Officer (CBVT) | Web + React Native Mobile | Assigned Region / Area (Offline-first) |
| **R3** | Cooperative Manager (HTX) | Cooperative Portal (Web) | Cooperative (HTX & xã viên của mình) |
| **R4** | Contract Officer | Web Console | Company / Region |
| **R5** | Warehouse Keeper (Thủ kho) | Web Console | Warehouse / Region |
| **R6** | Grower (Nông hộ) | React Native Mobile | Self (Chỉ hợp đồng, QR & tạm ứng của mình) |

---

## 2. Page 1 · `01 · Company Web Console` (12 màn hình Desktop `1440×900`)

| Mã màn | Tên màn hình | Vai trò | Trạng thái so với Figma cũ |
| :--- | :--- | :--- | :--- |
| `W-01` | Đăng nhập Web & Quên mật khẩu | R1–R5 | Giữ từ `1A-03` |
| `W-02` | Dashboard Tổng quan Vùng trồng & Công nợ | R1, R4 | Rút gọn từ `01` |
| `W-03` | Cây Tổ chức (Company → Region) & Tham số (Ngưỡng Overlap/Dedup) | R1 | Giữ từ `1A-01`, `1A-04` |
| `W-04` | Danh mục Cây trồng/Giống, Vật tư & Bảng giá | R1 | Giữ từ `1A-02` |
| `W-05` | Quản trị Người dùng, Vai trò (RBAC) & Geographic Scopes + Audit Log | R1 | Giữ từ `1A-01`, `1A-05` |
| `W-06` | Danh sách & Hồ sơ Pháp lý Nông hộ 360° + Thẻ QR | R1, R2, R4 | Giữ từ `02`, `1B-02` |
| `W-07` | **MỚI:** Hàng đợi Duyệt Ngoại lệ Trùng Nông hộ (Fuzzy Tiếng Việt) | R1, R4 | **Thêm mới (NFR Functionality)** |
| `W-08` | **NÂNG CẤP MVT:** Bản đồ Thửa đất Vector Tiles (5.000 thửa) + Công cụ Vẽ Polygon | R1, R2, R4 | Nâng cấp `1B-01`, `1B-04` |
| `W-09` | **MỚI:** Hàng đợi Giải quyết & Duyệt Ngoại lệ Chồng lấn Thửa đất | R1, R2, R4 | **Thêm mới (NFR Functionality)** |
| `W-10` | Quản lý Hợp đồng Bao tiêu Theo Mùa vụ & Thửa đất | R4, R1 | Giữ từ `1C-02`, `1C-05` |
| `W-11` | **MỚI (Mentor):** Chuyển nhượng / Cho thuê lại Hợp đồng & Đóng băng Công nợ giữa vụ | R4, R1 | **Thêm mới (Bài toán khó #1)** |
| `W-12` | Kho Vật tư: Phát hành Lô Giống/Phân QR, In Tem PDF & Theo dõi Chuỗi Bàn giao + Tạm ứng | R5, R4 | Nâng cấp `1C-03`, `1C-04`, `1C-06` |

---

## 3. Page 2 · `02 · Cooperative Portal` (6 màn hình Web `1440×900`)

| Mã màn | Tên màn hình | Vai trò | Trạng thái so với Figma cũ |
| :--- | :--- | :--- | :--- |
| `H-01` | Dashboard HTX (Xã viên, Diện tích đã đo, Lô vật tư, Công nợ) | R3 | Giữ từ `HTX-01` |
| `H-02` | Quản lý Xã viên & Thửa đất Thành viên | R3 | Giữ từ `HTX-02` |
| `H-03` | Đăng ký Nông hộ / Nhập liệu Thay mặt Xã viên (không có smartphone) | R3 | Nâng cấp `HTX-02` |
| `H-04` | Xem Hợp đồng Bao tiêu & Bảng giá Thu mua | R3 | Giữ từ `HTX-03` |
| `H-05` | Quét QR Nhận Lô Vật tư từ Kho Công ty (`WAREHOUSE_TO_COOP`) | R3 | Giữ từ `HTX-04` |
| `H-06` | Phân bổ Lô Vật tư cho Xã viên & Theo dõi Xác nhận QR (`COOP_TO_GROWER`) | R3 | Giữ từ `HTX-05` |

---

## 4. Page 3 · `03 · React Native Mobile App` (10 màn hình Mobile `390×844` · RAM 2GB)

| Mã màn | Tên màn hình | Vai trò | Trạng thái so với Figma cũ |
| :--- | :--- | :--- | :--- |
| `M-01` | Đăng nhập SĐT + OTP (Nông hộ) / Tài khoản (CBVT) & Consent NĐ13 | R6, R2 | Giữ từ `M-01` |
| `M-02` | **Nông hộ Home (3 chạm):** Thẻ QR, Nút Quét Nhận Vật tư nổi bật, Dư nợ Tạm ứng | R6 | Tối giản mạnh từ `03` |
| `M-03` | **Nông hộ (Chạm 2 & 3):** Camera Quét QR Lô Vật tư → Xác nhận Nhận hàng | R6 | Tối ưu **≤ 3 chạm** (`M-03`) |
| `M-04` | Nông hộ: Xem Hợp đồng Mùa vụ, Lịch sử Nhận Vật tư & Bảng Tạm ứng | R6 | Gộp `M-10`, `M-11` |
| `M-05` | Thông báo SMS/App (Duyệt hợp đồng, Cấp vật tư, Duyệt ngoại lệ) | R6, R2 | Giữ từ `M-12` |
| `M-06` | CBVT Home & Hàng đợi Đồng bộ Offline (`Pending / Synced / Conflict`) | R2 | Nâng cấp `M-09` |
| `M-07` | CBVT: Đăng ký Nông hộ & Chụp CCCD/Giấy tờ đất **Offline** | R2 | Giữ từ `C-08` |
| `M-08` | CBVT: Đi bộ GPS đo ranh giới Thửa đất (**GPS Walking Offline**) | R2 | Giữ từ `C-03` |
| `M-09` | CBVT: Lượt Viếng thăm & Kiểm chứng Khai báo Nông hộ (`field_visits`) | R2 | Giữ từ `M-05` |
| `M-10` | CBVT: Xem Cảnh báo Trùng Nông hộ / Chồng lấn Thửa đất trên Địa bàn | R2 | Rút gọn từ `C-01` |

---

## 5. Các trang/màn hình CẦN ẨN HOẶC XÓA khỏi Figma cũ (54 màn hình ngoài phạm vi)
- ❌ Toàn bộ **Page 2 cũ (`2A–3C`, `SAP E-01/E-02`)** — 22 màn hình (thuộc FarmOps, BI nâng cao, Blockchain, RPA, SAP).
- ❌ Các màn `1D-01..04` (Nhật ký canh tác, PHI, Dự báo sản lượng), `1E-01..06` (Thu mua, Cân xe, Quyết toán, Truy xuất), `HTX-06` (Thu gom nông sản), `04` (Tra cứu QR công khai Blockchain), `T-01/T-02` (Tài xế), `M-02/M-04/M-06/M-13/M-14` (Nhật ký, Thu hoạch, Chatbot AI, Gamification).
