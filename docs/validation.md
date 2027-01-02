# Nhật ký Kiểm thử & Xác minh GrowerLink (`farmx-api`)

[Mục lục Docs](README.md)

> **Quy tắc ghi chép:** Chỉ ghi kết quả đã chạy thực tế (kèm số ca đạt/trượt, môi trường chạy và phần chưa kiểm chứng). Mọi PR vào `dev` cập nhật thêm 1 mục ở đầu file này.

---

## Sprint 1 · PR 1 — Cross-Team IDs & QR Generator (`SCRUM-1705`, `1765`, `1766`, `1767`, `1768`, `1830`) — 02/01/2027

| Hạng mục | Kết quả | Ghi chú |
| :--- | :--- | :--- |
| **NestJS Build (`npm run build`)** | **PASS (`exit code 0`)** | `IdentifiersModule` & `IdentifierGeneratorService` compile sạch trên Node 24 |
| **Vitest Unit Tests (`identifier-generator.service.spec.ts`)** | **PASS (3/3)** | Kiểm tra regex `GRW`/`PLT`/`LOT`, CRC16 `FXL1`, zero-PII `FXG1`/`FXL1`, `pg_advisory_xact_lock` |

- **Chưa kiểm chứng:** Chưa chạy integration concurrency test song song trên PostgreSQL 16 thật (chờ `docker compose up`).

---

## Baseline Phạm vi GrowerLink 1B+1C & Schema 22 Bảng — 30/12/2026

| Hạng mục | Kết quả | Ghi chú |
| :--- | :--- | :--- |
| **NestJS Build (`npm run build`)** | **PASS (`exit code 0`)** | Sau khi dọn toàn bộ file `.NET` thừa và cập nhật `package.json` |
| **Database Schema (`01_schema.sql`)** | **22 bảng + PostGIS MVT + `pg_trgm`** | Đã đồng bộ `docker/init/01_schema.sql`, `prisma/schema.sql`, `GrowerLink_1B_1C_Schema.dbml` |
| **Jira Sync (`SCRUM`)** | **5 Epic · 8 Sprint · 60 Task · 185 Subtask** | Cân đều 8-8-8-8-8-8-8-4, 0 lỗi |
| **Figma Prototype** | **Web/Coop 100% · Mobile 13 màn** | Đã thêm `W-07`, `W-09`, `W-11`, `H-03`, `W-12` |

- **Chưa kiểm chứng ở giai đoạn Baseline (sẽ đo từ Sprint 1–8):**
  - Chưa chạy `docker compose up` khởi tạo PostgreSQL 16 + PostGIS thật với `01_schema.sql` trên CI.
  - Chưa chạy benchmark MVT 5.000 thửa đất (`≤ 3s`), test Fuzzy Dedup tiếng Việt (`pg_trgm`), và test Offline Sync trên thiết bị Android RAM 2GB.
