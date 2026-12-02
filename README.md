# HCI Backend: Trợ lý đọc hiểu bao trùm đa hồ sơ cho tiếng Việt

Backend (FastAPI + PostgreSQL) của bài tập lớn môn **Tương tác người – máy (HCI)**:
*Multi-Profile Inclusive Reading Assistant for Vietnamese*.

Ứng dụng web giúp đọc văn bản tiếng Việt dễ chịu hơn: chuyển bài viết thành giao diện đọc tập trung, hỗ trợ nhiều hồ sơ đọc (đọc nhẹ nhàng, học tiếng Việt, đọc nhanh, chữ lớn), tùy chỉnh hiển thị, đọc to và tra từ ngay tại chỗ. Đây là công cụ hỗ trợ đọc theo triết lý thiết kế phổ quát, **không có chức năng chẩn đoán hay can thiệp y khoa**.

> Repo này hiện chứa **phần backend**. Frontend (React + TailwindCSS) đã nằm trong repo.

## Mục lục

1. [Công nghệ](#1-công-nghệ)
2. [Trạng thái chức năng](#2-trạng-thái-chức-năng)
3. [Cấu trúc thư mục](#3-cấu-trúc-thư-mục)
4. [Cài đặt và chạy](#4-cài-đặt-và-chạy)
5. [Cơ sở dữ liệu và migration](#5-cơ-sở-dữ-liệu-và-migration)
6. [API hiện có](#6-api-hiện-có)
7. [Kiểm thử](#7-kiểm-thử)
8. [Quy ước làm việc nhóm](#8-quy-ước-làm-việc-nhóm)
9. [Việc còn tồn đọng và điểm cần chốt](#9-việc-còn-tồn-đọng-và-điểm-cần-chốt)
10. [Khắc phục sự cố](#10-khắc-phục-sự-cố)

---

## 1. Công nghệ

| Thành phần | Công nghệ |
|---|---|
| Ngôn ngữ, framework | Python, FastAPI, Uvicorn |
| Cơ sở dữ liệu | PostgreSQL (driver `psycopg` 3) |
| ORM, migration | SQLAlchemy 2, Alembic |
| Kiểm tra dữ liệu, cấu hình | Pydantic, pydantic-settings |
| Băm mật khẩu | pwdlib (argon2) |
| Kiểm thử | pytest, httpx (`TestClient` của FastAPI) |
| Frontend (dự kiến) | React.js, TailwindCSS, Web Speech API cho đọc to |

Đã chạy được với **Python 3.14 (Windows, 64-bit, cài từ python.org)** và **PostgreSQL 18**.

## 2. Trạng thái chức năng

Mã chức năng theo bảng yêu cầu của nhóm. Bảng dưới chỉ ghi các chức năng ưu tiên **M** (bắt buộc) và tình trạng **phía backend**. Mỗi người cập nhật cột trạng thái khi merge.

| Mã    | Chức năng                                              | Backend                                                                              |
| ----- | ------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| FR-01 | Đăng nhập để đồng bộ (hoặc dùng ẩn danh, lưu trên máy) | Chưa làm (xem [mục 9](#9-việc-còn-tồn-đọng-và-điểm-cần-chốt)). Đã có CRUD người dùng |
| FR-02 | Nhập văn bản: dán, PDF, ảnh (OCR tiếng Việt)           | Chưa làm                                                                             |
| FR-03 | Tùy chỉnh hiển thị và chế độ tập trung tô sáng dòng    | Gần như thuần frontend, backend không cần                                            |
| FR-04 | Đọc thành tiếng tiếng Việt, tô sáng theo lời đọc       | Chưa làm                                                                             |
| FR-05 | Lưu hồ sơ cài đặt và áp dụng cho mọi tài liệu          | **Xong**: API `display-settings` (xem [mục 6](#6-api-hiện-có))                       |

Các chức năng ưu tiên S và C (giải thích từ khó, thư viện tài liệu, tóm tắt, phản hồi giọng đọc, hỏi đáp, câu hỏi kiểm tra hiểu, theo dõi tiến độ) làm sau.

## 3. Cấu trúc thư mục

```
HCI/
├── app/                              # toàn bộ code backend
│   ├── main.py                       # tạo ứng dụng FastAPI, gắn router, bắt lỗi chung, /health
│   ├── api/
│   │   ├── deps.py                   # lắp ráp: phiên DB -> repository -> service; xác định người dùng hiện tại
│   │   └── v1/
│   │       ├── router.py             # gom các nhóm endpoint
│   │       └── endpoints/
│   │           ├── users.py          # /users
│   │           └── display_settings.py   # /me/display-settings
│   ├── schemas/                      # khuôn dữ liệu vào/ra (Pydantic), kiểm tra dải giá trị
│   │   ├── user.py
│   │   └── display_settings.py
│   ├── services/                     # luật nghiệp vụ
│   │   ├── user_service.py
│   │   └── display_settings_service.py
│   ├── repositories/                 # truy cập database, không chứa luật nghiệp vụ
│   │   ├── user_repository.py
│   │   └── display_settings_repository.py
│   ├── models/                       # định nghĩa bảng (SQLAlchemy)
│   │   ├── user.py
│   │   └── display_settings.py
│   ├── db/
│   │   ├── base.py                   # lớp cha Base của mọi model
│   │   └── session.py                # kết nối PostgreSQL, hàm get_db (mỗi yêu cầu một phiên)
│   └── core/
│       ├── config.py                 # đọc cấu hình từ .env
│       ├── exceptions.py             # lỗi ứng dụng kèm mã HTTP
│       └── security.py               # băm và kiểm tra mật khẩu
├── alembic/                          # quản lý thay đổi cấu trúc database
│   ├── env.py
│   ├── script.py.mako                # khuôn file migration mới
│   └── versions/                     # mỗi file là một bước migration
├── tests/
│   ├── conftest.py                   # dùng database riêng *_test, dọn dữ liệu sau mỗi test
│   └── test_display_settings.py
├── alembic.ini
├── pytest.ini
├── requirements.txt
├── .env.example                      # mẫu cấu hình (copy thành .env)
└── test_main.http                    # file gọi thử cũ của PyCharm (đã lỗi thời)
```

### Kiến trúc 4 lớp

Mỗi yêu cầu đi qua các lớp theo thứ tự, mỗi lớp một việc:

```
Trình duyệt / Swagger
        │  HTTP + JSON
        ▼
  endpoints/*.py   nhận yêu cầu, trả phản hồi (không chứa luật)
        │  (schemas/*.py kiểm tra dữ liệu vào; sai thì trả 422)
        ▼
  services/*.py    luật nghiệp vụ (trùng email? không tìm thấy? hash mật khẩu...)
        ▼
  repositories/*.py   đọc/ghi database
        ▼
  models/*.py  ->  PostgreSQL
```

`api/deps.py` tự tạo và truyền các đối tượng xuống (dependency injection), nên endpoint không phải tự mở kết nối. Lỗi nghiệp vụ là các lớp con của `AppError` (`core/exceptions.py`), `main.py` chuyển chúng thành JSON `{"detail": "..."}` cùng mã HTTP tương ứng.

## 4. Cài đặt và chạy

### 4.1. Cần cài trước

- **Git**
- **Python 3.12 trở lên, bản 64-bit từ [python.org](https://www.python.org/downloads/)** (tick *Add python.exe to PATH*). Không dùng Python đi kèm MSYS2/Cygwin, vì không cài được các thư viện dựng sẵn (như `psycopg-binary`).
- **PostgreSQL 16 trở lên**. Nhớ mật khẩu tài khoản `postgres`.

### 4.2. Tạo database

Trong pgAdmin 4 hoặc `psql`, tạo một database trống tên `hci_db` (chỉ tạo database, **không tạo bảng bằng tay**):

```sql
CREATE DATABASE hci_db;
```

### 4.3. Lấy mã nguồn và cài thư viện (Windows PowerShell)

```powershell
git clone https://github.com/felixsickofcode/HCI.git
cd HCI

python -m venv .venv
.\.venv\Scripts\Activate.ps1

# Kiểm tra đang dùng đúng Python của venv (phải ra đường dẫn trong thư mục .venv\Scripts)
python -c "import sys; print(sys.executable)"

python -m pip install -r requirements.txt
```

- Nếu PowerShell không cho chạy script kích hoạt: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- macOS/Linux: `python3 -m venv .venv`, `source .venv/bin/activate`, `cp .env.example .env`.

### 4.4. Cấu hình `.env`

```powershell
copy .env.example .env
```

Mở `.env` (nằm cùng thư mục với `alembic.ini`) và sửa:

```
DATABASE_URL=postgresql+psycopg://postgres:MAT_KHAU_CUA_BAN@localhost:5432/hci_db
```

Mật khẩu có ký tự đặc biệt (`@ : / # ? %`) phải mã hóa, ví dụ `@` thành `%40`. **Không commit file** `.env` (đã nằm trong `.gitignore`).

### 4.5. Tạo bảng và chạy server

```powershell
alembic upgrade head
python -m uvicorn app.main:app --reload
```

- `alembic upgrade head` tạo toàn bộ bảng theo các file migration.
- Server chạy ở `http://127.0.0.1:8000`.
- **Trang Swagger** để xem và gọi thử API: `http://127.0.0.1:8000/docs`
- Kiểm tra sống: `http://127.0.0.1:8000/health` trả `{"status":"ok"}`.

> Nếu PowerShell báo `alembic`/`uvicorn` "is not recognized", hãy dùng dạng `python -m alembic ...` và `python -m uvicorn ...`, rồi kiểm tra lại bước kích hoạt venv (xem [mục 10](#10-khắc-phục-sự-cố)).

### 4.6. Nhập tài liệu Word DOCX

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

### 4.7. Highlight và popup chọn từ

Trong trang đọc, bấm một từ hoặc bôi chọn cụm từ trong cùng một đoạn, rồi bấm **Đánh dấu** trong popup. Chọn lại phần đã đánh dấu để **Bỏ đánh dấu**. Thao tác này dùng được khi chưa đăng nhập và không gọi Groq. **Lưu vào Từ khó** là thao tác riêng để thêm từ và nghĩa vào sổ Từ khó.

Dấu highlight giữ đúng vị trí đã chọn, kể cả từ lặp lại hoặc đoạn có emoji. Dấu được giữ khi đóng popup, đổi font/màu hoặc chuyển giữa trang đọc và Từ khó. Hiện dấu thuộc tài liệu đang mở trong `DocumentProvider`; tải lại trang, mở tài liệu mới hoặc bỏ tài liệu sẽ kết thúc phiên tài liệu này. Chưa có đồng bộ highlight lên backend.

Popup dùng mẫu **Ưu tiên nghĩa** bản gọn: rộng tối đa 390px, phần nghĩa 17px, dòng giãn 1.65; Nghe/Đánh dấu/Giải nghĩa gọn ở trên và một nút Lưu vào Từ khó ở dưới. Mục **Xem câu gốc** mở câu chứa đúng vùng đã chọn, có tô rõ từ trong câu. Màu theo theme đang dùng.

Popup tự chọn phía trên/dưới theo khoảng trống và chiều cao nội dung thực tế, đo lại khi có kết quả, mở câu gốc hoặc đổi kích thước cửa sổ. Tiêu đề và nút thao tác giữ cố định; nghĩa/ví dụ cuộn riêng, có gợi ý khi còn nội dung bên dưới. Khi lưu từ, giữ nguyên nghĩa đã tải. Phần triển khai và kiểm tra giao diện này tập trung vào máy tính.

## 5. Cơ sở dữ liệu và migration

Hiện có hai bảng:

| Bảng | Nội dung |
|---|---|
| `users` | Người dùng: email (duy nhất), họ tên, mật khẩu đã băm, trạng thái, thời điểm tạo/sửa |
| `display_settings` | Cài đặt hiển thị đã lưu, **mỗi người một dòng**. Khóa chính là `user_id` (khóa ngoại tới `users.id`, xóa user thì xóa theo); cột `settings` kiểu JSONB |

Bảng `alembic_version` do Alembic tự tạo để nhớ database đang ở bước migration nào.

### Lệnh thường dùng

```powershell
alembic current                                   # database đang ở bước nào
alembic heads                                     # các "đầu" của chuỗi migration (phải đúng 1)
alembic upgrade head                              # áp dụng mọi migration mới
alembic downgrade -1                              # lùi một bước
alembic revision --autogenerate -m "mô tả ngắn"   # sinh migration từ thay đổi trong models/
```

### Quy tắc khi sửa cấu trúc database

1. **Tạo model mới thì phải thêm một dòng import vào** `app/models/__init__.py`**.** Nếu quên, `--autogenerate` sinh ra migration rỗng mà không báo lỗi.
2. **Luôn mở và đọc file migration vừa sinh** trước khi commit.
3. **Trước khi tạo migration:** `git pull origin main`, rồi `alembic heads` phải ra đúng **một** đầu.
4. **Hai người cùng tạo migration từ một bản gốc sẽ ra hai "đầu"** và `alembic upgrade head` báo `Multiple head revisions are present`. Người merge **sau** mở file migration của mình, đổi `down_revision` thành revision mới nhất của `main`, rồi chạy lại `alembic heads` cho đến khi chỉ còn một đầu. Hoặc dùng `alembic merge -m "merge heads" <rev_a> <rev_b>`.
5. Mỗi người dùng **database riêng trên máy mình**. Khi đổi nhánh mà gặp `Can't locate revision ...`, cách nhanh nhất là xóa và tạo lại `hci_db` rồi `alembic upgrade head`.

## 6. API hiện có

Tiền tố chung: `/api/v1`. Xem chi tiết và gọi thử ở `/docs`.

| Phương thức | Đường dẫn | Mô tả |
|---|---|---|
| GET | `/health` | Kiểm tra server sống |
| GET | `/api/v1/users` | Danh sách người dùng (`skip` mặc định 0, `limit` 1–100, mặc định 20) |
| POST | `/api/v1/users` | Tạo người dùng (201) |
| GET | `/api/v1/users/{user_id}` | Xem một người dùng |
| PATCH | `/api/v1/users/{user_id}` | Sửa một phần |
| DELETE | `/api/v1/users/{user_id}` | Xóa (204) |
| GET | `/api/v1/me/display-settings` | Lấy cài đặt hiển thị đã lưu (404 nếu chưa lưu) |
| PUT | `/api/v1/me/display-settings` | Lưu (thay toàn bộ) cài đặt hiển thị |
| DELETE | `/api/v1/me/display-settings` | Đặt lại mặc định = xóa bản đã lưu (luôn 204) |

### Quy ước phản hồi lỗi

| Mã | Khi nào | Dạng nội dung |
|---|---|---|
| 404 | Không tìm thấy (`User not found`, `Display settings not saved yet`) | `{"detail": "..."}` |
| 409 | Email đã đăng ký (`Email already registered`) | `{"detail": "..."}` |
| 422 | Dữ liệu sai định dạng hoặc ngoài dải cho phép | Danh sách lỗi chuẩn của FastAPI |

### Người dùng (`users`)

Tạo người dùng gửi `{"email": "...", "full_name": "...", "password": "..."}` (mật khẩu 8–128 ký tự). Phản hồi không bao giờ chứa mật khẩu.

### Cài đặt hiển thị (`me/display-settings`)

**Xác định người dùng (TẠM THỜI, chờ FR-01):** hiện đọc id từ header `X-User-Id`. Cách này **không an toàn** (ai cũng giả danh được), chỉ dùng khi phát triển. Header thiếu hoặc không phải số thì 422; id không tồn tại thì 404. Khi FR-01 xong chỉ cần thay thân hàm `get_current_user_id` trong `app/api/deps.py`, endpoint và URL giữ nguyên.

Ví dụ lưu (`PUT /api/v1/me/display-settings`), các trường **không gửi sẽ lấy giá trị mặc định**:

```json
{
  "display": {
    "fontFamily": "lexend",
    "fontSize": 24,
    "lineHeight": 1.8,
    "letterSpacing": 0.08,
    "theme": "cream",
    "columnWidth": 60,
    "focus": { "enabled": true, "dimOpacity": 0.6, "followPointer": false }
  }
}
```

Phản hồi có thêm `version` và `updatedAt`:

```json
{ "version": 1, "updatedAt": "2026-10-28T11:30:00Z", "display": { "...": "như trên" } }
```

| Trường | Giá trị cho phép | Mặc định |
|---|---|---|
| `fontFamily` | `lexend`, `arial`, `verdana`, `opendyslexic` | `lexend` |
| `fontSize` (px) | số nguyên 16 – 32 | 20 |
| `lineHeight` (lần) | 1,5 – 2,5 | 1,8 |
| `letterSpacing` (em) | 0 – 0,2 | 0,08 |
| `theme` | `cream`, `softGray`, `dark` | `cream` |
| `columnWidth` (ký tự) | số nguyên 30 – 80 | 60 |
| `focus.enabled` | `true` / `false` | `false` |
| `focus.dimOpacity` | 0,5 – 0,8 | 0,6 |
| `focus.followPointer` | `true` / `false` | `false` |

Lưu ý: JSON của `display-settings` dùng **camelCase**; PUT là **thay toàn bộ**, không phải sửa một phần.

## 7. Kiểm thử

```powershell
python -m pytest
```

- Cần PostgreSQL đang chạy.
- Test dùng database riêng tên `<tên database của bạn>_test` (ví dụ `hci_db_test`), **tự tạo nếu chưa có**. Dữ liệu phát triển của bạn không bị đụng tới. Tài khoản trong `.env` cần quyền tạo database (tài khoản `postgres` có sẵn quyền này).
- Có thể chỉ định database test khác bằng biến môi trường `TEST_DATABASE_URL` (tên database **phải kết thúc bằng** `_test`, nếu không test từ chối chạy).
- Sau mỗi test, mọi bảng được dọn sạch nên các test độc lập nhau.
- Khi thêm tính năng mới, viết test trong `tests/test_<tên_tính_năng>.py`, dùng fixture `client` và `create_user` trong `conftest.py`.

## 8. Quy ước làm việc nhóm

### Git

- Không làm trực tiếp trên `main`. Mỗi chức năng một nhánh: `feature/<mã-fr>-<tên-ngắn>`, ví dụ `feature/fr-05-settings-api`.
- Trước khi tách nhánh: `git pull origin main`. Trong lúc làm: thường xuyên `git fetch origin` rồi `git merge origin/main` vào nhánh của mình để tránh xung đột lớn về sau.
- Commit theo dạng `loại(phạm-vi): mô tả ngắn`, với loại là `feat`, `fix`, `docs`, `test`, `chore`, `refactor`. Ví dụ: `feat(display-settings): add per-user display settings API`.
- Mở Pull Request vào `main` và nhờ ít nhất một bạn review chéo trước khi merge.
- Trước khi commit chạy `git status` và chắc chắn **không có** `.env` trong danh sách.

### Các file chung dễ xung đột

`app/api/deps.py`, `app/api/v1/router.py`, `app/core/exceptions.py`, `app/models/__init__.py` và chuỗi migration trong `alembic/versions/` đều do nhiều người cùng sửa. Báo trong nhóm trước khi sửa lớn, và khi gộp xung đột thì **giữ cả hai phía**.

### Thêm một tính năng backend mới (theo khuôn đang có)

1. `app/models/<ten>.py` và thêm một dòng import vào `app/models/__init__.py`
2. Migration (`alembic revision --autogenerate`), đọc lại, kiểm tra `alembic heads`
3. `app/schemas/<ten>.py` (dải giá trị, mặc định)
4. `app/repositories/<ten>_repository.py` (chỉ đọc/ghi DB)
5. `app/services/<ten>_service.py` (luật nghiệp vụ, ném lỗi từ `core/exceptions.py`)
6. `app/api/deps.py` (hàm lắp ráp service) và `app/api/v1/endpoints/<ten>.py`
7. Đăng ký router trong `app/api/v1/router.py`
8. `tests/test_<ten>.py`, chạy `python -m pytest`

## 9. Việc còn tồn đọng và điểm cần chốt

| #   | Vấn đề                                                                                                                       | Trạng thái | Ghi chú                                                                                                                                       |
| --- | ------------------------------------------------------------------------------------------------------------------------------ | --- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | ~~Chưa có đăng nhập (FR-01)~~                                                                                                  | ✅ Đã xong | FR-01 đã merge vào `main`: đăng ký/đăng nhập bằng JWT thật (`/api/v1/auth/register`, `/api/v1/auth/login`). `display-settings` đã chuyển từ header tạm `X-User-Id` sang xác thực `Authorization: Bearer <token>`. |
| 2   | **Cam kết quyền riêng tư.** Bản đề xuất cam kết cài đặt chỉ lưu trên trình duyệt. API `display-settings` lưu trên máy chủ      | ⬜ Chưa chốt | Chỉ dùng khi người dùng đăng nhập (tùy chọn); chế độ ẩn danh vẫn chỉ lưu trên máy (LocalStorage). Cần nhóm xác nhận và ghi lại trong báo cáo    |
| 3   | ~~Chưa cấu hình CORS~~                                                                                                         | ✅ Đã xong | `app/main.py` đã thêm `CORSMiddleware`, danh sách nguồn lấy từ `BACKEND_CORS_ORIGINS` trong `.env` (mặc định đã cho phép `http://localhost:5173`) |
| 4   | ~~`requirements.txt` mã hóa UTF-16~~                                                                                           | ✅ Đã xong | File hiện là UTF-8 thường, gộp nhánh không còn bị coi là file nhị phân nữa                                                                      |
| 5   | `requirements.txt` **thiếu** `pydantic-settings`, `pwdlib`, `pyjwt`, dù `app/core/config.py` và `app/core/security.py` đang import các thư viện này | ⬜ Chưa xong | Cài sẵn trên máy mỗi người nên chưa ai để ý; máy sạch (`pip install -r requirements.txt`) sẽ lỗi `ModuleNotFoundError`. Cần `pip install pydantic-settings "pwdlib[argon2]" pyjwt` rồi thêm đúng version vào file |
| 6   | `test_main.http` **lỗi thời** (gọi `/` và `/hello/User`, hai route này không còn tồn tại; route hiện tại là `/health`)         | ⬜ Chưa xong | Cập nhật lại các request mẫu hoặc xóa file này                                                                                                 |
| 7   | **Tên trường JSON chưa thống nhất**: `users` dùng snake_case (`full_name`), `display-settings` dùng camelCase (`fontSize`)    | ✅ Đã xong | Thống nhất dùng camelCase cho toàn bộ API qua CamelModel, ngoại trừ chuẩn OAuth2 (access_token) giữ nguyên                                        |
| 8   | ~~Chưa có thư mục `frontend/`~~                                                                                                | ✅ Đã xong | FE (Vite + React + TailwindCSS) đã được gộp vào `frontend/` trong cùng repo, không còn tách repo riêng                                         |
| 9   | **Chưa quyết định có lưu văn bản người dùng nhập trên máy chủ không** (liên quan FR-02, FR-07)                                 | ⬜ Chưa chốt | Đề xuất giai đoạn đầu **không lưu**: máy chủ chỉ trích xuất và trả về văn bản, không ghi vào DB và không ghi nội dung vào log                  |

## 10. Khắc phục sự cố

| Thông báo | Nguyên nhân và cách sửa |
|---|---|
| `'alembic' is not recognized`, `'uvicorn' is not recognized` | Chưa kích hoạt venv đúng, hoặc chưa cài thư viện. Dùng `python -m alembic ...` / `python -m uvicorn ...` và kiểm tra `python -c "import sys; print(sys.executable)"` phải ra đường dẫn trong `.venv\Scripts` của dự án |
| `No matching distribution found for psycopg-binary` | Python đang dùng không phải bản Windows chuẩn của python.org (ví dụ của MSYS2, hoặc venv của dự án khác mà terminal tự kích hoạt). Xóa `.venv`, tạo lại bằng Python python.org và dùng đường dẫn đầy đủ tới `python.exe` |
| `ModuleNotFoundError: No module named 'pydantic_settings'` | `python -m pip install pydantic-settings` |
| `ValidationError ... DATABASE_URL Field required` | Chưa có `.env`, hoặc `.env` không nằm cùng thư mục với `alembic.ini`, hoặc chạy lệnh từ thư mục khác |
| `password authentication failed for user "postgres"` | Sai mật khẩu trong `.env` (nhớ mã hóa ký tự đặc biệt) |
| `database "hci_db" does not exist` | Chưa tạo database (mục 4.2) |
| `connection refused` / `could not connect to server` | PostgreSQL chưa chạy: mở *Services* trên Windows, tìm dịch vụ `postgresql-x64-...` và Start; hoặc sai cổng |
| `Multiple head revisions are present` | Hai migration cùng nối vào một bản gốc, xem [mục 5](#5-cơ-sở-dữ-liệu-và-migration) quy tắc 4 |
| `Can't locate revision identified by '...'` | Database còn dấu vết migration từ nhánh khác; xóa và tạo lại database rồi `alembic upgrade head` |
| `pytest`: `permission denied to create database` | Tài khoản trong `.env` không có quyền tạo database; tự tạo `hci_db_test` bằng pgAdmin |
| `pytest`: `No module named 'app'` | Chạy `python -m pytest` từ thư mục gốc repo (nơi có `pytest.ini`) |
| Cổng 8000 đã bận | `python -m uvicorn app.main:app --reload --port 8001` |
