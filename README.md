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
| `docs/design/DESIGN.md` | Quy định giao diện chung: 6 theme, màu, chữ, bo góc, bóng, chuyển động, component, quy tắc cho người dyslexia |
| `docs/design/pages/` | Quy định riêng từng trang: trang chủ, trang đọc, luyện âm, thành tựu |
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
   | `GOOGLE_CLIENT_ID` | Client ID của Google OAuth để bật đăng nhập bằng Google. Để trống thì tắt tính năng |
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

#### Đăng nhập bằng Google

Cần một Client ID OAuth từ [Google Cloud Console](https://console.cloud.google.com/apis/credentials) (loại *Web application*, Authorized JavaScript origins gồm `http://localhost:5173`):

1. Backend: `GOOGLE_CLIENT_ID=<client id>` trong `.env` (xem `.env.example`), khởi động lại server.
2. Frontend: `VITE_GOOGLE_CLIENT_ID=<cùng client id>` trong `frontend/.env.local`, khởi động lại `npm run dev`.

Thiếu một trong hai thì nút Google không hiện và API trả 503. Tài khoản Google trùng email tài khoản đã có sẽ được nối vào tài khoản đó.

### Kiểm thử

- Backend: `python -m pytest` ở gốc (cần PostgreSQL; test tự tạo database `hci_db_test`).
- Frontend: `npm run lint`, `npx tsc -b`, `npm run test` trong `frontend/`.

## Ghi chú tính năng

### Nhập tài liệu Word DOCX

Trang chủ hỗ trợ tải `.docx` qua nút **Tải file** hoặc kéo thả vào ô nhập, bên cạnh PDF/ảnh. Backend đọc trực tiếp chữ và cấu trúc Word; không cần Groq, Tesseract, Microsoft Word hoặc LibreOffice cho luồng này.

Nếu vừa pull mã về và đã có venv, cài dependency mới rồi khởi động lại backend:

```powershell
.\.venv\Scripts\python.exe -m pip install python-docx==1.2.0
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Dependency cũng có trong `requirements.txt`. Không cần thêm biến môi trường hoặc migration database cho DOCX.

- Giữ thứ tự đoạn, tiêu đề, danh sách, bảng đơn giản và ảnh nhúng. Câu ngắn thông thường không bị đoán thành tiêu đề; ngắt dòng thủ công được giữ, văn bản tự dàn lại khi đổi font/độ rộng.
- Nguồn tài liệu và từ lưu vào sổ Từ khó có giá trị `word`. Số trang để trống vì không render trang Word gốc.
- Ảnh được giữ để xem, chưa OCR chữ trong ảnh. Bảng gộp ô chuyển thành văn bản theo hàng; bảng lồng chuyển thành chữ trong ô, kèm cảnh báo. Danh sách nhiều cấp được làm phẳng; kiểu số đặc biệt được chuẩn hóa.
- Chưa hỗ trợ `.doc` cũ, textbox, công thức và đối tượng nhúng. Lưu thành `.docx` không có mật khẩu trước khi tải. Header/footer, chú thích chân trang và bố cục trang gốc chưa được đưa vào chế độ đọc. Với tracked changes, lấy phần chữ mới, bỏ phần chữ đã xóa và có thông báo; thay đổi cấu trúc/bảng chưa được tái hiện đầy đủ.
- TTS/popup/thước đọc dùng được trên các đoạn chữ; highlight/chọn từ theo ô bảng chưa được bổ sung trong bản nhập này.
- Giới hạn tải tệp vẫn là `MAX_UPLOAD_MB` (mặc định 10 MB); DOCX có thêm giới hạn giải nén 50 MB, 2048 thành phần, 200.000 ký tự và 5.000 block để tránh tài liệu quá lớn.

Kiểm tra parser và HTTP DOCX (không cần database):

```powershell
.\.venv\Scripts\python.exe -m pytest tests/test_docx_extraction.py -q
```

Kiểm thử Chrome có backend thật: chạy backend trước, rồi trong `frontend`:

```powershell
$env:DOCX_API_URL='http://127.0.0.1:8000'
npx playwright test e2e/docx-import.spec.ts
```

Ca tích hợp này chỉ chạy khi đặt `DOCX_API_URL`; các ca frontend còn lại không cần bật backend chỉ vì có thêm tính năng DOCX.

### Highlight và popup chọn từ

Trong trang đọc, bấm một từ hoặc bôi chọn cụm từ trong cùng một đoạn, rồi bấm **Đánh dấu** trong popup. Chọn lại phần đã đánh dấu để **Bỏ đánh dấu**. Thao tác này dùng được khi chưa đăng nhập và không gọi Groq. **Lưu vào Từ khó** là thao tác riêng để thêm từ và nghĩa vào sổ Từ khó.

Dấu highlight giữ đúng vị trí đã chọn, kể cả từ lặp lại hoặc đoạn có emoji. Dấu được giữ khi đóng popup, đổi font/màu hoặc chuyển giữa trang đọc và Từ khó. Hiện dấu thuộc tài liệu đang mở trong `DocumentProvider`; tải lại trang, mở tài liệu mới hoặc bỏ tài liệu sẽ kết thúc phiên tài liệu này. Chưa có đồng bộ highlight lên backend.

Popup dùng mẫu **Ưu tiên nghĩa** bản gọn: rộng tối đa 390px, phần nghĩa 17px, dòng giãn 1.65; Nghe/Đánh dấu/Giải nghĩa gọn ở trên và một nút Lưu vào Từ khó ở dưới. Mục **Xem câu gốc** mở câu chứa đúng vùng đã chọn, có tô rõ từ trong câu. Màu theo theme đang dùng.

Popup tự chọn phía trên/dưới theo khoảng trống và chiều cao nội dung thực tế, đo lại khi có kết quả, mở câu gốc hoặc đổi kích thước cửa sổ. Tiêu đề và nút thao tác giữ cố định; nghĩa/ví dụ cuộn riêng, có gợi ý khi còn nội dung bên dưới. Khi lưu từ, giữ nguyên nghĩa đã tải. Phần triển khai và kiểm tra giao diện này tập trung vào máy tính.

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
| Mặc định trang đọc | Phông, giãn chữ, độ rộng cột mặc định ở frontend (`DEFAULTS`) và backend (`app/schemas/display_settings.py`) chưa khớp nhau |
