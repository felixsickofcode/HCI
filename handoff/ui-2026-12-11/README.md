# Bàn giao 2 giao diện LexiEase

Ngày chốt: 11/12/2026. Workspace: `D:\HCI`.

Đây là bản bàn giao thiết kế để tiếp tục bằng tài khoản khác. **Chưa triển khai các thay đổi giao diện trong bản này.** Người dùng đã chọn hướng 2 — **Hành trình học**, sau đó duyệt thêm bố cục thư viện và yêu cầu dùng lại nguyên dải định dạng/bảo mật ở trang chủ. Chỉ bắt đầu sửa ứng dụng khi người dùng ra lệnh code.

Lúc lập bản bàn giao, repo ở nhánh `multisensory`, HEAD `cbd13f3` (`ket qua cac du lieu hoc`); working tree sạch trước khi thêm thư mục bàn giao này. Kiểm tra lại trạng thái thực tế trước khi triển khai.

## Mở những gì

| Tệp | Vai trò |
| --- | --- |
| [01-ket-qua-chuong.png](images/01-ket-qua-chuong.png) | Mẫu 2 đã chọn: kết quả chương và chọn phần ôn |
| [02-thu-vien-bai-doc.png](images/02-thu-vien-bai-doc.png) | Bố cục thư viện mới nhất, ưu tiên hơn bản thư viện trong HTML |
| [03-dai-dinh-dang-trang-chu.png](images/03-dai-dinh-dang-trang-chu.png) | Ảnh người dùng gửi: dải Word/PDF/Ảnh/Văn bản dán/Không lưu tệp phải lấy nguyên từ trang chủ |
| [04-ket-qua-chuong-mobile.png](images/04-ket-qua-chuong-mobile.png) | Tham chiếu xếp bố cục trên điện thoại của mẫu 2 |
| [Prototype HTML](reference/lexiease-ui-options-preview.html) | Bản xem thử lịch sử, gồm cả 3 phương án và các màn phụ; **chỉ phương án Hành trình học được chọn** |
| [Nguồn prototype](reference/lexiease-ui-options.html) | Tham khảo cấu trúc/ý tưởng; không chép CSS hay dữ liệu giả vào ứng dụng |

Hai ảnh đầu là tham chiếu chính. HTML có thư viện cũ, chưa có lần sửa dải định dạng cuối cùng. Không dùng phương án 1 hoặc 3 để thay thế lựa chọn đã chốt. Số liệu, trạng thái, tên tài khoản trong mock là dữ liệu minh họa, phải lấy từ ứng dụng khi code.

## 1. Kết quả và ôn tập — hướng Hành trình học

![Giao diện kết quả chương đã chọn](images/01-ket-qua-chuong.png)

Mục đích: giúp người học thấy đang ở đâu, đã làm được gì, có thể luyện lại phần nào và tiếp tục bài nào. Giữ phong cách tối giản hiện tại của LexiEase: nền theo theme, màu nhấn nhẹ, viền mảnh, khoảng trống rõ ràng, ít chữ.

Thứ tự nội dung:

1. Giữ `ReadingNav` và danh mục chương/bài hiện có. Header có vị trí chương, trạng thái lưu khi có bằng chứng lưu thực tế.
2. Khối mở đầu nền `primary-fixed`: nhãn “Hành trình chương …”, tiêu đề trung tính như “Tiếp tục từ chỗ bạn đã học”, mô tả ngắn. Bên phải là số bài đã làm đủ/tổng bài và thanh tiến độ.
3. “Các bài trong chương”: các mốc ngang ở màn rộng; từng mốc có tên bài/nội dung âm và nhãn “Đã làm đủ”, “Đang học” hoặc số hoạt động còn thiếu. Mobile xếp dọc hoặc bố cục co phù hợp.
4. “Bước tiếp theo”: lời gợi ý ngắn, lưới mục có checkbox lớn để tự chọn ôn; nút chính ghi rõ số mục đã chọn. Khóa nút khi chưa chọn mục nào. Nhãn dùng “mục” khi danh sách gồm nhiều loại bài tập, chỉ dùng “từ” khi toàn bộ là từ.
5. “Kết quả đã ghi nhận”: thống kê gọn từ dữ liệu thật. Kề bên là hành động tiếp tục đúng bài/phần chưa làm; khi đủ chương mới hiện sang chương tiếp theo.

