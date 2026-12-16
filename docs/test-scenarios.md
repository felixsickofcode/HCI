# Kịch bản kiểm thử hệ thống LexiEase

Tài liệu đặc tả bộ kịch bản kiểm thử toàn diện cho ứng dụng hỗ trợ đọc tiếng Việt dành cho người khó đọc (**LexiEase**), đồng bộ với nhánh `main` hiện tại (`4292e74`).

---

## Tổng quan & Môi trường kiểm thử

### 1. Phạm vi hệ thống
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS (`http://localhost:5173`), gồm các tuyến đường chính: `/`, `/reading`, `/reading/document`, `/phonics`, `/phonics/:lessonId`, `/phonics/practice`, `/phonics/progress`, `/vocabulary`, `/achievement`, `/tro-nang`, `/gop-y`, `/auth`, `/login`, `/register`.
- **Backend**: FastAPI + SQLAlchemy + Alembic + PostgreSQL (`http://127.0.0.1:8000`, tiền tố API `/api/v1`, kiểm tra sống `/health`, Swagger `/docs`).
- **Dịch vụ phụ thuộc (tùy môi trường)**: Groq LLM & Whisper ASR (`GROQ_API_KEY`), Azure Pronunciation Assessment (`WORD_READING_PROVIDER=azure`), Microsoft `edge-tts`, Tesseract OCR (`vie+eng`).

### 2. Dữ liệu & Tài khoản cần chuẩn bị trước khi kiểm thử
| Hạng mục | Mô tả chuẩn bị |
| --- | --- |
| **Tài khoản Học viên mới** | Email chưa đăng ký, dùng để kiểm thử luồng tạo mới, trạng thái rỗng ban đầu và chuỗi ngày đăng nhập. |
| **Tài khoản Học viên có dữ liệu** | Đã lưu cài đặt hiển thị, có ít nhất 10 từ khó trong sổ từ, đã hoàn thành tối thiểu Chương 1 Phonics và có huy hiệu/XP. |
| **Chế độ Khách (Guest)** | Trình duyệt ẩn danh hoặc đã xóa `localStorage`/`sessionStorage`, không có JWT token. |
| **Bộ tệp mẫu tài liệu** | (1) PDF văn bản có mục lục, bảng viền/booktabs, ảnh, công thức, nhiều cột; (2) PDF scan tiếng Việt / ảnh PNG, JPEG, WebP chụp trang sách; (3) PDF đặt mật khẩu & PDF > 100 trang; (4) Tệp DOCX thật (`.docx`); (5) Tệp > 10 MB & tệp sai định dạng (`.txt`, `.exe`, file ZIP giả); (6) Đoạn văn dán chứa emoji và ký tự tiếng Việt có dấu. |
| **Thiết bị ngoại vi** | Tai nghe/loa để nghe TTS và âm mẫu; Micro (yên tĩnh) cho Bước 5 Phonics & luyện đọc câu; Webcam (tùy chọn) cho kiểm thử theo dõi vùng nhìn. |

### 3. Quy ước mức độ ưu tiên
- **P0 (Chặn phát hành)**: Luồng cốt lõi hoặc lỗi bảo mật/mất dữ liệu; bắt buộc đạt trước khi bàn giao.
- **P1 (Quan trọng)**: Nghiệp vụ chính, xử lý biên/lỗi mạng/quyền riêng tư và khả năng phục hồi trạng thái.
- **P2 (Bổ sung / Tối ưu)**: Trải nghiệm nâng cao, đa kích thước màn hình, bộ lọc phụ và trợ năng chi tiết.

---

## Phần 1: Kịch bản kiểm thử chức năng (QA / System & Integration Test Cases)

### Nhóm 1 — Xác thực & Quản lý tài khoản (`TC-AUTH`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-AUTH-01` | Đăng ký tài khoản mới (có họ tên và bỏ trống họ tên) | P0 | Chưa đăng nhập; email chưa tồn tại trong DB. | 1. Mở `/register`.<br>2. Nhập email hợp lệ, mật khẩu đạt chuẩn, họ tên `"Nguyễn An"` rồi gửi.<br>3. Lặp lại với tài khoản thứ 2 nhưng bỏ trống ô họ tên. | `POST /api/v1/auth/register` trả `201`. Tài khoản 1 lưu họ tên `"Nguyễn An"`; tài khoản 2 tự lấy phần trước `@` của email làm họ tên. Password không xuất hiện trong JSON phản hồi. |
| `TC-AUTH-02` | Từ chối đăng ký trùng email hoặc dữ liệu sai định dạng | P1 | Email `user@example.com` đã tồn tại. | 1. Gửi đăng ký với email `user@example.com`.<br>2. Gửi đăng ký với email sai cú pháp hoặc mật khẩu quá ngắn/rỗng. | Trùng email trả `409` (`ConflictError`); sai định dạng trả `422`. Giao diện hiển thị lỗi tiếng Việt rõ cách sửa trong vùng `role="alert"`. |
| `TC-AUTH-03` | Đăng nhập bằng email/mật khẩu thành công & ghi nhận chuỗi ngày | P0 | Tài khoản đã tồn tại và đang hoạt động. | 1. Mở `/login`, nhập đúng email và mật khẩu.<br>2. Bấm đăng nhập. | `POST /api/v1/auth/login` trả `200` kèm `access_token` (JWT chứa `sub` và `exp`), lưu token, gọi `GET /api/v1/auth/me` trả thông tin người dùng. Backend gọi `record_login` cập nhật chuỗi đăng nhập. |
| `TC-AUTH-04` | Đăng nhập sai thông tin xác thực | P1 | Đang ở `/login`. | Nhập email đúng + mật khẩu sai (hoặc email không tồn tại) rồi bấm đăng nhập. | `POST /api/v1/auth/login` trả `401` (`Invalid credentials`). Không cấp token, không xóa email đã nhập trên form để người dùng sửa lại. |
| `TC-AUTH-05` | Đăng nhập qua Google OAuth | P1 | Có cấu hình hoặc không cấu hình `GOOGLE_CLIENT_ID`. | 1. Gửi `POST /api/v1/auth/google` với token Google hợp lệ và `email_verified=true`.<br>2. Thử với token sai chữ ký hoặc `email_verified=false`.<br>3. Thử khi server chưa cấu hình `GOOGLE_CLIENT_ID`. | Token hợp lệ trả `200` và tự tạo/lấy người dùng + ghi login; token sai hoặc email chưa xác minh trả `401`; thiếu cấu hình trả `503`. |
| `TC-AUTH-06` | Cập nhật họ tên hồ sơ người dùng | P1 | Đã đăng nhập. | 1. Mở menu tài khoản → **Cài đặt** → tab **Tài khoản**.<br>2. Sửa họ tên mới và lưu. | Gửi `PATCH /api/v1/users/{user_id}` trả `200`. Tên hiển thị trên Header/ReadingNav cập nhật đồng bộ và giữ nguyên sau khi tải lại trang. |
| `TC-AUTH-07` | Đăng xuất và Xóa tài khoản vĩnh viễn | P0 | Đã đăng nhập bằng tài khoản thử nghiệm. | 1. Thử bấm Đăng xuất trong menu tài khoản.<br>2. Đăng nhập lại, vào **Cài đặt → Tài khoản → Dữ liệu tài khoản**, bấm **Xóa tài khoản**.<br>3. Nhập sai email xác nhận → kiểm tra nút xóa.<br>4. Nhập đúng email xác nhận và xác nhận xóa. | Đăng xuất xóa token phiên và đưa về trạng thái Khách. Khi xóa tài khoản: nhập sai email không cho xóa; nhập đúng email gọi `DELETE /api/v1/users/{user_id}` trả `204`, chuyển về khách. Gửi lại request với token cũ bị trả `401`. |
| `TC-AUTH-08` | Cô lập dữ liệu Khách (Guest) và Tài khoản | P0 | Có dữ liệu Khách trong `localStorage`/`sessionStorage` (từ khó `lexiease:vocabulary:guest:v1`, bài phonics hoàn thành, phiên đọc). | 1. Lưu 2 từ khó và làm 1 bài ở chế độ Khách.<br>2. Đăng nhập vào tài khoản đã có sẵn.<br>3. Kiểm tra `/vocabulary`, `/phonics`, `/achievement`. | Dữ liệu Khách **không** tự động gộp lên server hay cộng XP vào tài khoản. Khi đăng xuất về Khách, dữ liệu Khách không lẫn sang tài khoản khác. |

---

### Nhóm 2 — Trang chủ & Mini trang đọc (`TC-HOME`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-HOME-01` | Dán văn bản ở `DropZoneInput` và mở trình đọc | P0 | Đang ở `/`. | 1. Quan sát nút **↑** (Đọc ngay) khi ô nhập trống.<br>2. Dán đoạn văn dài (20 dòng) vào ô `"Dán văn bản cần đọc…"`.<br>3. Bấm nút **↑**. | Khi trống, nút **↑** ở trạng thái khóa (`disabled`). Khi dán văn bản dài, ô giữ chiều cao cố định (76px), cuộn bên trong và không làm xô lệch bố cục. Bấm **↑** tạo `ClickSpark` (nếu không giảm chuyển động) và điều hướng sang `/reading/document` hiển thị đúng văn bản. |
| `TC-HOME-02` | Tải tệp bằng nút `+` / kéo-thả và hủy khi đang xử lý | P1 | Đang ở `/`; có file PDF và DOCX. | 1. Kéo thả hoặc bấm nút **+** chọn file PDF scan.<br>2. Trong lúc đang xử lý, quan sát tên tệp hiển thị và bấm nút **Dừng**.<br>3. Kiểm tra lại nội dung ô nhập. | Kéo thả chỉ đổi viền/nền khung sang màu `primary`, không đổi kích thước. Tên tệp hiện trên 1 dòng kèm ghi chú chờ xử lý. Bấm **Dừng** hủy request upload, giữ nguyên văn bản đang nhập trước đó và không nhảy sang trình đọc. |
| `TC-HOME-03` | Mini trang đọc (`ReadingPreviewSection`): đổi theme, phông và thanh trượt | P1 | Đang ở `/`. | 1. Rê chuột và Tab qua 6 ô màu trên `ThemeDock`, bấm chọn theme **Kem ấm** và **Đen**.<br>2. Bấm thử 6 nút phông chữ (Inter, Lexend, Verdana, Arial, Merriweather, OpenDyslexic).<br>3. Kéo 3 thanh trượt: cỡ chữ (16–30px), khoảng cách dòng (1.5–2.6), khoảng cách chữ (0–12%). | Chọn theme đổi màu toàn trang ngay (hiệu ứng lan tròn nếu bật chuyển động) và lưu vào `display-settings`. Chọn phông và thanh trượt cập nhật khung xem thử bên phải ngay lập tức, **không** ghi đè cài đặt lưu trữ của trang đọc thật. |
| `TC-HOME-04` | Điều hướng Header, Footer, nút `Đọc tiếp` và đường dẫn tiếng Việt | P1 | Kiểm tra ở desktop (1440px) và mobile (360px). | 1. Khi chưa có tài liệu: kiểm tra các mục Header.<br>2. Mở 1 tài liệu rồi quay về `/`: kiểm tra nút **Đọc tiếp**.<br>3. Bấm link Footer **Trợ năng**, **Góp ý**.<br>4. Truy cập `/doc-sach-tap-trung`, `/hoc-da-giac-quan`, `/hoc-am`.<br>5. Thu hẹp màn hình xuống 360px. | Header hiện 4 mục (`Hỗ trợ đọc`, `Học đa giác quan`, `Từ khó`, `Thành tựu`); **Đọc tiếp** chỉ hiện khi có tài liệu trong phiên. Các đường dẫn tiếng Việt chuyển hướng đúng về `/reading` và `/phonics`. Dưới 768px hiển thị menu mobile gọn, dùng được đầy đủ. |
| `TC-HOME-05` | Bảo vệ tài liệu đang đọc khi mở văn bản mới từ trang chủ | P1 | Đang có tài liệu mở sẵn trong phiên. | 1. Quay về `/`, dán một văn bản mới vào `DropZoneInput` rồi bấm **↑**.<br>2. Bấm `Esc` hoặc Hủy ở hộp thoại xác nhận.<br>3. Bấm **↑** lại và chọn xác nhận thay thế. | Xuất hiện hộp thoại xác nhận thay thế tài liệu đang đọc. Nhấn `Esc` hoặc Hủy giữ nguyên cả tài liệu cũ lẫn bản nháp đang dán; xác nhận thay thế mới nạp tài liệu mới vào `/reading/document`. |

