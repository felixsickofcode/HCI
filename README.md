# LexiEase

**Trợ lý đọc và luyện tiếng Việt dành cho người gặp khó khăn khi đọc.**

LexiEase là đồ án môn **Tương tác Người – Máy (HCI)**, hướng đến người đọc tiếng Việt có chứng khó đọc (dyslexia) hoặc gặp khó khăn khi theo dõi văn bản dài. Ứng dụng chuyển tài liệu sang trang đọc có thể tùy chỉnh, đồng thời cung cấp bài luyện đọc hiểu và học âm theo từng bước.

[Tính năng](#tính-năng) · [Ảnh giao diện](#ảnh-giao-diện) · [Cài đặt](#cài-đặt) · [Kiểm thử](#kiểm-thử)

![Trang chủ LexiEase với ô dán văn bản và nút tải tệp Word, PDF hoặc ảnh](docs/screenshots/trang-chu.png)

## Tính năng

| Tính năng | Bạn có thể làm gì? |
| --- | --- |
| **Nhập tài liệu** | Dán văn bản, tải Word (`.docx`), PDF hoặc ảnh PNG, JPEG, WebP. Trình đọc dàn lại nội dung theo chiều rộng cột và cung cấp mục lục khi nhận diện được tiêu đề. |
| **Đọc tập trung** | Chọn một trong sáu bảng màu, đổi phông và cỡ chữ, chỉnh giãn dòng, giãn chữ, giãn từ và độ rộng trang. Dùng thước đọc để làm nổi bật 1–3 dòng hoặc bật phân biệt các chữ dễ nhầm `b`, `d`, `p`, `q`. |
| **Nghe, tra từ và tóm tắt** | Nghe văn bản đọc thành tiếng, đánh dấu từ hay cụm từ trong bài, tra nghĩa theo ngữ cảnh và lưu vào sổ Từ khó để ôn lại. Chọn tóm tắt trích câu hoặc tóm tắt bằng AI. |
| **Luyện đọc hiểu** | Chọn bài đọc theo chủ đề và độ khó, luyện từng câu, trả lời câu hỏi có dẫn chiếu về văn bản và chọn phần cần ôn lại. |
| **Học đa giác quan** | Luyện âm và dấu thanh qua nghe mẫu, xem nét chữ và làm bài chọn đáp án. Người dùng đã đăng nhập có thể thu âm để nhận phản hồi khi dịch vụ nhận dạng được cấu hình. |
| **Theo dõi tiến độ** | Xem kết quả bài đọc, tiến độ từng bài và chương, cùng các mốc thành tựu. Cài đặt hiển thị, sổ từ và kết quả học được lưu theo tài khoản khi đăng nhập. |
| **Gợi ý vị trí đọc tiếp** | Bật **Chế độ nhắc nhở** thử nghiệm và hiệu chuẩn webcam để ứng dụng gợi ý đoạn đang đọc dở khi bạn quay lại. Hình ảnh webcam được xử lý trong trình duyệt. |

## Ảnh giao diện

### Trình đọc và tùy chỉnh hiển thị

Tài liệu Word mẫu được mở với phông Lexend và nền Kem ấm. Bảng bên phải chỉnh bố cục chữ, thanh dưới điều khiển phần đọc thành tiếng.

![Trình đọc tài liệu Word với bảng chỉnh phông chữ, màu nền, khoảng cách và độ rộng trang](docs/screenshots/trinh-doc.png)

### Thư viện bài đọc

Chọn bài trong thư viện để mở trình đọc và bắt đầu phần luyện đọc.

![Thư viện bài đọc với bộ lọc độ khó, chủ đề và các thẻ bài có minh họa](docs/screenshots/thu-vien-bai-doc.png)

<details>
<summary>Xem thêm thước đọc, bài luyện và tiến độ</summary>

**Thước đọc**

![Thước đọc giữ ba dòng văn bản sáng rõ và làm mờ phần xung quanh](docs/screenshots/thuoc-doc.png)

**Luyện đọc hiểu**

![Câu hỏi đọc hiểu và các lựa chọn trả lời trong trình đọc](docs/screenshots/luyen-doc-hieu.png)

**Học đa giác quan**

![Bài nhận diện âm tiếng Việt với năm bước luyện âm, chữ a và nút phát lại](docs/screenshots/hoc-da-giac-quan.png)

**Tiến độ học**

![Bản đồ hành trình học âm theo bảy vùng đất](docs/screenshots/tien-do-hoc.png)

</details>

## Cài đặt

Cần **Git**, **Python 3.12**, **PostgreSQL 16 trở lên** và **Node.js 22.12 trở lên**. Cài thêm **Tesseract OCR** với dữ liệu ngôn ngữ `vie` và `eng` nếu muốn đọc ảnh hoặc PDF scan.

```bash
git clone https://github.com/felixsickofcode/HCI.git
cd HCI
```

### 1. Tạo cơ sở dữ liệu

Chạy lệnh sau trong pgAdmin hoặc `psql` bằng tài khoản PostgreSQL có quyền tạo database.

```sql
CREATE DATABASE hci_db;
```

### 2. Chuẩn bị backend

Chạy từ thư mục gốc chứa `requirements.txt`. Nếu đã có tệp `.env`, mở tệp hiện tại và đối chiếu với mẫu.

**Windows PowerShell**

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

**macOS hoặc Linux**

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cp .env.example .env
```

Điền thông tin database và khóa ký JWT vào `.env` vừa tạo. Danh sách biến có sẵn trong [`.env.example`](.env.example).

```dotenv
DATABASE_URL=postgresql+psycopg://postgres:MAT_KHAU@localhost:5432/hci_db
SECRET_KEY=THAY_BANG_KHOA_NGAU_NHIEN
BACKEND_CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Mã hóa URL cho ký tự đặc biệt trong mật khẩu PostgreSQL, ví dụ `@` thành `%40`. Có thể tạo `SECRET_KEY` bằng `python -c "import secrets; print(secrets.token_hex(32))"`.

Áp dụng migration rồi chạy API trong terminal này.

```powershell
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Trên macOS hoặc Linux, dùng `.venv/bin/python` ở đầu hai lệnh. Swagger UI chạy tại [`127.0.0.1:8000/docs`](http://127.0.0.1:8000/docs). Dùng [`/health`](http://127.0.0.1:8000/health) để kiểm tra API và [`/health/ready`](http://127.0.0.1:8000/health/ready) để kiểm tra kết nối PostgreSQL.

### 3. Chạy frontend

Mở terminal thứ hai tại thư mục gốc.

```bash
cd frontend
npm ci
npm run dev
```

Mở [`http://localhost:5173`](http://localhost:5173). Nếu đổi địa chỉ API, đặt `VITE_API_URL` trong `frontend/.env.local`. Nếu đổi địa chỉ hoặc cổng frontend, thêm origin tương ứng vào `BACKEND_CORS_ORIGINS` rồi khởi động lại backend.

### 4. Thử các luồng chính

1. Dán một đoạn văn ở trang chủ hoặc tải [Word mẫu](demo-samples/demo-van-ban-doc.docx), [PDF mẫu](demo-samples/demo-doc-chuan.pdf) hay [ảnh mẫu](demo-samples/demo-trang-sach.png). Ảnh cần OCR.
2. Mở **Giao diện** để đổi màu nền và phông chữ. Mở **Hỗ trợ đọc** trong trình đọc để thử thước đọc. Bấm một từ hoặc bôi chọn cụm từ để đánh dấu.
3. Vào **Hỗ trợ đọc** trên thanh điều hướng để chọn bài trong thư viện hoặc vào **Học đa giác quan** để thử bài luyện âm.

### Tích hợp tùy chọn

| Tính năng | Cấu hình |
| --- | --- |
| **OCR ảnh và PDF scan** | Cài Tesseract và kiểm tra `tesseract --list-langs` có `vie`, `eng`. Đặt `TESSERACT_CMD` nếu tệp thực thi chưa có trong `PATH`. |
| **Giải nghĩa, tóm tắt AI, nhận dạng giọng nói** | Đặt `GROQ_API_KEY` trong `.env` ở backend. Giải nghĩa, tóm tắt và gửi bài thu âm qua API yêu cầu đăng nhập. Tóm tắt trích câu vẫn dùng được khi đăng nhập mà chưa cấu hình Groq. |
| **Azure Speech cho phản hồi phát âm** | Đặt `WORD_READING_PROVIDER=azure` và `AZURE_SPEECH_KEY`, sau đó khai báo `AZURE_SPEECH_REGION` hoặc `AZURE_SPEECH_ENDPOINT`. Phạm vi tích hợp được mô tả trong [tài liệu luyện đọc từ](docs/modules/word-reading.md). |
| **Đăng nhập Google** | Tạo OAuth Client ID loại **Web application**, thêm origin frontend vào **Authorized JavaScript origins** rồi đặt cùng ID cho `GOOGLE_CLIENT_ID` ở backend và `VITE_GOOGLE_CLIENT_ID` trong `frontend/.env.local`. Khởi động lại cả hai tiến trình. |
| **Đọc thành tiếng** | Trình đọc dùng giọng của trình duyệt và hệ điều hành. API đọc thành tiếng dùng `edge-tts`, cần Internet và đăng nhập. |
| **Webcam và micro** | Mở ứng dụng qua `localhost` hoặc HTTPS và cấp quyền thiết bị trong trình duyệt. Webcam cần hiệu chuẩn trước khi dùng gợi ý vị trí đọc tiếp. |

<details>
<summary>Khắc phục sự cố khi chạy local</summary>

| Triệu chứng | Cách kiểm tra |
| --- | --- |
| `DATABASE_URL Field required` | Kiểm tra `.env` nằm cùng `requirements.txt` và lệnh backend chạy từ thư mục gốc. |
| `connection refused` hoặc sai mật khẩu PostgreSQL | Kiểm tra dịch vụ PostgreSQL, cổng, tên database, tài khoản và mật khẩu trong `DATABASE_URL`. |
| Frontend báo lỗi CORS | Đối chiếu chính xác giao thức, hostname và cổng với `BACKEND_CORS_ORIGINS`. |
| API cổng 8000 đang bận | Thêm `--port 8001` vào lệnh Uvicorn và đặt `VITE_API_URL=http://localhost:8001` trong `frontend/.env.local`. |
| PowerShell chặn `npm.ps1` | Dùng `npm.cmd ci` và `npm.cmd run dev`. |
| Ảnh hoặc PDF scan báo lỗi OCR | Kiểm tra đường dẫn Tesseract và dữ liệu `vie`, `eng`. Thử PDF có lớp chữ hoặc DOCX để kiểm tra riêng luồng nhập tệp. |

</details>

## Kiến trúc

| Thành phần | Công nghệ | Mã nguồn |
| --- | --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS | [`frontend/src/`](frontend/src/) |
| API | FastAPI, Pydantic, Uvicorn, JWT | [`app/api/v1/`](app/api/v1/) |
| Dữ liệu | PostgreSQL, SQLAlchemy, Alembic | [`app/models/`](app/models/), [`alembic/versions/`](alembic/versions/) |
| Xử lý tài liệu và âm thanh | `pdfplumber`, PDFium, `python-docx`, Tesseract, Web Speech, `edge-tts` | [`app/services/`](app/services/), [`frontend/src/lib/`](frontend/src/lib/) |

Khi tải tệp, frontend gửi tài liệu đến API `POST /api/v1/documents/extract-text`. Backend trả về các khối như đoạn văn, tiêu đề, danh sách, bảng và ảnh để trình đọc dàn lại theo cài đặt hiển thị. Văn bản dán được tạo thành tài liệu ngay ở frontend. API còn xử lý xác thực, dữ liệu học và các tích hợp giọng nói hoặc AI.

### Phạm vi hỗ trợ và dữ liệu

- Mặc định tệp tải lên tối đa **10 MB**, PDF tối đa **100 trang** và OCR tối đa **10 trang PDF**. Kết quả phụ thuộc chất lượng ảnh và bố cục gốc. Với Word, nên dùng `.docx` không khóa mật khẩu. Tiêu đề, đoạn, danh sách, bảng đơn giản và ảnh nhúng được hỗ trợ, còn bố cục trang gốc có thể thay đổi khi hiển thị.
- Backend dùng tệp tải lên trong bước trích xuất. Trình duyệt giữ nội dung đã trích xuất và dấu tô sáng trong phiên của tab khi dung lượng cho phép.
- Khi sử dụng tính năng AI hoặc nhận dạng giọng nói, backend gửi phần văn bản hoặc đoạn thu cần xử lý tới dịch vụ đã cấu hình. Phản hồi nhận dạng giúp người học đối chiếu với từ hoặc câu đang luyện.

## Kiểm thử

**Backend** · chạy ở thư mục gốc với Python trong môi trường ảo.

```bash
python -m pytest
python -m pytest -m no_db
```

Lệnh đầu chạy bộ kiểm thử đầy đủ, gồm các ca tích hợp dùng database riêng có hậu tố `_test`. Lệnh thứ hai chỉ chạy các ca được đánh dấu không cần PostgreSQL. Có thể chỉ định DB test bằng `TEST_DATABASE_URL`.

**Frontend** · chạy trong `frontend/`.

```bash
npm run lint
npm run test
npm run build
npx playwright install chromium
npx playwright test
```

`npm run build` kiểm tra kiểu TypeScript và tạo bản build trong `frontend/dist/`. Playwright tự khởi động Vite nếu chưa có server. Ca tích hợp DOCX cần API đang chạy và biến `DOCX_API_URL`. Chạy `npm run storybook` để xem component tại cổng `6006`.

## Tài liệu và đóng góp

- [Thiết kế giao diện](docs/design/DESIGN.md) và [quy ước frontend](docs/frontend.md).
- [Quy ước backend và migration](docs/backend.md) và [danh mục tài liệu kỹ thuật](docs/README.md).
- [Trình đọc tài liệu](docs/modules/document-reader.md), [thư viện bài đọc](docs/modules/reading-lessons.md) và [kết quả học tập](docs/modules/learning-summary.md).
- Để đóng góp, tạo nhánh tính năng và mở pull request vào `main` sau khi chạy các kiểm tra liên quan. Quy ước làm việc của nhóm được ghi trong [`CLAUDE.md`](CLAUDE.md).

## Nhóm phát triển

Đồ án môn **Tương tác Người – Máy (HCI)** của **Nguyễn Khánh Phong**, **Bùi Đức Anh**, **Bùi Quang Minh** và **Đỗ Hồng Quân**.
