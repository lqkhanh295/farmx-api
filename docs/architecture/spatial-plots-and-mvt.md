# Bản đồ Thửa đất PostGIS, Chồng lấn & Vector Tiles (MVT)

[Mục lục Docs](../README.md) · [Nhật ký kiểm thử](../validation.md)

## 1. Bất biến nghiệp vụ (Invariants)
- **Định danh liên nhóm cố định:** `plots.plot_code` theo chuẩn `PLT-{PROV}-{COOP3}-{SEQ5}`.
- **Hợp lệ hình học (OGC Simple Features):** Mọi Polygon lưu vào `plots.geom` (`SRID 4326`) bắt buộc thỏa `ST_IsValid(geom) = TRUE`, không tự cắt, diện tích đo thực tế `measured_area_ha > 0` tính bằng `ST_Area(geom::geography) / 10000.0`.
- **Kiểm soát chồng lấn theo ngưỡng dung sai (`NFR Functionality`):**
  - Dùng `ST_Intersects` + `ST_Intersection` với mọi thửa `is_deleted = FALSE` cùng `tenant_id`.
  - `overlap_pct = (overlap_area_ha / measured_area_ha) * 100`.
  - Nếu `overlap_pct > tenants.overlap_tolerance_pct` (mặc định **2.00%**) → chặn kích hoạt (`overlap_status = OVERLAP_BLOCKED`), trả `422` kèm GeoJSON vùng giao cắt đỏ & `conflicting_plot_id`, trừ khi được phê duyệt qua `plot_overlap_exceptions` (`EXCEPTION_APPROVED`).
  - Thửa đất chỉ được phép ký Hợp đồng (`1C`) khi `overlap_status IN ('CLEAR', 'EXCEPTION_APPROVED')`.
- **Hiệu năng Vector Tiles (`NFR Efficiency`):** Bản đồ Web bắt buộc render **5.000 thửa đất trong ≤ 3 giây** bằng **Mapbox Vector Tiles (MVT)** qua hàm PostGIS `get_plots_mvt(z, x, y, p_tenant_id)` truy vấn trên cột sinh sẵn `geom_3857` có GIST index. **Cấm** trả toàn bộ GeoJSON 5.000 polygon trong 1 response JSON cho bản đồ chính.
- **GPS Walking (Mobile):** Chuỗi tọa độ đi bộ từ `farmx-mobile` phải được lọc nhiễu (`ST_SimplifyPreserveTopology`) và tự động khép vòng trước khi chạy kiểm tra chồng lấn.

## 2. Dữ liệu & API Contract
- **Bảng & Hàm:** `plots` (`geom`, `geom_3857`, `centroid`), `plot_overlap_exceptions`, hàm SQL `get_plots_mvt(z, x, y, p_tenant_id)`.
- **Endpoints:**
  - `POST /api/v1/plots` (nhận GeoJSON Polygon hoặc GPS track + `Idempotency-Key`).
  - `GET /api/v1/spatial/tiles/:z/:x/:y.mvt` (`Content-Type: application/vnd.mapbox-vector-tile`, hỗ trợ ETag/gzip).
  - `POST /api/v1/plots/:id/overlap-exceptions` & `PATCH /api/v1/overlap-exceptions/:id/review`.

## 3. Tiêu chuẩn kiểm thử
- Benchmark trên Sample Dataset **5.000 thửa đất**: tổng thời gian tải + render bản đồ MapLibre GL JS trên Chrome DevTools **≤ 3.0 giây**.
- Test 3 biên chồng lấn: `1.5%` (PASS `CLEAR`), `2.5%` (BLOCKED `422`), chạm cạnh giáp ranh `0%` (PASS `CLEAR`).
- Test polygon lỗi tự cắt (hình số 8) → bị chặn `422` trước khi ghi DB.
