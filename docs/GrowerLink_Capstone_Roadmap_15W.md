# KẾ HOẠCH TRIỂN KHAI ĐỒ ÁN GROWERLINK (15 TUẦN · PACKAGES 1B & 1C · 60 FR)

**Đề tài:** GrowerLink — Capstone FIS – FPTU (FarmX Packages `1B` & `1C` + Core `1A`)  
**Cây trồng:** Chanh leo, Thanh long, Dứa  
**Đội ngũ:** 5 thành viên (`WP1`–`WP5`) · **Thời gian:** 15 tuần  
**Phạm vi:** **60 FR** · **22 bảng DB** · **28 màn hình UI** (rút gọn từ 224 FR / 42 bảng / 82 màn hình cũ để làm sâu đúng trọng tâm đề bài & bài toán khó của mentor).

---

## 1. Phân công 5 Work Packages (WP1–WP5)

| WP | Vai trò | Số FR | Trách nhiệm chính |
| :---: | :--- | :---: | :--- |
| **WP1** | PM / BA | 10 FR | Chốt phạm vi `1B + 1C` với mentor FIS, cố định chuẩn ID liên nhóm (`grower_code`, `plot_code`, `lot_qr`), Org Tree & Master Data, Tài liệu SRS/SDD/Test Plan/User Manual, điều phối Sprint. |
| **WP2** | Backend Dev (Growers & Coops) | 14 FR | Auth (JWT + OTP), RBAC + Geographic Data Scope, Masking & Audit Log, Hồ sơ nông hộ pháp lý + Thẻ QR, **Chống trùng tiếng Việt có/không dấu (`unaccent` + `pg_trgm`) + Duyệt ngoại lệ**, Portal HTX (xã viên, nhập hộ). |
| **WP3** | GIS Developer (Spatial) | 10 FR | Vẽ polygon trên Web (MapLibre GL JS) & đi bộ GPS trên Mobile, PostGIS validation (`ST_IsValid`, `ST_Area`), **Kiểm tra chồng lấn theo dung sai + Duyệt ngoại lệ**, **Vector Tiles MVT (`ST_AsMVT`) render 5.000 thửa < 3 giây**. |
| **WP4** | Backend Dev (Contracts & Inputs) | 14 FR | Hợp đồng bao tiêu theo mùa vụ & thửa đất, **Chuyển nhượng/cho thuê lại hợp đồng giữa vụ (`contract_handovers` — bài toán khó mentor)**, Cấp phát lô vật tư QR (`input_lots`), **Chuỗi bàn giao QR 3 chặng (`Kho → HTX → Nông hộ`) gắn trực tiếp vào Tạm ứng (`advances`)**. |
| **WP5** | Mobile Dev / QA | 12 FR | App **React Native (Expo)** cho CBVT & Nông hộ, **Offline-first registration & Delta Sync (`Idempotency-Key`)**, luồng **3 chạm** xác nhận QR trên máy RAM 2GB, bộ dữ liệu mẫu (**1 vùng, 5 HTX, 2.000 nông hộ** + benchmark 5.000 thửa), CI/CD & Full QA. |

---

## 2. Lộ trình 15 Tuần (8 Sprint × 2 tuần, Tuần 15 Bảo vệ)