Các ô ôn giữ được lựa chọn bằng bàn phím, có nhãn rõ, trạng thái chọn thể hiện bằng checkbox và chữ/icon. Nhãn “Chưa khớp”, “Máy chưa nghe rõ”, “Đã bỏ qua” phải phân biệt. Màu chỉ hỗ trợ thông tin.

### Áp dụng cho kết quả bài đọc và màn ôn

Đây là cùng hướng thiết kế cho phần 3, không mở một phương án thứ ba. Prototype mẫu 2 có các màn tham khảo:

- **Kết quả bài đọc:** khối mở đầu gọn theo tên bài; hai khối riêng “Đọc thành tiếng” và “Đọc hiểu”; phần chọn câu/câu hỏi cần ôn, xem đúng nguồn và từ đã tra/đánh dấu; hành động luyện lại hoặc chọn bài khác. Giữ câu hỏi đánh giá độ hữu ích đang có.
- **Ôn phần đã chọn:** giữ bài tập/công cụ hiện hữu, làm gọn trình bày để đồng bộ. Mỗi lượt chỉ mở mục đã chọn, có nghe mẫu/micro hoặc dạng bài phù hợp; quay về tổng kết toàn bài/chương sau lượt ôn.

Không gom đọc thành tiếng và đọc hiểu thành một điểm năng lực. Không thêm điểm %, XP, bảng xếp hạng hoặc nhận xét AI vào thiết kế này.

### Điểm nối code

- `frontend/src/screens/PhonicsPractice/components/ChapterResults.tsx`
- `frontend/src/screens/PhonicsPractice/components/ChapterResultsPanel.tsx`
- `frontend/src/screens/PhonicsPractice/components/PhonicsLessonResults.tsx`
- `frontend/src/screens/PhonicsPractice/components/PhonicsSelectedReview.tsx`
- `frontend/src/screens/MinimalReadingView/components/ReadingLessonResults.tsx`
- `frontend/src/screens/MinimalReadingView/components/ReadingLessonPractice.tsx`

Chỉ thay trình bày và phân tách section nếu cần; giữ các hook, API và luồng dữ liệu đã có. Không cần thêm backend cho việc đổi giao diện.

## 2. Thư viện bài đọc có sẵn

![Giao diện thư viện mới nhất](images/02-thu-vien-bai-doc.png)

Route hiện có: `/reading`. Chọn bài mở `/reading/document` để dùng các tính năng đọc hiện tại, luyện đọc từng câu bằng micro và trả lời câu hỏi. Không tạo trình đọc riêng cho bài thư viện.

Thứ tự nội dung:

1. Giữ `ReadingNav` thật. Mục “Hỗ trợ đọc” được chọn; **không hiện cây chương phonics trên trang thư viện**. Link “Đọc tiếp” chỉ hiện khi đã có tài liệu đang đọc.
2. Breadcrumb “Hỗ trợ đọc / Bài đọc có sẵn”.
3. Khối mở đầu nhẹ: “Thư viện bài đọc”, mô tả “Chọn một bài ngắn để đọc và luyện theo nhịp của bạn.” Bên dưới là hành trình **Chọn bài → Luyện đọc → Câu hỏi → Kết quả**. Đây là hướng dẫn luồng, không phải công tắc cho phép bỏ qua để đánh dấu hoàn thành.
4. “Bài đọc có sẵn” kèm tổng số bài thật. Màn rộng: một thẻ lớn bên trái và hai thẻ nhỏ xếp dọc bên phải. Mobile: một cột, giữ thứ tự đọc và thao tác.
5. Khối “Văn bản của bạn” gọn bên dưới: dán chữ hoặc tải tệp; tiếp tục dùng `DropZoneInput` và logic trích xuất hiện tại, giữ trạng thái chờ/hủy/lỗi/khóa gửi khi chưa có nội dung.

### Ba bài hiện có

| Bài | Mô tả dùng trong thiết kế | Thông tin |
| --- | --- | --- |
| Chú mèo của Lan | Cùng Lan chăm sóc một chú mèo nhỏ. | 7 câu · 2 câu hỏi |
| Buổi sáng ở vườn | Theo Nam ra vườn vào một buổi sáng. | 7 câu · 2 câu hỏi |
| Chiếc ô màu xanh | Một chiếc ô giúp hai bạn cùng về nhà. | 7 câu · 2 câu hỏi |

