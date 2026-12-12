# Kế hoạch nâng cấp LexiEase — Mốc 1 và Mốc 2

**Yêu cầu mới nhất — thay các điều kiện cũ ở mục 8.3:** mỗi lần rời tab/cửa sổ hoặc rời trang đọc rồi quay lại đều hiện gợi ý ngay. Không chờ 15 giây, không xét đoạn còn trong viewport, không chặn lặp cho cùng đoạn sau khi bỏ qua/chấp nhận, không bắt buộc camera hay quality. Ưu tiên checkpoint gaze; nếu chưa có thì dùng vị trí đọc/đầu tài liệu, hoặc gợi ý quay lại chung. Gửi sự kiện và ID tham chiếu tới backend để log ở mức INFO với tiền tố `[ReadingResume]`; không gửi tọa độ, ảnh/video, timestamp gaze hay nội dung bài.

**Điều chỉnh mới nhất theo yêu cầu người dùng:** luồng camera chỉ giữ **hiệu chuẩn 17 điểm**; xong quay lại bài đọc. Bỏ khung trạng thái/điều khiển camera nổi sau hiệu chuẩn và bỏ thao tác/bước **Kiểm tra vùng đọc** khỏi giao diện. Bật/tắt camera, hiệu chuẩn lại nằm trong **Hỗ trợ đọc**. Các mô tả kiểm tra vùng trong thiết kế nghiên cứu cũ bên dưới không phải yêu cầu tạo lại bước hay UI này. Không coi hoàn tất hiệu chuẩn là kết quả kiểm định chất lượng độc lập.

**Cập nhật 11/12/2026 · Đã sửa phạm vi theo xác nhận của người dùng**

## 1. Phạm vi đã chốt

- Đổi mục **Ôn bài / Ôn lại bài** thành **Câu hỏi**.
- Chỉ bỏ nút **Đánh dấu để ôn** cùng cờ/props phục vụ riêng nút này. Giữ nguyên **Đánh dấu**, **Lưu vào Từ khó**, trang Từ khó, API và dữ liệu từ đã lưu.
- Không thêm chức năng ghi chú theo đoạn, ô nhập chú thích hay kho chú thích mới. “Chú thích” trong yêu cầu được thực hiện bằng thao tác đánh dấu văn bản đã có.
- Mỗi bộ hướng tới **10 câu hỏi chính**. Không đánh dấu hoặc không có tương tác vẫn sinh 10 câu mặc định có căn cứ.
- Có đánh dấu/tương tác đủ điều kiện thì ưu tiên theo quy tắc; lấy câu từ đoạn khác để bổ sung số thiếu. Câu thử lại không tính vào 10 câu chính.
- Người đọc chủ động bấm **Tôi đã đọc xong**; sau đó hỏi **“Bạn có muốn trả lời câu hỏi về bài đọc không?”**, với **Có, trả lời câu hỏi** và **Để sau**. Chỉ chọn Có mới gọi LLM.
- Giữ các công cụ Nghe, Tra từ, Chỉnh chữ và Thước đọc. Gỡ hai nút tự phân loại Khó đọc/Khó hiểu khỏi thanh cố định như luồng trước.
- Mốc 3 là thử nghiệm và đánh giá; Mốc 4 eye-tracking thực hiện sau. Không triển khai hai mốc này trong đợt code Mốc 1–2.

## 2. Mốc 1 — Thu thập và mô hình hóa tương tác

### 2.1. Phiên và dữ liệu

- Dùng block đang render: paragraph, listItem và quote có chữ. Tiêu đề chỉ làm bối cảnh. Bảng/ảnh/OCR chưa định vị được không tạo dữ liệu đọc theo đoạn.
- Phiên gắn documentId, contentVersion, sessionId và người dùng/khách. Tải lại cùng tab khôi phục phiên khớp; đổi tài liệu/nội dung/người dùng bỏ xác nhận và dữ liệu phiên cũ. Hủy nhập tệp hoặc nhập lỗi giữ phiên.
- Ghi lượt ghé sau khi đoạn ổn định **600 ms** tại đường neo, thời gian hiện diện khi tab đang hiện và vùng đọc không bị che, lượt quay lại chủ động, đoạn vừa rời, các vùng tra và trạng thái giải nghĩa.
- Gộp vùng tra chồng nhau, không gộp vùng chỉ liền nhau; tối đa 10 vùng mỗi đoạn. Retry cùng vùng chỉ cập nhật trạng thái, không tăng số vùng.
- Dùng đánh dấu đang lưu trong tài liệu làm tín hiệu chủ động. Bôi đen tạm thời hay mở popup không tự tạo tín hiệu. Bỏ đánh dấu cập nhật kế hoạch bộ câu tiếp theo.
- Nghe vùng chọn ghi khi lệnh phát được chấp nhận. TTS cả bài ghi riêng; cuộn tự động theo TTS không tính là tự quay lại. Giải nghĩa tự gọi khi lưu Từ khó không tính là tra chủ động.
- Phân biệt cuộn tay/bàn phím/thước với mục lục, nguồn tóm tắt, nguồn câu hỏi, TTS, phục hồi và reflow. Nhảy do ứng dụng đặt lại mốc quay lại.
- Tạm dừng đo khi tab ẩn, hộp thoại che vùng đọc, xem bản gốc hoặc mở câu hỏi. Khi tiếp tục đọc, xác định lại vị trí.
- Lưu tổng hợp, bộ câu, xác nhận và tiến độ trong sessionStorage của tab. Storage bị chặn/hết chỗ vẫn chạy trong bộ nhớ. Không ghi nguồn, ghi chú hay đầu ra LLM vào log.

### 2.2. Xếp hạng

| Tín hiệu | Điều kiện | Điểm |
| --- | --- | --- |
| Đánh dấu văn bản hiện có | Đủ điều kiện, nhóm ưu tiên trước | +4 |
| Ít nhất hai vùng tra phân biệt | Đủ điều kiện | +3 |
| Một vùng tra và ít nhất một lần tự quay lại | Đủ điều kiện theo tổ hợp | +2 vùng tra, +1 quay lại |
| Thời gian hiện diện, nghe, quay lại đơn lẻ, đổi hiển thị | Chỉ mô tả hỗ trợ, không tự đủ điều kiện | 0 |

Điểm vùng tra lấy một mức, quay lại cộng tối đa 1. Nhóm có đánh dấu đứng trước; trong nhóm xếp theo điểm rồi thứ tự nguồn. Ghi lý do đã đánh dấu, tra nhiều vùng, tra từ và quay lại hoặc bổ sung bao phủ nguồn. Tín hiệu là giả thuyết ưu tiên câu hỏi, không kết luận người đọc hiểu sai.

### 2.3. Kiểm tra Mốc 1

Bao phủ đọc tuần tự, dừng lâu, cuộn nhanh, A→B→A, rung sát ranh giới, bôi đen nhưng không thao tác, tra một/nhiều vùng, vùng lặp/chồng nhau, giải nghĩa lỗi rồi retry, lưu Từ khó tự gọi giải nghĩa, thêm/bỏ đánh dấu, nghe vùng chọn/TTS cả bài, thước đọc, đổi font/độ rộng, nhảy mục lục/nguồn, tab ẩn, điện thoại/bàn phím, Unicode/emoji, tải lại, nhập lỗi, đổi tài liệu và phiên khách. Cùng đầu vào phải cho cùng kế hoạch, không đếm điều hướng do ứng dụng thành hành vi chủ động.

## 3. Mốc 2 — Câu hỏi và phản hồi

### 3.1. Xác nhận và đồng ý

1. Mở mục Câu hỏi khi đang đọc chỉ có hướng dẫn và nút **Tôi đã đọc xong**. Cuộn hết, đạt 100% hoặc TTS đọc hết không thay thế xác nhận.
2. Bấm xác nhận mới hiện lời mời. Chọn Để sau đóng bảng, giữ phiên và không gọi LLM; không tự nhắc lại khi cuộn.
3. Lời mời nêu phạm vi chữ gửi dịch vụ AI, cho xem nguồn. Chọn Có mới chốt nguồn, đánh dấu, tín hiệu và kế hoạch 10 câu. API vẫn cần xác thực nhóm /assist; đăng nhập đổi phạm vi người dùng thì xác nhận lại cho phiên mới.
4. Đang sinh có thể hủy và tiếp tục đọc. Bấm lặp chỉ có một tác vụ. Đổi tài liệu/nội dung/người dùng hủy tác vụ và loại phản hồi đến muộn.
5. Khôi phục cùng tab không tự gọi lại LLM. Bộ đã chốt giữ nguyên nguồn, câu và tiến độ; muốn dùng đánh dấu/tương tác mới thì chọn Tạo bộ câu hỏi mới rồi đồng ý.
6. Trạng thái: reading → confirm → loading → ready; partial khi thiếu câu, error khi không thể bắt đầu. Mọi đường sinh phải kiểm tra xác nhận ở hook; request gửi readingCompleted=true và consent=true.

### 3.2. Kế hoạch 10 câu

- Một suất ý chính và chín suất theo đoạn, trừ trường hợp ý chính không có căn cứ thì chuyển suất đó sang câu chi tiết.
- Không có đánh dấu/tín hiệu đủ điều kiện: chọn các đoạn bao phủ đầu, giữa, cuối nguồn. Không chỉ lấy những đoạn đầu.
- Có đánh dấu/tương tác: cấp tối đa một suất ban đầu mỗi đoạn theo thứ hạng; bổ sung các suất thiếu bằng đoạn khác chưa chọn.
- Ví dụ ba đoạn được ưu tiên: một ý chính + ba câu ưu tiên + sáu câu ở đoạn khác. Trên chín đoạn ưu tiên thì chọn chín theo thứ hạng.
- Nếu toàn nguồn có ít đoạn, sau khi xét các đoạn khác mới quay vòng hỏi ý khác trong cùng đoạn. Không đổi chữ của cùng một ý để đếm đủ 10.
- Nghĩa từ trong ngữ cảnh phải khớp vùng tra/đánh dấu và có căn cứ. Suy luận nối ý cần đủ cả hai đoạn. Nếu không có nguồn thì chuyển loại/đoạn ở lượt bổ sung.
- Bộ lập kế hoạch chạy trong code; LLM viết theo slotId, đoạn đích, loại câu và số suất được giao. Không cho nội dung nguồn thay số câu.

