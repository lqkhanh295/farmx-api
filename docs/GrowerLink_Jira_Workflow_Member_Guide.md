# HƯỚNG DẪN LÀM VIỆC TRÊN JIRA CHO THÀNH VIÊN (GROWERLINK · 1B & 1C)

**Jira Board:** [SCRUM Backlog](https://lqkhanh292005-1797240271216.atlassian.net/jira/software/projects/SCRUM/boards/1/backlog)  
**Tài liệu đối chiếu Jira ↔ Figma ↔ DB:** [GrowerLink_Traceability_Matrix_Jira_Figma.md](./GrowerLink_Traceability_Matrix_Jira_Figma.md)

---

## 1. Quy tắc xem Board không bị rối
- Project `SCRUM` có 11 Epic cũ từ bộ 224 FR đã được đánh dấu **`[ARCHIVE]`** (`SCRUM-5` → `SCRUM-15`). **Tuyệt đối không nhận việc trong các Epic `[ARCHIVE]`.**
- Khi vào Backlog / Board, luôn bật bộ lọc label **`GrowerLink`** (hoặc dùng JQL `project = SCRUM AND labels = GrowerLink ORDER BY key ASC`).
- Toàn bộ phạm vi dự án gồm **5 Epic (`SCRUM-1700`–`1704`) · 8 Sprint (`GL Sprint 1`–`8`) · 60 Task (`SCRUM-1705`–`1764`) · 185 Subtask**.

---

## 2. Quy trình làm việc hằng ngày (Workflow 4 bước)

1. **Nhận Subtask:**
   - Mở đúng Sprint hiện tại (`GL Sprint 1`..`8`), chọn 1 **Subtask** thuộc gói `WP` của mình (`[BE]`, `[FE]`, `[MOBILE]`, `[QA]`, `[DOC]`...).
   - Tự gắn **Assignee = tên mình** và kéo trạng thái từ **`To Do` → `In Progress`**.
   - Xem màn hình thiết kế tương ứng qua link Figma trong [GrowerLink_Traceability_Matrix_Jira_Figma.md](./GrowerLink_Traceability_Matrix_Jira_Figma.md).
2. **Tạo nhánh Git theo mã Jira:**
   - Từ nhánh `dev`, tạo nhánh mới theo chuẩn:
     - Tính năng: `feat/SCRUM-xxxx-mo-ta-ngan` *(VD: `feat/SCRUM-1715-jwt-auth`)*
     - Sửa lỗi: `fix/SCRUM-xxxx-mo-ta-ngan`
   - **Rule CI:** Giữ mỗi PR **≤ 500 dòng code** (chia đúng theo từng Subtask nhỏ) và **tuyệt đối không commit file `.env`**.
3. **Mở Pull Request & Review:**
   - Chạy `npm run build` (pass 100%) trước khi mở PR vào `dev`.
   - Tiêu đề PR bắt buộc chứa mã Jira: `feat(auth): [SCRUM-1715] implement JWT login & refresh token`.
   - Comment link PR vào Subtask trên Jira và kéo Subtask sang **`In Review`** (hoặc báo Reviewer kiểm tra).
4. **Hoàn tất (Definition of Done — DoD):**
   - PR đã được Khánh hoặc Trung approve & merge vào `dev`.
   - QA (WP5) hoặc người code đã tự test xong happy-path + edge case cơ bản.
   - Kéo Subtask sang **`Done`**. Khi toàn bộ Subtask của 1 Task đều `Done` → kéo Task cha sang **`Done`**.

---

## 3. Quy chuẩn Log Bug (Dành cho QA & Cả team)

Khi phát hiện lỗi, tạo issue loại **`Bug`** trên Jira:
- **Summary:** `[BUG][<Mã FR>] <Mô tả ngắn gọn>` *(VD: `[BUG][GL-1B-02] Không chặn trùng tên tiếng Việt không dấu`)*
- **Sprint:** Chọn Sprint hiện tại.
- **Labels:** Luôn có **`GrowerLink`** + nhãn tầng lỗi (`BE`, `FE`, `MOBILE`, `GIS`).
- **Linked Issues:** Link kiểu **`blocks`** hoặc **`relates to`** vào `SCRUM-xxxx` bị lỗi.
- **Description (copy-paste mẫu dưới):**

```markdown
### Môi trường
- Platform: Web / Mobile (Android RAM 2GB / iOS)
- Role test: Company Admin / Field Officer / Coop Manager / Grower
- Branch / Commit: ...

### Các bước tái hiện
1. ...
2. ...

### Kết quả thực tế (Actual)
- ...

### Kết quả mong đợi (Expected)
- ...

### Bằng chứng
- (Ảnh chụp màn hình / API response / X-Correlation-ID)
```

### Quy ước Priority cho Bug
- **`Highest` (Blocker):** Crash, sai công nợ/tạm ứng, lộ dữ liệu chéo vùng/HTX, fail 4 NFR → **Fix ngay**.
- **`High`:** Hỏng luồng chính (không tạo được nông hộ/thửa/hợp đồng/QR) → **Fix trong ngày**.
- **`Medium`:** Lỗi phụ/validation nhỏ, vẫn thao tác được → **Fix trước khi đóng Sprint**.
- **`Low`:** Lỗi chính tả, căn lề UI nhẹ → **Gom xử lý cuối Sprint / Sprint 8**.

---

## 4. Nhịp họp & Báo cáo Sprint
- **Cuối mỗi tuần (Chủ Nhật, 20–30 phút):** Review tiến độ các Subtask trong Sprint hiện tại, gỡ blocker, cập nhật trạng thái Jira sạch sẽ trước thứ Hai.
- **Cuối mỗi Sprint (2 tuần):** Demo nhanh các Task đã `Done` cho cả team & chuẩn bị báo cáo tiến độ cho mentor FIS.
