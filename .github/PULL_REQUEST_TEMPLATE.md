## Mô tả PR
- Jira Ticket: `SCRUM-___`
- Phân hệ / Gói: `1A / 1B / 1C / 1D / 1E / 2A / 2B / 3A / 3B / 3C / E`

## Checklist tự kiểm tra
- [ ] Chạy `npm run build` không lỗi TypeScript
- [ ] API đã có Swagger decorator (`@ApiTags`, `@ApiOperation`, DTO `class-validator`)
- [ ] Đã gắn `JwtAuthGuard` + `PermissionsGuard` (`R1–R15`) + lọc phạm vi dữ liệu ABAC (`S1–S8`)
- [ ] Đã kiểm tra các Business Rule liên quan (`BR-01`–`BR-22`)
- [ ] Không commit `.env`, `node_modules/`, `dist/`, hoặc secret/token