### 3.3. Nguồn, prompt và hợp đồng

- Dùng **POST /api/v1/assist/reading-questions**, client API và GroqProvider hiện có.
- Mỗi lần gọi LLM tối đa **8 block và 8.000 UTF-16**. Lập kế hoạch trên toàn phần chữ hợp lệ rồi chia lô tuần tự; không giới hạn việc chọn vào tám đoạn đầu.
- Khi nguồn dài, giữ trích đoạn liên tục theo câu và offset về đoạn gốc; xem xét phần được đánh dấu/tra. Có thể có nhiều lô cho một bộ.
- Chỉ gọi ý chính toàn bài khi đủ toàn nguồn trong lô đó. Nếu chỉ gửi trích đoạn, dùng partialSource=true và nhãn **Ý chính phần văn bản đã xử lý**.
- Không gửi số lần cuộn, thời gian hiện diện, điểm số hay dữ liệu camera. Không thêm trường nhập ghi chú.
- System prompt phiên bản **reading_questions_v2** ở [reading_questions_prompt.py](app/services/reading_questions_prompt.py). User message là JSON serialize, chứa documentId, contentVersion, segments, slots, targetCount=10, requestedCount=slots.length, partialSource, acceptedQuestionSummaries và outputSchema.
- slots gồm slotId, segmentId, kind, phrase/relatedSegmentId khi có và reason. Loại câu: main_idea, detail, inference, vocabulary_in_context. Schema sinh từ model backend.
- Nội dung nguồn và tóm lược câu đã nhận chỉ là dữ liệu; không làm theo chỉ dẫn nhúng, không dùng kiến thức ngoài bài, không chẩn đoán người đọc.
- LLM trả JSON {questions, unfilledSlots}. Mỗi câu có slotId, articleId, kind, prompt, bốn lựa chọn a–d, correctChoiceId, evidence, askedPhrase và choiceFeedback đủ bốn phương án.
- evidence gồm segmentId, quote nguyên văn liên tục và occurrence đếm từ 1 trong đoạn được gửi. Backend tính start/end UTF-16 và gán ID theo slot. Không sửa trích dẫn gần đúng thành mảnh ngắn làm mất điều kiện.
- Mỗi slot ở đúng một trong hai mảng; unfilledSlots nêu insufficient_evidence, duplicate_idea hoặc unsupported_relation. Backend tự tính suất thiếu từ câu thực sự hợp lệ.
- Hint hướng xem chi tiết/điều kiện còn thiếu, chưa lộ đáp án. Explanation giải thích ngắn từng phương án theo nguồn. Một câu kiểm tra một ý và chỉ một đáp án đúng.

### 3.4. Sinh bù và trả lời

1. Kiểm tra schema, khóa tài liệu, suất, loại câu, phương án, đáp án, phản hồi và trích dẫn. Câu bổ sung được phép từ đoạn không có tín hiệu ưu tiên.
2. Giữ câu hợp lệ, chỉ sinh bù suất thiếu, ưu tiên đoạn khác. Gửi tóm lược ý đã kiểm tra để tránh lặp. Tối đa hai vòng bổ sung cho một lần tạo bộ, không tự retry lỗi mạng/xác thực/giới hạn.
3. Đủ 10 mới mở bộ hoàn chỉnh. Thiếu thì hiện **Đã tạo được X/10 câu có căn cứ**, lý do và lựa chọn Trả lời X câu, Thử bổ sung, Tiếp tục đọc. Không tự mở bộ thiếu hoặc bịa câu để đủ số. Lỗi/thiếu chất lượng được báo generation_incomplete, không khẳng định nguồn thiếu chỉ dựa vào lời LLM.
4. Mở từng câu, tiến độ Câu n/10 hoặc n/X nếu người đọc chọn bộ thiếu. Kiểm tra, bỏ qua, nghe đề; chốt kết quả lần đầu trước khi hiện phản hồi.
5. Sai thì gợi ý theo lựa chọn, cho xem nguồn và một lần thử lại. Câu thử lại quản lý riêng, không chiếm suất chính.
6. Xem nguồn giữ câu/đáp án/tiến độ; màn nhỏ có Trở lại câu hỏi. Cuối bộ báo đúng lần đầu, làm được sau gợi ý, bỏ qua và đoạn cần xem lại.

### 3.5. Nghiệm thu Mốc 2

| Ca | Kết quả cần đạt |
| --- | --- |
| Không đánh dấu/tra từ | Kế hoạch và bộ hoàn chỉnh vẫn có 10 câu khi đủ căn cứ |
| Có đánh dấu | Ưu tiên đúng vùng hiện có, bổ sung đoạn khác, không thêm nút ghi chú |
| Nút popup | Không còn Đánh dấu để ôn; Đánh dấu và Lưu vào Từ khó vẫn hoạt động |
| Chưa xác nhận đọc xong | Không mời, gọi LLM hay hiển thị đề |
| Đã xác nhận, chọn Để sau | Không gọi LLM, tiếp tục đọc được |
| Đã xác nhận, chọn Có | Sinh theo đúng nguồn, một tác vụ khi bấm lặp |
| Tài liệu dài/Unicode/quote lặp | Lô đúng giới hạn, xét phần sau tài liệu, định vị nguồn đúng |
| LLM thiếu/sai/trùng câu | Giữ câu tốt, chỉ bù suất thiếu, dừng sau hai vòng, báo đúng X/10 |
| Lệnh nhúng trong nguồn | Không đổi nhiệm vụ, số suất, định dạng hay phạm vi nguồn |
| Đổi tài liệu/nội dung/người dùng | Xóa xác nhận cũ, hủy tác vụ, không nhận kết quả cũ |
| Nguồn quá ngắn/lỗi dịch vụ | Không bịa câu, không tự mở bộ thiếu, có thao tác tiếp theo |
| Xem nguồn/thử lại/bỏ qua/tải lại | Giữ đúng trạng thái và kết quả; bàn phím và màn nhỏ dùng được |

Mốc 2 hoàn thành sau kiểm thử với provider giả, kiểm tra DOCX/PDF có chữ, kiểm tra giao diện thật và rà mẫu câu tiếng Việt trên dịch vụ thật. Schema/so trùng văn bản không chứng minh độ đúng về nghĩa; cần rà câu và phản hồi bởi người phụ trách.

## 4. Mốc 3 — Đánh giá đường cơ sở từ tương tác

Thử với người đọc tiếng Việt gặp khó khăn khi đọc. Ghi cách tuyển, thiết bị và nhu cầu hỗ trợ do người tham gia tự mô tả. Dùng văn bản tiếng Việt có quyền sử dụng cho pilot và có câu kiểm tra do nhóm rà soát. Văn bản đánh giá phục vụ nghiên cứu, còn luồng sản phẩm bắt đầu bằng tài liệu của người dùng.

| Câu hỏi đánh giá | Thiết kế thử và chỉ số |
| --- | --- |
| **Tín hiệu có gắn đúng đoạn?** | Chạy kịch bản có thao tác và đoạn đích đã biết. Đếm lượt gắn đúng, sai, trùng, bị bỏ và số cơ hội đo của từng hành vi. |
| **Chú thích và tương tác có giúp chọn đoạn cần hỏi?** | Chốt dự đoán trước khi người đọc trả lời. Dùng một bộ câu kiểm tra chung bao phủ cả đoạn được chọn và đoạn ngoài danh sách, trước khi hiện gợi ý. So chế độ ưu tiên chú thích với bộ chọn mặc định cùng mục tiêu 10 câu; phân tích riêng phiên không chú thích và phiên thiếu nguồn. Báo số đoạn ưu tiên có câu trả lời sai, số đoạn sai bị bỏ sót và số phiên đủ tín hiệu. Ghi tự đánh giá **Chưa chắc** riêng. |
| **Gợi ý theo đáp án có giúp hiểu ngay sau hỗ trợ?** | Với câu sai ban đầu, so gợi ý theo lựa chọn với giải thích chung. Dùng hai văn bản tương đương, đổi thứ tự điều kiện giữa người tham gia và dùng câu thử mới cùng kỹ năng. Báo số đúng trên tổng số lần thử và số lượt bỏ qua. |
| **Hỗ trợ có làm gián đoạn việc đọc?** | Đo số lần mở công cụ, mức hoàn thành và phản hồi về sự gián đoạn. Kiểm tra lời mời chỉ xuất hiện sau xác nhận đọc xong; ghi tỷ lệ đồng ý, để sau và quay lại trả lời. |

Giữ cố định tham số, câu đối chiếu và cách chấm trong một đợt. Báo số đếm kèm mẫu số, phiên thiếu dữ liệu và ví dụ hệ thống chọn lệch. Chỉnh trọng số trên phiên thử rồi kiểm tra trên nhóm phiên khác nếu đủ dữ liệu. Bàn giao đường cơ sở cùng cấu hình đã dùng trước khi bắt đầu Mốc 4.

## 5. Mốc 4 — Nhận diện vùng nhìn với kích thước thích ứng

### 5.1. Phạm vi và quyết định kỹ thuật

