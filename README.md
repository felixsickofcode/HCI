# LexiEase: trợ lý đọc tiếng Việt cho người dyslexia

Bài tập lớn môn **Tương tác người – máy (HCI)**: *Multi-Profile Inclusive Reading Assistant for Vietnamese*.

Ứng dụng web giúp đọc văn bản tiếng Việt dễ hơn: mở văn bản dán, PDF hoặc ảnh thành trang đọc tập trung; tùy chỉnh font, cỡ chữ, khoảng cách, màu nền; thước đọc; đọc to; giải nghĩa và lưu từ khó; tóm tắt; học âm đa giác quan (phonics). Đây là công cụ hỗ trợ đọc theo thiết kế phổ quát, **không có chức năng chẩn đoán hay can thiệp y khoa**.

| Phần | Thư mục | Công nghệ |
|---|---|---|
| Frontend | `frontend/` | React 19, TypeScript, Vite, Tailwind CSS 3, Storybook, Vitest, Playwright |
| Backend | gốc repo (`app/`, `alembic/`, `tests/`) | Python, FastAPI, SQLAlchemy 2, Alembic, PostgreSQL |

## Tài liệu

| File | Dành cho |
|---|---|
| `CLAUDE.md` | Quy tắc chung cho mọi AI và mọi người trong nhóm. Đọc trước khi code |
| `AGENTS.md` | Điểm vào cho Antigravity, Codex, Cursor; trỏ về `CLAUDE.md` |
| `docs/ui.md` | Quy tắc giao diện cho người dyslexia, token màu và chữ, component dùng chung |
| `docs/frontend.md` | Quy ước code frontend |
| `docs/backend.md` | Quy ước code backend, API, migration, kiểm thử |

## Cài đặt

### Cần cài trước

- Git.
- Python 3.12 trở lên, bản 64-bit từ [python.org](https://www.python.org/downloads/) (tick *Add python.exe to PATH*). Không dùng Python của MSYS2/Cygwin.
- PostgreSQL 16 trở lên. Nhớ mật khẩu tài khoản `postgres`.
- Node.js 22 (hoặc 20.19 trở lên).
- Tùy chọn: [Tesseract OCR](https://github.com/tesseract-ocr/tesseract) có dữ liệu tiếng Việt (`vie`), để đọc chữ từ ảnh. Không cài thì mọi chức năng khác vẫn chạy.

### Backend (Windows PowerShell, ở gốc repo)

1. Tạo database trống tên `hci_db` trong pgAdmin hoặc `psql` (`CREATE DATABASE hci_db;`). Không tạo bảng bằng tay.
2. Tạo môi trường và cài thư viện:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   python -m pip install -r requirements.txt
   ```
3. Tạo `.env` từ mẫu rồi sửa:
   ```powershell
   copy .env.example .env
   ```
   | Biến | Ý nghĩa |
   |---|---|
   | `DATABASE_URL` | `postgresql+psycopg://postgres:MAT_KHAU@localhost:5432/hci_db`. Ký tự đặc biệt trong mật khẩu phải mã hoá (`@` thành `%40`) |
   | `SECRET_KEY` | Chuỗi ngẫu nhiên dài ≥ 32 ký tự để ký JWT |
   | `BACKEND_CORS_ORIGINS` | Địa chỉ frontend, mặc định đã có `http://localhost:5173` |
   | `GROQ_API_KEY` | Khoá Groq cho giải nghĩa từ và tóm tắt bằng AI. Để trống thì hai chức năng này báo không khả dụng; tóm tắt trích câu (không dùng AI) vẫn chạy |
   | `TESSERACT_CMD` | Đường dẫn `tesseract.exe` nếu không có trong PATH |
4. Tạo bảng và chạy:
   ```powershell
   python -m alembic upgrade head
   python -m uvicorn app.main:app --reload
   ```
   Server chạy ở http://127.0.0.1:8000, Swagger ở http://127.0.0.1:8000/docs, kiểm tra sống ở `/health`.

### Frontend

```powershell
cd frontend
npm ci
npm run dev
```

Mở http://localhost:5173. Backend khác địa chỉ mặc định thì đặt `VITE_API_URL` trong `frontend/.env.local`.

### Kiểm thử

- Backend: `python -m pytest` ở gốc (cần PostgreSQL; test tự tạo database `hci_db_test`).
- Frontend: `npm run lint`, `npx tsc -b`, `npm run test` trong `frontend/`.

## Khắc phục sự cố

| Thông báo | Cách sửa |
|---|---|
| `'alembic'` / `'uvicorn' is not recognized` | Dùng `python -m alembic …`, `python -m uvicorn …`; kiểm tra `python -c "import sys; print(sys.executable)"` ra đường dẫn trong `.venv\Scripts` |
| PowerShell không cho chạy `Activate.ps1` | `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| `No matching distribution found for psycopg-binary` | Python không phải bản chuẩn của python.org. Xoá `.venv`, tạo lại bằng Python python.org |
| `ValidationError … DATABASE_URL Field required` | Chưa có `.env`, hoặc chạy lệnh ngoài thư mục gốc |
| `password authentication failed for user "postgres"` | Sai mật khẩu trong `.env` (nhớ mã hoá ký tự đặc biệt) |
| `database "hci_db" does not exist` | Chưa tạo database (bước 1) |
| `connection refused` | PostgreSQL chưa chạy: mở *Services*, Start dịch vụ `postgresql-x64-…` |
| `Multiple head revisions are present` | Hai migration cùng nối vào một gốc, xem `docs/backend.md` mục 4 |
| `Can't locate revision identified by '…'` | Xoá và tạo lại database rồi `python -m alembic upgrade head` |
| `pytest`: `permission denied to create database` | Tự tạo `hci_db_test` bằng pgAdmin |
| Frontend báo lỗi CORS | Thêm địa chỉ frontend vào `BACKEND_CORS_ORIGINS` trong `.env`, khởi động lại backend |
| Cổng 8000 đã bận | `python -m uvicorn app.main:app --reload --port 8001` và đặt `VITE_API_URL=http://localhost:8001` |

## Việc còn mở

| Vấn đề | Ghi chú |
|---|---|
| Cam kết quyền riêng tư | Bản đề xuất cam kết cài đặt chỉ lưu trên trình duyệt, nhưng API `display-settings` lưu trên máy chủ khi đăng nhập. Cần nhóm xác nhận và ghi vào báo cáo |
| Có lưu văn bản người dùng nhập trên máy chủ không | Đề xuất giai đoạn đầu không lưu: máy chủ chỉ trích xuất và trả về, không ghi vào database hay log |
| Kiểu chữ viết trong bài học phonics | Đang dùng chữ in thường; cần giáo viên xác nhận có dùng mẫu chữ tiểu học của Bộ GD&ĐT không |
| Thứ tự nét chữ | Cần kiểm tra toạ độ và thứ tự nét trong SVG của từng chữ |
| Từ khoá cho mỗi âm | Ví dụ âm "m" dùng "mèo" hay "mẹ" |
| Âm thanh bài học | Cần file thu âm người thật thay cho file tạm `silence.wav` |
| Các phương án thiết kế chưa chốt | Font, theme, mặc định trang đọc, cỡ chữ nhỏ nhất: xem `docs/ui.md` mục 8 |
