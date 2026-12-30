# FarmX API — GrowerLink (Packages 1B & 1C · NestJS Modular Monolith)

Backend chính của hệ thống **GrowerLink (FarmX Packages 1B & 1C)** — Đề tài hợp tác Capstone FIS – FPTU.

## Phạm vi chính thức
- **Core 1A Plumbing:** Org tree (Company → Region), Master Data (Crops/Varieties, Inputs, Price lists), Users/Roles/Geographic Data Scopes, OTP Login, SMS/App Notifications, Audit Logs.
- **Package 1B (Grower & Spatial Plot Register):** Hồ sơ nông hộ pháp lý + Thẻ QR (`ISO/IEC 18004`, không PII), Chống trùng tiếng Việt có/không dấu (`unaccent` + `pg_trgm`) & duyệt ngoại lệ, Bản đồ thửa đất PostGIS (`ST_IsValid`, `ST_Intersection`, kiểm tra chồng lấn theo dung sai & duyệt ngoại lệ), **Mapbox Vector Tiles (`ST_AsMVT`)** render **5.000 thửa < 3 giây**.
- **Package 1C (Cooperative Portal, Contracts, Advances & QR Input Custody):** Portal HTX (quản lý xã viên, nhập hộ), Hợp đồng bao tiêu theo mùa vụ & thửa đất, Chuyển nhượng/cho thuê lại giữa vụ (`contract_handovers`), Chuỗi bàn giao vật tư QR (`Kho → HTX → Nông hộ`, 3 chạm) gắn trực tiếp vào Tạm ứng (`advances`).

## Kiến trúc & Tech Stack
- **Framework:** NestJS (TypeScript · Modular Monolith)
- **Database:** PostgreSQL 16 + PostGIS + `pg_trgm` + `unaccent` (`farmx_db` · 22 bảng chuẩn tại [docker/init/01_schema.sql](./docker/init/01_schema.sql))
- **Cache / Queue:** Redis 7
- **Tài liệu phạm vi & Chuẩn định danh liên nhóm:** Xem [docs/GrowerLink_1B_1C_Scope_and_IDs.md](./docs/GrowerLink_1B_1C_Scope_and_IDs.md)
- **Quy trình Git & PR:** Xem chi tiết tại [CONTRIBUTING.md](./CONTRIBUTING.md) (`main` và `dev` đều khóa push trực tiếp).
