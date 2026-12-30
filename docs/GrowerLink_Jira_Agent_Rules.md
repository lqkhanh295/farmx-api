# HƯỚNG DẪN LÀM VIỆC TRÊN JIRA CHO AI AGENT (`twg` CLI · GROWERLINK)

Tài liệu quy định bắt buộc cho mọi AI coding agent (Antigravity, Cursor, Codex, Claude Code...) khi đọc, cập nhật hoặc tạo issue trên Jira project **`SCRUM`** (`FarmX / GrowerLink`).

---

## 1. Thông tin Môi trường & Scope Guardrails

- **CLI bắt buộc:** Atlassian Teamwork Graph CLI (`twg`), luôn đặt biến môi trường `TWG_AGENT_DEFAULTS=1`.
- **Site:** `lqkhanh292005-1797240271216.atlassian.net` · **Space (Project):** `SCRUM` · **Board ID:** `1`.
- **Phạm vi hợp lệ (ACTIVE SCOPE):**
  - Chỉ làm việc trên các issue có label **`GrowerLink`** (Epics `SCRUM-1700`–`1704`, Tasks `SCRUM-1705`–`1764`, Sprints `ID 43`–`50`, và các Subtask/Bug liên quan).
  - **CẤM** sửa, xóa, hoặc chuyển trạng thái các Epic/Task cũ có tiền tố **`[ARCHIVE]`** hoặc label **`archived-old-scope`** (`SCRUM-5`–`15` và các subtask cũ trước `SCRUM-1700`), trừ khi người dùng yêu cầu tường minh.

---

## 2. Quy trình Bắt buộc khi Member gửi mã `SCRUM-xxxx`

Khi lập trình viên dán mã `SCRUM-xxxx` và yêu cầu hỗ trợ code:
1. **Đọc ngữ cảnh đầy đủ trước khi code:**
   - Gọi `twg jira workitem get SCRUM-xxxx` để đọc Summary, Description, Parent Epic/Task, Priority, Labels.
   - Đối chiếu với [GrowerLink_Traceability_Matrix_Jira_Figma.md](./GrowerLink_Traceability_Matrix_Jira_Figma.md) để nắm đúng **bảng DB (`01_schema.sql`)**, **màn hình Figma (`node-id`)**, và **NFR/Business Rule** liên quan.
2. **Tuân thủ Socratic Gate & Happy-Path Only (theo `farmx-api/AGENTS.md`):**
   - Nếu member chỉ dán mã `SCRUM-xxxx` mà chưa nêu phương án kỹ thuật → **KHÔNG viết full code ngay**. Hỏi lại 2–3 câu ngắn (Input/Output, Geographic Scope, Business Rule áp dụng).
   - Khi viết code, ưu tiên luồng **happy-path gọn gàng** và giải thích ngắn 2–3 dòng luồng dữ liệu để member hiểu và tự hoàn thiện edge case.
3. **Không tự ý đóng ticket (`Done`) khi chưa kiểm chứng:**
   - Chỉ chuyển trạng thái sang `In Progress` khi bắt đầu làm, hoặc `In Review` kèm comment link PR sau khi đã chạy `npm run build` / test pass 100%.

---

## 2B. Quy trình Git + Jira Khép kín (6 Bước Bắt buộc cho Agent)

Mỗi khi thực hiện 1 Subtask `SCRUM-xxxx`, Agent phải chạy đúng trình tự 6 bước sau:

1. **Tạo nhánh sạch từ `dev` mới nhất** *(tuyệt đối không code trực tiếp trên `main`/`dev`)*:
   ```bash
   git checkout dev && git pull origin dev
   git checkout -b feat/SCRUM-xxxx-mo-ta-ngan   # hoặc fix/SCRUM-xxxx-mo-ta-ngan cho Bug
   ```
2. **Nhận việc & chuyển Jira sang `In Progress`:**
   ```powershell
   $env:TWG_AGENT_DEFAULTS='1'
   twg jira workitem update --id SCRUM-xxxx --assignee me --status "In Progress"
   ```