---

### Nhóm 3 — Thư viện bài đọc (`/reading`) & Nhập/Trích xuất tài liệu (`TC-LIB`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-LIB-01` | Hiển thị danh sách 8 bài đọc thư viện chuẩn | P0 | Backend hoạt động. | Truy cập `/reading`. | Gọi `GET /api/v1/reading-lessons` trả `200`, hiển thị 8 thẻ bài (2 bài mỗi mức A1, A2, B1, B2) kèm ảnh bìa màu nước riêng, nhãn mức, chủ đề, mô tả ngắn, số câu/câu hỏi và nút **Mở bài**. |
| `TC-LIB-02` | Tìm kiếm không dấu và lọc kết hợp mức + chủ đề + giữ URL | P0 | Đang ở `/reading`. | 1. Nhập từ khóa không dấu và chữ thường (ví dụ `"cay xanh"`) vào ô tìm kiếm.<br>2. Kết hợp chọn mức (`A1`..`B2`) và chủ đề qua bộ lọc chủ đề.<br>3. Mở 1 bài đọc sang `/reading/document`, sau đó bấm quay lại `/reading`, hoặc tải lại trang (F5).<br>4. Nhập từ khóa không khớp bài nào rồi bấm **Bỏ lọc**. | Tìm kiếm khớp cả có dấu lẫn không dấu trong tên/mô tả/chủ đề/nội dung. URL giữ nguyên tham số `q`, `level`, `topic` qua điều hướng và reload. Khi không có kết quả, hiện thông báo trong vùng `aria-live` và nút **Bỏ lọc** khôi phục đủ 8 bài. |
| `TC-LIB-03` | Mở khung `Văn bản của bạn` và giữ bản nháp khi thu gọn | P1 | Đang ở `/reading`. | 1. Bấm mở khung **Văn bản của bạn** trước danh sách bài.<br>2. Dán một đoạn văn bản nháp, sau đó bấm thu gọn khung.<br>3. Mở lại khung. | Bản nháp đã dán vẫn còn nguyên sau khi thu gọn và mở lại. Nếu đã có tài liệu đang mở, gửi tài liệu mới yêu cầu xác nhận thay thế trước khi ghi đè. |
| `TC-LIB-04` | Trích xuất PDF văn bản (bố cục cột, emphasis, bảng ngữ nghĩa, chú thích) | P0 | Có file PDF văn bản nhiều cột, có tiêu đề, in đậm/nghiêng, bảng có viền, hình minh họa có chú thích và số trang. | Tải file PDF qua khung nhập tài liệu (gọi `POST /api/v1/documents/extract-text`). | Trả `200` với `source="pdf"`. Các đoạn giữ đúng thứ tự đọc (không trộn chữ giữa 2 cột), lọc bỏ số trang/header/footer lặp ở mép 6%. Chữ đậm/nghiêng/mono giữ đúng offset. Bảng và hình thành `snapshot`, chú thích không bị cắt vào ảnh chụp nhưng vẫn đọc được bằng TTS; bảng đủ chuẩn kèm `rows` để mở bảng dữ liệu ngữ nghĩa. |
| `TC-LIB-05` | Trích xuất tệp DOCX và tệp ảnh (PNG, JPEG, WebP) | P0 | Có file `.docx` thật và 1 file ảnh `.png`/`.jpg`/`.webp` chứa chữ tiếng Việt. | Lần lượt tải lên tệp `.docx` và tệp ảnh. | DOCX trả `200` với `source="word"`, giữ tiêu đề/đoạn/danh sách đúng cấu trúc. Ảnh trả `200` với `source="image"`, `ocrUsed=true`, trích xuất được văn bản tiếng Việt có dấu (khi có Tesseract `vie+eng`). |
| `TC-LIB-06` | Trích xuất PDF scan / pha trộn & ngưỡng OCR | P1 | Có PDF scan > 10 trang (hoặc test mock), hoặc môi trường thiếu Tesseract. | 1. Tải PDF scan 12 trang lên trình trích xuất.<br>2. Thử tải PDF scan hoặc ảnh khi tắt/thiếu Tesseract trên máy chủ. | Trường hợp 1: 10 trang đầu chạy OCR (`MAX_OCR_PAGES=10`), trang 11–12 vào `skippedOcrPages` kèm `warnings` hiển thị rõ trên UI, vẫn giữ ảnh gốc của trang. Trường hợp 2: Backend trả `503` (`OcrUnavailableError`), UI báo lỗi tiếng Việt rõ ràng. |
| `TC-LIB-07` | Kiểm tra giới hạn tệp, mật khẩu, định dạng sai & bảo mật dữ liệu | P1 | Có file > 10 MB, PDF > 100 trang, PDF có mật khẩu, file `.txt` đổi đuôi `.pdf`. | Tải lần lượt từng tệp lỗi lên `POST /api/v1/documents/extract-text`. | Tệp > 10 MB trả `413`; định dạng không hỗ trợ (magic bytes không phải PDF/DOCX/PNG/JPEG/WebP) trả `415`; PDF đặt mật khẩu hoặc > 100 trang hoặc ảnh > 50M pixels trả `422`. Nội dung tệp không bị ghi vào DB hay log server. |
| `TC-LIB-08` | Phân biệt siêu dữ liệu bài thư viện với tài liệu tự nhập | P1 | Đã mở 1 bài thư viện (sau đó thử tài liệu dán). | 1. Mở bài thư viện → sang `/reading/document` → nhấn F5 tải lại trang trong cùng tab.<br>2. Quay lại nhập văn bản dán tự do. | Bài thư viện giữ `readingLessonId` sau khi reload cùng tab và hiển thị đầy đủ phần luyện đọc câu + câu hỏi. Văn bản dán/tệp tải lên **không** hiển thị câu hỏi/luyện micro của thư viện và không gửi nội dung lên ASR. |

---

### Nhóm 4 — Trình đọc tập trung (`/reading/document`) & Cài đặt hiển thị (`TC-READ`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-READ-01` | Chuyển đổi `Trang đọc` ↔ `Bản gốc` & mở tài liệu mới từ `Bản gốc` | P0 | Đã mở một tệp PDF hoặc ảnh tại `/reading/document`. | 1. Chuyển sang tab **Bản gốc** (`OriginalDocumentView`).<br>2. Mở hộp thoại nạp tài liệu mới ngay khi đang ở **Bản gốc** và tải một văn bản dán/tệp khác.<br>3. Quay về **Trang đọc**. | Tab **Bản gốc** hiển thị file PDF/ảnh gốc trên nền xám trung tính; đổi sang văn bản dán ẩn/vô hiệu hóa bản gốc phù hợp và thu hồi Object URL cũ, không rò rỉ bộ nhớ hay lỗi render. |
| `TC-READ-02` | Mục lục (`TableOfContents`) & Thanh tiến độ đọc (`ReadingProgressBar`) | P1 | Tài liệu đang đọc có nhiều đề mục (heading) và nhiều đoạn dài. | 1. Bấm nút **Mục lục**, kiểm tra trạng thái mở/đóng và tải lại.<br>2. Bấm vào một tiêu đề ở cuối mục lục.<br>3. Cuộn nội dung từ trên xuống dưới. | Mục lục nhảy mượt tới đúng đoạn văn tương ứng, tự động tô sáng mục đang đọc qua `IntersectionObserver`. `ReadingProgressBar` 3px trên cùng cập nhật tỷ lệ đã đọc chính xác theo vị trí cuộn. |
| `TC-READ-03` | Xem `SnapshotFigure`: Lightbox zoom & Bảng dữ liệu ngữ nghĩa | P1 | Tài liệu PDF có ít nhất 1 snapshot bảng có `rows` và 1 snapshot hình ảnh. | 1. Bấm **Phóng to** trên ảnh snapshot.<br>2. Điều chỉnh mức zoom từ 100% lên 300%, sau đó đóng bằng nút X / `Esc` / bấm nền.<br>3. Mở phần **Bảng dữ liệu để đọc và sao chép**. | Lightbox mở giữa màn hình trên nền mờ, zoom mượt 100–300%, đóng được bằng đủ 3 cách và trả focus về nút đã mở. Bảng dữ liệu ngữ nghĩa áp dụng đúng font, cỡ chữ và theme người dùng đang chọn. |
| `TC-READ-04` | Bảng `Giao diện`: 6 theme, 6 phông chữ và các thanh trượt | P0 | Đang ở `/reading/document`. | 1. Mở nút **Giao diện** trên thanh công cụ phải.<br>2. Đổi lần lượt cả 6 theme (kể cả **Tối** `dark` và **Đen** `navy`), F5 tải lại trang.<br>3. Đổi 6 phông (Inter, Lexend, Verdana, Arial, Merriweather, OpenDyslexic).<br>4. Kéo cỡ chữ (16–30px), khoảng cách dòng (1.5–2.6), khoảng cách chữ (0–0.12em), độ rộng trang (560–960px). | Theme Đen (`navy`) giữ nguyên ngay lúc tải lại mà không bị nháy sáng. Phông chữ mới áp dụng tới tiêu đề suy diễn, đoạn văn, danh sách, trích dẫn, tên tài liệu và cả chế độ xem tóm tắt. Khung đọc tự co khi hẹp hơn độ rộng cột tối đa. |
| `TC-READ-05` | Nút `Đặt lại mặc định` trong bảng Giao diện | P1 | Đã thay đổi cỡ chữ, phông, giọng đọc và bật `Luôn giảm chuyển động`. | Mở bảng **Giao diện** và bấm **Đặt lại mặc định**. | Phông trở về `Inter`, cỡ chữ `19px`, khoảng cách dòng `2.1`, khoảng cách chữ `0.035em`, độ rộng `960px`. Cài đặt giọng đọc và `Luôn giảm chuyển động` **không** bị đặt lại. |
| `TC-READ-06` | Đồng bộ cài đặt hiển thị lên Backend & kiểm tra biên | P1 | Đã đăng nhập. | 1. Đổi theme sang `mint`, cỡ chữ `22`, `reduceMotion=true`.<br>2. Đăng nhập cùng tài khoản ở một trình duyệt/tab ẩn danh khác.<br>3. Gửi trực tiếp `PUT /api/v1/me/display-settings` với `lineHeight=2.7` hoặc `fontSize=12` hoặc phông cũ `atkinson`. | Tab mới tải về đúng cài đặt đã lưu qua `GET /api/v1/me/display-settings`. Giá trị ngoài biên (`2.7`, `12`) bị từ chối `422`. Phông cũ `atkinson` được chuẩn hóa thành `inter`, khóa `navy` được giữ nguyên. |
| `TC-READ-07` | Bảng `Hỗ trợ đọc`: Thước đọc 1–3 dòng, tô màu `b/d/p/q`, đánh số đoạn, giãn từ | P0 | Đang mở văn bản có chữ `b, d, p, q` và nhiều đoạn dài. | 1. Mở bảng **Hỗ trợ đọc**, bật **Thước đọc** (chế độ 1, 2, 3 dòng), chỉnh độ mờ 0.5–0.8.<br>2. Di chuyển thước bằng nút ↑/↓, phím mũi tên, lăn chuột, vuốt chạm.<br>3. Đổi cỡ chữ từ 18px lên 26px khi đang đứng ở một từ giữa bài.<br>4. Bật phân biệt `b/d/p/q`, bật chia đoạn đánh số và kéo giãn từ (0–0.4em). | Thước đọc dịch chính xác từng dòng hiển thị kể cả dòng tự ngắt; khi reflow cỡ chữ vẫn giữ đúng từ hiện tại trong dải sáng và vẫn bôi chọn tra từ được. `b/d/p/q` tô đúng cặp màu sáng/tối tương ứng. Đoạn hiển thị số thứ tự `01`, `02`... |
| `TC-READ-08` | Thanh điều hướng trái `ReadingNav`: đồng bộ trạng thái thu gọn/mở rộng | P1 | Ở màn hình desktop ≥ 1024px và tablet/laptop 1024px. | 1. Bấm `SidebarTrigger` hoặc nhấn `Ctrl+B` / `⌘B` để thu gọn/mở rộng.<br>2. Mở một bảng công cụ bên phải (Giao diện / Hỗ trợ đọc / Tóm tắt).<br>3. Điều hướng qua `/reading` → `/vocabulary` → `/phonics`. | Trạng thái thu gọn/mở rộng lưu vào `reader-nav-collapsed` và giữ nhất quán giữa 3 màn. Mở bảng công cụ phải **không** tự động mở bung thanh bên trái nếu đang thu gọn. |

