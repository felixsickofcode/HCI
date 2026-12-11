# Reading library Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Hoàn thiện phần 1: thư viện nhỏ, trình đọc sẵn có, STT từng câu, câu hỏi và tổng kết bài.

**Architecture:** API học liệu đọc JSON chuẩn và dùng chung WordReadingService cho ASR/giới hạn. Mở rộng catalog learning-sessions để lưu câu đọc và câu hỏi bằng schema hiện có. Frontend tách màn chọn bài khỏi trình đọc và gắn bài luyện theo metadata của tài liệu.

**Tech Stack:** React 19, TypeScript, Tailwind, FastAPI, SQLAlchemy, Groq Whisper hiện có.

**Spec:** `docs/superpowers/specs/2026-12-11-reading-library-design.md`

## Global Constraints

- Không thêm thư viện hoặc migration; không commit các thay đổi có sẵn.
- Token và component common; giao diện tiếng Việt, cỡ nhỏ nhất 14px, vùng bấm 44px.
- Micro 15 giây/2 MiB; chỉ khi đăng nhập và chủ động bấm; không đồng thời với TTS.
- Giữ dấu tiếng Việt; nhận xét độ khớp transcript; lỗi nhận dạng tách kết quả trẻ.
- Tài liệu dán/tải lên không tự sinh bài luyện; không lưu audio.

## Review Focus

- Chuyển bài/tài khoản khi đang nhận dạng không đưa transcript sang lượt học khác.
- Gửi lại cùng UUID không tăng số lần thử hoặc gọi lại provider đã thành công.
- Câu hỏi sai/bỏ qua và máy chưa nghe rõ không bị tính thành đáp án đúng.
- Bấm Hỗ trợ đọc khi đang có tài liệu vẫn mở thư viện; nhập tài liệu vẫn giữ tính năng đọc cũ.
- Thu âm và TTS không chạy đồng thời; rời màn luôn đóng micro.

### Task 1: Catalog và nền lưu kết quả

**Files:** `app/data/reading_lessons.json`, `app/services/reading_lesson_service.py`, `app/services/learning_result_service.py`, `tests/test_reading_lessons.py`, `tests/test_reading_learning_results.py`.

**Interfaces:** `list_reading_lessons() -> list[dict]`, `reading_catalog(lesson_id) -> dict`; catalog `kind=reading`, `lessonId`, `chapterId`, `contentVersion`, `sentences`, `questions`. Câu dùng step 5; câu hỏi step 4.

- [x] Viết test catalog ba bài, NFC/dấu câu, câu hỏi có nguồn; DB tạo/resume/chấm câu hỏi/bỏ qua/chống trùng và hoàn thành đủ mục.
- [x] Chạy test để thấy thất bại do chưa có catalog/chưa hỗ trợ bài đọc.
- [x] Thêm học liệu, catalog và nhánh bài đọc trong learning service, giữ nguyên phonics.
- [x] Chạy `python -m pytest tests/test_reading_lessons.py tests/test_reading_learning_results.py tests/test_learning_results.py -q`.

### Task 2: API STT từng câu dùng chung

**Files:** `app/services/word_reading_service.py`, `app/api/v1/endpoints/reading_lessons.py`, `app/api/v1/router.py`, `tests/test_reading_speech_api.py`.

**Interfaces:** `GET /reading-lessons`; `POST /reading-lessons/speech-attempts` nhận cùng multipart/session/attempt schema, tự chọn câu từ snapshot. Dùng chính handler `recognize_word` và `WordReadingService.recognize`, chọn comparator theo loại catalog để chia sẻ provider và quota.

- [x] Test lời đọc khớp/khác dấu/chưa rõ, auth, quá dung lượng, cache, đổi bài và lỗi kỹ thuật.
- [x] Chạy test thất bại; triển khai endpoint, dùng lại reservation/cached errors và audio validation.
- [x] Chạy `python -m pytest tests/test_reading_speech_api.py tests/test_word_reading.py tests/test_word_reading_api.py -q`.

### Task 3: Màn chọn bài và nối trình đọc

**Files:** `frontend/src/screens/ReadingHome/`, `frontend/src/lib/reading-lessons.ts`, `frontend/src/context/document-context.ts`, `DocumentProvider.tsx`, `frontend/src/lib/document.ts`, `frontend/src/App.tsx`, các chỗ mở tài liệu và nút Đọc tiếp.

**Interfaces:** `ReadingLesson`, `getReadingLessons`, `submitArticle(title, body, readingLessonId?)`, `/reading/document`.

- [x] Test mở bài giữ metadata qua reload và nhập văn bản đi vào trình đọc.
- [x] Chạy test thất bại; thêm màn thư viện nhỏ, DropZoneInput, Đọc tiếp, route và metadata.
- [x] Chạy test mới cùng persistence/library/reader tests và TypeScript.

### Task 4: Luyện từng câu, câu hỏi và kết quả

**Files:** `frontend/src/screens/MinimalReadingView/components/ReadingLessonPractice.tsx`, `SentenceReadingPractice.tsx`, `ReadingComprehension.tsx`, `frontend/src/screens/MinimalReadingView/useReadingLessonSession.ts`, tests cạnh từng file, `MinimalReadingView.tsx`.

**Interfaces:** dùng LearningSession/LearningAction hiện có; hook load/create/record/refresh/complete, scope theo tài khoản và bài. Component speech dùng lại useWordRecording; điều khiển TTS của trình đọc qua callback.

