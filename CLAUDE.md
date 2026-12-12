# LexiEase: hướng dẫn chung cho AI

Web app hỗ trợ đọc tiếng Việt cho người dyslexia: trang đọc tùy chỉnh, đọc to, tra từ, tóm tắt, học âm (phonics).
- Frontend: `frontend/` (React 19, TypeScript, Vite, Tailwind 3).
- Backend: thư mục gốc (FastAPI, SQLAlchemy, Alembic, PostgreSQL).

Cả nhóm 4 người, mỗi người một AI (Claude Code, Antigravity…), cùng dùng file này. Code mới theo quy tắc ở đây, kể cả khi code cũ xung quanh viết khác.

## Đọc thêm khi nào

| Khi làm | Đọc trước |
|---|---|
| Bất cứ thứ gì người dùng nhìn thấy: màu, chữ, khoảng cách, component | `docs/design/DESIGN.md`, và `docs/design/pages/<trang>.md` nếu sửa trang đó |
| Viết code trong `frontend/` | `docs/frontend.md` |
| Sửa `app/`, `alembic/`, `tests/`, API, database | `docs/backend.md` |
| Cài máy mới, chạy dự án lần đầu | `README.md` |

Việc giao diện trong frontend thì đọc cả `docs/design/DESIGN.md` và `docs/frontend.md`.

## Code đặt ở đâu

Chi tiết và đặt tên file: `docs/frontend.md` mục 2–3, `docs/backend.md` mục 1, 5.

Frontend (`frontend/src/`):
- `screens/<Ten>/<Ten>.tsx`: một màn hình một thư mục. Component, hook chỉ màn đó dùng đặt cạnh nó (`screens/<Ten>/components/`, `screens/<Ten>/useX.ts`); màn thứ hai cần thì chuyển lên `components/` hoặc `hooks/`.
- `components/common/`: UI dùng chung, không biết nghiệp vụ. `components/layout/`: khung trang, điều hướng. `components/<miền>/`: component theo nghiệp vụ (`phonics/`, `reading/`, `vocabulary/`).
- `hooks/`: hook dùng ở nhiều màn.
- `lib/`: logic thuần và gọi API, không JSX.
- `data/`: nội dung thật (bài học, glyph). `mocks/`: dữ liệu mẫu chỉ cho story và test, không import trong code chạy thật.
- Test, story đặt cạnh file được test (`X.test.tsx`, `X.stories.tsx`); e2e trong `frontend/e2e/`.

Backend (`app/`), mỗi yêu cầu đi theo thứ tự:
- `api/v1/endpoints/<ten>.py`: nhận yêu cầu, trả phản hồi, không chứa luật.
- `schemas/<ten>.py`: khuôn dữ liệu vào/ra, kế thừa `CamelModel`.
- `services/<ten>_service.py`: luật nghiệp vụ, ném lỗi từ `core/exceptions.py`.
- `repositories/<ten>_repository.py`: chỉ đọc/ghi database. Service không cần database thì bỏ lớp này.
- `models/<ten>.py`: bảng SQLAlchemy, nhớ import vào `models/__init__.py`.
- Test: `tests/test_<ten>.py` ở gốc repo.

## Lệnh

Frontend, chạy trong `frontend/`:
- `npm run dev`: mở ở http://localhost:5173
- `npm run lint`, `npx tsc -b`, `npm run test`: phải qua cả ba trước khi commit

Backend, chạy ở gốc sau khi kích hoạt `.venv`:
- `python -m uvicorn app.main:app --reload`: mở ở http://127.0.0.1:8000, Swagger ở `/docs`
- `python -m pytest`: phải qua trước khi commit
- `python -m alembic upgrade head`: áp migration mới

## Quy tắc bắt buộc

1. Style chỉ bằng class Tailwind dùng token trong `frontend/tailwind.config.js`. Cấm mã hex (`bg-[#FAF7F2]`), cấm màu mặc định của Tailwind (`stone-*`, `gray-*`, `amber-*`…), cấm `style={{ color: … }}`. `style` chỉ dành cho giá trị tính lúc chạy (width %, transform, biến CSS).
2. Có component trong `frontend/src/components/common/` thì dùng, không tự viết nút, ô nhập, thẻ với style riêng. Thiếu component thì báo nhóm, rồi thêm vào `common/` kèm story.
3. Chữ: không nghiêng, không căn đều hai bên, không in hoa cả câu, không nhỏ hơn cỡ tối thiểu, không `font-light`, không làm mờ chữ bằng opacity (`text-…/60`). Số cụ thể ở `docs/design/DESIGN.md`.
4. Trang mới theo cài đặt hiển thị của người dùng (`useDisplaySettings`), không cố định font hay màu nền.
5. Gọi backend qua `frontend/src/lib/api.ts`. Route chỉ khai báo trong `frontend/src/App.tsx`.
6. Chữ trên giao diện: tiếng Việt có dấu. Tên biến, hàm, file: tiếng Anh.
7. Làm đúng phạm vi việc được giao. Không tự refactor, đổi tên, di chuyển hay xoá file ngoài phạm vi. Code cũ trái quy tắc chỉ sửa khi đang sửa đúng chỗ đó.
8. Báo nhóm trước khi sửa file chung dễ xung đột (`frontend/tailwind.config.js`, `frontend/src/index.css`, `frontend/src/components/common/`, `frontend/src/App.tsx`, `frontend/src/context/`, `app/api/deps.py`, `app/api/v1/router.py`, `app/models/__init__.py`, `alembic/versions/`, `docs/`, file này) và trước khi thêm thư viện npm hoặc pip.
9. Trước khi commit: chạy lệnh kiểm tra ở mục Lệnh cho phần đã sửa; với giao diện, chạy thêm checklist cuối `docs/design/DESIGN.md`.
10. Không commit `.env`, `CLAUDE.local.md`, thư mục `.claude/`, `.agents/`.

## Git

- Không làm trực tiếp trên `main`. Nhánh: `feature/fr-xx-ten-ngan`, ví dụ `feature/fr-08-summarization`.
- Commit: `loại(phạm-vi): mô tả ngắn`, loại là `feat`, `fix`, `refactor`, `docs`, `test`, `chore`. Ví dụ: `fix(reader): bỏ chữ nghiêng trong trích dẫn`.
- Trước khi tách nhánh và trước khi mở PR: `git pull origin main`.
- PR vào `main`, ít nhất một bạn review. Mô tả PR ghi rõ đã sửa file chung nào (quy tắc 8).

## File cá nhân

Sở thích riêng (cách trả lời, đường dẫn trên máy mình) để ở `CLAUDE.local.md` (Claude Code) hoặc `.agents/rules/` (Antigravity). Hai chỗ này không được commit và không được ghi quy tắc trái với file này.