Thẻ đầu có đoạn mở đầu ngắn, minh họa mèo bên cửa sổ, nút “Đọc bài này”. Hai thẻ còn lại có minh họa nhỏ và nút “Mở bài”. Danh sách, số câu và câu hỏi lấy từ dữ liệu thật; không hardcode số lượng bài vào giao diện. Không sửa nội dung bài trong lần làm UI.

Minh họa mèo/vườn/ô trong ảnh là tham chiếu thiết kế, hiện chưa có bộ asset rời trong gói. Khi triển khai cần chuẩn bị asset dùng riêng cho các thẻ; không lấy cả ảnh mock làm nền hoặc dẫn ứng dụng vào đường dẫn `.codex`.

### Yêu cầu chốt cuối: lấy nguyên dải định dạng/bảo mật từ trang chủ

![Dải định dạng gốc người dùng yêu cầu](images/03-dai-dinh-dang-trang-chu.png)

Đủ và đúng thứ tự:

**Word · PDF · Ảnh · Văn bản dán | Không lưu tệp**

- Lấy nguyên icon, nhãn, khoảng cách, nét chữ, divider và tooltip từ homepage; không thay bằng dòng chữ “Word · PDF · Ảnh”.
- Nguồn hiện tại là **đoạn `<ul aria-label="Định dạng hỗ trợ">` viết trực tiếp** trong `frontend/src/screens/MinimalHomepage/sections/HeroSection.tsx`, khoảng dòng 144–171; chưa phải component riêng.
- Icon lần lượt là Material Symbols `description`, `picture_as_pdf`, `image`, `content_paste`, `lock`; cỡ 18px, nhãn `text-sm`, màu từ token của theme.
- Phần “Không lưu tệp” có divider từ breakpoint `sm` và tooltip “Tệp chỉ dùng để trích xuất chữ, không được lưu lại”.
- Khi code có thể tách đúng đoạn gốc thành component dùng chung để homepage và thư viện dùng cùng một nguồn; báo trước khi sửa `common/` theo `CLAUDE.md`, thêm story/kiểm tra phù hợp. Giữ nguyên hình thức homepage, không tạo một phiên bản gần giống.
- Màu nền xanh bạc hà trong ảnh người dùng là theme hiện tại của họ; **không cố định nền bạc hà**. Dải này theo theme của ứng dụng.
- Ảnh mock đặt dải trong footer của khối nhập. Ưu tiên giữ nguyên dải gốc và để co/wrap tự nhiên khi thiếu chỗ; có thể nằm thành hàng riêng sát khối nhập ở màn nhỏ. Không thu chữ dưới 14px để ép đủ một hàng.
- Giữ hành vi upload/dán/trích xuất; không biến các nhãn định dạng thành bộ lọc hoặc nút mới.

### Điểm nối code

- Trang chính: `frontend/src/screens/ReadingHome/ReadingHome.tsx`.
- Dải gốc: `frontend/src/screens/MinimalHomepage/sections/HeroSection.tsx`.
- Nhập tài liệu: `DropZoneInput` trong `frontend/src/components/common/`.
- API/dữ liệu: `frontend/src/lib/reading-lessons.ts`, `app/data/reading_lessons.json`.
- Mở bài giữ luồng `submitArticle(lesson.title, buildReadingLessonText(lesson), lesson.id)` rồi chuyển `/reading/document`.
- Dán/tải tệp tiếp tục đi qua `useDocument()` (`submitPastedText`, `submitFile`), giữ hủy xử lý và phục hồi sau lỗi.

## Logic đã có phải giữ

Phần 1 và phần 3 đã được code trước lần thiết kế này. Đọc `docs/modules/learning-summary.md` và `docs/modules/reading-lessons.md` để hiểu hợp đồng hiện tại.

- Bấm qua bước hoặc bỏ qua **không** tự tạo bằng chứng đã học đủ. Một lượt kết thúc vẫn có thể còn thiếu; màn kết quả phải diễn đạt trung tính.
- “Đã làm đủ” và “đã đúng/khớp” là hai khái niệm riêng. Có đáp án được chấm là đã làm; `unclear`, lỗi kỹ thuật và bỏ qua không thay cho kết quả hợp lệ.
- Tổng hợp dùng bằng chứng chuẩn của nhiều lượt theo tài khoản/bài/phiên bản; lượt mới chưa làm không xóa kết quả trước.
- Ôn riêng chỉ tạo đúng `reviewItemIds` đã chọn; sau ôn hiển thị tổng hợp toàn bài/chương, không giả hoàn thành phần ngoài phạm vi.
- Xem nguồn/tra nghĩa/nghe mẫu không làm nhảy vị trí bài tập; nguồn phải mở đúng câu liên quan.
- Khách và tài khoản giữ dữ liệu riêng. Không thay logic đồng bộ, hàng đợi offline, XP hoặc khóa chống ghi trùng.
- Giữ STT backend sẵn có (Groq/Whisper), không đổi sang Web Speech API. So khớp là phản hồi luyện đọc, không phải chẩn đoán năng lực/phát âm.
- Giữ thu/nghe loại trừ nhau; không thêm lưu âm thanh thô.
- Không suy ra người học yếu chỉ vì đã dùng nghe mẫu, giải nghĩa hoặc xem nguồn.

