# HƯỚNG DẪN LÀM VIỆC VỚI GIT & GITHUB (FARMX)

**Áp dụng cho cả 2 repo:** `farmx-api` (Backend) và `farmx-web` (Frontend)  
**Thành viên:** Khánh, Trung, Khoa, Đạt, Thịnh

---

## 1. Cấu trúc nhánh & Quy tắc bảo vệ

| Nhánh | Mục đích | Quyền Push trực tiếp | Ai được Merge PR |
| :--- | :--- | :---: | :--- |
| **`main`** | Bản ổn định dùng để **Demo / Bảo vệ** (Production/Release). | ❌ **Bị khóa** | Chỉ **Khánh / Trung** (merge từ `dev` cuối mỗi Sprint) |
| **`dev`** | Nhánh tích hợp chính đang phát triển hằng ngày. | ❌ **Bị khóa** | Phải mở **Pull Request (PR)** và được **ít nhất 1 người Approve** (Khánh hoặc Trung) |
| **`feat/SCRUM-<id>-<ten>`** | Nhánh làm tính năng mới (tách từ `dev`). | ✅ Tự do trên nhánh của mình | — |
| **`fix/SCRUM-<id>-<ten>`** | Nhánh sửa bug do QA (Khoa) báo trên Jira (tách từ `dev`). | ✅ Tự do trên nhánh của mình | — |

> **Lưu ý:** Cả `main` và `dev` đều bật **Branch Protection** trên GitHub: cấm push trực tiếp, cấm force-push, cấm xóa nhánh, bắt buộc qua Pull Request + Review.

---

## 2. Quy trình 6 bước mỗi khi nhận 1 Task Jira (Cho Đạt, Thịnh, Khoa)

### Bước 1: Lấy code mới nhất từ `dev`
```bash
git checkout dev
git pull origin dev
```

### Bước 2: Tạo nhánh mới gắn mã Jira
```bash
# Ví dụ làm ticket SCRUM-42 (Hồ sơ nông hộ):
git checkout -b feat/SCRUM-42-grower-profile
```

### Bước 3: Code & Commit nhỏ theo chuẩn
Đặt commit message rõ ràng theo format `<type>(SCRUM-<id>): <mô tả>`:
- `feat(SCRUM-42): tao man hinh danh sach nong ho`
- `fix(SCRUM-42): sua loi validate CCCD trung lap`
- `test(SCRUM-42): bo sung test case cho FR-GRW-01`

```bash
git add .
git commit -m "feat(SCRUM-42): tao man hinh danh sach nong ho"
```

### Bước 4: Cập nhật `dev` trước khi đẩy (tránh conflict)
```bash
git fetch origin
git merge origin/dev
# Nếu có conflict thì xử lý xong mới push
git push -u origin feat/SCRUM-42-grower-profile
```

### Bước 5: Tạo Pull Request (PR) vào nhánh `dev`
1. Vào GitHub → bấm **Compare & pull request**.
2. Kiểm tra kỹ: **`base: dev`** `←` **`compare: feat/SCRUM-42-...`** *(Tuyệt đối không chọn `base: main`!)*.
3. Dán link ticket Jira (`SCRUM-42`) + ảnh chụp/video chạy thử vào mô tả PR.
4. Chọn Reviewer là **Khánh** (nếu BE) hoặc **Trung** (nếu FE).

### Bước 6: Sau khi được Merge
- Chuyển trạng thái Subtask trên Jira sang **`Done`** (hoặc **`Review / QA`** để Khoa test).
- Xóa nhánh cũ và quay lại `dev` cho task tiếp theo:
```bash
git checkout dev
git pull origin dev
git branch -d feat/SCRUM-42-grower-profile
```

---

## 3. Quy trình Merge `dev` → `main` (Cuối mỗi Sprint 2 tuần)
1. **Khoa** test xong toàn bộ các ticket của Sprint trên môi trường chạy nhánh `dev`.
2. **Khánh** tạo PR: `main` `←` `dev` (tiêu đề: `Release Sprint X: Gói ...`).
3. **Trung** review & approve → Merge vào `main` và gắn tag phiên bản (VD: `v0.1.0-sprint1`).
