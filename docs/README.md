# Tài liệu Kỹ thuật GrowerLink (`farmx-api`)

> **Nguồn sự thật duy nhất (Single Source of Truth)** cho phạm vi **FarmX Packages 1B & 1C** (+ Core 1A nền tảng). Mọi PR trên `farmx-api`, `farmx-web`, `farmx-mobile` bắt buộc tuân thủ các bất biến nghiệp vụ dưới đây.

## 1. Kiến trúc, Developer Handbook & Bất biến Nghiệp vụ (`docs/architecture/`)
- **[Developer Handbook: Giải thích 6 Luồng, 22 Bảng DB & Code Mẫu (NestJS + PostGIS)](GrowerLink_Developer_Handbook_Flows_DB_Code.md)** *(Đọc đầu tiên!)*
- [Phân quyền RBAC, Geographic Scope & Bảo mật NĐ 13](architecture/access-control-and-scopes.md)
- [Hồ sơ Nông hộ Pháp lý & Chống trùng Tiếng Việt (Fuzzy Dedup)](architecture/grower-deduplication.md)
- [Bản đồ Thửa đất PostGIS, Chồng lấn & Vector Tiles (MVT)](architecture/spatial-plots-and-mvt.md)
- [Hợp đồng Bao tiêu & Chuyển nhượng Giữa vụ (Mentor Hard Problem #1)](architecture/contracts-and-handovers.md)
- [Chuỗi Bàn giao Vật tư QR 3 Chặng & Tạm ứng Hợp đồng](architecture/qr-input-custody-and-advances.md)
- [Đồng bộ Offline Delta Sync & Khóa Chống trùng (`Idempotency-Key`)](architecture/offline-delta-sync.md)

## 2. Phạm vi, Kế hoạch & Đối chiếu
- [Phạm vi GrowerLink 1B+1C & Chuẩn Định danh Liên nhóm](GrowerLink_1B_1C_Scope_and_IDs.md)
- [Sơ đồ Kiến trúc & Sequence Diagram](GrowerLink_System_Architecture.md)
- [Lộ trình 15 Tuần (8 Sprint · 60 FR)](GrowerLink_Capstone_Roadmap_15W.md)
- [Bảng Truy vết Jira ↔ Figma ↔ DB (60 FR)](GrowerLink_Traceability_Matrix_Jira_Figma.md)
- [ERD 22 Bảng (HTML)](GrowerLink_ERD_22_Tables.html) · [DBML](GrowerLink_1B_1C_Schema.dbml)

## 3. Quy trình Team, Agent & Kiểm chứng
- [Hướng dẫn Jira cho Thành viên](GrowerLink_Jira_Workflow_Member_Guide.md)
- [Quy tắc Jira cho AI Agent (`twg` CLI)](GrowerLink_Jira_Agent_Rules.md)
- [Nhật ký Kiểm thử & Benchmark NFR (`validation.md`)](validation.md)