- [x] Test phản hồi muộn/hủy, câu hỏi thử lại/xem nguồn/bỏ qua, tổng kết tách kết quả và khôi phục lượt đang làm.
- [x] Chạy test thất bại; triển khai các component/hook và gắn dưới nội dung bài có metadata.
- [x] Chạy `npm run test` và `npx tsc -b`.

### Task 5: Kiểm tra toàn luồng và tài liệu

**Files:** `frontend/e2e/reading-library.spec.ts`, các test route cũ cần cập nhật, `docs/modules/reading-lessons.md`, `docs/design/pages/reading.md`.

- [x] Test Playwright từ thư viện qua bài đọc/câu hỏi/tổng kết, nhập văn bản, mô phỏng micro; màn 360px, theme tối, reduced motion, bàn phím.
- [x] Chạy `npm run lint`, `npx tsc -b`, `npm run test`, `python -m pytest -q`, Playwright phù hợp; đọc kết quả.
- [x] Review độc lập phần thay đổi của kế hoạch; sửa các lỗi quan trọng và kiểm chứng hồi quy.
- [x] Bàn giao thay đổi và giới hạn kiểm thử thực tế, không tự commit/push.

## Kết quả thực thi — 11/12/2026

Đã triển khai toàn bộ luồng phần 1 và hoàn thành review độc lập. Giữ nguyên STT Groq/Whisper hiện có; dùng cùng handler, quota và cơ chế lưu bằng chứng theo snapshot. Không thêm thư viện hoặc migration; thay đổi chưa commit/push.

Kiểm chứng:

- `npm run lint`, `npx tsc -b`, `npm run build`, `git diff --check`: đạt. Build phát cảnh báo kích thước chunk.
- `npm run test -- --maxWorkers=2`: 194 passed, 2 expected failures. Giới hạn worker để tránh timeout của test UI khi chạy nhiều bộ kiểm tra cùng lúc.
- `python -m pytest -q`: 356 passed, 4 skipped, 10 xfailed; dùng database `*_test` cục bộ. Có cảnh báo deprecation của Starlette/httpx hiện có.
- `reading-library.spec.ts`: 6 luồng mới đạt, gồm thu âm tổng hợp, đọc/câu hỏi/kết quả, khôi phục tiến độ, chờ xác thực, nghe thử trong Cài đặt khi đang thu, màn 360px/sáu theme/giảm chuyển động/bàn phím.
- Lượt Playwright cuối: 12 / 12 đạt, gồm sáu luồng mới và sáu test hồi quy `fr07.spec.ts` / `word-popup.spec.ts`. Đã sửa popup đóng bởi sự kiện cuộn đến muộn: ghi vị trí cuộn khi chọn từ và chỉ đóng khi vị trí thực sự đổi; có test RED→GREEN. Bộ kiểm tra chờ font ổn định, chọn đúng nút nhập văn bản, tránh thanh audio nổi và chấp nhận overlay được hỗ trợ trên màn thấp; vẫn kiểm tra đầy đủ giới hạn khung, cuộn, focus và nút thao tác. Vite ghi cảnh báo ResizeObserver loop trong một số lượt đo popup, nhưng các kiểm tra hành vi đều đạt.

Review đã sửa: phục hồi khi phản hồi hoàn thành bị mất, UUID khi bắt đầu lại, chờ tài khoản tải xong, loại trừ micro/TTS, checkpoint câu tiếp theo, phản hồi gắn đúng đáp án vừa kiểm tra, các link trở lại tài liệu, highlight gắn với đúng tài liệu và trạng thái câu hỏi trên server.

Ảnh giao diện đã kiểm tra trực quan trên desktop và điện thoại. Chưa dùng micro phần cứng/giọng trẻ hoặc gọi Groq thật; các test âm thanh dùng audio tổng hợp và provider giả. Học liệu cần người hướng dẫn duyệt trước khi thử với trẻ.

## Mở rộng học liệu — 11/12/2026

Theo yêu cầu tiếp theo, cả ba bài được mở rộng thành bảy câu, ba đoạn theo mạch mở đầu → sự việc → kết thúc, giữ hai câu hỏi và chuyển câu hỏi thứ hai sang chi tiết ở phần sau của bài. Nội dung dài 328–332 ký tự, đủ cho ngưỡng tóm tắt mặc định 300 ký tự; mỗi câu vẫn ngắn để thu micro riêng.

API bổ sung `paragraphs` là các nhóm ID câu. Frontend dựng đoạn văn từ dữ liệu này và ánh xạ từng câu về đoạn/khoảng ký tự để nghe mẫu, tô sáng và xem nguồn chính xác. Catalog cũ thiếu nhóm đoạn vẫn đọc được. Content version đổi theo học liệu; tài liệu cũ đang mở yêu cầu chọn lại bài.

Đã kiểm tra RED→GREEN cho độ dài, chia đoạn, API giữ cấu trúc và ánh xạ câu về đoạn. Kết quả cuối: 197 test frontend đạt (2 expected failures), 357 test backend đạt (4 skipped, 10 xfailed), 6 luồng trình duyệt đạt; build/TypeScript/lint và kiểm tra whitespace đạt. Test trình duyệt xác nhận bảy câu được hiển thị trong ba đoạn và xem nguồn câu hỏi cuối tô đúng câu thứ bảy.
