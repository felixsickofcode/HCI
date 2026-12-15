# Quy ước code backend

Đọc khi sửa `app/`, `alembic/`, `tests/`, API hoặc database. Cài đặt máy: xem `README.md`.

## 1. Cấu trúc

```
app/
├── main.py                 # tạo app FastAPI, CORS, bắt AppError, /health
├── api/
│   ├── deps.py             # lắp ráp: phiên DB → repository → service; lấy người dùng hiện tại
│   └── v1/
│       ├── router.py       # gom các router
│       └── endpoints/      # mỗi nhóm API một file
├── schemas/                # khuôn dữ liệu vào/ra (Pydantic), dải giá trị, mặc định
├── services/               # luật nghiệp vụ
├── repositories/           # đọc/ghi database, không chứa luật
├── models/                 # bảng SQLAlchemy
├── db/                     # Base, session (get_db)
└── core/                   # config (.env), exceptions, security (mật khẩu, JWT)
alembic/versions/           # migration, nối thành một chuỗi
tests/                      # pytest, conftest.py tạo database *_test
```

Mỗi yêu cầu đi qua 4 lớp, mỗi lớp một việc:

```
endpoints/*.py   nhận yêu cầu, trả phản hồi, không chứa luật
      │          (schemas/*.py kiểm tra dữ liệu vào; sai thì 422)
services/*.py    luật nghiệp vụ, ném lỗi từ core/exceptions.py
repositories/*.py  đọc/ghi database
models/*.py  →  PostgreSQL
```

Service không cần database (tóm tắt, TTS, gọi LLM) thì bỏ lớp repository.

## 2. API hiện có

Tiền tố chung `/api/v1`. Xem chi tiết và gọi thử ở http://127.0.0.1:8000/docs.