---

### Nhóm 5 — Theo dõi vùng nhìn (Eye-tracking) & Quay lại trang đọc (`TC-EYE`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-EYE-01` | Từ chối quyền camera & Không tự bật camera trước khi người dùng chọn | P1 | Đang ở `/reading/document` với văn bản nhiều đoạn. | 1. Mở bảng **Hỗ trợ đọc**.<br>2. Bật công tắc **Chế độ tập trung** (camera) khi trình duyệt chặn/từ chối quyền camera (`NotAllowedError`). | Trước khi bấm công tắc, `getUserMedia` không được gọi. Sau khi bị từ chối quyền, vùng `role="status"` hiển thị: `"Chưa được cấp quyền camera. Hãy cho phép camera trong trình duyệt rồi thử lại."` |
| `TC-EYE-02` | Hủy bật camera giữa chừng và giải phóng tài nguyên | P1 | Camera đang ở trạng thái chờ cấp quyền/khởi tạo. | 1. Bấm bật công tắc camera.<br>2. Bấm nút **Hủy bật camera** trước khi hoàn tất.<br>3. Cho phép stream giả/thật hoàn tất ngay sau đó. | Toàn bộ track của `MediaStream` được gọi `.stop()` ngay lập tức; trạng thái quay về `"Camera đang tắt."`, không chạy model theo dõi ngầm. |
| `TC-EYE-03` | Hiệu chuẩn 17 điểm & Lịch sử vùng nhìn theo bố cục | P2 | Bật cờ/luồng hiệu chuẩn (`?eyeDebug=1` hoặc camera sẵn sàng). | 1. Thực hiện chọn/nhìn đủ 17 điểm hiệu chuẩn.<br>2. Đọc một đoạn, chuyển tab/rời đi và kiểm tra mục **Lịch sử vùng nhìn**. | Hoàn tất 17 điểm không vướng điều khiển nổi hay lỗi JS. Lịch sử vùng nhìn hiển thị đúng số đoạn, thời gian dừng (giây) và số lượt quay lại theo từng bố cục. |
| `TC-EYE-04` | Lời nhắc quay lại đoạn đọc & ghi nhật ký `POST /api/v1/reading-events` | P1 | Đang đọc ở `/reading/document` (cả chế độ Khách và Đã đăng nhập, có hoặc không có camera). | 1. Đọc tới đoạn thứ 2, chuyển sang `/vocabulary` hoặc tab khác rồi quay lại `/reading/document`.<br>2. Quan sát lời nhắc quay lại đoạn và bấm đồng ý hoặc bỏ qua.<br>3. Thử gửi payload `POST /api/v1/reading-events` chứa thêm trường lạ hoặc tọa độ. | Giao diện hiển thị lời nhắc quay lại đúng đoạn đã đọc (dùng vị trí đọc dự phòng nếu không dùng camera). Frontend gửi `POST /api/v1/reading-events` (trả `204`), chỉ gồm ID tham chiếu & enum sự kiện/nguồn/lý do (`[ReadingResume]`). Payload chứa trường dư hoặc tọa độ bị backend từ chối `422`. Lỗi mạng khi gửi sự kiện không chặn việc đọc. |

---

### Nhóm 6 — Đọc to TTS (`TC-TTS`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-TTS-01` | Đọc toàn bài qua `AudioPlayerCapsule`, highlight từng từ & đổi giọng/tốc độ | P0 | Đã đăng nhập; backend có `edge-tts`; đang ở `/reading/document`. | 1. Bấm **Phát** trên thanh phát âm nổi.<br>2. Quan sát tiến độ (`x/n đoạn`) và hiệu ứng tô sáng từng từ.<br>3. Bấm **Tạm dừng**, đổi tốc độ sang `1.2×` hoặc đổi giọng, rồi bấm **Tiếp tục**. | Gọi `POST /api/v1/tts/speech` nhận MP3 base64 và `WordBoundary`. Chữ đang đọc được tô sáng đúng thời điểm; đổi tốc độ hoặc giọng giữa chừng phát tiếp từ vị trí hiện tại không nhảy về đầu bài. |
| `TC-TTS-02` | Cơ chế dự phòng `SpeechProxy` sang Web Speech trình duyệt | P0 | Chế độ Khách (chưa đăng nhập) HOẶC backend `edge-tts` trả `503` / vượt quota `60` lượt/giờ. | Mở bài đọc và bấm **Phát** trên `AudioPlayerCapsule`. | Hệ thống không báo lỗi sập trang; `SpeechProxy` tự chuyển sang giọng đọc trình duyệt (Web Speech API) và ghi chú rõ nguồn giọng đang dùng bên dưới thanh phát âm. |
| `TC-TTS-03` | Cache audio TTS và giới hạn độ dài đoạn | P2 | Đã đăng nhập; có đoạn dài > 2000 ký tự và đoạn ngắn lặp lại. | 1. Phát lại cùng một đoạn văn ở cùng tốc độ `1.0×` và giọng.<br>2. Gửi trực tiếp `POST /api/v1/tts/speech` với chuỗi > `TTS_MAX_CHARS` (2000 ký tự). | Lần phát lại dùng cache (trình duyệt hoặc server), không tiêu thêm quota giờ. Chuỗi vượt 2000 ký tự bị backend từ chối `422`. |
| `TC-TTS-04` | Đọc riêng phần văn bản được bôi chọn | P0 | Đang ở `/reading/document` (áp dụng cả Khách và Đã đăng nhập). | 1. Bôi chọn một cụm từ/câu giữa đoạn thứ 2.<br>2. Bấm nút **Nghe** (biểu tượng loa) trên popup tra từ.<br>3. Đợi đọc xong phần chọn, sau đó bấm Phát trên thanh capsule chính. | Chỉ đọc đúng phần đã chọn, nhãn tiến độ ghi `"Phần đã chọn"`, highlight đúng offset trong đoạn gốc rồi tự dừng (không đọc lan sang đoạn 3). Bấm Phát trên capsule chính đọc lại toàn bài bình thường. |
| `TC-TTS-05` | Đồng bộ cài đặt âm thanh toàn app & chặn xung đột âm thanh | P1 | Có micro/audio hoạt động. | 1. Mở **Cài đặt → Âm thanh**, chỉnh âm lượng `0%`, `50%`, tốc độ `0.8×`, bấm **Nghe thử**.<br>2. Đang mở thu âm ở bài luyện đọc rồi mở **Cài đặt → Âm thanh** bấm **Nghe thử**. | Âm lượng `0%` tắt tiếng TTS và âm mẫu phonics mà không làm đổi âm lượng hệ thống; tốc độ đồng bộ 2 chiều với thanh capsule. Bấm **Nghe thử** tự động dừng micro đang thu trước khi phát tiếng. |

---

### Nhóm 7 — Tra từ AI, Đánh dấu & Sổ từ khó (`TC-VOCAB`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-VOCAB-01` | Bôi chọn từ (kể cả sau emoji), định vị popover & đóng tự động | P0 | Văn bản có từ nằm ở đầu/cuối màn hình và có emoji đứng trước từ cần chọn. | 1. Bôi chọn một cụm từ đứng ngay sau emoji.<br>2. Bôi chọn từ ở sát mép dưới màn hình.<br>3. Cuộn vùng đọc sao cho từ đã chọn đi ra khỏi khung nhìn.<br>4. Bôi chọn lại và nhấn `Esc`. | Popover giữ nguyên chính xác cụm từ (không lệch offset UTF-16 do emoji), tự lật lên trên khi thiếu chỗ ở dưới. Cuộn ra ngoài khung nhìn hoặc nhấn `Esc` đóng popover sạch sẽ. |
| `TC-VOCAB-02` | Giải nghĩa từ bằng AI (`POST /api/v1/assist/explain`) & Cache 15 phút | P0 | Đã đăng nhập (có `GROQ_API_KEY` hoặc provider test) và thử riêng ở chế độ Khách. | 1. Ở chế độ Khách: bôi chọn từ và bấm **Giải nghĩa**.<br>2. Đăng nhập, bôi chọn từ và bấm **Giải nghĩa**.<br>3. Đóng rồi bôi chọn đúng vị trí đó bấm **Tra lại**.<br>4. Gửi request với `selectedText` không khớp vị trí `[start, end]`. | Khách nhận nhắc đăng nhập (backend trả `401`). Đã đăng nhập trả `200` gồm nghĩa và câu ví dụ tiếng Việt dễ hiểu. Bấm **Tra lại** dùng cache không gọi lại AI. Lệch offset trả `422`; vượt 20 lượt/giờ trả `429`. |
| `TC-VOCAB-03` | Đánh dấu từ (`Đánh dấu`) trong bài đọc | P1 | Đang đọc văn bản có một từ xuất hiện nhiều lần (cả Khách và Đã đăng nhập). | 1. Bôi chọn lần xuất hiện thứ nhất của từ `"sách"` và bấm **Đánh dấu**.<br>2. Điều hướng sang `/vocabulary` rồi quay lại trình đọc.<br>3. Bấm bỏ đánh dấu ở lần xuất hiện đó. | Chỉ duy nhất lần xuất hiện tại offset đã chọn được tô sáng (`HighlightMark`), không tô toàn bộ các từ `"sách"` khác. Trạng thái đánh dấu được giữ khi chuyển trang và xóa sạch khi bỏ chọn. |
| `TC-VOCAB-04` | Lưu từ vào Sổ từ khó & xử lý trùng từ | P0 | Đã đăng nhập. | 1. Bôi chọn từ, bấm **Giải nghĩa**, sau đó bấm **Lưu vào Từ khó**.<br>2. Kiểm tra Network tab xem có gọi `/assist/explain` lần 2 không.<br>3. Lưu lại đúng từ đó (đã có ghi chú riêng) với nghĩa mới bổ sung.<br>4. Thử bấm **Lưu vào Từ khó** khi đang là Khách. | Bước 1 gọi `POST /api/v1/me/vocabulary` (`201`) dùng lại nghĩa đang hiển thị, **không** gọi lại `/assist/explain`; nút chuyển sang `"Đã lưu · Xem sổ từ"`. Lưu trùng giữ nguyên ghi chú người dùng, chỉ bổ sung nghĩa nếu đang thiếu (`200`). Khách được nhắc đăng nhập để lưu đồng bộ (hoặc dùng sổ cục bộ tùy luồng). |
| `TC-VOCAB-05` | Tìm kiếm, lọc nguồn tài liệu, lọc ngày & phân trang ở `/vocabulary` | P1 | Tài khoản đã lưu > 20 từ từ ít nhất 2 nguồn tài liệu khác nhau ở các ngày khác nhau. | 1. Mở `/vocabulary`, nhập từ khóa vào ô tìm kiếm (`q`).<br>2. Lọc theo nguồn tài liệu (`GET /me/vocabulary/sources`).<br>3. Lọc theo khoảng ngày (`from`, `to`), thử chọn `from >= to`.<br>4. Chuyển trang danh sách (`skip`/`limit`). | Danh sách lọc chính xác theo từng điều kiện và kết hợp. Chọn `from >= to` bị từ chối `422` kèm thông báo `"Ngày kết thúc phải sau ngày bắt đầu"`. |
| `TC-VOCAB-06` | Sửa ghi chú, Xóa mềm + Hoàn tác (`Restore`) & Xóa toàn bộ | P0 | Đang ở `/vocabulary` và có ít nhất 3 từ. | 1. Mở sửa ghi chú một từ, nhập > 2000 ký tự → kiểm tra chặn; nhập ghi chú hợp lệ và lưu (`PATCH`).<br>2. Bấm xóa 1 từ (`DELETE /{id}`) → bấm nút **Hoàn tác** ngay trên thông báo.<br>3. Bấm **Xóa tất cả** (`DELETE /me/vocabulary`) và xác nhận. | Ghi chú > 2000 ký tự bị từ chối `422`; hợp lệ lưu thành công. Xóa 1 từ cập nhật `lastRemoved` và hiển thị nút Hoàn tác; bấm Hoàn tác gọi `POST /me/vocabulary/{id}/restore` khôi phục nguyên vẹn từ và ghi chú. |
| `TC-VOCAB-07` | Sổ từ khó chế độ Khách (`lexiease:vocabulary:guest:v1`) | P2 | Chưa đăng nhập. | Truy cập `/vocabulary`, thêm/xóa hoặc sửa ghi chú từ lưu cục bộ, tải lại trang. | Sổ từ Khách hoạt động trơn tru trên `localStorage`, giữ trạng thái sau khi reload và không gọi endpoint `/me/vocabulary` gây lỗi 401 trên UI. |
| `TC-VOCAB-08` | Kiểm tra bảo mật & hợp đồng schema của API Từ khó | P1 | Có token hợp lệ. | Gửi `POST /api/v1/me/vocabulary` chứa: (a) ký tự NUL `\x00`; (b) trường giả mạo `userId: 999`; (c) `term` > 120 ký tự UTF-16; (d) chỉ gửi `start` mà thiếu `segmentId`/`end`. | Tất cả các trường hợp đều bị schema `VocabularyWrite` (`extra="forbid"`) từ chối `422`. |

