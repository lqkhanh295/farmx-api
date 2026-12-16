# FarmX API (Backend · .NET Modular Monolith)

Backend chính của hệ thống **FarmX – Quản lý vùng trồng liên kết** (26 phân hệ · 224 FR).

## Kiến trúc & Tech Stack
- **Framework:** ASP.NET Core Web API (.NET)
- **Database:** PostgreSQL 16 + PostGIS (armx_db · 42 bảng tại prisma/schema.sql)
- **Cấu trúc module:** src/modules/ chia đúng 11 gói (pkg-1a → pkg-3c, pkg-e-sap-mock).
- **Quy trình Git & PR:** Xem chi tiết tại [CONTRIBUTING.md](./CONTRIBUTING.md) (main và dev đều khóa push trực tiếp).