3. **Code đúng phạm vi 1 Subtask (`≤ 500 dòng`):** Tuân thủ `AGENTS.md`, `docs/architecture/*.md`, không sửa `01_schema.sql` hay format ID liên nhóm nếu chưa được Khánh duyệt.
4. **Kiểm chứng & ghi `docs/validation.md`:**
   - `farmx-api` / `farmx-web`: chạy `npm run build` pass 100%.
   - `farmx-mobile`: chạy `npx tsc --noEmit` không lỗi.
   - Ghi 1 dòng kết quả kiểm chứng thật vào `docs/validation.md`.
5. **Commit chuẩn & Mở PR vào `dev`:**
   ```bash
   git add -A
   git commit -m "feat(<module>): [SCRUM-xxxx] mô tả ngắn gọn"
   git push -u origin feat/SCRUM-xxxx-mo-ta-ngan
   gh pr create --base dev --title "feat(<module>): [SCRUM-xxxx] mô tả ngắn gọn" --body "Tóm tắt 3 dòng luồng dữ liệu & kết quả verify."
   ```
6. **Comment link PR & chuyển Jira sang `In Review`** *(không tự chuyển `Done` — chờ Reviewer merge & QA nghiệm thu)*:
   ```powershell
   twg jira workitem update --id SCRUM-xxxx --status "In Review" --comment "PR opened: <URL_PR> (build PASS)" --comment-format plain
   ```

---

## 3. Bộ lệnh `twg` chuẩn cho Agent (PowerShell / Bash)

> Luôn set `TWG_AGENT_DEFAULTS=1` trước khi gọi `twg`.

```powershell
# 1. Xem chi tiết 1 ticket Jira
$env:TWG_AGENT_DEFAULTS='1'
twg jira workitem get SCRUM-1715

# 2. Lọc toàn bộ task GrowerLink trong 1 Sprint cụ thể
twg jira workitem query --jql "project = SCRUM AND labels = GrowerLink AND labels = Sprint-1 ORDER BY key ASC" --limit 50

# 3. Chuyển trạng thái & comment link PR sau khi build pass
twg jira workitem update --id SCRUM-1715 --status "In Progress"
twg jira workitem update --id SCRUM-1715 --comment "PR opened: https://github.com/lqkhanh295/farmx-api/pull/xx (npm run build PASS)" --comment-format plain

# 4. Log Bug chuẩn GrowerLink
twg jira workitem create --space SCRUM --type Bug `
  --summary "[BUG][GL-1B-02] Mô tả lỗi ngắn gọn" `
  --priority High `
  --labels "GrowerLink,WP2,BE" `
  --description-format plain `
  --description "Environment: ...\nSteps: ...\nActual: ...\nExpected: ..."

# 5. Tạo Subtask mới dưới 1 Task cha (chỉ khi cần chia nhỏ thêm)
twg jira workitem create --space SCRUM --type Subtask `
  --parent SCRUM-1720 `
  --summary "[BE] Mô tả đầu việc nhỏ (< 1 ngày)" `
  --labels "GrowerLink,BE,Sprint-2"
```

---

## 4. Quy tắc An toàn & Chống Trùng lặp (Agent Safety Rules)

1. **Chống tạo trùng ticket:** Trước khi chạy `twg jira workitem create` (đặc biệt với Bug hoặc Subtask), **luôn query kiểm tra** xem đã có issue tương tự chưa.
2. **Không dùng JQL không giới hạn (Unbounded JQL):** Luôn có điều kiện `project = SCRUM` (nếu không Jira API sẽ trả lỗi `TWG_TOOL_EXECUTION_FAILED`).
3. **Không xóa dữ liệu hàng loạt:** Tuyệt đối không chạy `twg jira workitem delete` hay `twg jira sprint delete` trừ khi người dùng ra lệnh rõ ràng bằng mã ticket/sprint cụ thể.
4. **Bảo mật:** Không bao giờ in, log, hoặc dán OAuth token, mật khẩu DB, file `.env`, hay dữ liệu CCCD thật vào Jira Description/Comment.
5. **Nếu `twg` báo lỗi auth/token:** Dừng lại và báo người dùng chạy `twg doctor` / đăng nhập lại trong terminal của họ; không tìm cách bypass auth.