---

### Nhóm 8 — Tóm tắt tài liệu (`TC-SUM`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-SUM-01` | Tạo tóm tắt theo phương pháp `extractive` & `llm` với 3 mức độ dài | P0 | Đã đăng nhập; đang đọc văn bản dài > 300 ký tự. | 1. Mở tab **Tóm tắt** trên thanh công cụ phải.<br>2. Tạo tóm tắt với phương pháp trích xuất (`extractive`) và AI (`llm`).<br>3. Chuyển đổi lần lượt 3 độ dài `Ngắn` (`short`), `Trung bình` (`medium`), `Dài` (`long`). | `POST /api/v1/assist/summarize` trả `200` gồm `items` và `variants`. Nội dung tóm tắt rút gọn hợp lý theo độ dài đã chọn, mỗi ý gắn danh sách `sources` (ID đoạn gốc). |
| `TC-SUM-02` | Chế độ xem tóm tắt tập trung: đọc từng ý, sao chép, đánh dấu, xem nguồn | P0 | Đã tạo xong tóm tắt ở `TC-SUM-01`. | 1. Mở chế độ xem tóm tắt tập trung (`SummaryReadingSection`), đổi phông sang `Lexend`.<br>2. Mở menu `⋯` trên một thẻ ý: bấm **Nghe**, **Sao chép**, **Đánh dấu**, **Xem nguồn**. | Chữ trong chế độ tóm tắt đổi sang `Lexend` đúng như trang đọc. Bấm **Nghe** phát đúng thẻ ý đó và hiện bóng nổi đang đọc; **Sao chép** copy đúng chữ; **Đánh dấu** đổi màu nút sang `accent`; **Xem nguồn** nhảy về đúng đoạn gốc trong bài đọc. |
| `TC-SUM-03` | Xử lý lỗi & biên đầu vào khi tóm tắt | P1 | Văn bản quá ngắn hoặc toàn khoảng trắng; khách chưa đăng nhập. | 1. Gửi đoạn văn trống hoặc không đủ nội dung tới `/assist/summarize`.<br>2. Thử tóm tắt khi chưa đăng nhập hoặc khi LLM không khả dụng. | Đoạn trống trả `422`; chưa đăng nhập nhắc đăng nhập (`401`); lỗi LLM hiện thông báo tiếng Việt thân thiện và vẫn cho phép chuyển sang tóm tắt trích xuất (`extractive`). |
| `TC-SUM-04` | Dừng TTS tóm tắt & làm mới khi đổi tài liệu | P1 | Đang mở tóm tắt và đang phát tiếng cho một thẻ ý. | Mở một tài liệu mới (qua hộp thoại mở văn bản khác). | TTS đang đọc thẻ tóm tắt dừng ngay lập tức; dữ liệu tóm tắt của bài cũ bị xóa sạch, không hiển thị nhầm sang bài mới. |

---

### Nhóm 9 — Câu hỏi đọc hiểu & Luyện đọc thư viện (`TC-REV`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-REV-01` | Tài liệu tự nhập: Mời câu hỏi AI sau khi bấm `Tôi đã đọc xong` | P0 | Đã đăng nhập; mở tài liệu tự dán > 300 ký tự có vài từ đã đánh dấu. | 1. Cuộn hết xuống cuối bài và để TTS đọc hết bài.<br>2. Bấm nút **Tôi đã đọc xong**.<br>3. Thử bấm **Để sau**, cuộn lại bài.<br>4. Mở tab **Câu hỏi**, bấm **Có, trả lời câu hỏi**, rồi thử bấm Hủy lúc đang sinh (nếu kịp) hoặc đợi sinh xong. | Cuộn hết / TTS đọc hết **không** tự bật câu hỏi. Bấm **Tôi đã đọc xong** mới hiện lời mời. Chọn **Để sau** đóng bảng và không tự mời lại khi cuộn. Đồng ý mới gọi `POST /api/v1/assist/reading-questions` tạo mục tiêu 10 câu ưu tiên đoạn có từ đánh dấu/tra cứu. |
| `TC-REV-02` | Xử lý bộ câu hỏi sinh thiếu (`X/10`) | P1 | Mock hoặc nhận phản hồi `reading-questions` có 6/10 câu. | Quan sát giao diện `ReadingReviewPanel` khi trả về ít hơn 10 câu. | Hệ thống thông báo rõ `6/10` câu và yêu cầu người dùng chọn chủ động **Trả lời 6 câu** hoặc **Thử bổ sung**, không tự động ép làm khi thiếu. |
| `TC-REV-03` | Bài đọc thư viện: Luyện đọc từng câu & tô hồng từ chưa khớp | P0 | Đã đăng nhập; mở 1 bài thư viện ở `/reading/document`. | 1. Chọn câu 1, bấm **Nghe mẫu**, sau đó bấm **Bắt đầu thu** và đọc câu đúng.<br>2. Ở câu 2, cố tình đọc thiếu 1 từ và đọc thêm 1 từ lạ (`not_matched`).<br>3. Thử trường hợp kết quả `unclear` hoặc transcript rỗng. | Gọi `POST /api/v1/reading-lessons/speech-attempts` (`200`). Câu đúng trả `matched`. Câu `not_matched` tô hồng (`reading-mismatch`) các từ đọc khác/bỏ sót ở câu mẫu và từ đọc thêm ở transcript kèm nhãn trợ năng; `unclear` **không** tô lỗi từng từ. |
| `TC-REV-04` | Vòng đời micro & chặn xung đột âm thanh trong bài thư viện | P0 | Đang mở phần luyện đọc câu bài thư viện. | 1. Bấm **Nghe mẫu**, trong lúc đang phát thì bấm **Bắt đầu thu**.<br>2. Trong lúc micro đang thu, bấm **Nghe mẫu** hoặc chuyển sang trang `/reading` (hoặc đăng xuất). | Bắt đầu thu dừng ngay TTS đang phát; bắt đầu nghe dừng ngay micro. Chuyển trang hoặc đổi tài khoản đóng toàn bộ `MediaStream` track và hủy kết quả nhận dạng đến muộn. |
| `TC-REV-05` | Trả lời câu hỏi đọc hiểu & tính năng `Xem nguồn` (kể cả câu cuối đoạn) | P0 | Đang ở phần câu hỏi của bài thư viện (Khách và Đã đăng nhập). | 1. Chọn một đáp án sai ở câu hỏi số 2.<br>2. Bấm **Xem nguồn** để nhảy về câu liên quan trong bài (kiểm tra cả câu nằm ở cuối đoạn).<br>3. Quay lại câu hỏi (nút **Trở lại câu hỏi** trên màn nhỏ) và chọn đáp án đúng. | **Xem nguồn** tô sáng chính xác câu liên quan trong đoạn văn (kể cả câu cuối đoạn), giữ nguyên tiến độ làm bài và không ghi đè thành tự động bỏ qua câu hỏi. Chọn lại đáp án đúng cập nhật `latest` mà vẫn giữ dữ liệu `first` để đối chiếu. |
| `TC-REV-06` | Kết quả cuối bài thư viện: Tách biệt đọc câu, đọc hiểu & bỏ qua | P0 | Hoàn tất hoặc bỏ qua một số câu đọc và câu hỏi của bài thư viện. | 1. Hoàn thành xen kẽ: vài câu `matched`, 1 câu `unclear`, 1 câu **Bỏ qua**, trả lời câu hỏi.<br>2. Xem màn kết quả cuối bài và tải lại trang (`F5`). | Kết quả tách riêng phần **Đọc thành tiếng** và **Đọc hiểu** (không cộng thành 1 điểm chung). Mục `bỏ qua` và `chưa rõ` hiển thị tách biệt với mục đã làm đủ. Reload trang khôi phục đúng trạng thái từ server (hoặc `sessionStorage` nếu là Khách). |
| `TC-REV-07` | Ôn lại phần đã chọn (`reviewItemIds`) & Nút `Để sau` | P1 | Có ít nhất 1 câu đọc chưa khớp và 1 câu hỏi sai/đánh dấu cần ôn. | 1. Chọn 1 câu và 1 câu hỏi để bấm **Ôn lại phần đã chọn** (thử bấm nhanh 2 lần vào nút tiếp tục trong lượt ôn).<br>2. Hoàn thành lượt ôn đó.<br>3. Ở mục gợi ý ôn khác, bấm **Để sau**, rồi tạo thêm bằng chứng mới. | Lượt ôn (`POST /me/learning-sessions` kèm `reviewItemIds`) chỉ mở đúng các mục đã chọn, không nhảy cóc khi bấm đúp, sau khi xong hợp nhất lại kết quả toàn bài từ `GET /me/learning-sessions/lessons/{lessonId}`. Mục bấm **Để sau** ẩn theo bằng chứng hiện tại và hiện lại nếu có bằng chứng mới. |
| `TC-REV-08` | Đánh giá độ hữu ích & công cụ hỗ trợ không suy diễn thành đọc yếu | P2 | Đang ở cuối kết quả bài thư viện. | 1. Bấm Xem nguồn / Tra từ / Nghe mẫu ở phần ôn.<br>2. Bấm đánh giá hữu ích (`Có` / `Không`) khi tắt mạng, rồi bật lại mạng và bấm gửi lại. | Hành động xem nguồn/tra từ/nghe chỉ ghi là công cụ đã dùng, không tạo nhãn "đọc yếu". Đánh giá hữu ích chỉ hiện lời cảm ơn sau khi lưu thành công; lỗi mạng giữ nguyên nút để thử lại. |

---

