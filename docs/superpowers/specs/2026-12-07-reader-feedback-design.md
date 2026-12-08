# Sidebar trang đọc và góp ý

Yêu cầu đã chốt trong hội thoại ngày 2026-12-07: kiểm tra nhánh feedback trước khi code; sửa sidebar trước rồi thêm góp ý.

- Bảng Giao diện rộng 360px, giữ vùng đọc còn lại rộng nhất có thể. Sáu phông bố trí ba cột, tên một dòng, không giảm chữ dưới 14px. Giảm đệm ngang khi cần; màn nhỏ dùng hai cột.
- Bỏ Atkinson khỏi mọi lựa chọn; chuyển giá trị cũ atkinson thành inter. Giữ sáu theme, gồm Đen với khóa navy (người dùng yêu cầu thêm lại sau khi xem sidebar 360px). Theme navy đã lưu được giữ nguyên.
- Giữ hàng màu kiểu dock. Dành khoảng trống thực phía trên nút để tooltip không bị cắt. Không tạo cuộn ngang trong bảng.
- Thêm icon đọc văn bản khác sau ba công cụ phải; trên màn nhỏ có nút tương ứng. Nút cuối bài dùng chung thao tác. Mở hộp thoại dán văn bản/chọn tệp, hủy giữ tài liệu cũ, chỉ thay khi thành công, dừng giọng đọc cũ, quản lý focus và Escape.
- Góp ý tại /gop-y gửi trực tiếp qua API; ba loại experience (trải nghiệm), bug (báo lỗi), suggestion (cải tiến). Không bắt buộc đăng nhập, email tùy chọn. Không tự gửi nội dung tài liệu đang đọc.
- Feature: reading, upload, speech, explanation, summary, vocabulary, phonics, achievement, account, other.
- POST /api/v1/feedback: kind, feature, message (tối đa 3000 ký tự; bắt buộc cho bug/suggestion), easeRating (1–5, bắt buộc cho experience), steps/expectedResult/benefit (tùy chọn, tối đa 2000), replyEmail (tùy chọn). JSON camelCase. Chuỗi được trim; khoảng trắng không thỏa nội dung bắt buộc. HTTP 201 trả id và createdAt sau khi commit DB.
- Chỉ gửi trường của loại đang chọn. Giữ nội dung khi lỗi; khóa gửi trùng trong lúc chờ; hiển thị thành công sau API xác nhận. Nhóm đọc dữ liệu bằng lệnh export CSV cục bộ, không có endpoint đọc công khai.
- Tái sử dụng React/FastAPI/PostgreSQL, component common và token Tailwind; không thêm thư viện. Cập nhật tài liệu khi bỏ lựa chọn và đổi luồng gửi.

Phương án đã cân nhắc: lưới hai cột ở 320px, bảng 380px và lưới ba cột ở 360px. Người dùng chọn 360px, tên phông một dòng. Giữ dock với khoảng trống cho chú thích theo ý người dùng. Khảo sát HCI riêng và trang quản trị không thuộc lần triển khai này.
