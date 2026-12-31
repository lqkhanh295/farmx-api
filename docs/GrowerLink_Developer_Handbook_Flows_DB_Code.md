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