### Nhóm 10 — Học đa giác quan Phonics: 5 bước bài học (`TC-PHON`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-PHON-01` | Danh mục 28 bài / 7 chương (`PhonicsLessonTree`): tìm kiếm & bàn phím | P0 | Đang ở `/phonics`. | 1. Gõ `"cá"` hoặc `"o"` vào ô tìm kiếm trong thanh bên trái; nhấn `Esc`.<br>2. Gõ `"xyz"` không khớp bài nào.<br>3. Dùng phím `↑`, `↓`, `→`, `←`, `Home`, `End`, `Enter` để duyệt cây chương → bài. | Tìm kiếm tự mở chương chứa bài khớp; `Esc` xóa chữ tìm; không có kết quả hiện `"Không có bài nào khớp …"` (`role="status"`). Cây hỗ trợ chuẩn WAI-ARIA tree; chương đóng có `inert` nên Tab không lọt vào. |
| `TC-PHON-02` | Bước 1 — Học đa giác quan (`StrokeGuide` & `ToneCardsDisplay`) | P0 | Đang ở Bước 1 Bài 1 (`/phonics/bai-01`). | 1. Bấm chuyển giữa các âm ở `Step1SubNav` và bấm `Enter` để qua âm kế tiếp.<br>2. Đổi kiểu nét vẽ (Lexend / Không chân / Đều nét), tốc độ viết và màu nét trong thanh tùy chỉnh phải.<br>3. Chọn thẻ thanh điệu ở mục cuối để nghe. | Chữ mẫu hiển thị đúng phông Lexend, mô phỏng nét viết động đúng kiểu nét và tốc độ đã chọn. Các âm đã xem có dấu đánh dấu, thanh điệu phát đúng âm khi bấm. |
| `TC-PHON-03` | Bước 2 — Xem và nghe cách ghép (`GuidedBlendingGrid`) | P0 | Đang ở Bước 2 của 1 bài học. | 1. Chọn tốc độ đọc trên chip tốc độ.<br>2. Bấm vào từng ví dụ ghép âm (phụ âm + vần + dấu). | Âm thanh phát khớp từng pha ghép và đồng bộ với tốc độ đã chọn; phần đang đọc được tô sáng tương ứng. |
| `TC-PHON-04` | Bước 3 — Nghe và tự ghép (`ElkoninExercise`): kéo-thả & bấm thay thế | P0 | Đang ở Bước 3 của 1 bài học. | 1. Khi chưa ghép đúng: kiểm tra nút **Tiếp tục**.<br>2. Thử ghép sai bằng cách **bấm chọn thẻ âm → bấm vào ô trống** (không dùng kéo-thả), chọn dấu và bấm **Kiểm tra**.<br>3. Thử ghép đúng bằng kéo-thả và bấm **Kiểm tra**. | Nút **Tiếp tục** bị khóa khi chưa làm xong. Khi ghép sai: hiện `FeedbackBanner` màu vàng ấm (`tryAgain`, **không dùng màu đỏ**). Khi ghép đúng: hiện phản hồi xanh (`correct`), đánh dấu ✓ cho câu và mở khóa câu/bước tiếp theo. |
| `TC-PHON-05` | Bước 4 — Nghe và chọn từ (chuột & phím tắt `1`/`2`/`3`) | P0 | Đang ở Bước 4 của 1 bài học. | 1. Vào câu 1, kiểm tra phát âm mẫu tự động.<br>2. Nhấn phím `1`/`2`/`3` chọn thử một đáp án sai.<br>3. Chọn đáp án đúng. | Đáp án sai chuyển sang nền `surface-container` viền **nét đứt** và nhãn **"Đã thử"** (không màu đỏ, không dấu X). Đáp án đúng sáng viền `primary` và hiện **Câu tiếp theo** (hoặc **Sang bước 5** ở câu cuối). |
| `TC-PHON-06` | Bước 5 — Lọc chất lượng âm thanh cục bộ trước khi gọi ASR | P0 | Đang ở Bước 5; mở tab Network theo dõi `POST /phonics/speech-attempts`. | 1. Bấm **Bắt đầu thu**, quan sát giai đoạn 700ms chuẩn bị (`Đang chuẩn bị micro`) và bấm **Hủy thu**.<br>2. Bấm **Bắt đầu thu** lại, giữ im lặng 1.5s rồi bấm **Dừng thu**.<br>3. Thu quá ngắn (< 0.8s) hoặc nói quá nhỏ. | Hủy trong 700ms đóng micro sạch sẽ không tạo bản thu. Thu im lặng / quá ngắn / quá nhỏ / vỡ âm bị `word-recording-quality.ts` chặn ngay trên trình duyệt, gợi ý thu lại, **không** gửi request lên `/phonics/speech-attempts` và không ghi nhận là đọc sai. |
| `TC-PHON-07` | Bước 5 — Nhận dạng, thử lại idempotent (`attemptId`), bỏ qua & giữ vị trí | P0 | Đã đăng nhập; có từ cần đọc ở Bước 5. | 1. Đọc rõ 1 từ đúng → quan sát phản hồi.<br>2. Ngắt mạng hoặc giả lập lỗi `503`/`429` khi gửi bản thu thứ 2 → kết nối lại và bấm **Gửi lại bản thu**.<br>3. Trong lúc đang gửi/nhận dạng hoặc chưa xong từ 3, bấm **Bỏ qua từ này**.<br>4. Quay về Bước 3 rồi quay lại Bước 5, sau đó F5 tải lại trang. | Từ đúng hiện `"Khớp với từ cần đọc"` kèm `"Máy nghe được: ..."`, không hiện điểm %. **Gửi lại bản thu** dùng đúng UUID `attemptId` cũ (chống ghi trùng; nếu request cũ còn chạy trả `409`). **Bỏ qua từ này** hủy lượt đang chạy; phản hồi muộn (`409`) không ghi đè trạng thái bỏ qua. Vị trí từ (`cursor`) giữ nguyên qua đổi bước và reload. |
| `TC-PHON-08` | Chế độ đánh giá phát âm Azure (`WORD_READING_PROVIDER=azure`) | P2 | Backend cấu hình `WORD_READING_PROVIDER=azure` (có key thật hoặc mock HTTP). | 1. Thu một từ ở Bước 5.<br>2. Thử cấu hình thiếu/sai `AZURE_SPEECH_KEY`. | Khi hợp lệ: phản hồi trả `provider="azure"`, `model="pronunciation-assessment-vi-VN"`, không hiện điểm % lên UI. Khi thiếu/sai khóa: báo lỗi kỹ thuật, **không** âm thầm fallback sang Whisper. |
| `TC-PHON-09` | Hoàn thành bài học, tính 1–3 sao & chuyển vùng đất | P0 | Đang ở Bước 5 từ cuối cùng của 1 bài (và thử riêng bài cuối của Chương 1). | 1. Hoàn thành hết các từ ở Bước 5 (không bỏ qua) với tỷ lệ đúng lần đầu Bước 3–4 cao → bấm **Xem kết quả**.<br>2. Thử lại một bài khác nhưng bỏ qua hết các từ hoặc nhảy thẳng bước.<br>3. Hoàn thành bài cuối cùng của Chương 1 (thử khi tắt và khi bật giảm chuyển động). | Đủ bằng chứng: hiện `LessonCompleteModal` với 1–3 sao (tính từ tỷ lệ đúng lần đầu, không retry để cày sao), đồng bộ với `learning_sessions` và hiện dấu ✓ ở danh mục. Bỏ qua hết chỉ hiện `"Bạn đã đi hết Bài N"`, không ghi nhận hoàn thành. Xong cả Chương 1 kích hoạt `ChapterTransitionModal` (bỏ qua clip nếu bật giảm chuyển động). |

---

### Nhóm 11 — Tiến trình học 3D, Kết quả chương & Luyện tập tự do (`TC-PROG`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-PROG-01` | Bản đồ tiến trình 3D (`/phonics/progress`): 7 vùng đất & điều hướng | P0 | Đã hoàn thành Chương 1, đang học dở Chương 2. | 1. Mở `/phonics/progress` trên màn rộng (≥ 52rem) và màn nhỏ (360px).<br>2. Nhấn `Tab` duyệt từ Chương 1 đến Chương 7.<br>3. Thử trên cả 6 theme. | Màn rộng xếp 7 tiểu cảnh 3D theo đường chữ S (4 trên, 3 dưới); màn nhỏ xếp dọc. Phân biệt rõ 3 trạng thái: đã hoàn thành / `"Bạn đang ở đây"` / vùng đất đang chọn. Thứ tự Tab giữ đúng Chương 1→7; chữ và đường nối đọc rõ trên cả 6 theme. |
| `TC-PROG-02` | Kết quả chương, mở khóa chương tiếp & ôn tập đúng mục thiếu | P1 | Đã làm đủ các bài trong chương (trong đó có vài từ chưa khớp nhưng đủ bằng chứng) và 1 chương khác còn thiếu hoạt động. | 1. Mở **Kết quả chương** (`GET /me/learning-sessions/chapters/{chapterId}`).<br>2. Kiểm tra điều kiện mở khóa chương tiếp theo.<br>3. Bấm **Tiếp tục phần còn lại** ở chương đang thiếu. | Chương đủ bằng chứng mở khóa sang chương tiếp theo (không đòi 100% nhận dạng khớp). **Tiếp tục phần còn lại** mở thẳng đúng bước/hoạt động thiếu đầu tiên. |
| `TC-PROG-03` | Luyện tập tự do (`/phonics/practice`) | P1 | Đang ở `/phonics/practice`. | 1. Chuyển đổi đủ 4 chế độ: `Tất cả dạng bài`, `Nghe chọn từ`, `Ghép âm`, `Chọn dấu thanh`.<br>2. Thử nút nghe bình thường và nghe chậm.<br>3. Làm đúng/sai liên tiếp nhiều câu. | Điểm và chuỗi đúng (`streak`) cập nhật chính xác; âm thanh nghe chậm hoạt động mượt; khi đăng nhập tự ghi nhận thời gian học (`useStudyTimer`) và sự kiện thành tựu. |
| `TC-PROG-04` | Thanh tùy chỉnh `PhonicsSettingsSidebar` trên desktop & mobile | P1 | Đang ở `/phonics/bai-01`. | 1. Đổi màu nền, kiểu nét vẽ (`lexiease:phonics:stroke-font-style`), tốc độ, âm lượng, giọng đọc rồi bấm **Đặt lại mặc định**.<br>2. Thu nhỏ màn hình xuống < 768px và bấm nút `tune` trên thanh đầu trang. | Cài đặt lưu đúng phạm vi (kiểu nét ở localStorage phonics; màu nền/âm thanh đồng bộ cài đặt chung). Dưới 768px mở ngăn kéo tùy chỉnh mượt mà, đóng được bằng `Esc`. |
| `TC-PROG-05` | Tránh nháy giao diện Khách khi phiên xác thực đang tải | P2 | Tài khoản đã đăng nhập; mạng chậm khi gọi `GET /auth/me`. | Mở trực tiếp URL `/phonics/bai-01` hoặc `/reading/document` và tải lại trang khi mô phỏng `auth/me` chậm 1s. | Trong lúc trạng thái auth đang tải, hệ thống chưa mount luồng luyện tập của Khách, tránh ghi đè dữ liệu hoặc hiển thị nhầm lời nhắc Khách. |

---