| Nhóm | Đường dẫn | Xác thực |
|---|---|---|
| Góp ý | `POST /feedback` | Không bắt buộc |
| Nhật ký đọc | `POST /reading-events` | Không cần |
| Kiểm tra sống | `GET /health` (không có tiền tố) | Không |
| Đăng ký, đăng nhập | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` | `/me` cần token |
| Người dùng | `GET, POST /users`, `GET, PATCH, DELETE /users/{user_id}` | Cần token, trừ `POST /users` |
| Cài đặt hiển thị | `GET, PUT, DELETE /me/display-settings` | Cần token |
| Trích văn bản từ PDF, ảnh | `POST /documents/extract-text` | Không bắt buộc (có token thì ghi tiến độ học) |
| Từ khó | `GET, POST, DELETE /me/vocabulary`, `GET /me/vocabulary/sources`, `PATCH, DELETE /me/vocabulary/{entry_id}`, `POST /me/vocabulary/{entry_id}/restore` | Cần token |
| Giải nghĩa từ | `POST /assist/explain` | Cần token |
| Tóm tắt | `POST /assist/summarize` | Cần token |
| Thành tựu | `GET /me/achievements`, `POST /me/achievements/events` | Cần token |
| Phiên học & tổng hợp | `POST /me/learning-sessions`, `GET /me/learning-sessions`, `GET /me/learning-sessions/{session_id}`, `POST /me/learning-sessions/{session_id}/actions`, `GET /me/learning-sessions/lessons/{lesson_id}`, `GET /me/learning-sessions/chapters/{chapter_id}` | Cần token |
| Đọc to | `GET /tts/voices`, `POST /tts/speech` | `/speech` cần token |

Xác thực: header `Authorization: Bearer <token>`, token lấy từ `/auth/login`. Trong code dùng `CurrentUser` (bắt buộc) hoặc `OptionalCurrentUser` (khách vẫn gọi được) từ `app/api/deps.py`.

## 3. Quy ước dữ liệu và lỗi

- Schema kế thừa `CamelModel` (`app/schemas/base.py`): trong Python viết snake_case, JSON gửi/nhận là camelCase. Ngoại lệ: `access_token` theo chuẩn OAuth2.
- `PUT` là thay toàn bộ, `PATCH` là sửa một phần.
- Lỗi nghiệp vụ là lớp con của `AppError` trong `app/core/exceptions.py`, có sẵn mã HTTP. `main.py` đổi thành `{"detail": "..."}`. Không `raise HTTPException` trong service.

| Mã | Khi nào |
|---|---|
| 401 | Thiếu token, token sai hoặc hết hạn |
| 404 | Không tìm thấy (`NotFoundError`) |
| 409 | Trùng, ví dụ email đã đăng ký (`ConflictError`) |
| 413 | Tệp hoặc nội dung quá lớn |
| 415 | Loại tệp không hỗ trợ |
| 422 | Dữ liệu sai định dạng, ngoài dải, không trích được văn bản |
| 503 | Dịch vụ phụ không có (OCR chưa cài) |

- Cài đặt hiển thị: dải giá trị và mặc định ở `app/schemas/display_settings.py` (từ version 3 có thêm `reduceMotion` và `speech` = giọng `voiceUri` + tốc độ `rate` + âm lượng `volume` 0–1, dùng cho cửa sổ Cài đặt; lưu trong cột JSONB nên không cần migration). Đổi ở đây thì phải đổi `LIMITS`, `DEFAULTS` trong `frontend/src/context/DisplaySettingsProvider.tsx` cho khớp (và ngược lại).
- Không ghi nội dung văn bản người dùng tải lên vào database hay log.

## 4. Database và migration

Bảng hiện có: `users`, `display_settings` (mỗi người một dòng, cột `settings` kiểu JSONB), `vocabulary_entries`, `learning_profiles`, `learning_events`, `learning_sessions`, `feedback_submissions`, cùng `alembic_version` do Alembic tạo.

| Lệnh | Việc |
|---|---|
| `python -m alembic current` | Database đang ở bước nào |
| `python -m alembic heads` | Các "đầu" của chuỗi migration (phải đúng 1) |
| `python -m alembic upgrade head` | Áp mọi migration mới |
| `python -m alembic downgrade -1` | Lùi một bước |
| `python -m alembic revision --autogenerate -m "mô tả ngắn"` | Sinh migration từ thay đổi trong `models/` |

Quy tắc:
1. Model mới phải thêm một dòng import vào `app/models/__init__.py`. Quên thì `--autogenerate` sinh migration rỗng mà không báo lỗi.
2. Luôn mở và đọc file migration vừa sinh trước khi commit; viết cả `downgrade`.
3. Trước khi tạo migration: `git pull origin main`, rồi `alembic heads` phải ra đúng một đầu.
4. Hai người cùng tạo migration từ một gốc sẽ ra hai đầu (`Multiple head revisions are present`). Người merge sau đổi `down_revision` trong file của mình thành revision mới nhất của `main`, rồi chạy lại `alembic heads`.
5. Mỗi người dùng database riêng trên máy mình. Đổi nhánh mà gặp `Can't locate revision ...` thì xoá, tạo lại `hci_db` rồi `alembic upgrade head`.

## 5. Thêm một tính năng mới

1. `app/models/<ten>.py`, thêm import vào `app/models/__init__.py`.
2. Migration (`alembic revision --autogenerate`), đọc lại, kiểm tra `alembic heads`.
3. `app/schemas/<ten>.py`: kế thừa `CamelModel`, khai báo dải giá trị, mặc định.
4. `app/repositories/<ten>_repository.py`: chỉ đọc/ghi database.
5. `app/services/<ten>_service.py`: luật nghiệp vụ, ném lỗi từ `core/exceptions.py`.
6. `app/api/deps.py`: hàm lắp ráp service; `app/api/v1/endpoints/<ten>.py`: router với `prefix` và `tags`.
7. Đăng ký router trong `app/api/v1/router.py`.
8. `tests/test_<ten>.py`, chạy `python -m pytest`.
9. Thêm thư viện thì ghi vào `requirements.txt` có số phiên bản; biến cấu hình mới thì thêm vào `app/core/config.py` và `.env.example`.

