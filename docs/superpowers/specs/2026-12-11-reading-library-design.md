# Phần 1 — Thư viện bài đọc và luyện đọc

Phạm vi được người dùng chốt trong chat ngày 11/12/2026, sau khi xem ảnh thử: bấm Hỗ trợ đọc mở thư viện nhỏ và khung nhập văn bản; chọn bài mở trình đọc hiện có; trẻ đọc từng câu bằng micro, nhận xét, trả lời câu hỏi và xem kết quả. Dùng lại STT của học đa giác quan. Người dùng đã yêu cầu bắt đầu triển khai.

## Luồng và lựa chọn

- `/reading` là màn chọn bài và dán/tải văn bản; `/reading/document` giữ trình đọc hiện có. Chọn route riêng để bấm Hỗ trợ đọc luôn mở được thư viện, kể cả khi còn tài liệu đang đọc. Có nút Đọc tiếp.
- Ba bài ngắn do nhóm biên soạn, mỗi bài bảy câu trong ba đoạn (mở đầu → sự việc → kết thúc) và hai câu hỏi chọn đáp án; cần người hướng dẫn duyệt học liệu trước khi thử với trẻ.
- Bài thư viện mang `readingLessonId` trong tài liệu; tài liệu dán/tải lên không có bài tập hay câu hỏi tự sinh.
- Học liệu khai báo nhóm câu thành đoạn. Trang đọc giữ đoạn văn liền mạch; luyện micro vẫn theo từng câu, còn nghe mẫu/xem câu nguồn dùng đúng khoảng ký tự trong đoạn. Mỗi bài vượt ngưỡng tóm tắt mặc định 300 ký tự.
- Dùng lại thu micro, Groq ASR, giới hạn 15 giây/2 MiB, bộ lọc nhận dạng và hạn mức chung. Luyện từng câu để vừa giới hạn; đối chiếu chữ nhận dạng giữ dấu tiếng Việt, bỏ khác biệt hoa/thường và dấu câu.
- Nhận xét chỉ nói độ khớp nội dung máy nghe được. Máy chưa nghe rõ và lỗi kỹ thuật không tính là đọc sai; không chấm âm vị hay chẩn đoán.
- Nghe mẫu và nghe toàn bài dùng lại TTS. Micro và phát âm không chạy đồng thời; rời màn/đổi câu/đổi tài khoản dừng thu và bỏ phản hồi cũ.
- Câu hỏi sai cho xem lại đúng câu nguồn, thử lại hoặc bỏ qua. Tổng kết tách đọc thành tiếng khỏi đọc hiểu, có nút ôn lại mục đã chọn và chọn bài khác.

## Dữ liệu

- Nguồn học liệu duy nhất: `app/data/reading_lessons.json`, API công khai trả học liệu và phiên bản băm nội dung.
- Dùng lại bảng và API learning-sessions; thêm loại catalog bài đọc, các câu là mục speech bước 5 và câu hỏi là mục lựa chọn bước 4. Backend tự chấm theo snapshot; giữ kết quả đầu/gần nhất và chống ghi trùng UUID. Không thêm migration.
- Người đăng nhập lưu vào lượt học riêng của tài khoản. Khách làm câu hỏi/bỏ qua micro, giữ tiến độ trong sessionStorage theo bài. Không tự đưa tiến độ khách lên tài khoản.
- Không lưu audio vào DB/log. Phần 3 tổng kết chương và dashboard vẫn ngoài phạm vi này; phần 1 có tổng kết bài đọc ngắn.

## Ràng buộc và kiểm chứng

Dùng token, component common, tiếng Việt có dấu và cài đặt hiển thị hiện có. Không thêm thư viện. Giữ các thay đổi học đa giác quan chưa commit trong workspace; không tạo commit chung với chúng.

Kiểm tra: catalog/đối chiếu câu, API xác thực/quota/cache/lỗi, DB lưu đúng và chặn hoàn thành thiếu mục, giao diện mở bài/nhập tệp/câu hỏi/xem nguồn/tổng kết, hủy thu và phản hồi đến muộn. Chạy lint, TypeScript, Vitest, pytest và Playwright; kiểm tra màn 360px, theme sáng/tối, giảm chuyển động và bàn phím. Test provider giả không thay thế đối chiếu giọng trẻ với người đánh giá.