### Nhóm 12 — Thành tựu & Gamification (`TC-ACH`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-ACH-01` | Trạng thái trang `/achievement`: Đang tải, Chưa đăng nhập, Lỗi mạng | P1 | Kiểm tra với cả Khách, Tài khoản đang load chậm và lỗi API `500`. | 1. Mở `/achievement` ở chế độ Khách.<br>2. Giả lập `GET /api/v1/me/achievements` chậm rồi trả lỗi `500`.<br>3. Bấm **Thử lại** khi API hoạt động lại. | Khách thấy thẻ `"Đăng nhập để lưu tiến độ"` + nút **Đăng nhập**. Khi đang tải thấy khung chờ (`aria-label="Đang tải thành tựu"`). Khi lỗi hiện khối `role="alert"` và nút **Thử lại** tải lại thành công. |
| `TC-ACH-02` | XP, Cấp bậc, Vòng tiến độ, Chuỗi ngày & Chống cộng trùng XP | P0 | Đã đăng nhập; hoàn thành bài đọc/phonics/PDF. | 1. Kiểm tra thẻ **Tổng kinh nghiệm**, bấm nút **Cấp** xem giải thích mốc XP (25 → 7000 XP).<br>2. Kiểm tra vòng tiến độ (`x / y bài đã học`), **Chuỗi đăng nhập**, **Thời gian học đa giác quan**.<br>3. Gửi lặp lại cùng `POST /me/achievements/events` với cùng khóa idempotent. | Số liệu khớp dữ liệu backend (`GET /me/achievements`). Gửi trùng sự kiện idempotent không cộng nhân đôi XP. |
| `TC-ACH-03` | Bộ sưu tập huy hiệu: Lọc, Băng chuyền, Phân trang & Hộp thoại chi tiết | P1 | Có nhiều huy hiệu (gồm cả đã đạt và chưa đạt). | 1. Chọn bộ lọc **Tất cả / Đã đạt / Chưa đạt**.<br>2. Dùng phím `←`/`→` điều khiển băng chuyền 5 thẻ.<br>3. Bấm phân trang (16 thẻ/trang).<br>4. Bấm vào 1 huy hiệu mở `BadgeDetailDialog`, thử `Tab` và `Esc`. | Bộ lọc và phân trang cập nhật đúng số thẻ; băng chuyền phản hồi phím mũi tên; hộp thoại giữ Tab bên trong (`focus trap`), đóng bằng `Esc` và trả focus về thẻ huy hiệu đã mở. |
| `TC-ACH-04` | Công tắc bật/tắt thông báo thành tựu (`role="switch"`) | P1 | Đã đăng nhập; đang ở `/achievement`. | 1. Gạt công tắc thông báo thành tựu sang **Tắt**.<br>2. Thực hiện hành động mở khóa huy hiệu/cột mốc mới.<br>3. Gạt lại sang **Bật**. | Khi tắt, không xuất hiện `ToastNotice` loại `achievement` và các toast thành tựu đang xếp hàng bị ẩn ngay lập tức. |
| `TC-ACH-05` | Cột mốc & `3 mục tiêu gần nhất` điều hướng đúng tuyến | P1 | Đã đăng nhập; còn ít nhất 3 huy hiệu chưa đạt. | 1. Mở rộng/thu gọn danh sách cột mốc bài học (1/3/5/10) và cột mốc PDF (1/5/20/100/500).<br>2. Bấm vào từng thẻ trong **3 mục tiêu gần nhất**. | Mỗi mục tiêu điều hướng chính xác tới màn hình thực hiện (`/reading`, `/vocabulary`, `/gop-y`, `/phonics/practice`, hoặc `/phonics`). |

---

### Nhóm 13 — Cài đặt chung, Trợ năng, Góp ý & Phi chức năng (`TC-SET` / `TC-A11Y`)

| Mã TC | Tên kịch bản | Mức độ | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| `TC-SET-01` | Cửa sổ `SettingsDialog`: 4 tab, responsive, focus trap & giảm chuyển động | P0 | Mở từ menu tài khoản (đã đăng nhập) hoặc nút bánh răng trên Header/ReadingNav (Khách). | 1. Kiểm tra đủ 4 tab: **Tài khoản**, **Giao diện**, **Âm thanh**, **Thành tựu** trên desktop (≥ 768px), tablet (< 768px) và mobile (< 640px).<br>2. Trong tab **Giao diện**, bật công tắc **Luôn giảm chuyển động**.<br>3. Nhấn `Tab` nhiều lần rồi nhấn `Esc`. | Tab xếp dọc 224px trên desktop, hàng ngang dưới 768px, toàn màn hình dưới 640px. Bật giảm chuyển động thêm lớp `reduce-motion` lên `<html>` và tắt chuyển động lan tròn/hiệu ứng nổi. `Esc` đóng hộp thoại và trả focus về nút mở. |
| `TC-SET-02` | Trang Trợ năng (`/tro-nang`) | P2 | Truy cập từ Footer hoặc trực tiếp `/tro-nang`. | Kiểm tra ba nhóm công cụ hiển thị, nghe/học và tập trung/thao tác; dùng bàn phím mở liên kết **Góp ý**. | Nội dung khớp tính năng hiện có, gồm thước đọc, phân biệt b/d/p/q, chia đoạn đánh số, đọc to, giải nghĩa/lưu từ, tóm tắt, câu hỏi đọc hiểu, học đa giác quan, luyện micro, tiếp tục/ôn bài và nhắc nhở bằng webcam. Nêu rõ micro cần đăng nhập, webcam do người dùng bật/hiệu chuẩn và xử lý trong trình duyệt, giảm chuyển động theo thiết bị hoặc cài đặt riêng. Tiêu đề H1 → H2 → H3 đúng thứ tự; icon trang trí ẩn với trình đọc màn hình; liên kết có focus rõ và dẫn đúng sang `/gop-y`. |
| `TC-SET-03` | Trang Góp ý (`/gop-y`): 3 loại, validation, chống gửi đúp & xuất CSV | P0 | Kiểm tra ở chế độ Khách và Đã đăng nhập. | 1. Chọn **Trải nghiệm** nhưng chưa chọn mức độ dễ dùng (`easeRating` 1–5) → bấm Gửi.<br>2. Chọn **Báo lỗi**, để trống nội dung → bấm Gửi; nhập > 3000 ký tự; nhập hợp lệ kèm `steps` & `expectedResult` khi tắt mạng.<br>3. Bật lại mạng, bấm Gửi.<br>4. Gửi trực tiếp API `kind="experience"` kèm trường `steps` (của loại khác).<br>5. Chạy `python -m scripts.export_feedback output/feedback.csv`. | Lỗi thiếu rating hoặc thiếu nội dung hiện `role="alert"` ngay dưới ô lỗi. Đang gửi khóa form; lỗi mạng giữ nguyên nội dung để thử lại. Trộn trường khác loại bị trả `422`. Gửi hợp lệ trả `201` gồm `id`, `createdAt`. Lệnh xuất CSV tạo tệp UTF-8 BOM không ghi đè file cũ. |
| `TC-A11Y-01` | Tuân thủ thiết kế Dyslexia: chữ, tương phản & không phụ thuộc màu | P0 | Mở lần lượt các trang chính trên cả **6 theme** (đặc biệt `dark` và `navy`). | Kiểm tra bằng DevTools và đọc thực tế: cỡ chữ nhỏ nhất, độ đậm, căn lề, `italic`, tương phản màu, trạng thái đúng/sai. | Không có chữ `< 14px` (giao diện) hoặc `< 16px` (vùng đọc). Không dùng `italic`, `text-justify`, `font-light` hay làm mờ chữ bằng opacity. Tương phản chữ/nền ≥ 4.5:1. Các trạng thái đúng/sai/loại âm đều có chữ hoặc icon đi kèm màu. |
| `TC-A11Y-02` | Responsive 360px & Phóng to trình duyệt 200% | P0 | Đặt viewport `360×800` và test riêng ở mức zoom `200%`. | Duyệt qua `/`, `/reading`, `/reading/document`, `/phonics`, `/phonics/progress`, `/vocabulary`, `/achievement`, `/tro-nang`, `/gop-y`. | Không xuất hiện thanh cuộn ngang ngoài ý muốn (`scrollWidth <= clientWidth`), chữ đọc ≥ 16px, mọi nút và mục chọn có vùng chạm ≥ `44×44px` cách nhau ≥ 8px. |
| `TC-A11Y-03` | Điều hướng hoàn toàn bằng bàn phím (Keyboard-only) | P0 | Không dùng chuột hoặc trackpad. | Dùng `Tab`, `Shift+Tab`, `Enter`, `Space`, `Esc`, phím mũi tên và `Ctrl+B` để thực hiện luồng: nhập văn bản → đọc → chỉnh Giao diện → chọn từ → luyện Phonics Bước 1–4. | Mọi điều khiển đều nhận focus với vòng focus `primary` rõ ràng, không bị bẫy focus ngoài hộp thoại, mở/đóng popup/sidebar/menu bằng bàn phím hoạt động trơn tru. |

---

## Phần 2: Kịch bản kiểm thử khả dụng với người dùng (HCI Usability Testing cho người Dyslexia)

### 1. Mục tiêu & Câu hỏi nghiên cứu khả dụng
Kiểm thử khả dụng tập trung đánh giá sản phẩm dưới góc độ **Con người – Máy tính (HCI)** cho đối tượng gặp khó khăn về đọc (dyslexia) và người hỗ trợ:
1. **Độ êm dịu thị giác (Visual Comfort)**: 6 bảng màu nền, 6 phông chữ, khoảng cách dòng/chữ/cột và thước đọc có thực sự giảm hiện tượng nhảy dòng, chói mắt và mỏi mắt khi đọc đoạn dài tiếng Việt hay không?
2. **Tải nhận thức (Cognitive Load)**: Người dùng có tìm thấy công cụ cần thiết (Mở bài, Cài đặt chữ, Nghe đọc, Tra từ, Tóm tắt) nhanh chóng mà không bị choáng ngợp bởi quá nhiều nút hay chữ dài không?
3. **An toàn tâm lý (Psychological Safety)**: Phản hồi không mang tính trừng phạt ở phần luyện Phonics và đọc câu (không màu đỏ, không dấu X, không đếm số lần sai, không chấm điểm %) có giúp người học tự tin thử lại thay vì nản chí không?
4. **Hiệu quả đa giác quan (Multisensory Effectiveness)**: Việc kết hợp nhìn nét viết – nghe âm mẫu – chạm/kéo thẻ – đọc thành tiếng có tự nhiên và thuận tiện trên cả máy tính lẫn điện thoại không?

### 2. Nhóm người tham gia & Tiêu chí tuyển chọn
Đề xuất tuyển **5–8 người tham gia cho mỗi nhóm mục tiêu** (tổng 12–15 người đủ để phát hiện > 85% vấn đề khả dụng trọng yếu):
- **Nhóm A (Người có dấu hiệu dyslexia / khó tập trung khi đọc văn bản dài)**: Học sinh THCS/THPT hoặc sinh viên thường bị nhảy dòng, mỏi mắt hoặc đọc chậm khi đọc tài liệu dài.
- **Nhóm B (Trẻ đang học đánh vần / người học nền tảng tiếng Việt)**: Độ tuổi 6–10 tuổi (có phụ huynh ngồi cạnh quan sát nếu cần) hoặc người mới học đọc chữ tiếng Việt, thử luồng Phonics 5 bước và bài Thư viện mức A1–A2.
- **Nhóm C (Phụ huynh / Giáo viên / Người hỗ trợ)**: Đánh giá thao tác tải PDF/DOCX/ảnh lên cho con/học sinh đọc và theo dõi kết quả cuối bài/chương.

### 3. Quy trình tổ chức phiên kiểm thử (45–60 phút / người)

#### Chuẩn bị môi trường & Đạo đức nghiên cứu
- Thiết lập sẵn tài khoản thử nghiệm đã đăng nhập (cho các nhiệm vụ AI/STT) và một trình duyệt sạch cho chế độ Khách; chuẩn bị sẵn 1 file PDF mẫu và 1 file DOCX mẫu trên Desktop.
- **Nguyên tắc giao tiếp đặc thù với người Dyslexia**:
  - Luôn nói rõ ngay từ đầu: *"Hôm nay chúng tôi kiểm thử ứng dụng LexiEase, hoàn toàn không kiểm tra khả năng đọc hay trình độ của bạn. Bất kỳ chỗ nào khó hiểu đều là lỗi thiết kế của nhóm phát triển."*
  - **Không ép đọc to liên tục** khi dùng kỹ thuật Think-Aloud (chỉ nhờ chia sẻ ngắn cảm giác hoặc ý định khi bấm nút, tránh gây kiệt sức nhận thức).
  - Cho phép người tham gia tạm nghỉ mắt bất kỳ lúc nào; người điều phối chỉ gợi ý tối thiểu nếu người dùng kẹt tại một bước quá 2 phút và ghi nhận lại điểm kẹt đó.

#### Tiến trình 4 giai đoạn
1. **Khởi động & Đồng thuận (5 phút)**: Giải thích mục tiêu, xin phép ghi màn hình/âm thanh (ẩn danh), hỏi nhanh thói quen đọc và khó khăn thường gặp (màu nền thích đọc, hay dùng điện thoại hay máy tính).
2. **Thực hiện 8 kịch bản nhiệm vụ (`UT-01` → `UT-08`, 30–35 phút)**: Đọc từng tình huống ngắn, để người dùng tự thao tác. Sau mỗi nhiệm vụ hỏi nhanh 1 câu đánh giá độ dễ (SEQ 1–7).
3. **Khảo sát định lượng sau thử nghiệm (5–10 phút)**: Điền bảng **SUS (System Usability Scale)** 10 câu và **Thang đo Độ êm dịu thị giác & Tự tin Dyslexia**.
4. **Phỏng vấn hồi tưởng ngắn (5 phút)**: Hỏi tính năng thích nhất, điểm gây bối rối nhất, cảm nhận về màu nền/phông chữ/thông báo lỗi.