Đặt tên: file và hàm `snake_case`, lớp `PascalCase`, đường dẫn API chữ thường có gạch nối (`/me/display-settings`). Dữ liệu của người đang đăng nhập đặt dưới `/me/...`.

## 6. Kiểm thử

- `python -m pytest` từ gốc repo. Cần PostgreSQL đang chạy.
- Test dùng database riêng `<tên database>_test`, tự tạo nếu chưa có, dọn sạch sau mỗi test. Có thể chỉ định bằng `TEST_DATABASE_URL` (tên phải kết thúc bằng `_test`).
- Test không cần database (parser, xử lý văn bản) đánh dấu `@pytest.mark.no_db`.
- Dùng fixture `client` và `create_user` trong `tests/conftest.py`.
- Service gọi dịch vụ ngoài (Groq, edge-tts) thì thay provider giả trong test, không gọi mạng thật.

## 7. File chung dễ xung đột

`app/api/deps.py`, `app/api/v1/router.py`, `app/core/exceptions.py`, `app/core/config.py`, `app/models/__init__.py`, `requirements.txt` và chuỗi `alembic/versions/`. Báo nhóm trước khi sửa lớn; khi gộp xung đột thì giữ cả hai phía.

## Góp ý

`POST /api/v1/feedback` nhận `kind` (`experience`, `bug`, `suggestion`), `feature`, `message` và email phản hồi tùy chọn. Trải nghiệm cần `easeRating` 1–5; báo lỗi/cải tiến cần nội dung. Báo lỗi nhận thêm `steps`, `expectedResult`; cải tiến nhận `benefit`. Không nhận trường của loại khác. Nội dung tối đa 3000 ký tự, trường bổ sung tối đa 2000 ký tự. API trả 201 gồm `id`, `createdAt` sau khi commit. Không có API đọc góp ý công khai.

Áp dụng bảng mới: `python -m alembic upgrade head` (revision `d31d7a2b5c90`). Nhóm xuất CSV từ gốc repo: `python -m scripts.export_feedback output/feedback.csv`. Lệnh tạo tệp mới UTF-8 BOM, không ghi đè; dữ liệu email trong tệp dành cho nhóm xử lý góp ý.

Cài đặt phông cũ `atkinson` được chuẩn hóa thành `inter` trên cả đọc và ghi. Theme Đen dùng khóa `navy`, được giữ nguyên khi đọc và lưu cài đặt.

## Nhật ký quay lại trang đọc

`POST /api/v1/reading-events` nhận metadata sự kiện, trả **204**, không truy cập database và hỗ trợ khách. Xem ngay trong terminal chạy Uvicorn ở mức INFO (mặc định): lọc **`[ReadingResume]`**. Nếu chạy backend không có `--reload`, khởi động lại sau khi thêm endpoint.

```text
[ReadingResume] event=resume_shown eventId=... session=... document=... segment=block-2 source=calibrated reason=-
```

Các sự kiện: `gaze_checkpoint`, `resume_departed`, `resume_returned`, `resume_shown`, `resume_accepted`, `resume_dismissed`, `resume_unavailable` (lý do `disabled` khi tắt cờ). Nguồn `calibrated`/`validated` là checkpoint gaze; `reader_position`/`document_start` là vị trí đọc dự phòng; `none` là gợi ý chung chưa có đoạn.

Payload chỉ có ID tham chiếu và enum sự kiện/nguồn/lý do. Schema từ chối trường dư, nội dung bài, tọa độ, ảnh/video, mẫu hay timestamp gaze; ID bị giới hạn độ dài và ký tự an toàn cho log. Không log token hoặc văn bản người dùng. Frontend gửi bằng `apiRequest` với `keepalive`; gửi lỗi không chặn luồng đọc.