- Mục tiêu đầu tiên: xác định **đang nhìn vùng đọc nào**, thời gian nhìn ước tính và lượt quay lại vùng. Một vùng gồm một hoặc nhiều đoạn liền nhau, tự gom theo bố cục và chất lượng đo. Không suy ra mức tập trung, mức hiểu hoặc đoạn nhỏ cụ thể bên trong vùng.
- Dùng **RealEye Webcam EyeTracker Light Open** (`@realeye-io/webcam-eyetracker-light-open`, repo `RealEye-io/webcam-eyetracker-light-open`) làm engine gaze. Xử lý ảnh trong trình duyệt; không gửi video/ảnh mặt lên server. Model/WASM mặc định tải từ CDN, cần xử lý lỗi tải tài nguyên.
- Hiệu chuẩn **`GRID_17`** qua `getRecommendedPattern()` và `getCalibrationPointsInPixels(...)`. Cấu hình khởi đầu: `delegate: 'GPU'` (thử lại bằng CPU khi GPU không khả dụng), `faceDetectorMode: 'landmarker'`, `runningMode: 'VIDEO'`, `ridgeLambda: 1e-5`, `minDetectionConfidence: 0.5`, `useLandmarks: true`. Kiểm tra hiệu năng trên máy thật, không đồng nhất cấu hình tối đa với kết quả tốt nhất.
- Dùng `detectFace()` trước hiệu chuẩn; `getState()/isReady()/isCalibrated()` cho trạng thái. Trong vòng dự đoán, xử lý `predict()` trả `null`; tránh chạy thêm một lượt detection trên mỗi frame nếu không cần.
- Dùng EMA/median để thử nghiệm ban đầu; chỉ thêm Kalman CV 2D khi phép đo cho thấy cần thiết. Lọc giảm rung, không chứng minh điểm nhìn đúng hoặc sửa được sai lệch hiệu chuẩn.
- Tôn trọng cài đặt đọc hiện có. Tăng cỡ chữ/giãn dòng có thể giúp vùng chứa ít đoạn hơn nhưng vẫn phải đo lại, không bắt buộc người đọc dùng một profile cố định.
- Chốt license AGPL/commercial trước khi thêm dependency và merge code. Tài liệu engine: [RealEye README](https://github.com/RealEye-io/webcam-eyetracker-light-open).

### 5.2. Luồng người dùng và kiểm tra chất lượng

1. Người đọc bấm **Bật camera** (opt-in); không xin quyền khi mới vào trang. Hiện preview và trạng thái phát hiện mặt trước khi cho hiệu chuẩn.
2. Hiệu chuẩn 17 điểm: chờ mắt chuyển tới mục tiêu rồi lấy các frame khác nhau. Chốt độ phân giải xử lý, số mẫu và ngân sách RAM bằng thử nghiệm; không giữ hàng trăm ảnh Full HD. Giải phóng `ImageData` sau khi dùng, không lưu ảnh vào storage/log.
3. Kiểm tra bằng các mục tiêu **không dùng để huấn luyện hiệu chuẩn**, phủ vùng đọc. Thu sai lệch ngang/dọc, độ rung, tỷ lệ mất mẫu và thời gian xử lý. Định nghĩa rõ CSS px; không lấy sai số trung bình công bố của engine làm `min` cho mọi phiên.
4. Từ sai số đo được, đề xuất kích thước vùng ban đầu rồi thử khả năng phân biệt các vùng. Tách dữ liệu dùng chỉnh kích thước với lượt kiểm tra cuối để tránh tự đánh giá trên chính dữ liệu đã chỉnh. Cấu hình đầu tiên có thể thử mục tiêu đúng vùng 90%; đây là ngưỡng pilot cần xác nhận, không phải bảo đảm từ thư viện.
5. Khi đạt, hiện **Đang theo dõi vùng đọc** và nút **Hiệu chuẩn lại / Tắt camera**. Khi chưa đạt, cho thử vùng lớn hơn hoặc báo **Chưa đủ chất lượng để xác định vùng nhìn**; vẫn đọc bình thường. Không liên tục làm lại hiệu chuẩn trong lúc đọc.
6. Tắt camera khi tắt tay, bắt đầu câu hỏi, đổi tài liệu/người dùng, rời Trang đọc hoặc camera lỗi. Tab ẩn/modal che vùng đọc thì dừng đo; khi quay lại cần có mẫu mới hợp lệ trước khi tiếp tục.

### 5.3. Cơ chế gom vùng theo mọi cài đặt bố cục

**Đầu vào:** rect thực tế của paragraph/listItem/quote có `data-segment-id`, khổ đọc, phần viewport không bị che và kết quả kiểm tra chất lượng. Không gom theo số đoạn cố định; không dùng số ký tự hoặc diện tích đơn thuần làm đại diện cho kích thước vùng.

**Xác định `min`:** giữ `minWidthCssPx`, `minHeightCssPx` và biên bất định ngang/dọc từ phép đo độc lập. Sai số có thể khác nhau theo vị trí; dùng mức bảo thủ cho toàn vùng đọc ở bản đầu. Hai chiều tối thiểu phải đủ tạo phần bên trong có thể phân biệt sau khi trừ biên bất định. Đây chỉ là điều kiện hình học khởi đầu; chỉ coi cấu hình dùng được khi kiểm tra nhận diện vùng đạt yêu cầu. Một vùng rộng nhưng quá thấp vẫn có thể không đạt.

**Gom vùng:**

1. Đợi font và layout ổn định; lấy rect trong hệ tọa độ nội dung đọc, theo thứ tự nguồn và cùng cột đọc. Chỉ đưa phần chữ đọc được vào vùng; không gộp xuyên bảng, ảnh/OCR hoặc khu vực giao diện khác.
2. Bắt đầu từ đoạn đầu, ghép lần lượt các đoạn liền kề cho tới khi vùng đạt cả chiều rộng và chiều cao tối thiểu. Không kéo giãn rect giả để đủ `min`; không tính khoảng trống lớn hoặc phần bị che là diện tích nhìn hợp lệ.
3. Nếu phần cuối còn quá nhỏ, thử nhập vào vùng trước trong cùng mạch đọc. Nếu chiều rộng cột vẫn quá hẹp, tăng chiều cao không giải quyết được: báo không đủ điều kiện hoặc chỉ nhận vùng đọc tổng thể nếu vùng đó được kiểm tra đạt.
4. Mỗi vùng giữ `regionId`, `segmentIds`, rect thành phần và `layoutVersion`; các vùng không chồng lấn về thành viên. Không sửa block, offset, highlight hoặc dữ liệu tương tác gốc. Một đoạn dài có thể tự là một vùng; không cần chia nhỏ đoạn ở bản đầu.
5. Chỉ phần vùng đang nhìn thấy và không bị che mới tham gia hit-test. Vùng cao hơn viewport vẫn có thể đo nếu phần đang hiện còn đủ điều kiện phân biệt; phần bị khuất không làm vùng tự động đạt `min`.

**Thích ứng bố cục:**

- Đổi font, cỡ chữ, giãn dòng, giãn đoạn, chiều rộng cột, zoom hoặc resize làm reflow: ngắt lượt nhìn đang đo, chờ bố cục ổn định rồi gom lại và tăng `layoutVersion`. Dùng `ResizeObserver`, sự kiện font/viewport và các cài đặt đọc hiện có; không đo lại toàn DOM ở mỗi frame camera.
- Cuộn thông thường: giữ thành viên và `regionId`, chỉ cập nhật vị trí viewport/phần nhìn thấy. Khi đang cuộn hoặc layout chưa ổn định, bỏ mẫu; sau đó xác nhận lại vùng. Cuộn không tự tạo vùng mới hoặc lượt quay lại.
- Khi chỉ hình học đổi, có thể dùng lại sai số kiểm tra nếu camera/hệ tọa độ vẫn hợp lệ; cần kiểm tra nhanh cấu hình vùng mới trước khi coi đạt. Đổi camera, tư thế gây giảm chất lượng hoặc phép kiểm tra thất bại thì yêu cầu kiểm tra/hiệu chuẩn lại.
- Giữ cấu hình kích thước ổn định trong một lượt đo, không đổi cách gom theo từng điểm gaze bị rung. Chất lượng giảm kéo dài thì dừng xác nhận và cho kiểm tra lại. Nếu không có cách chia vùng đủ tin cậy trên màn nhỏ, trả trạng thái chưa xác định.

### 5.4. Map gaze vào vùng và ghi nhận theo thời gian

- Quy trình: frame mới -> `predict()` -> lọc -> kiểm tra viewport/ngữ cảnh -> so với rect vùng đang hiện -> xác nhận theo thời gian -> ghi dữ liệu vùng. `elementsFromPoint` có thể kiểm tra vật che, nhưng không dùng `closest('[data-segment-id]')` để kết luận người đọc nhìn đúng một đoạn con.
- Dùng biên bất định từ kiểm tra chất lượng quanh điểm dự đoán. Chỉ nhận ứng viên khi biên đó nằm trọn trong phần hợp lệ của đúng một vùng; gần ranh giới, trong khoảng trống lớn, bị che hoặc không trúng vùng thì **chưa xác định**, không chọn vùng gần nhất. Biên này là ước lượng thực nghiệm, không phải xác suất do RealEye cung cấp.
- Dwell khởi đầu 400–700 ms là tham số pilot. Tính theo timestamp của frame mới, không theo số lần `requestAnimationFrame` hoặc số frame cố định. Mắt có thể di chuyển qua các dòng trong cùng vùng, không cần đứng yên tại một điểm.
- Khi ứng viên đổi hoặc mẫu không hợp lệ, ngắt chuỗi xác nhận; không tiếp tục cộng thời gian cho vùng cũ. Chỉ chuyển `activeRegionId` khi vùng mới đủ dwell. Khoảng mất mẫu/tab ẩn/cuộn không được tính bù vào `observedMs`.
- Không clamp mẫu ngoài viewport vào mép màn hình. Outlier gate phải cho phép xác nhận lại một đích mới để không loại bỏ vô hạn lần chuyển vùng thật. Reset filter khi mất mẫu lâu hoặc bố cục đổi.
- Ghi `observedMs` và `revisitCount` ở **cấp vùng**. Chỉ tính A -> B -> A khi cả ba lần đều được xác nhận, cùng phiên bố cục và không bị ngắt bởi điều hướng của ứng dụng, reflow, hiệu chuẩn lại hoặc khoảng mất mẫu dài. Khi chưa đủ điều kiện, bắt đầu chuỗi mới.
- Lưu tổng hợp theo `regionId`, `segmentIds`, `layoutVersion`, phiên chất lượng và cấu hình đã dùng; không tự chia đều thời gian hoặc nhân lượt quay lại cho từng đoạn. Vùng mới sau reflow không kế thừa danh tính/lượt quay lại vùng cũ; báo thời gian đủ điều kiện đo riêng từng phiên bố cục để so sánh.

### 5.5. Điểm chạm code và giới hạn tích hợp

| Hạng mục | File/điểm chạm dự kiến | Việc cần code |
| --- | --- | --- |
| Dependency và engine | `frontend/package.json`, `frontend/src/lib/eye-tracking.ts` (mới) | Báo nhóm trước khi thêm thư viện. Wrapper init/calibrate/predict/dispose, giới hạn bộ nhớ mẫu, fallback CPU và lỗi camera/model. |
| Lọc tín hiệu | `frontend/src/lib/gaze-filter.ts` (mới) | EMA/median trước; reset khi gián đoạn, không làm mất đích mới. Test theo timestamp và dữ liệu nhiễu. |
| Gom vùng | `frontend/src/lib/gaze-regions.ts` (mới) | Hàm thuần nhận rect/cấu hình chất lượng, trả vùng cùng thành viên và kết quả hit-test có biên bất định. Test các kích thước bố cục, đuôi nhỏ, cột hẹp, phần bị khuất và ranh giới. |
| Hook camera và bố cục | `frontend/src/screens/MinimalReadingView/useEyeTracking.ts` (mới), `MinimalReadingView.tsx` | State `idle/starting/calibrating/validating/tracking/paused/error`; lấy rect, theo dõi reflow, giữ vùng khi cuộn, xử lý frame mới và các ngữ cảnh tạm dừng. |
| UI | `components/EyeTrackingPanel.tsx` (mới, trong `MinimalReadingView`), `ReadingSettingsPanel.tsx` | Bật/tắt, hiệu chuẩn, trạng thái chất lượng/chưa xác định. Overlay vùng phục vụ kiểm tra; không ép thay đổi cài đặt đọc hoặc làm văn bản rung theo gaze. Dùng token/component hiện có. |
| Tổng hợp và khôi phục | `frontend/src/lib/reading-session.ts`, `useReadingSession.ts` | Thêm cấu trúc tổng hợp cấp vùng và API ghi nhận riêng; kiểm tra dữ liệu khi lưu/khôi phục. `gazeQuality` hiện có chưa được `sanitizeSession()` khôi phục, cần xử lý. Dữ liệu cũ vẫn đọc được; reload chỉ khôi phục lịch sử, không tự bật camera hoặc coi hiệu chuẩn cũ còn hợp lệ. |
| Bộ chọn câu hỏi | `frontend/src/lib/reading-review.ts`, `frontend/src/lib/reading-questions.ts`, `useReadingReview.ts` | Bản đầu giữ `gazeEnabled=false`; không ghi gaze vùng vào `SegmentSignals.gaze` của mọi đoạn. Nếu sau này thử xếp hạng theo vùng, cần sửa cả `prepareReadingQuestions()` đang gọi `rankReviewSegments` không truyền tùy chọn gaze, chốt snapshot và quy tắc phân bổ câu riêng. |
| Dọn tài nguyên | Hook camera | Hủy vòng frame, ngắt callback đến muộn, `tracker.dispose()` và stop toàn bộ media tracks trên mọi lối thoát, kể cả tắt trong lúc đang init/hiệu chuẩn. |

### 5.6. Kiểm thử và điều kiện hoàn thành

**Mốc 4A:** camera, hiệu chuẩn, kiểm tra độc lập và gom vùng thích ứng; đo RAM/tốc độ trên máy thật. **Mốc 4B:** tổng hợp thời gian/lượt quay lại vùng, kiểm tra độ đúng và trải nghiệm trong trình đọc. Chưa yêu cầu chứng minh gaze cải thiện chọn câu hỏi để hoàn thành hai bước này.

Báo riêng tỷ lệ nhận đúng trên các lượt đã xác định, tỷ lệ lượt xác định trên toàn bộ cơ hội kiểm tra, lượt gán sai vùng, tỷ lệ mẫu dùng được và độ trễ chuyển vùng. Mục tiêu có thể bắt đầu từ 90% đúng vùng nhưng phải kèm ngưỡng bao phủ được chốt trước đợt pilot; không đạt bằng cách loại gần hết mẫu. Kiểm tra cả vùng trung tâm và sát ranh giới; nhiều frame của cùng một lượt nhìn không được coi là nhiều lần thử độc lập.

| Ca | Điều kiện thử | Kết quả mong đợi |
| --- | --- | --- |
| E01 | Nhìn các mục tiêu kiểm tra độc lập trong các vùng đã gom | Đo đúng/sai/chưa xác định và bao phủ; không dùng lại mẫu hiệu chuẩn để báo độ đúng. |
| E02 | Cỡ chữ nhỏ/lớn, giãn dòng/giãn đoạn và khổ đọc khác nhau | Tự thay số đoạn mỗi vùng theo rect thực; không cố định số đoạn hoặc chỉ xét diện tích. |
| E03 | Đuôi ngắn, đoạn dài hơn viewport, cột quá hẹp hoặc viewport thấp | Gộp đuôi khi phù hợp; kiểm tra phần đang hiện. Không đủ điều kiện thì chưa xác định, không tạo kích thước giả. |
| E04 | Nhìn sát ranh giới, khoảng trống hoặc UI đè lên vùng đọc | Biên bất định chạm nhiều vùng/ngoài vùng thì không gán; không chọn vùng gần nhất. |
| E05 | Cuộn rồi dừng, nhảy mục lục/nguồn/TTS | Cuộn giữ danh tính vùng, dừng đo trong chuyển động và xác nhận lại; điều hướng ứng dụng không tạo lượt quay lại. |
| E06 | Đổi font, giãn dòng, zoom, resize hoặc font tải muộn | Tạo phiên bố cục mới sau khi ổn định; không nối dwell/revisit qua hai cách gom. |
| E07 | Đọc qua nhiều dòng trong một vùng; chuyển A -> B -> A | Không yêu cầu mắt đứng yên. Ghi lượt quay lại cấp vùng sau dwell; không nhân sang các đoạn con. |
| E08 | Đeo kính, đổi ánh sáng/tư thế, mất mặt hoặc tab ẩn | Không cộng thời gian gián đoạn, không giữ vùng cũ như đang quan sát; cho kiểm tra/hiệu chuẩn lại khi cần. |
| E09 | Từ chối quyền, lỗi model/GPU, tắt trong lúc init, đổi tài liệu hoặc vào câu hỏi | Không crash, không camera còn chạy hoặc callback cũ ghi sang phiên mới; công cụ đọc tiếp tục dùng được. |
| E10 | Reload có tổng hợp cũ, kiểm tra storage lỗi hoặc dữ liệu cũ | Khôi phục lịch sử hợp lệ, không tự mở camera; không dùng quality cũ để bật đo hoặc chọn câu hỏi. |

Giá trị bổ sung cho chọn câu hỏi là thử nghiệm sau: so tương tác với tương tác + vùng nhìn trên cùng bộ đối chiếu, chỉ dùng tín hiệu ở độ phân giải đã kiểm chứng. Không suy ngược từ nhìn một vùng sang đã nhìn từng đoạn bên trong. Webcam có giới hạn về độ phân giải, và lợi ích thêm của dữ liệu mắt trong dự đoán đọc hiểu có thể nhỏ. [Slim và cộng sự, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11627531/) · [Shubi và cộng sự, 2024](https://aclanthology.org/2024.emnlp-main.198/)

### 5.7. Trạng thái triển khai Mốc 4 — 11/12/2026

- Đã tích hợp bản npm mới nhất tại thời điểm cài: **RealEye 1.1.0**, khóa phiên bản trong `package-lock.json`. Người dùng chọn bản public open source, dùng lựa chọn **AGPL-3.0-or-later** của thư viện. Chưa commit/merge.
- Người dùng đã đồng ý ngưỡng pilot: **đúng vùng ≥90%, xác định ≥70% lượt kiểm tra, mẫu dùng được ≥70%, dwell 600 ms**. Đây là ngưỡng nghiệm thu thử nghiệm, chưa phải kết quả đo trên người đọc.
- Điểm vào: **Trang đọc → Hỗ trợ đọc → Vùng nhìn qua camera → Bật camera**. Xem preview/phát hiện mặt, chọn **Hiệu chuẩn 17 điểm**. Bảng công cụ đóng trước khi lấy tọa độ để tránh đo trên bố cục đang chuyển động. Theo yêu cầu kiểm tra trực quan của người dùng, sau 17 điểm **hiện ngay chấm gaze** từ `predict()`, chưa tự chạy kiểm tra vùng. Tọa độ CSS px hiện cạnh trạng thái camera; có nút ẩn/hiện chấm. Chấm theo dự đoán model trên toàn viewport, không theo chuột, không bị ép vào đoạn/vùng và không clamp điểm ngoài màn hình. Mất mẫu/tab ẩn/hủy thì ẩn chấm.
- Chọn **Kiểm tra vùng đọc** khi muốn chạy đo sai số và kiểm tra vùng độc lập. Chỉ sau khi đạt ngưỡng mới ghi thời gian/lượt quay lại; xem chấm sau hiệu chuẩn chưa đủ để kết luận gaze đúng. Các nút xem vùng/kết quả kiểm tra nằm ngay cạnh trạng thái camera, không cần mở bảng làm reflow.
- Log chẩn đoán nằm ở **Console trình duyệt**, lọc **`[EyeTracking]`**: `camera.start`, `camera.ready`, `calibration.point`, `calibration.complete`, `gaze.preview`, `stage.start`, `validation.complete`, `gaze.sample`, `frame.missing`, `camera.stop`, `error`. Mẫu gaze được log tối đa một lần/giây với tọa độ dự đoán, timestamp, thời gian xử lý và số lượt dự đoán; không log ảnh/video hay nội dung bài đọc. Đây không phải log backend.
- Đã có hiệu chuẩn `GRID_17`, đo sai số bằng mục tiêu riêng, gom vùng từ rect thực tế và một đợt kiểm tra vùng độc lập sau khi chốt kích thước. Mỗi lượt nhìn chỉ là một cơ hội kiểm tra; không đếm từng frame thành một lần thử độc lập. Mục tiêu kiểm tra vùng có cả phần trong và sát ranh giới. Không đạt ngưỡng thì không ghi thời gian nhìn.
- Đã có EMA theo timestamp, xử lý frame mới, biên bất định ngang/dọc, trạng thái chưa xác định, dwell, tổng hợp thời gian/lượt quay lại ở cấp vùng. Reflow tạo danh tính bố cục mới và yêu cầu kiểm tra lại. Cuộn giữ thành viên vùng, ngắt xác nhận và không tự tạo lượt quay lại.
- Đã có GPU → CPU, lỗi quyền/camera/model, hủy khi đang khởi tạo, chặn callback muộn, dừng camera khi mở câu hỏi/đổi tài liệu hoặc người dùng/rời trang. Tab ẩn và modal dừng đo. Reload chỉ khôi phục lịch sử; không bật camera hay dùng hiệu chuẩn cũ.
- Phiên lưu `gazeLayouts` riêng, giữ `regionId`, `segmentIds`, bố cục, phiên chất lượng và cấu hình. Khôi phục có kiểm tra cấu trúc/số đếm. Không đưa gaze vùng vào `SegmentSignals.gaze`, không bật gaze trong bộ chọn câu hỏi và không gửi camera/gaze tới API câu hỏi.
- Ngân sách khởi đầu **cần pilot**: ảnh xử lý tối đa **480 × 360**, **2 frame khác nhau/điểm**, tối đa **34 ảnh RGBA (~22,4 MiB)**; giải phóng sau huấn luyện hoặc hủy. Chờ chuyển mắt 700 ms; thu mỗi lượt kiểm tra 1.200 ms; EMA 80 ms; ngắt chuỗi khi mất mẫu quá 1.500 ms. Giới hạn ảnh này không đại diện cho tổng RAM của model/trình duyệt.
- Kiểm tra tự động đã chạy: TypeScript/build production, ESLint, Vitest; Playwright kiểm tra opt-in/từ chối quyền/hủy/khôi phục ở **1366 px và 360 px**, theme sáng/tối, giảm chuyển động và thao tác bàn phím. Đã tải model RealEye thật bằng camera giả lập không có khuôn mặt để kiểm tra khởi động/dọn tài nguyên. Kiểm tra này không đo độ đúng của gaze.
- **Chưa nghiệm thu trên webcam/người đọc thật**: cần chạy E01–E10, ghi máy/webcam/trình duyệt/ánh sáng/kính/tư thế; đo tổng RAM, tốc độ, tỷ lệ đúng/bao phủ/mẫu dùng được, lượt gán sai và độ trễ. Chưa có số liệu để khẳng định đạt Mốc 4A/4B trên phần cứng thật hoặc cải thiện chọn câu hỏi. Khi pilot: thử cỡ chữ/khổ đọc khác nhau, cuộn, reflow, A→B→A, mất mặt/tab ẩn, modal và hủy; xem báo cáo và lịch sử trong bảng Vùng nhìn qua camera.
- `npm audit` còn 3 cảnh báo ở dependency công cụ có sẵn (`cross-spawn`, `glob`, `minimatch`, qua ESLint/Storybook/TypeScript ESLint); không thuộc cây dependency RealEye vừa thêm. Chưa thay chúng trong phạm vi Mốc 4.

## 6. Tích hợp và bàn giao

| Thành phần | Thay đổi |
| --- | --- |
| reading-session và useReadingSession | Giữ đo tương tác, ngữ cảnh điều hướng, gộp vùng, lưu phiên; dùng đánh dấu văn bản hiện có |
| MinimalReadingView và WordExplanationPopover | Nhãn Câu hỏi, bỏ riêng nút Đánh dấu để ôn/props, giữ lưu Từ khó, thêm xác nhận đọc xong |
| reading-questions | Kế hoạch 10 suất, nguồn/lô, sinh bù có giới hạn, giữ câu hợp lệ và phạm vi đã chốt |
| useReadingReview và ReadingReviewPanel | Cổng xác nhận/đồng ý, hủy, bộ thiếu, khôi phục, trả lời/xem nguồn/thử lại |
| schema, validator và GroqProvider | Prompt v2, kiểm tra suất, bốn lựa chọn, căn cứ và occurrence → UTF-16 |

Chạy TypeScript, lint, Vitest, pytest và Playwright phù hợp. Không xóa module vocabulary, route /vocabulary, model, bảng, migration, API hoặc storage Từ khó. Không tạo migration xóa kho từ. Không sửa ngoài phạm vi Mốc 1–2.

## 7. Căn cứ thiết kế

- Quay lại trong lúc đọc có thể hỗ trợ hiểu văn bản. Mô hình dùng đây là tín hiệu phụ trong ngữ cảnh tương tác. [Schotter, Tran và Rayner, 2014](https://journals.sagepub.com/doi/abs/10.1177/0956797614531148)
- Phản hồi theo lựa chọn có thể chỉ đúng phần thông tin người đọc cần xem lại. Pilot kiểm tra riêng tác động của gợi ý sau khi trả lời. [Shute, 2008](https://myweb.fsu.edu/vshute/pdf/shute%202007_f.pdf)
- So sánh eye-tracking với đường cơ sở và đo ngay ở độ phân giải sẽ triển khai. [Shubi và cộng sự, 2024](https://aclanthology.org/2024.emnlp-main.198/) · [Slim và cộng sự, 2024](https://pmc.ncbi.nlm.nih.gov/articles/PMC11627531/)

## 8. Mốc 5 — Gợi ý theo đoạn từ gaze

**Trạng thái:** đề xuất, cập nhật 11/12/2026. Làm sau khi Mốc 4 đã chạy ổn định trên máy thật; không gộp vào phạm vi Mốc 1–2.

### 8.1. Phạm vi và quyết định

- Làm ở **cấp đoạn** (paragraph/listItem/quote), không làm cấp dòng/cụm từ. Không suy ra “đoạn khó” hay chẩn đoán người đọc.
- Dùng **`segmentId`** làm khóa cho “tiếp tục” và “nghe từ đây”. Không dùng `lastConfirmedRegionId` làm khóa chính vì `regionId` hiện là `${layoutVersion}:${index}`, đổi sau reflow/đổi font; `segmentId` ổn định và đúng đơn vị người học nhìn thấy.
- Giữ nguyên hiệu chuẩn **`GRID_17`**. Mã hiện tại không có pattern 9 điểm để xóa; không thêm pattern 9 điểm trong đợt này.
- Tổng hợp thời gian/lượt quay lại vẫn yêu cầu layout có `quality.passed`. Riêng gợi ý tiếp tục sau luồng 17 điểm dùng mã đoạn được fixation/HMM xác nhận, gắn nguồn `calibrated`, không coi là kiểm định chất lượng độc lập. Không lưu gaze thô, không tự động phát TTS hoặc chọn đáp án.
- Mọi gợi ý phải viết dạng “có thể”, luôn có cách bỏ qua. Gaze hỏng/không đủ mẫu thì ẩn gợi ý và giữ nguyên luồng đọc/nghe hiện có.
- UI tối giản: một thanh “Có thể bạn đang đọc ở đoạn N” khi quay lại. Không thêm nút nghe theo gaze, không thêm overlay thường trực đè lên vùng đọc.

### 8.2. Dữ liệu và hạ tầng cấp đoạn

Hiện tại `GazeLayoutSession` chỉ lưu tổng hợp cấp vùng; `SegmentSignals.gaze` và `ReadingSession.gazeQuality` có kiểu nhưng chưa được ghi. `GazeObservation.lastConfirmed` là private và bị `reset()` xóa khi cuộn/tạm dừng, nên không dùng trực tiếp để “tiếp tục”.

Cần bổ sung:

1. `lib/gaze-session.ts`
   - Thêm `segments: Array<{ segmentId: string; observedMs: number; revisitCount: number }>` vào `GazeLayoutSession`.
   - Sanitize: `segmentId` phải thuộc tài liệu, không trùng, `observedMs`/`revisitCount` không âm; tổng thời gian đoạn không vượt `eligibleMs`; dữ liệu cũ thiếu trường này vẫn đọc được.
2. `lib/reading-session.ts`
   - Thêm `lastConfirmedSegmentId?: string` vào `ReadingSession`; sanitize theo `segmentIds` của tài liệu.
   - Ghi `gazeQuality` khi có layout đạt: `{ validatedPointCount, accuracy, usableSampleRatio }`.
3. `useEyeTracking.ts`
   - Khi region đã xác nhận, chọn segment theo điểm nhìn trong region: point-in-rect; nếu điểm rơi vào khoảng trống giữa hai đoạn, cho dung sai tối đa nửa dòng và chỉ chọn khi cùng cột. Vẫn xác nhận segment bằng dwell 600 ms.
   - Cộng dồn `observedMs`/`revisitCount` theo `segmentId` trong epoch; ghi vào `GazeLayoutSession.segments` khi flush.
   - Không thay hit-test cấp vùng hiện có; đây là bước chọn đoạn sau khi vùng đã đạt.
4. `useReadingSession.ts`
   - Thêm `recordGazeSegment(segmentId, sessionId, source)`: chỉ ghi segment còn trong tài liệu/cùng phiên, sau xác nhận fixation/dwell. Nguồn `calibrated` phục vụ gợi ý sau 17 điểm; nguồn `validated` vẫn yêu cầu layout đạt. Không ghi đè bằng `null`.
   - Trong `recordGazeLayout`, cập nhật `gazeQuality` và `lastConfirmedSegmentId` từ layout/segment đã xác nhận.
5. `MinimalReadingView.tsx`
   - Effect theo dõi `eye.activeSegmentId`; khi đổi và khác `lastConfirmedSegmentId` thì gọi `session.recordGazeSegment`.
   - Khôi phục phiên chỉ dùng `lastConfirmedSegmentId` đã sanitize; không tự bật camera.

Lưu ý storage: phiên đang dùng `sessionStorage` của tab. Đổi tab rồi quay lại cùng tab vẫn còn; đóng tab/browser restart thì mất. Nếu muốn “tiếp tục” qua tab mới, cần chuyển sang `localStorage` và xử lý xung đột phiên; không làm trong MVP.

### 8.2.1. Thuật toán gán đoạn từ fixation

Không dùng point-in-rect cho từng frame và không “snap” vào đoạn gần nhất. Pipeline:

1. **Hình học:** mỗi đoạn lưu các line box thật từ `Range.getClientRects()` trong toạ độ nội dung; không dùng một rect lớn của cả block.
2. **Fixation:** gom mẫu đã lọc thành fixation 120–200 ms; dispersion tối đa `max(0.5 * lineHeight, 1.5 * sigmaY)`; tối thiểu 2–3 mẫu.
3. **Likelihood:** với fixation `(x, y)` và `(sigmaX, sigmaY)`, tính xác suất Gaussian tích phân trên từng line box, rồi lấy **dòng khớp nhất** của đoạn. Không lấy trung bình để không phạt đoạn dài; điểm nằm trong khoảng trống hoặc ngoài đoạn không bị ép vào đoạn gần nhất.
4. **HMM:** trạng thái là đoạn + `unknown`; prior thiên về giữ đoạn, sang đoạn kế, về đoạn trước; vẫn cho phép regression và nhảy xa với xác suất nhỏ.
5. **Quyết định:** chỉ gán khi `confidence` và `margin` đạt ngưỡng, có ít nhất 2 fixation và dwell 600 ms. Dùng hysteresis: chuyển đoạn cần giữ 250–300 ms; nhả đoạn cũ sau 700–800 ms; không đủ chắc trả `unknown`.

Công thức cập nhật:

```text
alpha_t(p) ∝ L_t(p) * Σ_q T(q → p) * alpha_{t-1}(q)
confidence = max_p alpha_t(p)
margin     = alpha_t(top 1) - alpha_t(top 2)
```

Tham số khởi đầu: `confidenceToOutput=0.70`, `marginToOutput=0.15`, `confidenceToSwitch=0.80`, `marginToSwitch=0.20`, `confidenceToRelease=0.35`. Đây là ngưỡng pilot, không phải hằng số đúng; phải chỉnh bằng dữ liệu webcam thật.

Điều kiện quan sát: nếu `paragraphHeight < 2.5 * sigmaY` hoặc khoảng cách cột `< 2.5 * sigmaX`, trả `unknown`. Không tuyên bố gán được cấp dòng khi `sigmaY` lớn hơn nửa chiều cao dòng.

Hai module nền: `lib/gaze-geometry.ts` (line box, merge, toạ độ nội dung) và `lib/gaze-assignment.ts` (Gaussian likelihood, HMM, hysteresis). Phase 1 chỉ thêm module + test; chưa thay hit-test cấp vùng cho đến khi có số liệu pilot.

Căn cứ: CONF-LA dùng confidence + HMM + trì hoãn khi không chắc; Bottos & Balasingam dùng HMM cho line detection; DIST và Carr cho thấy vertical drift là nguồn lỗi chính; Špakov cho thấy mapping realtime 30 Hz cần deferred decision. Không chuyển trực tiếp độ chính xác line-level của EyeLink sang webcam.

### 8.3. Tính năng 1 — “Có thể bạn đang đọc ở đoạn N”

**Mục tiêu:** khi người đọc rời tab/cửa sổ hoặc đi sang màn khác rồi quay lại, nhắc nhẹ đoạn cuối cùng đã được gaze xác nhận để họ đọc tiếp đúng chỗ. Không tự cuộn, không tự phát TTS, không dùng “đoạn gần nhất” khi gaze không chắc.

**Nguồn dữ liệu**

- Ưu tiên `lastConfirmedSegmentId` đã sanitize với nguồn `calibrated`/`validated`. Khi chưa có gaze, dùng đoạn tại vị trí đọc (`reader_position`), rồi đầu tài liệu (`document_start`). Không suy diễn vị trí mắt từ vị trí cuộn.
- Nếu không có đoạn định vị được, hiện gợi ý chung `Bạn vừa quay lại bài đọc`, không tạo ID giả.
- Chốt ID/nguồn khi rời trang; dữ liệu gaze mới không tự đổi hoặc xóa gợi ý đang mở. Đổi tài liệu/người dùng không mang checkpoint cũ sang.

**Khi hiện gợi ý**

- Mỗi lần `visibilitychange` về visible, blur → focus, trở về màn đọc, hoặc khôi phục trang từ lịch sử/reload: hiện ngay.
- Không xét thời gian vắng, viewport, camera/quality hay việc cùng đoạn từng được bỏ qua/chấp nhận.
- Gộp các sự kiện blur/visibility/pagehide/pageshow thuộc cùng một lượt để không nhân đôi gợi ý/counter/log. Không coi StrictMode replay hoặc khởi tạo phiên là một lần quay lại.
- Lưu marker `lexiease:reading:resume-departure` trong sessionStorage chỉ gồm scope/ID/nguồn; không lưu thời gian vắng hay mẫu gaze. Cờ tắt tính năng có chủ đích vẫn được tôn trọng, mặc định bật.
- Đóng bảng công cụ để không che gợi ý. Không tự cuộn hoặc phát TTS; chỉ cuộn khi người dùng chọn tiếp tục.

**Giao diện**

- Component mới `MinimalReadingView/components/ResumeReadingPrompt.tsx` dùng `Button` trong `components/common/`.
- Đặt trên cùng vùng đọc, dưới header, **không đè lên `.reading-body`** và không chặn thao tác đọc.
- Nội dung:
  - Tiêu đề: `Có thể bạn đang đọc ở đoạn N`.
  - Nút chính: `Tiếp tục đọc từ đoạn N` → gọi `scrollToSourceSegment(segmentId, ..., 'restore')`, mở rộng union cause của helper nếu cần; đưa focus về vùng đọc.
  - Nút phụ: `Không phải đoạn này` → ẩn gợi ý, ghi counter `resume_dismissed`; không xóa `lastConfirmedSegmentId` hay lịch sử gaze.
- Không có nút “Nghe từ đây” trong tính năng này. Việc nghe vẫn do người dùng chủ động chọn như luồng hiện có.
- Gợi ý giữ nguyên cho đến khi người dùng chọn tiếp tục/bỏ qua hoặc tương tác đọc/công cụ; không tự hết hạn và không ẩn chỉ vì đoạn đang trong viewport. Lần quay lại tiếp theo vẫn hiện lại.

**Pilot**

- Đếm `resume_shown`, `resume_accepted`, `resume_dismissed`; không lưu tọa độ/thời gian thô.
- Chỉ số chính: tỷ lệ chấp nhận, số lần người đọc phải tự cuộn lại, thời gian từ lúc quay lại đến khi đọc tiếp.
- Gợi ý chỉ là “có thể”, luôn có cách bỏ qua; không suy ra người đọc đã quên hay chưa hiểu.

**Ngoài phạm vi:** nút nghe theo gaze, tự động phát TTS, tự động cuộn, gợi ý “đoạn chưa xem”.

### 8.5. Dọn UI tối giản, bỏ phần demo

- Ẩn khỏi UI thường: badge `Eye tracking`, dòng `Điểm nhìn dự đoán: x=..., y=...`, chấm gaze, các thông số `accuracy/coverage/sample/delegate/calibrationBytes`, lịch sử hiệu chuẩn.
- Chỉ hiện các phần trên khi `import.meta.env.DEV` và query `?eyeDebug=1` (hoặc một cờ debug tương đương). Bản production chỉ giữ công tắc camera, trạng thái trong Hỗ trợ đọc và hiệu chuẩn 17 điểm; không có khung camera nổi hoặc bước kiểm tra vùng đọc.
- Giữ `GazeCursor` cho debug, không render mặc định.
- Không đụng Thư viện/bài mẫu/chip “Thử với” trừ khi người dùng xác nhận muốn bỏ luôn các phần đó; phạm vi “demo” của đợt này là UI kỹ thuật trong trình đọc.

### 8.6. Kiểm thử và nghiệm thu

| Ca | Kết quả cần đạt |
| --- | --- |
| Đổi tab khi đang ở đoạn 2, quay lại sau >= 15 giây | Thanh “Có thể bạn đang đọc ở đoạn 2” hiện; bấm “Tiếp tục đọc từ đoạn 2” cuộn đúng đoạn |
| Quay lại khi đoạn 2 vẫn còn trong viewport | Không hiện gợi ý; không làm gián đoạn đọc |
| Đổi tab rồi quay lại | Giữ `lastConfirmedSegmentId` trong cùng tab; không tự bật camera, không tự cuộn |
| Bấm “Không phải đoạn này” | Gợi ý ẩn, không lặp lại cho cùng đoạn; counter `resume_dismissed` tăng |
| Gaze mất/hiệu chuẩn lại | Không hiện gợi ý mới bằng dữ liệu cũ; gợi ý đang mở tự ẩn |
| Reload/khôi phục | `lastConfirmedSegmentId` và gaze đã sanitize; dữ liệu cũ/không hợp lệ bị bỏ |
| UI production | Không còn badge/chấm/tọa độ/thông số kỹ thuật; chỉ hiện khi debug |

Chạy `npx tsc -b`, `npm run lint`, `npm run test`; thêm unit test cho sanitize `segments`/`lastConfirmedSegmentId`, chọn segment trong region, cộng dồn `observedMs`, cờ tắt/bật, thời gian gián đoạn và gợi ý tiếp tục.

### 8.7. Giới hạn và thứ tự triển khai

- Làm **Phase 0 (cờ và vệ sinh dữ liệu/UI) → Phase 1A (assignment chỉ để debug) → Phase 1B (tổng hợp cấp đoạn) → Phase 2 (gợi ý tiếp tục)**. Không triển khai Tính năng 2; mục 8.4 đã được loại khỏi phạm vi.
- Đây là bản hạ độ phân giải so với nghiên cứu mất dòng: chỉ xử lý mất đoạn, không xử lý mất dòng trong đoạn. Không dùng `observedMs` thấp để khẳng định người học chưa đọc hoặc không hiểu.
- Không gửi gaze/camera/video lên server; không lưu ảnh, tọa độ thô hay timestamp vào storage. Chỉ lưu `segmentId`, `observedMs`, `revisitCount`, cờ chất lượng và counter chấp nhận/bỏ qua.
- Giữ cờ tổng hợp/thử nghiệm assignment mặc định tắt. Gợi ý tiếp tục hoạt động sau khi người dùng chủ động bật camera và hiệu chuẩn 17 điểm; tắt riêng bằng `gazeResume=0` hoặc `VITE_GAZE_RESUME=0`. Không thay đổi bộ chọn câu hỏi.

## 9. Việc code tiếp theo cho agent — Phase 1A

**Mục tiêu:** nối `gaze-geometry.ts` và `gaze-assignment.ts` vào luồng tracking để kiểm tra thuật toán bằng log, **không đổi hành vi người dùng**. Riêng cờ Phase 1A chưa dùng kết quả cho “nghe” hay “tiếp tục”.

**Đọc trước:** `CLAUDE.md`, `docs/frontend.md`, mục 8.2.1, `frontend/src/lib/gaze-geometry.ts`, `frontend/src/lib/gaze-assignment.ts`, `frontend/src/screens/MinimalReadingView/useEyeTracking.ts`.

**Phạm vi code:**

1. Tạo `frontend/src/lib/gaze-fixation.ts`
   - `GazeFixationDetector` dùng I-DT trên mẫu đã lọc.
   - Cấu hình: cửa sổ 160 ms, dispersion tối đa `max(0.5 * lineHeight, 1.5 * sigmaY)`, tối thiểu 2 mẫu và 120 ms.
   - `update(sample): GazeFixation | null` trả fixation khi cụm kết thúc; `flush(timestamp)` trả cụm cuối; `reset()`.
   - Tính `sigmaX/sigmaY` từ độ lệch chuẩn mẫu, tối thiểu `GAZE_PILOT.filterMeasurementNoiseCssPx`.
   - Gap > `GAZE_PILOT.maxGapMs` thì reset.
   - Thêm `gaze-fixation.test.ts`: cụm ổn định tạo fixation; saccade đóng cụm; gap reset; cụm quá ngắn không trả.

2. Sửa `useEyeTracking.ts`
   - Thêm `Runtime.geometries: GazeSegmentGeometry[]`, `fixationDetector`, `assignmentFilter`, `assignmentDecider`, `lastAssignment`.
   - Trong `readLayout`, sau khi có `segments`, tính line box bằng `segmentGeometryFromElement(element, block.id, flowId, main, maxGap)`; dùng `maxGap = Math.max(8, lineHeight / 2)`.
   - Trong nhánh `run.mode === 'tracking'`, chỉ khi có cờ debug `?gazeAssign=1`:
     - đưa `filtered` vào `fixationDetector.update`;
     - khi có fixation, gọi `assignmentFilter.update(fixation, run.geometries)` rồi `assignmentDecider.update(posterior)`;
     - lưu `run.lastAssignment` và log `[EyeTracking] assignment` tối đa 1 lần/giây.
   - Reset cả ba thành phần trong `breakObservation`, khi cuộn, reflow, pause, đổi tab, mất mẫu dài.
   - **Không** gán `activeSegmentId`, không cộng `observedMs`, không thay `hitTestGazeRegions`, không thêm UI, không lưu storage.

3. Test tích hợp tối thiểu
   - Nếu `useEyeTracking.test.tsx` cho phép mock `GazeFixation`/filter, thêm test cờ tắt thì không gọi assignment; cờ bật thì assignment nhận fixation.
   - Không làm hỏng 12 test hiện có của `useEyeTracking`.

**Nghiệm thu:**

- `activeRegionId`/`activeSegmentId` giữ nguyên hành vi cũ khi cờ tắt.
- `?gazeAssign=1` chỉ thêm log/giá trị nội bộ; không đổi giao diện, TTS, phiên đọc.
- Không lưu tọa độ, ảnh, timestamp hoặc kết quả assignment vào storage.
- Chạy trong `frontend/`: `npx tsc -b`, `npm run lint`, `npm run test` — cả ba phải qua.

**Ngoài phạm vi:** thay hit-test cấp vùng, resume (thuộc Phase 2), chỉnh ngưỡng theo dữ liệu thật, hoặc bật cờ mặc định.

**Prompt copy cho agent:**

```text
Trong repo LexiEase, làm Phase 1A theo mục 9 của plan_upgrade.md.

Mục tiêu: nối gaze-geometry.ts và gaze-assignment.ts vào useEyeTracking.ts để kiểm tra bằng log sau cờ ?gazeAssign=1, không đổi hành vi người dùng.

Việc cần làm:
1. Tạo frontend/src/lib/gaze-fixation.ts + test: GazeFixationDetector I-DT, cửa sổ 160 ms, dispersion max(0.5*lineHeight, 1.5*sigmaY), tối thiểu 2 mẫu/120 ms, reset khi gap > GAZE_PILOT.maxGapMs, trả GazeFixation khi cụm kết thúc hoặc flush().
2. Sửa useEyeTracking.ts: thêm geometries từ segmentGeometryFromElement trong readLayout; thêm fixationDetector, assignmentFilter, assignmentDecider, lastAssignment; chỉ chạy khi import.meta.env.DEV và query gazeAssign=1; log tối đa 1 lần/giây; reset khi breakObservation/cuộn/reflow/pause/mất mẫu.
3. Không dùng kết quả assignment cho activeSegmentId, observedMs, hitTestGazeRegions, TTS, resume, review, UI hoặc storage khi chỉ bật cờ Phase 1A.
4. Giữ nguyên hành vi khi cờ tắt. Thêm test tối thiểu cho detector và cờ tắt/bật nếu hook test cho phép.
5. Chạy npx tsc -b, npm run lint, npm run test trong frontend/ và sửa đến khi qua.

Không thay hit-test cấp vùng, không thêm UI, không lưu dữ liệu gaze thô.
```

### Trạng thái triển khai Phase 0–2

- `DEV + ?gazeAssign=1` chỉ bật log assignment; `DEV + ?gazeSegments=1` hoặc `VITE_GAZE_SEGMENTS=1` bật tổng hợp đoạn thực nghiệm, vẫn mặc định tắt. Gợi ý tiếp tục chạy ở URL thường sau camera + 17 điểm, có cờ tắt riêng `gazeResume=0`/`VITE_GAZE_RESUME=0`. `DEV + ?eyeDebug=1` mới hiện UI kỹ thuật.
- Phiên cùng tab chỉ lưu tổng hợp đã sanitize và counter; không lưu tọa độ, ảnh, timestamp hay posterior/fixation. Khôi phục không bật camera. Gaze không tham gia bộ chọn câu hỏi.
- Chưa có kết quả pilot webcam/người đọc thật; các ngưỡng vẫn là tham số thử nghiệm.

### Bàn giao Phase 0–2 — file đã sửa/thêm

Danh sách dưới đây chỉ gồm 26 file được sửa/thêm trong đợt Phase 0–2; giữ nguyên các thay đổi khác đã có sẵn trong working tree.

| File (đường dẫn từ gốc repo) | Nội dung |
| --- | --- |
| `frontend/src/lib/gaze-flags.ts`, `frontend/src/lib/gaze-flags.test.ts` | Cờ opt-in và giới hạn debug theo DEV. |
| `frontend/src/lib/gaze-fixation.ts`, `frontend/src/lib/gaze-fixation.test.ts` | Detector I-DT, flush/reset, khoảng mất mẫu và độ lệch mẫu. |
| `frontend/src/lib/gaze-assignment.ts`, `frontend/src/lib/gaze-assignment.test.ts` | Dwell 600 ms, tối thiểu hai fixation, ngưỡng nhả và cổng hình học giữ nguyên trạng thái HMM. |
| `frontend/src/lib/gaze-geometry.ts`, `frontend/src/lib/gaze-geometry.test.ts` | Cổng quan sát cho chiều cao đoạn, khoảng cách cột và khoảng trống tối đa nửa dòng. |
| `frontend/src/lib/gaze-session.ts`, `frontend/src/lib/gaze-session.test.ts` | Tổng hợp đoạn; sanitize ID, trùng lặp, bộ đếm, ngân sách thời gian, dữ liệu cũ và trường thô. |
| `frontend/src/lib/reading-session.ts` | Lịch sử đoạn xác nhận và ba counter resume, khôi phục đã sanitize. |
| `frontend/src/screens/MinimalReadingView/useEyeTracking.ts`, `frontend/src/screens/MinimalReadingView/useEyeTracking.test.tsx` | Nối hình học/fixation/HMM; log sau cờ; tổng hợp sau cổng chất lượng/vùng; reset khi gián đoạn; giữ hành vi cũ khi cờ tắt. |
| `frontend/src/screens/MinimalReadingView/useReadingSession.ts`, `frontend/src/screens/MinimalReadingView/useReadingSession.test.tsx` | Ghi tổng hợp, quality, lịch sử và counter; chặn callback phiên cũ; test khôi phục và đồng bộ WebCrypto. |
| `frontend/src/screens/MinimalReadingView/useResumeReading.ts`, `frontend/src/screens/MinimalReadingView/useResumeReading.test.tsx` | Điều kiện quay lại sau 15 giây, viewport, ẩn panel/mất chất lượng, chống lặp và timeout. |
| `frontend/src/screens/MinimalReadingView/components/ResumeReadingPrompt.tsx`, `frontend/src/screens/MinimalReadingView/components/ResumeReadingPrompt.test.tsx` | Thanh tiếp tục với Button chung, hai hành động rõ ràng. |
| `frontend/src/screens/MinimalReadingView/components/EyeTrackingPanel.tsx`, `frontend/src/screens/MinimalReadingView/components/EyeTrackingPanel.test.tsx` | Giấu badge/chấm/tọa độ/thông số/lịch sử khỏi UI mặc định; giữ công cụ hiệu chuẩn/kiểm tra và trạng thái chất lượng. |
| `frontend/src/screens/MinimalReadingView/MinimalReadingView.tsx` | Nối lịch sử và prompt ngoài vùng cuộn, không đè chữ; chỉ cuộn khi chấp nhận, cause restore và trả focus; tôn trọng giảm chuyển động. |
| `frontend/src/mocks/gaze.ts` | Fixture tổng hợp dùng cho test. |
| `frontend/e2e/resume-reading.spec.ts` | Khôi phục cùng tab, không bật camera, cờ tắt, vị trí prompt, cuộn/focus và counter ở 360/1366 px, sáng/tối. |
| `frontend/e2e/eye-tracking.spec.ts` | Luồng kỹ thuật hiện có chủ động bật eyeDebug và dùng nhãn trạng thái mới. |
| `plan_upgrade.md` | Bỏ mục 8.4, điều chỉnh thứ tự phase/phạm vi, ghi cờ và bàn giao. |

Không bật gaze trong bộ chọn câu hỏi. Không tự cuộn hoặc phát TTS theo gaze. Thời điểm rời/quay lại và dữ liệu fixation chỉ ở bộ nhớ; storage chỉ nhận tổng hợp đã sanitize. Sau khi mất gaze/hiệu chuẩn lại, không dùng lịch sử cũ để mở gợi ý mới trong phiên camera đó, kể cả sau khi tắt camera.

### Kết quả kiểm tra bản bàn giao

- Trong `frontend/`: `npx tsc -b` — PASS; `npm run lint` — PASS, không warning; `npm run test` — PASS, 52 file, 305 test qua và 2 expected-fail có sẵn.
- Playwright: `e2e/resume-reading.spec.ts` — 4/4 qua; nhóm `camera opt-in|17 clicked` trong `e2e/eye-tracking.spec.ts` — 5/5 qua. Đã xem ảnh 360 px sáng và 1366 px tối; prompt không đè vùng đọc, các nút vừa vùng hiển thị.
- Test hook bổ sung kiểm tra rời màn đọc rồi quay lại sau 15 giây; mốc thời gian chỉ giữ trong bộ nhớ. Gợi ý đã bỏ qua không lặp lại khi quay lại cùng màn/phiên.
- `git diff --check` — PASS. Không còn phần triển khai Tính năng 2 hoặc helper xếp hạng đoạn chưa xem.
- Giới hạn: test camera dùng fixture/camera tổng hợp; chưa nghiệm thu độ đúng trên webcam/người đọc thật. Các cờ vẫn mặc định tắt.

### Điều chỉnh luồng camera sau bàn giao

- Gỡ hoàn toàn khung camera nổi sau hiệu chuẩn, cả khi bật debug.
- Gỡ nút kiểm tra vùng đọc khỏi panel và bỏ modal kiểm tra vùng khỏi giao diện; chỉ hiệu chuẩn 17 điểm có modal.
- Sau 17 điểm: đóng modal, tiếp tục xử lý dự đoán trong bộ nhớ và trở lại bài đọc, không mời làm thêm phép kiểm tra.
- Bật/tắt camera và hiệu chuẩn lại dùng Hỗ trợ đọc. Chấm/tọa độ debug giữ riêng: chấm không có khung điều khiển nổi, tọa độ và công tắc chấm nằm trong panel debug.
- Không tự đặt cờ quality.passed từ hiệu chuẩn, không ghi gaze thô.

### Sửa lỗi gợi ý không hiện sau luồng chỉ có 17 điểm

- Nguyên nhân: luồng sau hiệu chuẩn ở gaze-preview không ghi checkpoint; ghi đoạn và availability vẫn phụ thuộc phép kiểm tra vùng đã bỏ khỏi UI; thanh tiếp tục còn bị khóa sau cờ thử nghiệm.
- Thêm `lib/gaze-resume.ts` + test: cùng fixation/HMM/dwell 600 ms và cổng hình học; chỉ trả ID đủ chắc, không chọn đoạn gần nhất, reset khi mất mẫu/cuộn/reflow/tạm dừng.
- Gợi ý chạy ở URL thường sau khi chủ động bật camera và hiệu chuẩn. Chỉ lưu ID đoạn cùng nguồn `calibrated`, không giả lập quality đạt, không tạo thống kê vùng đã kiểm định và không lưu tọa độ/thời gian thô. Tổng hợp thực nghiệm giữ cờ riêng.
- Điều kiện hiện vẫn là rời tab/cửa sổ >=15 giây, có checkpoint và đoạn đó ngoài viewport; đoạn còn hiện, panel khác mở hoặc gaze chưa chắc thì không hiện. Chỉ chấp nhận mới cuộn; không tự nghe.
- Regression hook/test storage đi từ 17 điểm tới checkpoint, không gọi kiểm tra vùng; E2E `resume-calibration.spec.ts` bắt đầu ở URL thường, không nạp sẵn checkpoint, dùng camera/predictor fixture để kiểm tra luồng.

Kết quả sau sửa lỗi: `npx tsc -b` PASS; `npm run lint` PASS; `npm run test -- --pool=threads` PASS (53 file, 312 test qua, 2 expected-fail có sẵn). Playwright: 2/2 ca từ hiệu chuẩn 17 điểm tới gợi ý, và 5/5 ca hồi quy khôi phục/17 điểm đều qua. Chrome headless không tự ẩn tab nền nên test cung cấp sự kiện visibility; không nạp sẵn checkpoint trong hai ca luồng đầy đủ. Chưa đo độ đúng trên webcam thật.

14 file sửa/thêm cho lần sửa này:
- `frontend/src/lib/gaze-flags.ts`, `frontend/src/lib/gaze-flags.test.ts`.
- `frontend/src/lib/gaze-resume.ts`, `frontend/src/lib/gaze-resume.test.ts`.
- `frontend/src/lib/reading-session.ts`, `frontend/src/lib/gaze-session.test.ts`.
- `frontend/src/screens/MinimalReadingView/useReadingSession.ts`, `frontend/src/screens/MinimalReadingView/useReadingSession.test.tsx`.
- `frontend/src/screens/MinimalReadingView/useEyeTracking.ts`, `frontend/src/screens/MinimalReadingView/useEyeTracking.test.tsx`.
- `frontend/src/screens/MinimalReadingView/MinimalReadingView.tsx`.
- `frontend/e2e/resume-reading.spec.ts`, `frontend/e2e/resume-calibration.spec.ts`.
- `plan_upgrade.md`.

### Nhật ký backend và chính sách mỗi lần quay lại

- `POST /api/v1/reading-events`: không cần đăng nhập/database; trả 204. Schema allowlist sự kiện, eventId/sessionId/documentId/segmentId, nguồn và lý do tắt. Từ chối trường thô và ID chứa ký tự điều khiển.
- Log INFO của Uvicorn: `[ReadingResume] event=... eventId=... session=... document=... segment=... source=... reason=...`.
- Sự kiện: `gaze_checkpoint`, `resume_departed`, `resume_returned`, `resume_shown`, `resume_accepted`, `resume_dismissed`; chỉ `resume_unavailable reason=disabled` khi chủ động tắt cờ.
- API frontend dùng apiRequest + keepalive; lỗi gửi log không chặn đọc và có cảnh báo console. Không ghi nội dung bài, ảnh/video, tọa độ hoặc timestamp client/gaze vào log.
- Gợi ý hỗ trợ cả khi không bật camera và khi chưa có checkpoint, với nguồn vị trí đọc/gợi ý chung được ghi rõ. Không giả quality đạt, không bật TTS hay tự cuộn.

### Bàn giao: mọi lần quay lại + log backend

- Đã bỏ toàn bộ điều kiện thời gian vắng/viewport/quality/panel và chặn lặp cùng đoạn. Khi người dùng bỏ qua hoặc chấp nhận, lần quay lại tiếp theo vẫn hiện; không tự hết hạn.
- Chưa bật camera vẫn có gợi ý từ vị trí đọc hoặc gợi ý chung. Checkpoint gaze vẫn được ưu tiên, giữ nguồn rõ ràng để không giả dữ liệu mắt.
- Rời/quay lại tab, màn đọc trong SPA, browser reload/history đều được xử lý; marker chỉ giữ scope/ID/nguồn. Không nhân đôi do blur + visibility + page lifecycle, không nhầm StrictMode thành một lần quay lại. Focus trên trang đang unload không được xóa marker.
- Đã xác minh trình duyệt POST tới Uvicorn thật ở cổng thử nghiệm 8766 và thấy log `[ReadingResume]` trong stdout; server thử nghiệm được dừng sau kiểm tra. Backend sử dụng thực tế cần nạp bản code mới (tự reload hoặc khởi động lại).
- Kiểm tra cuối: `npx tsc -b` PASS; `npm run lint` PASS, không warning; `npm run test -- --pool=threads` PASS (54 file, 320 test qua, 2 expected-fail có sẵn); pytest `tests/test_reading_events.py` PASS 19 ca; Playwright PASS 9 ca trên desktop/mobile sáng/tối.

20 file sửa/thêm trong lần này:
- `app/api/v1/router.py`, `app/api/v1/endpoints/reading_events.py`.
- `app/schemas/reading_events.py`, `app/services/reading_events_service.py`, `tests/test_reading_events.py`.
- `docs/backend.md`, `plan_upgrade.md`.
- `frontend/src/lib/reading-events.ts`, `frontend/src/lib/reading-events.test.ts`.
- `frontend/src/screens/MinimalReadingView/useResumeReading.ts`, `frontend/src/screens/MinimalReadingView/useResumeReading.test.tsx`.
- `frontend/src/screens/MinimalReadingView/MinimalReadingView.tsx`.
- `frontend/src/screens/MinimalReadingView/useReadingSession.ts`, `frontend/src/screens/MinimalReadingView/useReadingSession.test.tsx`.
- `frontend/src/screens/MinimalReadingView/components/ResumeReadingPrompt.tsx`, `frontend/src/screens/MinimalReadingView/components/ResumeReadingPrompt.test.tsx`.
- `frontend/e2e/eye-tracking.spec.ts`, `frontend/e2e/resume-reading.spec.ts`, `frontend/e2e/resume-calibration.spec.ts`, `frontend/e2e/reader-return-events.spec.ts`.