| Tuần | Sprint | Mục tiêu & Deliverables chính | Tầng phạm vi |
| :---: | :---: | :--- | :---: |
| **1–2** | **Sprint 1** | Chốt chuẩn ID liên nhóm (`grower_code`, `plot_code`, `lot_qr`), dựng DB 22 bảng PostGIS, Auth JWT + OTP, Org Tree (`Company → Region`), Master Data (Crops/Varieties, Inputs, Price lists), RBAC + Geographic Scope. | Core `1A` (MVP) |
| **3–4** | **Sprint 2** | Hồ sơ nông hộ pháp lý + đính kèm CCCD/Giấy tờ đất + Consent NĐ13 + Thẻ QR (ISO/IEC 18004, không PII), **Chống trùng tiếng Việt (`unaccent` + `pg_trgm`)** & luồng duyệt ngoại lệ (`duplicate_exceptions`). | `1B` Growers (MVP) |
| **5–6** | **Sprint 3** | **Spatial Module:** Vẽ thửa đất trên Web (MapLibre GL JS), PostGIS validation (`ST_IsValid`, `ST_Area`), kiểm tra chồng lấn theo ngưỡng dung sai + duyệt ngoại lệ (`plot_overlap_exceptions`), **PostGIS Vector Tiles (`ST_AsMVT`)**. | `1B` Spatial (MVP) |
| **7–8** | **Sprint 4** | **Cooperative Portal:** Quản lý HTX, xã viên, phân bổ thửa, nhập liệu hộ nông hộ không có smartphone; **Field Visits** kiểm chứng khai báo nông hộ; tích hợp thông báo SMS/App. | `1B + 1C` Coop (MVP) |
| **9–10** | **Sprint 5** | **Contracts & Handovers:** Hợp đồng bao tiêu theo mùa vụ & thửa đất (`committed_tons`, `advance_limit`), phê duyệt hợp đồng, **Chuyển nhượng / cho thuê lại giữa vụ (`contract_handovers`)** bảo toàn công nợ (bài toán khó mentor). | `1C` Contracts (MVP + Mentor) |
| **11–12** | **Sprint 6** | **QR Input Custody & Advances:** Kho phát hành lô giống/phân có tem QR (`input_lots`), bàn giao 3 chặng (`Kho → HTX → Nông hộ`), tự động tạo & đối chiếu `advances` gắn chặt hợp đồng; hoàn thiện **App React Native 3 chạm** trên máy RAM 2GB. | `1C` Custody (Extended) |
| **13** | **Sprint 7** | **Offline-first & Scale Test:** Hoàn thiện Offline registration + GPS walking + Delta sync (`Idempotency-Key`, conflict resolution); sinh **Sample Dataset (1 vùng, 5 HTX, 2.000 nông hộ + 5.000 thửa đất)**; đo benchmark MVT **< 3 giây**. | NFR Verification |
| **14** | **Sprint 8** | **Code Freeze & Full QA:** Đóng băng tính năng, chạy Test Plan đầy đủ 60 FR + 4 NFR, tối ưu hiệu năng trên máy RAM 2GB, fix toàn bộ bug nghiêm trọng. | QA & Hardening |
| **15** | **Defense** | Hoàn thiện bộ tài liệu (SRS, SDD, DB Design, Test Report, Deployment Guide, User Manual), quay Video Demo dự phòng, Slide & tập duyệt Q&A. | Bảo vệ |

---

## 3. Kịch bản Demo 10 Phút trước Hội đồng & Mentor FIS

1. **Bản đồ 5.000 thửa đất < 3 giây (MVT):** Mở Web Console (MapLibre GL JS) → zoom/pan mượt 5.000 thửa đất qua PostGIS Vector Tiles.
2. **Chống trùng tiếng Việt & Chống chồng lấn:** Thử đăng ký nông hộ trùng tên không dấu (`Nguyen Van An` vs `Nguyễn Văn An`) → hệ thống chặn & mở luồng duyệt ngoại lệ; vẽ thửa đất chồng lấn > 2% → chặn & duyệt ngoại lệ.
3. **Offline-first trên React Native (CBVT):** Tắt mạng điện thoại → đăng ký nông hộ + đi bộ GPS đo thửa đất → bật mạng lại → Delta Sync thành công **không tạo trùng** nhờ `Idempotency-Key`.
4. **Chuỗi bàn giao QR 3 chạm & Tạm ứng Hợp đồng:** Kho xuất lô giống có tem QR → HTX quét nhận → Nông hộ mở App (3 chạm trên máy RAM 2GB) quét QR xác nhận → Tạm ứng tự động cộng vào công nợ hợp đồng.
5. **Bài toán khó của Mentor (Gián đoạn giữa vụ):** Mô phỏng nông hộ gặp sự cố không canh tác tiếp được → tạo yêu cầu `contract_handovers` chuyển giao thửa đất cho hộ mới/HTX → công nợ cũ được đóng băng minh bạch, không xóa cứng bất kỳ dữ liệu nào.
