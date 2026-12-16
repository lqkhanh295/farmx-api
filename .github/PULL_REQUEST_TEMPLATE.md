## Mô tả PR
- Jira Ticket: `SCRUM-___`
- Phân hệ / Gói: `1A / 1B / 1C / 1D / 1E / 2A / 2B / 3A / 3B / 3C / E`

## Giải thích code của bạn (Bắt buộc — Không điền sẽ bị từ chối merge)
1. **Luồng dữ liệu chính** của PR này đi qua những file/hàm nào?
   - ...
2. **Các edge case bạn đã tự test** (dữ liệu rỗng, sai quyền `R1–R15`/`S1–S8`, vi phạm `BR-xx`, gọi trùng...) và lỗi bạn đã tự phát hiện & sửa là gì?
   - ...
3. **Đoạn logic nào phức tạp / dễ gây lỗi nhất** trong PR này?
   - ...

## Checklist tự kiểm tra
- [ ] Chạy `npm run build` không lỗi TypeScript
- [ ] API đã có Swagger decorator (`@ApiTags`, `@ApiOperation`, DTO `class-validator`)
- [ ] Đã gắn `JwtAuthGuard` + `PermissionsGuard` (`R1–R15`) + lọc phạm vi dữ liệu ABAC (`S1–S8`)
- [ ] Đã kiểm tra các Business Rule liên quan (`BR-01`–`BR-22`)
- [ ] Không commit `.env`, `node_modules/`, `dist/`, hoặc secret/token