### 4. Chi tiết 8 Kịch bản nhiệm vụ khả dụng (`UT-01` .. `UT-08`)

#### `UT-01`: Mở tài liệu cá nhân và tùy chỉnh trang đọc dễ nhìn nhất
- **Tình huống đọc cho người tham gia**: *"Bạn vừa nhận được một tài liệu PDF trên máy tính (hoặc muốn dán một đoạn bài học dài). Hãy mở tài liệu đó trong LexiEase và chỉnh màu nền, kiểu chữ, cỡ chữ sao cho mắt bạn thấy dễ chịu nhất khi đọc."*
- **Mục tiêu HCI**: Đánh giá khả năng nhận diện `DropZoneInput` ở trang chủ, chuyển tiếp sang `/reading/document`, và khả năng tìm/dùng bảng **Giao diện** + `ThemeDock`.
- **Tiêu chí thành công**: Mở được tài liệu, đổi được ít nhất 1 màu nền và chỉnh cỡ chữ/khoảng cách dòng thành công trong ≤ 3 phút mà không cần trợ giúp.
- **Chỉ số đo**: Thời gian hoàn thành, số lần bấm nhầm nút (ví dụ nhầm giữa `Giao diện` và `Hỗ trợ đọc`), mức độ hài lòng thị giác với theme đã chọn.
- **Điểm cần quan sát**: Người dùng có nhận ra ý nghĩa 6 chấm màu trên `ThemeDock` không? Khi thử OpenDyslexic có bị bỡ ngỡ trước các dấu tiếng Việt dự phòng không? Có phân biệt được nút **Trang đọc** và **Bản gốc** không?

#### `UT-02`: Đọc đoạn dài không nhảy dòng, tra nghĩa & lưu từ khó
- **Tình huống**: *"Khi đọc đoạn văn dài này, giả sử mắt bạn hay bị nhảy dòng hoặc nhầm chữ b/d. Hãy bật công cụ giúp giữ dòng đọc, tô màu phân biệt chữ dễ nhầm, sau đó chọn một từ bạn thấy khó hiểu để xem giải thích và lưu lại để ôn sau."*
- **Mục tiêu HCI**: Kiểm chứng tính tự khám phá (discoverability) của bảng **Hỗ trợ đọc** (`Thước đọc`, `b/d/p/q`) và sự mượt mà của tương tác bôi chọn từ → `WordExplanationPopover`.
- **Tiêu chí thành công**: Bật được thước đọc, di chuyển thước đọc xuống ít nhất 3 dòng, mở được giải nghĩa từ và lưu từ thành công.
- **Chỉ số đo**: Tỷ lệ hoàn thành độc lập, số lần đóng nhầm popover khi cuộn hoặc bấm nhầm ra ngoài, thời gian thao tác thước đọc.
- **Điểm cần quan sát**: Người dùng dùng cách nào để di chuyển thước đọc (cuộn chuột, phím mũi tên hay nút ↑/↓)? Popover giải nghĩa có che mất từ đang đọc hoặc quá nhiều chữ gây ngợp không?

#### `UT-03`: Nghe đọc to kết hợp xem Tóm tắt khi mỏi mắt
- **Tình huống**: *"Giả sử lúc này mắt bạn đã hơi mỏi. Hãy dùng tính năng nghe đọc để ứng dụng đọc giúp bạn đoạn đang xem, chỉnh tốc độ đọc cho vừa tai, rồi tạo nhanh bản tóm tắt ý chính của bài."*
- **Mục tiêu HCI**: Đánh giá tính trực quan của `AudioPlayerCapsule`, khả năng theo dõi highlight từng từ theo giọng đọc và luồng chuyển sang chế độ xem Tóm tắt.
- **Tiêu chí thành công**: Phát/tạm dừng được giọng đọc, chỉnh được tốc độ (ví dụ `0.8×` hoặc `1.2×`), tạo và đọc/nghe được ít nhất 1 ý trong phần Tóm tắt.
- **Chỉ số đo**: Thời gian tìm nút phát/tốc độ, mức độ đồng bộ cảm nhận giữa mắt nhìn highlight và tai nghe giọng đọc.
- **Điểm cần quan sát**: Người dùng có nhận ra chữ đang đọc được tô sáng kịp theo giọng nói không? Có biết cách bấm **Xem nguồn** từ thẻ tóm tắt để kiểm tra lại đoạn gốc không?

#### `UT-04`: Học một bài Đa giác quan Phonics đủ 5 bước (kèm luyện nói micro)
- **Tình huống**: *"Hãy vào mục Học đa giác quan, mở Bài 1 và đi qua từng bước từ xem nét chữ, nghe ghép âm, tự ghép từ, chọn từ đúng cho tới đọc thử một từ vào micro."*
- **Mục tiêu HCI**: Đánh giá độ trôi chảy của mô hình 5 bước (`LessonStepper`), khả năng thay thế kéo-thả bằng bấm chọn ở Bước 3, tác động cảm xúc khi chọn sai (màu vàng ấm, nhãn *"Đã thử"*) và trải nghiệm chờ 700ms / thu âm ở Bước 5.
- **Tiêu chí thành công**: Đi hết 5 bước bài học; ở Bước 3 thử cố tình ghép sai 1 lần rồi sửa lại đúng; ở Bước 5 thu được ít nhất 1 từ hoặc chủ động bỏ qua hợp lệ.
- **Chỉ số đo**: Tỷ lệ người dùng tự hiểu cách dùng ô Elkonin (Bước 3) mà không cần hướng dẫn; phản ứng cảm xúc khi gặp câu sai hoặc khi hệ thống báo `"Máy chưa nghe rõ lần này"`.
- **Điểm cần quan sát**: Ở Bước 3, người dùng có xu hướng kéo-thả hay bấm chọn thẻ? Khi bị báo thu im lặng/quá ngắn ở Bước 5, họ có hiểu hướng dẫn cần làm gì tiếp theo không, hay bị lúng túng trước khoảng chờ 700ms?

#### `UT-05`: Tìm bài trong Thư viện (`/reading`), luyện đọc câu & ôn tập phần sai
- **Tình huống**: *"Hãy tìm một bài đọc ngắn về chủ đề thiên nhiên hoặc mức độ dễ trong thư viện, đọc và làm thử câu hỏi ở cuối bài. Nếu có câu nào làm sai hoặc chưa chắc, hãy kiểm tra lại câu gốc trong bài rồi thử ôn lại riêng phần đó."*
- **Mục tiêu HCI**: Kiểm tra bộ lọc thư viện (tìm không dấu, chọn chủ đề), sự tách bạch tâm lý ở bảng kết quả cuối bài (đọc thành tiếng vs đọc hiểu) và luồng **Xem nguồn** / **Ôn lại phần đã chọn**.
- **Tiêu chí thành công**: Tìm và mở đúng bài, hoàn thành/bỏ qua phần đọc câu & câu hỏi, sử dụng được **Xem nguồn** khi sai và mở được lượt **Ôn lại phần đã chọn**.
- **Chỉ số đo**: Số lần thao tác lọc để ra bài mong muốn; khả năng hiểu đúng bảng kết quả cuối bài (không hiểu nhầm mục `Bỏ qua` là làm sai hay tự ti vì tách 2 chỉ số).
- **Điểm cần quan sát**: Người dùng có bối rối khi màn kết quả hiện nhiều lựa chọn (`Xem nguồn`, `Ôn lại phần đã chọn`, `Để sau`, `Tiếp tục phần còn lại`) không?

#### `UT-06`: Xử lý gián đoạn khi đang đọc (Chuyển sang mục khác & quay lại)
- **Tình huống**: *"Trong lúc đang đọc dở một bài dài ở đoạn giữa, bạn cần mở sang Sổ từ khó để kiểm tra một từ rồi quay lại đọc tiếp. Hãy tìm lại đúng chỗ bạn đang đọc dở."*
- **Mục tiêu HCI**: Đánh giá khả năng duy trì ngữ cảnh của `ReadingNav`, nút **Đọc tiếp** và cơ chế gợi ý quay lại đoạn đọc (`ResumeReadingPrompt`).
- **Tiêu chí thành công**: Chuyển sang `/vocabulary` rồi quay lại `/reading/document` giữ nguyên tài liệu và nhận biết được đoạn đang đọc dở qua lời nhắc quay lại.
- **Chỉ số đo**: Thời gian định vị lại đúng đoạn cũ, cảm nhận về tính hữu ích (hay gây phiền) của hộp lời nhắc quay lại.
- **Điểm cần quan sát**: Người dùng có chú ý tới lời nhắc quay lại đoạn đọc không, hay cuộn tay tìm lại theo thói quen?

#### `UT-07`: Quản lý Sổ từ khó & Điều chỉnh thông báo Thành tựu
- **Tình huống**: *"Hãy vào Sổ từ khó tìm lại từ bạn vừa lưu, thêm một dòng ghi chú riêng để dễ nhớ. Sau đó thử xóa nhầm một từ rồi khôi phục lại. Cuối cùng, mở trang Thành tựu xem mục tiêu tiếp theo của bạn là gì và thử tắt thông báo nổi nếu thấy gây mất tập trung."*
- **Mục tiêu HCI**: Kiểm chứng tính an toàn khi lỡ tay xóa (`Undo` / Hoàn tác), tính dễ đọc của trang `/vocabulary`, và quyền kiểm soát phiền nhiễu (tắt thông báo thành tựu) tại `/achievement`.
- **Tiêu chí thành công**: Tìm thấy từ, sửa được ghi chú, xóa rồi bấm **Hoàn tác** thành công; xem được 3 mục tiêu gần nhất và gạt tắt công tắc thông báo thành tựu.
- **Chỉ số đo**: Thời gian tìm nút Hoàn tác (phải kịp trước khi người dùng hoang mang); khả năng hiểu ý nghĩa các mốc XP và huy hiệu.

#### `UT-08`: Đọc trên điện thoại (360px) / Bàn phím / Giảm chuyển động & Gửi góp ý
- **Tình huống**: *"Hãy thử mở trang đọc hoặc trang bài học trên điện thoại (màn hình hẹp), bật chế độ giảm chuyển động trong Cài đặt nếu bạn không thích hiệu ứng bay nhảy, rồi gửi một góp ý ngắn về trải nghiệm vừa rồi."*
- **Mục tiêu HCI**: Kiểm tra trải nghiệm mobile-first cho người dyslexia (không cắt chữ, không cuộn ngang, nút đủ to ≥ 44px), dễ tìm `SettingsDialog` (Cài đặt) và biểu mẫu `/gop-y`.
- **Tiêu chí thành công**: Mở được Cài đặt và bật **Luôn giảm chuyển động**; điền và gửi thành công một góp ý ở `/gop-y` trên màn hình 360px.
- **Chỉ số đo**: Số lần chạm nhầm nút nhỏ trên mobile, đánh giá tính rõ ràng của biểu mẫu 3 loại góp ý (`Trải nghiệm` / `Báo lỗi` / `Đề xuất cải tiến`).

### 5. Khung đo lường định lượng & định tính

#### Chỉ số định lượng mục tiêu
| Nhóm chỉ số | Chỉ số cụ thể | Ngưỡng mục tiêu |
| --- | --- | --- |
| **Hiệu quả (Effectiveness)** | Tỷ lệ hoàn thành nhiệm vụ độc lập (không cần gợi ý) | ≥ 85% trên các tác vụ `UT-01`–`UT-08` |
| **Hiệu quả (Effectiveness)** | Tỷ lệ lỗi thao tác nghiêm trọng (mất dữ liệu / kẹt không thoát được) | 0% |
| **Hiệu suất (Efficiency)** | Thời gian hoàn thành `UT-01` (mở & chỉnh bài vừa mắt) | ≤ 180 giây |
| **Hài lòng (Satisfaction)** | **SEQ (Single Ease Question)** sau mỗi nhiệm vụ (1: Rất khó – 7: Rất dễ) | Trung bình ≥ 5.5 / 7 |
| **Hài lòng (Satisfaction)** | **SUS (System Usability Scale)** toàn hệ thống (0–100) | Điểm trung bình ≥ 75 |
| **Thị giác Dyslexia** | **Thang êm dịu thị giác & Tự tin** (1–5: chói mắt/nhảy dòng/áp lực sai) | ≥ 4.2 / 5 (không có đánh giá ≤ 2 ở theme đã chọn) |

