# Phần 3: Kết quả và luyện lại

Theo mục 4 của `C:/Users/ADMIN/Downloads/de-xuat-bo-sung-a1-2026-12-10.md` và yêu cầu triển khai trong chat. Giữ phần đọc thành tiếng cho bài thư viện theo yêu cầu bổ sung của người dùng.

## Phạm vi và quyết định

- Dùng ba bảng learning hiện có, không thêm AI, dependency hoặc dashboard. Mỗi hành động giữ UUID để retry không tạo lần thử giả.
- Kết thúc lượt có `finishedAt`; `status=completed` chỉ khi đủ nội dung. Lượt thiếu giữ `in_progress`, được tiếp tục. Bấm thanh bước/checkpoint không hoàn thành bài tập.
- Quyết định triển khai cho chỗ tài liệu chưa chốt: bước 1 xem từng mục, bước 2 chủ động nghe từng ví dụ, bước 3–4 có đáp án đã chấm, bước 5 có kết quả hợp lệ matched/not_matched. Không yêu cầu mọi đáp án đúng. Skip/unclear không thay cho mục chưa luyện; không xóa kết quả hợp lệ đã có. Câu hỏi đọc hiểu có đáp án hợp lệ là đã làm, độc lập đúng/sai.
- Tổng kết chương dùng danh mục chuẩn và phiên bản hiện tại, gộp bằng chứng theo lesson/item qua nhiều lượt, không lấy XP hoặc dấu hoàn thành cũ để suy ra đủ nội dung. Lượt mới chưa làm không xóa kết quả cũ.
- Trẻ thấy kết quả ngắn, mục còn thiếu và gợi ý có lý do; chi tiết lần đầu/gần nhất tiếp tục lưu để đối chiếu.
- Gợi ý: từ chưa khớp/chủ động yêu cầu -> nghe/đọc lại; câu hỏi cần xem lại/có hỗ trợ -> đúng đoạn nguồn; từ tra/đánh dấu -> nghĩa/chọn ôn. Nghe/giải nghĩa chỉ là công cụ đã dùng. Unclear chỉ thu lại/bỏ qua.
- Ôn mục đã chọn mở đúng công cụ hiện có và lưu lượt mới, không giả hoàn thành các mục khác. Có thể kết thúc ôn và xem kết quả.
- XP/huy hiệu giữ cơ chế và mức thưởng; chỉ phát sinh sự kiện hoàn thành khi đủ nội dung, không thu hồi XP lịch sử.
- Không lưu raw audio; dữ liệu theo tài khoản, khách giữ trên máy, không tự chuyển kết quả khách vào tài khoản.

## Cách làm

Chọn mở rộng dữ liệu và công cụ sẵn có; một service tổng hợp kết quả chuẩn ở backend và logic tương ứng cho khách. Tránh chỉ đếm các session hoàn thành (mất kết quả học dở), hoặc làm dashboard riêng (vượt phạm vi).

Backend cung cấp tiến độ từng lượt và kết quả chương, cùng lượt ôn chứa các item được chọn. Frontend mở kết quả chương từ bài hoặc cây chương, tự hiện sau khi kết thúc hoạt động của bài cuối/đủ chương. Kết quả bài đọc nâng cấp ngay trong reader. Từ/công cụ hỗ trợ chỉ ghi các sự kiện có ích trong lượt luyện.

## Kiểm chứng

Chặn trường hợp nhảy bước + bỏ qua hết mà hiện hoàn thành; học qua nhiều lượt và ôn một mục; unclear/lỗi không thành sai; nội dung đổi không trộn phiên bản; không đọc dữ liệu tài khoản khác; gợi ý trỏ đúng nội dung; retry không tăng giả; kiểm tra màn nhỏ/theme tối/bàn phím.
