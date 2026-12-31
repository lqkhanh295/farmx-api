# GROWERLINK DEVELOPER HANDBOOK — LUỒNG NGHIỆP VỤ, DATABASE 22 BẢNG & CÁCH CODE

> **Tài liệu thực chiến cho 5 thành viên (`WP1`–`WP5`)** — Giải thích rõ từng bảng trong `docker/init/01_schema.sql`, luồng dữ liệu từ **Mobile/Web → API → PostgreSQL/PostGIS**, và **cách truy vấn DB trong NestJS + Prisma** cho từng tính năng lõi của **GrowerLink (Packages 1B & 1C)**.

---

## PHẦN 1 · BẢN ĐỒ 22 BẢNG DATABASE & QUY TẮC DÙNG CHUNG

### 1.1. 3 Nhóm Bảng (22 Bảng)
| Nhóm | Số bảng | Danh sách bảng | Mục đích |
| :--- | :-: | :--- | :--- |
| **Core `1A` (Nền tảng)** | 11 | `tenants`, `org_units`, `roles`, `users`, `user_role_scopes`, `crops_and_varieties`, `input_catalog`, `price_lists`, `notifications`, `attachments`, `audit_logs` | Cây tổ chức, danh mục cây/vật tư/giá, Auth JWT/OTP, RBAC + Geographic Scope, file đính kèm, Audit log |
| **Package `1B` (Nông hộ & GIS)** | 6 | `cooperatives`, `growers`, `duplicate_exceptions`, `plots`, `plot_overlap_exceptions`, `field_visits` | HTX, Hồ sơ pháp lý nông hộ + chống trùng tiếng Việt, Thửa đất PostGIS + MVT + chồng lấn, Kiểm chứng thực địa |
| **Package `1C` (Hợp đồng & QR)** | 5 | `contracts`, `contract_handovers`, `input_lots`, `custody_handovers`, `advances` | Hợp đồng mùa vụ, **Chuyển nhượng giữa vụ (Mentor #1)**, Lô vật tư QR, Chuỗi bàn giao 3 chặng, Công nợ tạm ứng |

### 1.2. 4 Quy tắc Vàng khi chạm vào DB trong Code
1. **Luôn lọc `tenant_id` và `is_deleted = FALSE`:** Mọi query nghiệp vụ đều bắt buộc có `WHERE tenant_id = $1 AND is_deleted = FALSE`. Tuyệt đối **không dùng `DELETE FROM`** trên bảng nghiệp vụ.
2. **Dùng Prisma cho CRUD chuẩn, dùng `prisma.$queryRaw` (tagged template) cho PostGIS & `pg_trgm`:**
   - Prisma không hỗ trợ trực tiếp kiểu `GEOMETRY(Polygon, 4326)`, `ST_AsMVT`, `ST_Intersection`, hay `similarity()`.
   - Luôn dùng ``prisma.$queryRaw`SELECT ... WHERE id = ${id}::uuid` `` (tự động parameterize chống SQL Injection — **cấm** nối chuỗi với `$queryRawUnsafe`).
3. **Bảo vệ đồng thời (Optimistic Locking):** Với bảng có cột `version` (`growers`, `plots`, `contracts`, `input_lots`), khi update phải kèm `WHERE id = $1 AND version = $2` và `SET version = version + 1`; nếu `updatedCount === 0` → trả `409 Conflict`.
4. **Dùng `prisma.$transaction(...)` cho mọi thao tác nhiều bảng:** Đặc biệt là **Xác nhận QR → Tự sinh Tạm ứng** và **Duyệt Chuyển nhượng Hợp đồng giữa vụ**.

---

## PHẦN 1B · TỪ ĐIỂN DỮ LIỆU CHI TIẾT 22 BẢNG (MỤC ĐÍCH, KHÓA CHÍNH/NGOẠI & TỪNG CỘT)

> **Quy ước ký hiệu:** `PK` = Khóa chính (`UUID` tự sinh bằng `uuid_generate_v4()`), `FK -> bảng(cột)` = Khóa ngoại, `UQ` = Ràng buộc duy nhất (`UNIQUE`), `GEN` = Cột PostgreSQL tự động tính (`GENERATED ALWAYS AS ... STORED`).

### A. NHÓM CORE 1A — NỀN TẢNG, TỔ CHỨC, DANH MỤC & BẢO MẬT (11 BẢNG)

#### 1. `tenants` — Danh sách Doanh nghiệp sử dụng hệ thống (Multi-tenant & Tham số NFR)
- **Mục đích:** Tách biệt dữ liệu giữa các doanh nghiệp (VD: Nafoods) và lưu cấu hình ngưỡng toàn công ty cho 2 NFR chống chồng lấn & chống trùng.
- **Các cột chính:**
  - `id` (`PK`), `code` (`UQ`, VD: `'NAFOODS'`), `name`, `country_code` (`'VN'`), `currency_code` (`'VND'`), `timezone` (`'Asia/Ho_Chi_Minh'`).
  - `overlap_tolerance_pct` (`NUMERIC(5,2)`, mặc định `2.00`): Ngưỡng % chồng lấn thửa đất cho phép; vượt ngưỡng này sẽ bị chặn `422`.
  - `fuzzy_dedup_threshold` (`NUMERIC(4,3)`, mặc định `0.800`): Ngưỡng điểm `similarity()` tiếng Việt để cảnh báo trùng nông hộ.
  - `created_at`, `is_deleted` (soft delete).

#### 2. `org_units` — Cây Cơ cấu Tổ chức (Company → Province → Region → Station → Area)
- **Mục đích:** Tổ chức phân cấp địa bàn từ Công ty xuống Tỉnh, Vùng trồng, Trạm nông vụ, Địa bàn CBVT; làm xương sống cho phân quyền phạm vi địa lý (`GeographicScopeGuard`).
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `parent_id` (`FK -> org_units.id`, tự tham chiếu tạo cây đệ quy), `UQ (tenant_id, code)`.
- **Các cột khác:**
  - `unit_type`: Chỉ nhận `'COMPANY' | 'PROVINCE' | 'REGION' | 'STATION' | 'AREA'`.
  - `code`, `name`, `admin_region_code` (mã tỉnh/huyện hành chính), `version` (optimistic locking), `is_deleted`, `created_at`, `updated_at`.

#### 3. `roles` — Danh mục 6 Vai trò RBAC
- **Mục đích:** Định nghĩa 6 vai trò của GrowerLink (`COMPANY_ADMIN`, `FIELD_OFFICER`, `COOP_MANAGER`, `CONTRACT_OFFICER`, `WAREHOUSE_KEEPER`, `GROWER`) và quyền chi tiết.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `UQ (tenant_id, code)`.
- **Các cột khác:** `code`, `name`, `default_scope` (`'COMPANY' | 'REGION' | 'COOP' | 'SELF'`), `permissions` (`JSONB` lưu ma trận quyền API/UI), `is_deleted`.

#### 4. `users` — Tài khoản Đăng nhập (Web JWT & Mobile OTP)
- **Mục đích:** Lưu thông tin xác thực, khóa tài khoản chống brute-force và trạng thái đồng ý NĐ 13/2023 cho mọi người dùng (nhân viên công ty, quản lý HTX, nông hộ).
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `org_unit_id` (`FK -> org_units.id`), `UQ (tenant_id, username)`, `UQ (tenant_id, phone)`.
- **Các cột khác:**
  - `username`, `phone` (dùng cho đăng nhập OTP Mobile), `email`, `password_hash` (`bcrypt`), `full_name`.
  - `failed_attempts` (đếm số lần nhập sai), `locked_until` (khóa tạm 15 phút khi sai 5 lần).
  - `consent_nd13` (`BOOLEAN`), `consent_at` (thời điểm đồng ý bảo vệ dữ liệu cá nhân).
  - `status` (`'ACTIVE' | 'LOCKED' | 'INACTIVE'`), `version`, `is_deleted`, `created_at`, `updated_at`.

#### 5. `user_role_scopes` — Gán Vai trò & Phạm vi Dữ liệu Địa lý (RBAC ∩ ABAC)
- **Mục đích:** Nối 1 `user` với 1 hoặc nhiều `role`, đồng thời khóa chặt phạm vi địa lý hoặc HTX mà tài khoản đó được phép xem/sửa.
- **Khóa & Ràng buộc:** `id` (`PK`), `user_id` (`FK -> users.id`), `role_id` (`FK -> roles.id`).
- **Các cột khác:**
  - `scope_level`: `'COMPANY' | 'PROVINCE' | 'REGION' | 'STATION' | 'AREA' | 'COOP' | 'SELF'`.
  - `org_unit_ids` (`UUID[]`): Mảng ID các đơn vị/vùng được phân công.
  - `coop_id` (`UUID`): ID HTX nếu là `COOP_MANAGER`.
  - `valid_from`, `valid_to` (thời hạn hiệu lực quyền), `created_at`.

#### 6. `crops_and_varieties` — Danh mục Cây trồng & Giống
- **Mục đích:** Chuẩn hóa 3 loại cây mục tiêu (`PASSION_FRUIT` Chanh leo, `DRAGON_FRUIT` Thanh long, `PINEAPPLE` Dứa) và từng giống cụ thể (VD: Chanh leo Đài Nông 1).
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `UQ (tenant_id, crop_code, variety_code)`.
- **Các cột khác:** `crop_code`, `crop_name`, `variety_code`, `variety_name`, `cycle_days` (số ngày chu kỳ vụ), `is_active`, `is_deleted`, `created_at`.

#### 7. `input_catalog` — Danh mục Vật tư Đầu vào (Cây giống & Phân bón)
- **Mục đích:** Danh mục vật tư mà công ty cấp ứng cho nông hộ/HTX kèm đơn vị tính và đơn giá chuẩn.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `variety_id` (`FK -> crops_and_varieties.id`, NULL nếu là phân bón dùng chung), `UQ (tenant_id, code)`.
- **Các cột khác:** `input_type` (`'SEEDLING' | 'FERTILISER'`), `code`, `name`, `uom` (`'TRAY' | 'TREE' | 'BAG' | 'KG'`), `standard_unit_price` (`NUMERIC(14,2)`), `is_active`, `is_deleted`, `created_at`.

#### 8. `price_lists` — Bảng giá Thu mua theo Vùng & Mùa vụ
- **Mục đích:** Tra cứu đơn giá cam kết theo vùng trồng, loại cây, phân loại quả (`grade_code`) và khoảng thời gian hiệu lực khi lập hợp đồng.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `region_id` (`FK -> org_units.id`).
- **Các cột khác:** `crop_code`, `grade_code`, `unit_price`, `effective_from`, `effective_to`, `is_deleted`, `created_at`.

#### 9. `notifications` — Hộp thư Thông báo (App & SMS)
- **Mục đích:** Lưu và theo dõi trạng thái gửi thông báo cho mọi vai trò khi duyệt hợp đồng, nhận lô vật tư QR, hoặc duyệt ngoại lệ.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `user_id` (`FK -> users.id`).
- **Các cột khác:** `channel` (`'APP' | 'SMS'`), `title`, `body`, `ref_entity` (VD: `'contracts'`), `ref_id` (UUID bản ghi liên quan), `status` (`'PENDING' | 'SENT' | 'FAILED' | 'READ'`), `read_at`, `created_at`.

#### 10. `attachments` — Kho Chứng từ Pháp lý & Ảnh Thực địa có GPS
- **Mục đích:** Lưu đường dẫn ảnh CCCD, Sổ đỏ, ảnh hiện trường, giấy ủy quyền HTX nhập hộ (file thật lưu trên S3/MinIO) kèm tọa độ chụp.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `uploaded_by` (`FK -> users.id`).
- **Các cột khác:** `entity_name` (`'GROWER_ID_CARD' | 'LAND_DOC' | 'PLOT_PHOTO' | 'VISIT_PHOTO'`), `entity_id` (UUID hồ sơ gắn kèm), `file_url`, `file_type`, `file_size_kb` (kiểm soát ảnh nén `<= 300 KB`), `gps_lat`, `gps_lng`, `captured_at`, `created_at`.

#### 11. `audit_logs` — Nhật ký Kiểm toán Bất biến
- **Mục đích:** Ghi vết toàn bộ thao tác quan trọng (tạo/sửa/duyệt ngoại lệ/chuyển nhượng hợp đồng/xác nhận QR) phục vụ đối chiếu tranh chấp & bảo mật.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `actor_id` (`FK -> users.id`). Index: `idx_audit_logs_entity (tenant_id, entity_name, entity_id, created_at DESC)`.
- **Các cột khác:** `action`, `entity_name`, `entity_id`, `before_data` (`JSONB`), `after_data` (`JSONB`), `correlation_id` (khớp header `X-Correlation-ID`), `ip_address`, `created_at`.

---

### B. NHÓM PACKAGE 1B — HỢP TÁC XÃ, HỒ SƠ NÔNG HỘ, CHỐNG TRÙNG & BẢN ĐỒ POSTGIS (6 BẢNG)

#### 12. `cooperatives` — Danh mục Hợp tác xã (HTX)
- **Mục đích:** Quản lý các HTX liên kết theo vùng (đơn vị trung gian quản lý xã viên, nhập liệu hộ nông hộ không có smartphone, và nhận/phân bổ lô vật tư QR).
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `region_id` (`FK -> org_units.id`), `UQ (tenant_id, code)`, `UQ (tenant_id, tax_id)`.
- **Các cột khác:** `code`, `name`, `tax_id` (mã số thuế), `representative_name`, `phone`, `address`, `status` (`'ACTIVE' | 'SUSPENDED' | 'INACTIVE'`), `version`, `is_deleted`, `created_at`, `updated_at`.

#### 13. `growers` — Hồ sơ Pháp lý Nông hộ & Chống trùng Tiếng Việt
- **Mục đích:** Bảng trung tâm của Package `1B`, lưu đầy đủ hồ sơ pháp lý nông hộ, định danh liên nhóm cố định cho gói `1D`/`1E`, cột chuẩn hóa tiếng Việt chống trùng mờ, và khóa chống trùng Offline Sync.
- **Khóa & Ràng buộc:**
  - `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `user_id` (`FK -> users.id`), `coop_id` (`FK -> cooperatives.id`), `region_id` (`FK -> org_units.id`), `field_officer_id` (`FK -> users.id`), `registered_by` (`FK -> users.id`), `entered_on_behalf_by` (`FK -> users.id`, khác NULL khi HTX nhập hộ).
  - `UQ (tenant_id, grower_code)`, `UQ (tenant_id, qr_code)`, `UQ (tenant_id, national_id_hash)`, `UQ (tenant_id, idempotency_key)`.
  - **Index đặc biệt:** `idx_growers_normalized_name_trgm` (`GIN` với `gin_trgm_ops` cho tìm kiếm mờ tiếng Việt), `idx_growers_tenant_phone`, `idx_growers_tenant_coop`.
- **Các cột quan trọng:**
  - `grower_code` (`GRW-DLK-000142`), `qr_code` (`FXG1:...`, ISO/IEC 18004 **không chứa PII**).
  - `full_name`, `normalized_name` (`GEN`: tự chạy `normalize_vi_text(full_name)` bỏ dấu tiếng Việt).
  - `national_id_enc` (CCCD mã hóa AES-256), `national_id_hash` (SHA-256 chống trùng exact), `phone`, `bank_account_enc`, `bank_name`, `address`, `has_smartphone` (`FALSE` → dùng luồng HTX nhập hộ).
  - `legal_status` (`'PENDING_VERIFICATION' | 'VERIFIED' | 'DUPLICATE_HOLD' | 'SUSPENDED'`), `status` (`'ACTIVE' | 'INACTIVE' | 'SUSPENDED' | 'TRANSFERRED'`).
  - `idempotency_key`, `version`, `is_deleted`, `created_at`, `updated_at`.

#### 14. `duplicate_exceptions` — Luồng Duyệt Ngoại lệ Trùng Nông hộ
- **Mục đích:** Lưu yêu cầu giải trình & phê duyệt khi hệ thống bắt trùng tên tiếng Việt mờ / trùng SĐT nhưng thực tế là 2 người khác nhau.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `candidate_grower_id` (`FK -> growers.id`, hồ sơ mới bị giữ), `matched_grower_id` (`FK -> growers.id`, hồ sơ cũ nghi trùng), `requested_by` (`FK -> users.id`), `reviewed_by` (`FK -> users.id`).
- **Các cột khác:** `match_type` (`'FUZZY_NAME' | 'PHONE_MATCH' | 'DIACRITIC_VARIANT'`), `similarity_score` (`0.000–1.000`), `reason`, `status` (`'PENDING' | 'APPROVED' | 'REJECTED'`), `reviewed_at`, `review_note`, `created_at`.

#### 15. `plots` — Sổ Đăng ký Thửa đất Không gian (PostGIS + Vector Tiles MVT)
- **Mục đích:** Lưu ranh giới Polygon từng thửa đất đo bằng Web hoặc GPS Walking, tự động chuyển hệ tọa độ `3857` để hàm `get_plots_mvt()` render **5.000 thửa ≤ 3 giây**, và kiểm soát trạng thái chồng lấn.
- **Khóa & Ràng buộc:**
  - `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `grower_id` (`FK -> growers.id`), `coop_id` (`FK -> cooperatives.id`), `region_id` (`FK -> org_units.id`).
  - `UQ (tenant_id, plot_code)`, `UQ (tenant_id, idempotency_key)`, `CHECK (ST_IsValid(geom))`.
  - **Index không gian:** `idx_plots_geom` (`GIST` trên `geom` 4326), `idx_plots_geom_3857` (`GIST` trên `geom_3857` cho MVT), `idx_plots_tenant_region`.
- **Các cột quan trọng:**
  - `plot_code` (`PLT-DLK-HTX01-00421`, mã cố định liên nhóm), `plot_name`, `land_doc_number` (số sổ đỏ/giấy tờ đất), `land_tenure_type` (`'OWNED' | 'LEASED' | 'COOP_ALLOCATED' | 'TRANSFERRED'`).
  - `declared_area_ha` (diện tích nông hộ khai), `measured_area_ha` (diện tích PostGIS đo thực tế).
  - `geom` (`GEOMETRY(Polygon, 4326)` — WGS84 GPS), `geom_3857` (`GEN`: `ST_Transform(geom, 3857)` cho Web Mercator MVT), `centroid` (`GEN`: tâm thửa đất).
  - `capture_method` (`'WEB_DRAW' | 'MOBILE_GPS_WALK' | 'IMPORT'`), `overlap_status` (`'CLEAR' | 'OVERLAP_BLOCKED' | 'EXCEPTION_APPROVED'`), `status` (`'ACTIVE' | 'INACTIVE' | 'DISPUTED' | 'TRANSFERRED'`).
  - `idempotency_key`, `version`, `is_deleted`, `created_at`, `updated_at`.

#### 16. `plot_overlap_exceptions` — Luồng Duyệt Ngoại lệ Chồng lấn Thửa đất
- **Mục đích:** Lưu chi tiết diện tích/% giao cắt vượt ngưỡng 2% giữa 2 thửa đất và quyết định phê duyệt ngoại lệ của quản lý.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `plot_id` (`FK -> plots.id`, thửa mới), `conflicting_plot_id` (`FK -> plots.id`, thửa bị chồng lấn), `requested_by` (`FK -> users.id`), `reviewed_by` (`FK -> users.id`).
- **Các cột khác:** `overlap_area_ha`, `overlap_pct`, `reason`, `status` (`'PENDING' | 'APPROVED' | 'REJECTED'`), `reviewed_at`, `review_note`, `created_at`.

#### 17. `field_visits` — Lượt Viếng thăm & Kiểm chứng Thực địa (CBVT)
- **Mục đích:** Ghi nhận các chuyến đi rẫy thực tế của Field Officer để xác minh hồ sơ khai báo nông hộ (hỗ trợ lưu offline).
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `field_officer_id` (`FK -> users.id`), `grower_id` (`FK -> growers.id`), `plot_id` (`FK -> plots.id`), `UQ (tenant_id, idempotency_key)`.
- **Các cột khác:** `visited_at`, `gps_point` (`GEOMETRY(Point, 4326)` — tọa độ check-in), `verification_result` (`'VERIFIED' | 'NEEDS_CORRECTION' | 'REJECTED'`), `notes`, `idempotency_key`, `created_at`.

---

### C. NHÓM PACKAGE 1C — HỢP ĐỒNG, CHUYỂN NHƯỢNG GIỮA VỤ, LÔ QR & TẠM ỨNG (5 BẢNG)

#### 18. `contracts` — Hợp đồng Bao tiêu Mùa vụ theo từng Thửa đất
- **Mục đích:** Gắn chặt 1 nông hộ + 1 thửa đất đã xác thực + 1 mùa vụ với sản lượng cam kết (`committed_tons`) và hạn mức tạm ứng tối đa (`advance_limit`).
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `grower_id` (`FK -> growers.id`), `plot_id` (`FK -> plots.id`), `coop_id` (`FK -> cooperatives.id`), `created_by` (`FK -> users.id`), `approved_by` (`FK -> users.id`), `UQ (tenant_id, contract_no)`. Index: `idx_contracts_grower_season`, `idx_contracts_plot`.
- **Các cột khác:** `contract_no`, `season_code` (VD: `'2026-S1'`), `crop_code`, `committed_tons` (`> 0`), `unit_price`, `advance_limit`, `valid_from`, `valid_to`, `status` (`'DRAFT' | 'ACTIVE' | 'SUSPENDED' | 'HANDED_OVER' | 'COMPLETED' | 'TERMINATED'`), `approved_at`, `version`, `is_deleted`, `created_at`, `updated_at`.

#### 19. `contract_handovers` — Chuyển nhượng / Cho thuê lại Hợp đồng Giữa vụ (Bài toán khó #1 Mentor)
- **Mục đích:** Giải quyết tình huống nông hộ gặp sự cố giữa vụ (tạm giữ, bỏ rẫy, bất khả kháng) mà **không xóa cứng dữ liệu** — ghi nhận bàn giao thửa đất, tách minh bạch phần công nợ đóng băng và phần công nợ chuyển giao, đồng thời liên kết tới hợp đồng mới kế tiếp.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `contract_id` (`FK -> contracts.id`, hợp đồng cũ), `plot_id` (`FK -> plots.id`), `from_grower_id` (`FK -> growers.id`, hộ cũ), `to_grower_id` (`FK -> growers.id`, hộ mới tiếp nhận), `new_contract_id` (`FK -> contracts.id`, hợp đồng kế tiếp sinh ra khi duyệt), `requested_by` (`FK -> users.id`), `approved_by` (`FK -> users.id`).
- **Các cột khác:** `handover_type` (`'TRANSFER' | 'SUBLEASE' | 'COOP_TAKEOVER' | 'COMPANY_TAKEOVER'`), `reason`, `effective_date`, `frozen_advance_amount` (công nợ đóng băng hộ cũ), `transferred_advance_amount` (công nợ chuyển sang hộ mới), `status` (`'PENDING' | 'APPROVED' | 'REJECTED'`), `approved_at`, `created_at`.

#### 20. `input_lots` — Lô Vật tư Đầu vào có Tem QR (ISO/IEC 18004)
- **Mục đích:** Quản lý từng lô cây giống / phân bón do Thủ kho phát hành kèm mã QR cố định (`FXL1:...`, không PII) và theo dõi số lượng tồn còn lại (`qty_remaining`).
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `input_id` (`FK -> input_catalog.id`), `warehouse_org_unit_id` (`FK -> org_units.id`), `issued_by` (`FK -> users.id`), `UQ (tenant_id, lot_code)`, `UQ (tenant_id, qr_code)`.
- **Các cột khác:** `lot_code` (`LOT-SDL-2601-00089`), `qr_code` (`FXL1:LOT-SDL-2601-00089:7A3F`), `qty_issued` (`> 0`), `qty_remaining` (`>= 0`), `unit_price`, `manufactured_date`, `expiry_date`, `status` (`'ISSUED' | 'IN_COOP_CUSTODY' | 'ALLOCATED' | 'EXHAUSTED' | 'RECALLED'`), `version`, `is_deleted`, `created_at`.

#### 21. `custody_handovers` — Chuỗi Bàn giao Vật tư Xác nhận bằng QR (3 Chặng)
- **Mục đích:** Ghi nhận từng bước chuyển giao quyền giữ hàng (`Kho → HTX → Nông hộ` hoặc `Kho → Nông hộ`) có quét QR, tọa độ GPS và người xác nhận; làm bằng chứng pháp lý không thể chối cãi khi sinh công nợ tạm ứng.
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `lot_id` (`FK -> input_lots.id`), `parent_handover_id` (`FK -> custody_handovers.id`, nối Chặng 2 về Chặng 1 tạo thành chuỗi), `from_actor_id` (`FK -> users.id`), `to_coop_id` (`FK -> cooperatives.id`), `to_grower_id` (`FK -> growers.id`), `contract_id` (`FK -> contracts.id`), `confirmed_by` (`FK -> users.id`), `UQ (tenant_id, idempotency_key)`. Index: `idx_handovers_lot_stage`, `idx_handovers_grower`.
- **Các cột khác:** `handover_stage` (`'WAREHOUSE_TO_COOP' | 'COOP_TO_GROWER' | 'WAREHOUSE_TO_GROWER'`), `quantity` (`> 0`), `unit_price`, `total_value` (`GEN`: tự tính `quantity * unit_price`), `qr_scanned_value`, `status` (`'PENDING_CONFIRM' | 'CONFIRMED' | 'DISPUTED' | 'CANCELLED'`), `confirmed_at`, `gps_lat`, `gps_lng`, `idempotency_key`, `created_at`.

#### 22. `advances` — Sổ Công nợ Tạm ứng (Vật tư & Tiền mặt) gắn Hợp đồng
- **Mục đích:** Theo dõi chi tiết từng khoản tạm ứng vật tư (`INPUT_CREDIT`, tự sinh từ `custody_handovers`) và tạm ứng tiền mặt (`CASH`) gắn trực tiếp vào hợp đồng, sẵn sàng xuất đối chiếu cho gói `1E` (Thu mua & Khấu trừ).
- **Khóa & Ràng buộc:** `id` (`PK`), `tenant_id` (`FK -> tenants.id`), `contract_id` (`FK -> contracts.id`), `grower_id` (`FK -> growers.id`), `custody_handover_id` (`FK -> custody_handovers.id`, NULL nếu là tạm ứng tiền mặt), `approved_by` (`FK -> users.id`), `UQ (tenant_id, advance_no)`. Index: `idx_advances_contract_status`.
- **Các cột khác:** `advance_no`, `advance_type` (`'INPUT_CREDIT' | 'CASH'`), `principal_amount` (`> 0`, gốc tạm ứng), `remaining_amount` (`>= 0`, dư nợ còn lại), `status` (`'PENDING_APPROVAL' | 'ACTIVE' | 'FROZEN_HANDOVER' | 'SETTLED' | 'CANCELLED'`), `approved_at`, `created_at`, `updated_at`.

---

### D. 2 HÀM SQL TÍCH HỢP SẴN TRONG `01_schema.sql`
1. **`normalize_vi_text(input_text TEXT)`:** Bỏ toàn bộ dấu tiếng Việt (`unaccent`), hạ chữ thường (`lower`), xóa khoảng trắng thừa — được gọi tự động bởi cột sinh sẵn `growers.normalized_name` để chạy Fuzzy Dedup `pg_trgm`.
2. **`get_plots_mvt(z INT, x INT, y INT, p_tenant_id UUID)`:** Nhận tọa độ tile bản đồ `(z, x, y)`, cắt các thửa đất thuộc `p_tenant_id` (`is_deleted = FALSE`) giao với `ST_TileEnvelope(z, x, y)` trên cột `geom_3857` (đã đánh GIST index) và trả về byte array `BYTEA` chuẩn **Mapbox Vector Tile (`ST_AsMVT`)** cho MapLibre GL JS render 5.000 thửa đất `≤ 3 giây`.

---

## PHẦN 2 · CHI TIẾT 6 LUỒNG NGHIỆP VỤ & CÁCH CODE TỪNG TÍNH NĂNG

---

### LUỒNG 1 · Auth (JWT + OTP), Phân quyền 2 Lớp (RBAC ∩ Geo-Scope) & Masking

**Bảng sử dụng:** `users`, `roles`, `user_role_scopes`, `org_units`, `audit_logs`.

**Luồng chạy:**
1. **Web Console / Portal HTX:** `POST /auth/login` → kiểm tra `users.locked_until` → so khớp `bcrypt` → nếu sai tăng `failed_attempts` (đủ 5 lần khóa 15 phút) → trả `accessToken (15m)` + `refreshToken` (lưu Redis).
2. **Mobile Nông hộ:** `POST /auth/otp/request` (sinh OTP 6 số lưu Redis TTL 5 phút, rate limit 3 lần/15p) → `POST /auth/otp/verify` → kiểm tra `users.consent_nd13` (nếu `false` bắt buộc hiện màn hình đồng ý NĐ 13 trước).
3. **Mọi API sau khi đăng nhập đi qua 2 Guard:**
   - `PermissionsGuard`: đọc `roles.permissions` (JSONB) xem role có quyền gọi endpoint không.
   - `GeographicScopeGuard`: đọc `user_role_scopes` (`scope_level`, `org_unit_ids[]`, `coop_id`), dùng CTE đệ quy trên `org_units` để lấy toàn bộ `region_id` con hợp lệ rồi gắn vào `req.scope`.

**Cách dùng DB trong code (CTE lấy toàn bộ cây tổ chức con):**
```ts
// src/modules/core-1a/org-scope.service.ts
async getAllowedOrgUnitIds(tenantId: string, rootIds: string[]): Promise<string[]> {
  const rows = await this.prisma.$queryRaw<{ id: string }[]>`
    WITH RECURSIVE tree AS (
      SELECT id FROM org_units
      WHERE tenant_id = ${tenantId}::uuid AND id = ANY(${rootIds}::uuid[]) AND is_deleted = FALSE
      UNION ALL
      SELECT o.id FROM org_units o
      INNER JOIN tree t ON o.parent_id = t.id
      WHERE o.is_deleted = FALSE
    )
    SELECT id FROM tree;
  `;
  return rows.map((r) => r.id);
}
```
> **Lưu ý bảo mật:** Luôn lấy `tenantId` và `allowedRegionIds` từ `req.user` / `req.scope` (trong JWT), không bao giờ tin `region_id` do client truyền lên mà không kiểm tra thuộc `allowedRegionIds`.

---

### LUỒNG 2 · Đăng ký Nông hộ Pháp lý, Chống trùng Tiếng Việt & Thẻ QR Không PII

**Bảng sử dụng:** `growers`, `duplicate_exceptions`, `attachments`, `tenants`.

**Luồng chạy:**
1. Client gửi `POST /api/v1/growers` kèm header **`Idempotency-Key`**.
2. Server kiểm tra `growers` theo `(tenant_id, idempotency_key)` → nếu đã tồn tại, trả về ngay bản ghi cũ (`200 OK`, chống trùng khi Mobile mất mạng retry).
3. Mã hóa CCCD (`national_id_enc` bằng AES-256) và băm SHA-256 (`national_id_hash`). Kiểm tra trùng exact `national_id_hash` → nếu trùng trả `409 Conflict`.
4. **Kiểm tra trùng mờ tiếng Việt (`unaccent` + `pg_trgm`):**
   - Cột `growers.normalized_name` là cột `GENERATED ALWAYS AS (normalize_vi_text(full_name)) STORED` có sẵn **GIN index** → PostgreSQL tự động bỏ dấu, hạ chữ thường, gộp khoảng trắng khi insert!
5. Nếu không trùng → sinh `grower_code` (`GRW-DLK-000142`) và `qr_code` (`FXG1:{UUID_NO_DASH}`, không chứa PII) → lưu `legal_status = 'PENDING_VERIFICATION'`.
6. Nếu có hồ sơ nghi trùng (`similarity >= 0.80`) → trả `409` kèm `candidates[]`. Nếu CBVT xác nhận là 2 người khác nhau trùng tên → lưu nông hộ ở trạng thái `DUPLICATE_HOLD` + tạo bản ghi trong `duplicate_exceptions` chờ Admin/Contract Officer duyệt (`APPROVED` → `VERIFIED`).

**Cách dùng DB trong code (Query Fuzzy Tiếng Việt):**
```ts
// src/modules/growers/dedup.service.ts
async findFuzzyDuplicates(tenantId: string, regionId: string, fullName: string, phone: string, threshold = 0.8) {
  return this.prisma.$queryRaw<Array<{ id: string; grower_code: string; full_name: string; sim: number }>>`
    SELECT id, grower_code, full_name,
           similarity(normalized_name, normalize_vi_text(${fullName})) AS sim
    FROM growers
    WHERE tenant_id = ${tenantId}::uuid
      AND region_id = ${regionId}::uuid
      AND is_deleted = FALSE
      AND (
        phone = ${phone}
        OR similarity(normalized_name, normalize_vi_text(${fullName})) >= ${threshold}
      )
    ORDER BY sim DESC
    LIMIT 5;
  `;
}
```

---

### LUỒNG 3 · Bản đồ Thửa đất PostGIS, Kiểm soát Chồng lấn (2%) & Vector Tiles (5.000 thửa ≤ 3s)

**Bảng & Hàm sử dụng:** `plots` (`geom`, `geom_3857`, `centroid`), `plot_overlap_exceptions`, hàm SQL `get_plots_mvt(z, x, y, p_tenant_id)`.

**Luồng chạy:**
1. **Tạo thửa đất (Vẽ trên Web MapLibre hoặc GPS Walking từ Mobile):**
   - Nhận GeoJSON Polygon (nếu từ Mobile GPS Walking: chạy `ST_SimplifyPreserveTopology(..., 0.00002)` lọc nhiễu GPS trước).
   - Kiểm tra `ST_IsValid(geom)` và tự tính diện tích đo thực tế `measured_area_ha = ST_Area(geom::geography) / 10000.0`.
2. **Kiểm tra chồng lấn (`ST_Intersects` + `ST_Intersection`):**
   - Tìm mọi thửa đất lân cận giao cắt, tính `overlap_pct = (overlap_area_ha / measured_area_ha) * 100`.
   - Nếu `overlap_pct > tenants.overlap_tolerance_pct` (mặc định `2.00%`):
     - Trả `422` kèm `conflicting_plot_id`, `overlap_pct` và GeoJSON vùng giao cắt để Web tô màu đỏ.
     - CBVT có thể vẽ lại (Snap) hoặc gửi yêu cầu duyệt ngoại lệ vào `plot_overlap_exceptions` (`overlap_status = 'OVERLAP_BLOCKED'` → khi duyệt thành `'EXCEPTION_APPROVED'`).
3. **Render 5.000 thửa đất trong ≤ 3 giây (`Mapbox Vector Tiles`):**
   - Web MapLibre GL JS chỉ gọi tile nhị phân `GET /api/v1/spatial/tiles/:z/:x/:y.mvt`.
   - PostGIS tự dùng cột sinh sẵn `geom_3857` có **GIST index** để cắt tile siêu nhanh (thường `< 50ms/tile`).

**Cách dùng DB trong code (Kiểm tra chồng lấn & Trả Vector Tile MVT):**
```ts
// 1. Kiểm tra chồng lấn PostGIS
async checkPlotOverlap(tenantId: string, geojsonStr: string, excludePlotId?: string) {
  return this.prisma.$queryRaw<Array<{
    conflicting_plot_id: string; plot_code: string;
    overlap_area_ha: number; overlap_pct: number; intersection_geojson: string;
  }>>`
    WITH input_poly AS (
      SELECT ST_SetSRID(ST_GeomFromGeoJSON(${geojsonStr}), 4326) AS geom
    )
    SELECT
      p.id AS conflicting_plot_id,
      p.plot_code,
      ROUND((ST_Area(ST_Intersection(p.geom, i.geom)::geography) / 10000.0)::numeric, 4) AS overlap_area_ha,
      ROUND(((ST_Area(ST_Intersection(p.geom, i.geom)::geography) / NULLIF(ST_Area(i.geom::geography), 0)) * 100)::numeric, 2) AS overlap_pct,
      ST_AsGeoJSON(ST_Intersection(p.geom, i.geom)) AS intersection_geojson
    FROM plots p, input_poly i
    WHERE p.tenant_id = ${tenantId}::uuid
      AND p.is_deleted = FALSE
      AND (${excludePlotId ?? null}::uuid IS NULL OR p.id <> ${excludePlotId ?? null}::uuid)
      AND ST_Intersects(p.geom, i.geom)
      AND ST_Area(ST_Intersection(p.geom, i.geom)::geography) > 0;
  `;
}

// 2. Endpoint trả Vector Tile nhị phân (.mvt) cho MapLibre GL JS
async getMvtTile(z: number, x: number, y: number, tenantId: string): Promise<Buffer> {
  const rows = await this.prisma.$queryRaw<{ mvt: Buffer }[]>`
    SELECT get_plots_mvt(${z}::int, ${x}::int, ${y}::int, ${tenantId}::uuid) AS mvt;
  `;
  return rows[0]?.mvt ?? Buffer.alloc(0);
}
```
> Trên NestJS Controller của MVT, set header: `res.setHeader('Content-Type', 'application/vnd.mapbox-vector-tile')` và `res.setHeader('Cache-Control', 'public, max-age=60')`.

---

### LUỒNG 4 · Hợp đồng Bao tiêu & Chuyển nhượng Giữa vụ (Bài toán khó #1 của Mentor)

**Bảng sử dụng:** `contracts`, `contract_handovers`, `advances`, `plots`, `audit_logs`.

**Luồng chạy:**
1. **Lập & Duyệt Hợp đồng:** Kiểm tra `plots.overlap_status IN ('CLEAR', 'EXCEPTION_APPROVED')` và chưa có hợp đồng `ACTIVE` nào khác trên cùng `(plot_id, season_code)` → tạo `DRAFT` → Contract Officer duyệt sang `ACTIVE`.
2. **Xử lý Nông hộ gặp sự cố giữa vụ (`contract_handovers` — KHÔNG xóa cứng):**
   - Khởi tạo yêu cầu bàn giao (`TRANSFER` / `SUBLEASE` / `COOP_TAKEOVER` / `COMPANY_TAKEOVER`), tính tổng `remaining_amount` của các khoản `advances` hiện tại.
   - Chia thành `frozen_advance_amount` (đóng băng dưới tên hộ cũ) + `transferred_advance_amount` (chuyển sang hộ mới) sao cho **tổng không lệch 1 đồng**.
   - Khi duyệt (`PATCH /contract-handovers/:id/approve`), chạy trọn gói trong **1 Transaction nguyên tử**:

```ts
// src/modules/contracts/handover.service.ts
async approveHandover(tenantId: string, handoverId: string, approverId: string) {
  return this.prisma.$transaction(async (tx) => {
    // 1. Khóa bản ghi handover & hợp đồng gốc, kiểm tra bất biến tổng nợ
    // 2. Đổi trạng thái advances cũ -> 'FROZEN_HANDOVER'
    // 3. Đổi contracts cũ -> 'HANDED_OVER'
    // 4. Tạo hợp đồng kế tiếp (new_contract) gắn to_grower_id + cùng plot_id + season_code
    // 5. Nếu transferred_advance_amount > 0 -> tạo bản ghi advances mới gắn new_contract_id
    // 6. Cập nhật plots.grower_id = to_grower_id, land_tenure_type = 'TRANSFERRED'
    // 7. Cập nhật contract_handovers (status = 'APPROVED', new_contract_id, approved_by)
    // 8. Ghi audit_logs (before/after)
  });
}
```

---

### LUỒNG 5 · Chuỗi Bàn giao Vật tư QR 3 Chặng & Tự động sinh Tạm ứng (`advances`)

**Bảng sử dụng:** `input_catalog`, `input_lots`, `custody_handovers`, `advances`, `contracts`.

**Luồng chạy 3 chặng khép kín:**
1. **Chặng 0 (Kho phát hành):** Thủ kho tạo `input_lots` → hệ thống sinh `lot_code` (`LOT-SDL-2601-00089`) & `qr_code` (`FXL1:LOT-SDL-2601-00089:7A3F`, không PII) → xuất nhãn PDF dán thùng/bao.
2. **Chặng 1 (`WAREHOUSE_TO_COOP`):** Quản lý HTX quét QR trên Portal HTX (`H-05`) → tạo/xác nhận `custody_handovers` (`status = 'CONFIRMED'`) → `input_lots.status = 'IN_COOP_CUSTODY'`.
3. **Chặng 2 (`COOP_TO_GROWER`):** HTX phân bổ số lượng từ lô cho xã viên gắn `contract_id` (`H-06`, tạo `custody_handovers` ở trạng thái `PENDING_CONFIRM`).
   - Nông hộ mở App Mobile (≤ 3 chạm trên RAM 2GB) quét QR → bấm **Xác nhận** gửi kèm `gps_lat/lng` + `Idempotency-Key` (hoặc HTX xác nhận hộ kèm `entered_on_behalf_by` ở `H-03` nếu nông hộ không có smartphone).
   - **Ngay trong 1 `prisma.$transaction`:**
     1. Khóa dòng `custody_handovers` (`status = 'PENDING_CONFIRM'`), đối chiếu `qr_scanned_value === input_lots.qr_code`.
     2. Kiểm tra tổng `advances` hiện tại + `total_value <= contracts.advance_limit`.
     3. Cập nhật `custody_handovers.status = 'CONFIRMED'`, `confirmed_by`, `confirmed_at`.
     4. Trừ `input_lots.qty_remaining` (có kiểm tra `version` optimistic locking).
     5. **Tự động insert vào `advances`** (`advance_type = 'INPUT_CREDIT'`, `custody_handover_id`, `principal_amount = total_value`, `remaining_amount = total_value`).

> **Vì sao thiết kế này ăn điểm?** Khi gói `1E` (Thu mua) khấu trừ công nợ cuối vụ, từng đồng tạm ứng trong `advances` đều truy ngược được tới đúng `custody_handover_id` (ai quét, lúc nào, tọa độ GPS nào) và đúng `input_lots.lot_code` → **không thể tranh chấp**.

---

### LUỒNG 6 · Đồng bộ Offline Delta Sync (`farmx-mobile` → `farmx-api`)

**Bảng sử dụng:** `growers`, `plots`, `field_visits`, `custody_handovers` (tất cả đều có cột `UNIQUE (tenant_id, idempotency_key)`).

**Luồng chạy:**
1. Trên `farmx-mobile` (khi mất sóng 4G): mọi bản ghi CBVT tạo mới lưu vào **SQLite cục bộ** với `local_id`, `idempotency_key` (UUID v4) và `sync_status = 'PENDING'`. Ảnh giấy tờ nén xuống `≤ 300 KB` trước khi lưu.
2. Khi có mạng trở lại (`NetInfo`): `SyncManager` gửi `POST /api/v1/sync/batch` theo đúng thứ tự phụ thuộc: **`grower` → `plot` → `field_visit`**.
3. Backend xử lý **từng item độc lập** (không rollback cả batch nếu 1 item bị conflict):
   - Đã tồn tại `idempotency_key` → trả `SYNCED` kèm `server_id` cũ (chống sinh trùng tuyệt đối!).
   - Trùng tên tiếng Việt (`similarity >= 0.80`) → trả `DUPLICATE_CONFLICT` kèm `candidates[]`.
   - Thửa đất chồng lấn > 2% → trả `OVERLAP_CONFLICT` kèm GeoJSON giao cắt.
4. Mobile cập nhật trạng thái từng dòng trên màn hình `C-09` (`SYNCED` / `CONFLICT`), cho phép CBVT bấm gửi yêu cầu duyệt ngoại lệ ngay trên điện thoại.

---

## PHẦN 3 · CHECKLIST NHANH CHO DEV KHI NHẬN 1 SUBTASK `SCRUM-xxxx`

1. Mở ticket Jira → đọc đúng **Repo**, **Link Figma**, **Bảng DB**, và file **`docs/architecture/*.md`** tương ứng.
2. Tạo nhánh từ `dev`: `git checkout dev && git pull && git checkout -b feat/SCRUM-xxxx-mo-ta`.
3. Kiểm tra đủ 4 ràng buộc: `tenant_id` + `is_deleted = FALSE` + `GeographicScopeGuard` + `Idempotency-Key` (nếu là API ghi từ Mobile).
4. Chạy `npm run build` (Web/API) hoặc `npx tsc --noEmit` (Mobile) pass 100%, ghi kết quả vào `docs/validation.md`.
5. Mở PR `≤ 500 dòng` vào `dev`, comment link PR vào Subtask và chuyển Jira sang **`In Review`**.
