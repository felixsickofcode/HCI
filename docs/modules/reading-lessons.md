# Thư viện bài đọc và luyện đọc hiểu — phần 1

`/reading` mở một thư viện nhỏ gồm ba bài ngắn và khung dán văn bản/tải Word, PDF, ảnh. Nút Đọc tiếp mở tài liệu đang đọc. Bài được chọn và tài liệu được nhập đều mở trình đọc hiện có ở `/reading/document`; công cụ chỉnh chữ, nghe đọc, tra/lưu từ và tóm tắt tiếp tục dùng chung.

## Học liệu và giao diện

Nguồn chuẩn `app/data/reading_lessons.json`: mỗi bài có bảy câu ngắn, chia ba đoạn (mở đầu → sự việc → kết thúc) và hai câu hỏi chọn đáp án, kèm câu nguồn. `paragraphs` nhóm các ID câu theo thứ tự đọc; tiêu đề được hiển thị một lần ở đầu trang. Cả ba bài dài hơn ngưỡng tóm tắt mặc định 300 ký tự, có chi tiết và từ ngữ theo ngữ cảnh để nghe đọc, tra từ và tóm tắt. Nội dung là bài tự biên soạn ban đầu; người hướng dẫn cần duyệt nội dung/độ khó trước khi thử với trẻ. `GET /api/v1/reading-lessons` công khai trả danh sách, nội dung, cấu trúc đoạn và `contentVersion` là SHA-256 của học liệu. Đáp án đi kèm để khách làm bài tại chỗ; đây là bài luyện có hỗ trợ, không phải bài thi.

Tài liệu từ thư viện có `readingLessonId`, được giữ khi reload trong cùng tab. Chỉ tài liệu có metadata này mới có phần luyện. Văn bản dán/tệp nhập không được tự sinh câu hỏi hoặc gửi nội dung lên ASR. Nếu học liệu đã đổi khác văn bản đang mở, giao diện yêu cầu chọn lại bài.

Luồng: chọn bài → đọc bằng công cụ hiện có → luyện đọc từng câu → câu hỏi → kết quả bài. Micro là tùy chọn; có thể bỏ qua từng câu/câu hỏi. Câu hỏi sai cho xem lại đúng câu trong bài và chọn lại đáp án. Kết quả tách riêng câu nhận dạng khớp/chưa khớp/chưa rõ/bỏ qua với đọc hiểu; first/latest giữ trong dữ liệu đối chiếu. Có lựa chọn xem nguồn, nghĩa từ, ôn riêng mục đã chọn và luyện lại toàn bài.

## STT dùng lại

`POST /api/v1/reading-lessons/speech-attempts` dùng chính handler của `phonics/speech-attempts` và cùng instance `WordReadingService`/`GroqAsrProvider`. Multipart: `lessonId`, `itemId`, `sessionId`, `attemptId` UUID, `audio`. Bắt buộc đăng nhập. Giới hạn 15 giây và 2 MiB mỗi bản thu; dùng chung quota người dùng, kiểm tra định dạng, chống ghi trùng và xử lý lỗi của luyện từ.

Server lấy câu mục tiêu từ snapshot của lượt học. Văn bản hiển thị theo đoạn, còn luyện micro vẫn theo từng câu; frontend ánh xạ từng câu về đoạn và khoảng ký tự để nghe mẫu/tô sáng/xem lại đúng câu, kể cả câu cuối trong một đoạn. Chuẩn hóa NFC, hoa/thường và dấu câu; giữ dấu tiếng Việt và thứ tự từ. Phản hồi `matched`, `not_matched`, `unclear` cùng transcript. Đây là độ khớp chữ nhận dạng, chưa phải chấm phát âm/âm vị hoặc đánh giá năng lực đọc.

Nghe mẫu dùng chính controller đọc to của trang đọc. Bắt đầu thu dừng TTS và bản thu đang phát; bắt đầu nghe dừng micro. Đổi trang/đổi tài khoản dừng thu, bỏ phản hồi cũ; audio gốc không lưu vào DB hoặc log ứng dụng. Chưa gọi provider thật trong các test tự động; cần đối chiếu giọng thật, đặc biệt giọng trẻ, với người đánh giá trước khi dùng phản hồi tự động.

## Lưu kết quả

Dùng lại API `/me/learning-sessions` và ba bảng learning evidence đã có. `lessonId` bài đọc có tiền tố `reading:`, catalog có `kind=reading`; câu là mục `sentence_reading` bước 5, câu hỏi là `reading_question` bước 4. Backend chấm đáp án theo snapshot. Kết thúc lượt cho phép bỏ qua; trạng thái hoàn thành chỉ dùng khi đủ bằng chứng, còn mục bỏ qua/chưa rõ hiện riêng. Không cộng kết quả hai hoạt động thành một điểm chung. Tổng hợp nhiều lượt, đếm công cụ và ôn đúng mục xem [learning-summary.md](learning-summary.md).

Người đăng nhập lấy/lưu lượt học của tài khoản, yêu cầu gửi lại dùng cùng UUID. Khách lưu câu hỏi và mục bỏ qua trong `sessionStorage` theo bài, không gọi ASR; không tự đưa kết quả khách sang tài khoản. Khóa `lexiease:reading:session:<user|guest>:<lessonId>:<version>` giữ bản đang làm và yêu cầu lưu còn chờ. Rời bài giữa chừng không đánh dấu hoàn thành.

## Kiểm tra

- Backend: `tests/test_reading_lessons.py`, `test_reading_learning_results.py`, `test_reading_speech_api.py`; provider giả, DB riêng `*_test`.
- Frontend: test màn ReadingHome, metadata qua reload, session scoped theo tài khoản, UUID retry và câu hỏi/xem nguồn; dùng lại các test thu âm và speech hook.
- Trình duyệt: `frontend/e2e/reading-library.spec.ts`, gồm micro với âm thanh tổng hợp, màn 360px, sáu theme, giảm chuyển động, bàn phím và tắt micro khi rời trang.