## Quy tắc triển khai trong repo

Trước khi sửa code, đọc theo thứ tự:

1. `AGENTS.md`, `CLAUDE.md`.
2. `docs/design/DESIGN.md`, `docs/design/pages/reading.md`, `docs/design/pages/phonics.md`.
3. `docs/frontend.md`.
4. `docs/modules/learning-summary.md`, `docs/modules/reading-lessons.md`.
5. Khi cần đối chiếu phần 3: `docs/superpowers/specs/2026-12-11-learning-summary-design.md` và `docs/superpowers/plans/2026-12-11-learning-summary.md`.

Các điểm đặc biệt cần nhớ:

- Dùng semantic Tailwind token và component common đã có; không chép màu hex/CSS độc lập từ prototype.
- Mẫu màu xanh trên ảnh là theme Trắng để tham khảo. Code theo đủ 6 theme `white`, `cream`, `mint`, `blue`, `dark`, `navy` và cài đặt hiển thị hiện có.
- Chữ giao diện tối thiểu 14px, đoạn đọc từ 16px; vùng bấm từ 44px; không nghiêng, không căn đều, không làm mờ chữ.
- Nút bo tròn, viền mảnh, dùng `rounded-control/card/panel` theo hệ thống. Phản hồi chưa đúng dùng vàng ấm, không dùng đỏ/hồng để chê người học.
- Giữ sidebar/component thật thay vì chép kích thước, font, logo hoặc màu từ ảnh sinh. Ảnh thể hiện bố cục, code của dự án quyết định token và chi tiết nhất quán.
- Không thêm thư viện, route hoặc backend nếu chưa cần. Không refactor ngoài phạm vi, không commit/push khi chưa được yêu cầu.
- Màn trên 400 dòng thì tách section/component cục bộ hợp lý. Báo trước các thay đổi ở file chung theo `CLAUDE.md`.
- Không thêm search/filter, đề xuất AI hay gamification chỉ vì có khoảng trống trong thiết kế.

### Kiểm tra khi code xong

- Chạy lint, TypeScript, test frontend phù hợp và production build theo script dự án.
- Thử mở bài thư viện, Đọc tiếp, dán/tải/hủy/lỗi, kết quả còn thiếu/đủ, chọn/bỏ chọn mục ôn, lượt ôn đúng phạm vi và quay về tổng kết.
- Thử màn 360px, zoom 200%, bàn phím, giảm chuyển động và các theme (đặc biệt 2 theme tối), không cuộn ngang.
- Đối chiếu dải định dạng với homepage: cùng icon/nhãn/tooltip/style, không thiếu “Văn bản dán” hoặc “Không lưu tệp”.

Bản bàn giao chỉ thêm tài liệu và ảnh tham chiếu. Không chạy lại test ứng dụng cho lần bàn giao vì không thay đổi mã ứng dụng; agent triển khai sau phải kiểm tra trên thay đổi của họ.

## Lời nhắn để dùng ở tài khoản tiếp theo

Có thể dán đoạn này khi sẵn sàng bắt đầu code:

> Đọc `D:\HCI\handoff\ui-2026-12-11\README.md`, các ảnh trong thư mục `images/`, rồi đọc `CLAUDE.md` và tài liệu liên quan. Triển khai hai giao diện LexiEase đã chốt: kết quả/ôn tập theo mẫu 2 “Hành trình học” và thư viện bài đọc theo ảnh `02-thu-vien-bai-doc.png`. Dải Word/PDF/Ảnh/Văn bản dán/Không lưu tệp phải dùng lại nguyên từ homepage; bản thư viện trong HTML là cũ. Giữ logic phần 1/phần 3, STT và API hiện có; lấy số liệu thật, hỗ trợ đủ theme/mobile. Kiểm tra các luồng sau khi sửa, không tự commit/push.