#### Mẫu Bảng ghi chép quan sát (Observation Log)
```text
Mã người tham gia: [P01] | Nhóm: [A/B/C] | Thiết bị: [Desktop/Mobile 360px] | Theme chọn: [...]
- Mã nhiệm vụ: UT-__
- Kết quả: [ ] Thành công hoàn toàn  [ ] Thành công có gợi ý  [ ] Thất bại / Bỏ cuộc
- Thời gian: __ phút __ giây | Số lần bấm nhầm/lưỡng lự: __
- Biểu hiện mắt/cảm xúc quan sát được: ...
- Trích dẫn nguyên văn (Think-aloud): "..."
- Điểm SEQ (1-7): __ | Mức độ nghiêm trọng lỗi (Nielsen 0–4): __
```

#### Thang phân loại mức độ nghiêm trọng lỗi (Nielsen Severity Scale)
- **0**: Không phải vấn đề khả dụng.
- **1 (Thẩm mỹ)**: Chỉ sửa khi còn thời gian.
- **2 (Nhẹ)**: Khắc phục mức ưu tiên thấp, gây vướng nhẹ nhưng người dùng tự vượt qua ngay.
- **3 (Nặng)**: Ưu tiên sửa cao — khiến người dùng dyslexia bối rối, mỏi mắt hoặc mất nhiều thời gian thử sai.
- **4 (Thảm họa)**: Bắt buộc sửa trước khi phát hành — chặn luồng hoàn thành hoặc gây mất bài/áp lực tâm lý rõ rệt.

#### Checklist thẩm định chuyên gia (Heuristic & Dyslexia-Friendly Evaluation)
- [ ] **Chữ & Căn lề**: Tuyệt đối không dùng chữ nghiêng (`italic`), căn đều 2 bên (`text-justify`), độ đậm mảnh (`font-light`), hay chữ nhỏ hơn 14px (UI) / 16px (đọc).
- [ ] **Khoảng cách & Nhịp thở**: Chiều rộng dòng đọc ≤ 70 ký tự (ngoài trang đọc), khoảng cách dòng ≥ 1.5, vùng bấm tối thiểu `44×44px` với khoảng hở ≥ 8px.
- [ ] **Màu sắc & Tương phản**: Tương phản đạt ≥ 4.5:1 ở cả 6 theme (nhất là `dark` và `navy`); không truyền đạt thông tin chỉ bằng màu sắc (luôn kèm icon/chữ).
- [ ] **Phản hồi không gây áp lực**: Luyện tập sai dùng màu vàng ấm và nhãn `"Đã thử"`, không dùng màu đỏ trừng phạt, không chấm điểm % gây lo âu.
- [ ] **Kiểm soát chuyển động**: Tôn trọng `prefers-reduced-motion` và công tắc `Luôn giảm chuyển động`; không có chuyển động liên tục sau chữ đọc; mọi hiệu ứng < 0.8s.

---

## Phần 3: Ma trận bao phủ kiểm thử & Hướng dẫn chạy

### 1. Đối chiếu phân hệ với bộ test tự động hiện có trong repo

| Phân hệ | Kiểm thử Backend (`tests/`) | Kiểm thử Unit Frontend (`frontend/src/**/*.test.*`) | Kiểm thử E2E (`frontend/e2e/`) | Hạng mục cần kiểm thử thủ công bổ sung |
| --- | --- | --- | --- | --- |
| **Xác thực & Người dùng** | `test_google_login.py`, `conftest.py`, `test_display_settings.py` | `context/AuthProvider.test.tsx` | (Gộp trong luồng `reading-library.spec.ts`, `fr07.spec.ts`) | Google OAuth thực tế trên trình duyệt, đổi họ tên & xóa tài khoản end-to-end với DB thật. |
| **Trang chủ & Thư viện đọc** | `test_reading_lessons.py` | `screens/ReadingHome/ReadingHome.test.tsx`, `lib/reading-lessons.test.ts`, `lib/reading-library.test.ts` | `reading-home-ui.spec.ts`, `reading-library-filters.spec.ts`, `reading-replacement.spec.ts` | Cảm nhận kéo-thả tệp thật trên hệ điều hành và tốc độ phản hồi mạng thực tế. |
| **Trích xuất PDF / DOCX / Ảnh** | `test_text_blocks.py`, `test_layout_pdf.py`, `test_docx_extraction.py`, `test_text_extraction_service.py`, `test_pdf_reading_audit.py` | `lib/document.test.ts`, `components/common/ReadingText.ocr-audit.test.tsx` | `docx-import.spec.ts` | PDF scan tiếng Việt thực tế qua Tesseract (`vie+eng`), PDF nhiều cột/công thức phức tạp ngoài bộ mẫu fixture. |
| **Trình đọc & Cài đặt hiển thị** | `test_display_settings.py`, `test_display_settings_compatibility.py` | `context/DisplaySettingsProvider.test.tsx`, `context/DocumentProvider.persistence.test.tsx`, `components/common/ReadingText.test.tsx`, `lib/mirror-letters.test.tsx` | `reader-appearance.spec.ts`, `reader-fonts.spec.ts`, `reader-navigation.spec.ts`, `fr03-ruler.spec.ts` | Thao tác vuốt cảm ứng trên điện thoại thật với Thước đọc và lightbox zoom ảnh snapshot. |
| **Theo dõi vùng nhìn & Quay lại** | `test_reading_events.py` | `lib/eye-tracking.test.ts`, `lib/gaze-*.test.ts`, `lib/reading-events.test.ts`, `screens/MinimalReadingView/useEyeTracking.test.tsx`, `useResumeReading.test.tsx` | `eye-tracking.spec.ts`, `resume-calibration.spec.ts`, `resume-reading.spec.ts`, `reader-return-events.spec.ts` | Độ chính xác webcam thật trong các điều kiện ánh sáng khác nhau (hiện E2E dùng camera giả lập). |
| **Đọc to TTS** | `test_tts.py` | `lib/tts.test.ts`, `lib/speech.test.ts`, `hooks/usePhonicsAudio.test.ts` | (Chưa có E2E phát âm thanh máy chủ thật) | Nghe chất lượng phát âm `edge-tts` (`HoaiMyNeural`) & Web Speech API trên trình duyệt thật (`ServerSpeechController` / `SpeechProxy`). |
| **Tra từ AI & Sổ từ khó** | `test_llm_assist.py`, `test_llm_assist_api.py`, `test_vocabulary.py` | `components/reading/WordExplanationPopover.test.tsx`, `components/common/ReadingText.selection.test.tsx`, `hooks/useWordExplanation.test.tsx`, `hooks/useSaveSelectedWord.test.tsx`, `hooks/useVocabulary*.test.tsx`, `lib/popover-position.test.ts`, `lib/document-highlights.test.ts`, `lib/vocabulary*.test.ts` | `fr07.spec.ts`, `vocabulary.spec.ts`, `word-popup.spec.ts` | Chất lượng ngữ nghĩa tiếng Việt của Groq LLM với các cụm từ lóng/chuyên ngành thực tế. |
| **Tóm tắt tài liệu** | `test_summary.py` | `hooks/useDocumentSummary.test.tsx` | `reader-fonts.spec.ts` (kiểm tra font tóm tắt) | Đánh giá độ mạch lạc của tóm tắt dài/ngắn tiếng Việt với người đọc thật. |
| **Câu hỏi & Ôn tập bài đọc** | `test_reading_questions.py`, `test_reading_questions_live.py`, `test_reading_learning_results.py`, `test_reading_speech_api.py` | `lib/reading-questions.test.ts`, `lib/reading-review.test.ts`, `lib/sentence-comparison.test.ts`, `screens/MinimalReadingView/useReadingReview.test.tsx`, `useReadingLessonSession.test.ts`, `useReadingLessonSummary.test.ts`, `components/ReadingComprehension.test.tsx`, `components/ReadingLessonResults.test.tsx`, `components/SentenceReadingPractice.test.tsx` | `reading-library.spec.ts`, `reading-review.spec.ts`, `learning-summary.spec.ts` | Luyện đọc câu bằng giọng thật (trẻ em & giọng vùng miền), kiểm chứng tỷ lệ nhận dạng sai của Groq Whisper. |
| **Học đa giác quan Phonics** | `test_word_reading.py`, `test_word_reading_api.py`, `test_azure_pronunciation.py`, `test_learning_results.py`, `test_learning_history.py`, `test_learning_summary.py` | `screens/PhonicsPractice/PhonicsPracticeView.test.tsx`, `useWordReadingPractice.test.tsx`, `useWordRecording.test.tsx`, `usePhonicsLearningSession.test.tsx`, `useChapterSummary.test.ts`, `lib/word-reading.test.ts`, `lib/word-recording-*.test.ts`, `lib/phonics-*.test.ts`, `components/phonics/*.test.tsx` | `phonics-microphone.spec.ts`, `phonics-progress.spec.ts`, `phonics-word-reading.spec.ts`, `word-recording-audio.spec.ts` | Đối chiếu giọng đọc thật (phát âm sai dấu thanh, tiếng ồn phòng học) với người đánh giá; kiểm thử Azure Speech thật khi bật cờ. |
| **Thành tựu, Cài đặt & Góp ý** | `test_gamification_service.py`, `test_feedback.py` | `screens/Achievement/Achievement.test.tsx`, `screens/Feedback/Feedback.test.tsx`, `components/settings/SettingsDialog.test.tsx`, `components/common/Dialog.test.tsx`, `lib/motion-core.test.ts` | Bao phủ chéo trong các spec điều hướng & theme | Kiểm chứng thao tác xuất CSV `scripts.export_feedback` và cảm nhận thông báo thành tựu với người dùng dyslexia. |

> **Lưu ý quan trọng**: Các bài test tự động cho STT/TTS/LLM/OCR hiện dùng **provider giả lập hoặc âm thanh tổng hợp**. Do đó, kiểm thử giọng đọc tiếng Việt thật (đặc biệt là giọng trẻ em, giọng địa phương và phân biệt thanh điệu) cùng thử nghiệm khả dụng trực tiếp với người dùng (Phần 2) là bước bắt buộc không thể thay thế bằng CI.

---

### 2. Lệnh chạy kiểm thử nhanh trong dự án

#### Backend (chạy tại thư mục gốc `d:\HCI` sau khi kích hoạt `.venv`)
```powershell
# Chạy toàn bộ test backend (yêu cầu PostgreSQL đang chạy, tự tạo DB *_test)
python -m pytest

# Chỉ chạy các test không cần database (parser PDF, text blocks, benchmark)
python -m pytest -m no_db

# Chạy theo từng phân hệ cụ thể
python -m pytest tests/test_vocabulary.py tests/test_display_settings.py
python -m pytest tests/test_word_reading_api.py tests/test_reading_lessons.py
```

#### Frontend (chạy trong `d:\HCI\frontend`)
```powershell
# Kiểm tra quy ước code, kiểu TypeScript và chạy toàn bộ Vitest
npm run lint
npx tsc -b
npm run test

# Chạy toàn bộ Playwright E2E (tự khởi chạy Vite dev server)
npx playwright test

# Chạy một luồng E2E cụ thể
npx playwright test e2e/reading-library.spec.ts
npx playwright test e2e/phonics-microphone.spec.ts
```

#### Kiểm tra quy tắc thiết kế Dyslexia trên mã nguồn mới sửa
```bash
git diff -U0 main -- frontend/src | grep -nE '^\+.*(#[0-9A-Fa-f]{6}|text-xs|text-\[(9|1[0-3])px\]|italic|<em|text-justify|font-light|(stone|gray|slate|zinc|neutral|amber|sky|blue|red|green)-[0-9]{2,3}|text-[a-z-]+/[0-9]{2})'
```
*(Kết quả không in ra dòng nào là đạt chuẩn giao diện `docs/design/DESIGN.md`).*
