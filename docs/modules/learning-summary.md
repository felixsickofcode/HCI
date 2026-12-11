# Kết quả học và gợi ý ôn — phần 3

## Hoàn thành theo bằng chứng

Tiến độ độc lập với XP. Bấm chuyển bước/checkpoint không tạo đáp án hoặc hoàn thành bài tập.

| Mục | Được tính là đã làm khi |
| --- | --- |
| Bước 1: âm/dấu | Đã xem mục hoặc chủ động nghe |
| Bước 2: ví dụ ghép | Đã chủ động nghe ví dụ; nghe tự động giữ bộ đếm riêng |
| Bước 3–4: ghép/chọn | Có đáp án được chấm, kể cả chưa đúng |
| Bước 5: đọc từ/câu | Có kết quả hợp lệ `matched` hoặc `not_matched` |
| Câu hỏi bài đọc | Có đáp án được chấm, độc lập đúng/sai |

`unclear`, lỗi kỹ thuật và bỏ qua không thay thế nội dung chưa luyện. Kết quả hợp lệ trước đó vẫn được giữ nếu lần sau máy chưa nghe rõ. Đã làm đủ không có nghĩa đã trả lời/đọc đúng hết.

`finishedAt` ghi việc kết thúc lượt. Lượt còn thiếu giữ `status=in_progress`; chỉ lượt đủ phạm vi mới có `completed`. Màn kết quả vẫn xem được sau lượt kết thúc còn thiếu. `progress` trả tổng mục, mục đã làm, phần còn thiếu và mã từng mục.

## Tổng kết và phạm vi ôn

- `GET /api/v1/me/learning-sessions/chapters/{chapterId}`: danh mục chuẩn cả chương, kết quả từng bài/mục và trạng thái toàn chương.
- `GET /api/v1/me/learning-sessions/lessons/{lessonId}`: tổng hợp toàn bài, kể cả sau lượt chỉ ôn vài câu, kèm từ/công cụ đã dùng.
- Lọc theo chủ tài khoản, bài và `contentVersion` hiện tại. Mỗi mục xuất hiện một lần; lượt mới chưa làm không xóa bằng chứng trước. First/latest/valid và số lần thử thực vẫn giữ riêng.
- `POST /me/learning-sessions` nhận thêm `reviewItemIds` tùy chọn; các ID phải duy nhất, thuộc catalog. Lượt ôn chỉ tạo các mục đó, không giả hoàn thành phần ngoài phạm vi.
- Mỗi chương có **Kết quả chương** trong danh mục và trong bài. Kết thúc hoạt động của bài mở tiến độ chương. Chương đủ nội dung có **Sang chương tiếp theo**; cuối chương trình dẫn tới Thành tựu.
- **Ôn lại phần đã chọn** dùng lại âm mẫu chuẩn, ghép âm, chọn đáp án hoặc micro. Mục ôn có khóa lưu trữ theo tài khoản/bài/mục để mở đúng UUID và gửi tiếp hàng đợi khi mất mạng. Lượt đã kết thúc được lưu vào lịch sử trước lượt ôn mới.
- Bài đọc mở đúng câu nguồn và ôn riêng câu/câu hỏi đã chọn; sau đó tổng hợp lại toàn bài. Thu và nghe không chạy cùng lúc.

## Ba quy tắc nhận xét

1. Từ chưa khớp hoặc người học chọn ôn: nghe mẫu/đọc lại. `unclear` chỉ mời thu lại hoặc bỏ qua.
2. Câu hỏi có kết quả hợp lệ gần nhất chưa đúng hoặc người học chủ động chọn ôn: mở đúng câu/đoạn nguồn, có thể trả lời lại. Xem nguồn tự nó chỉ là bằng chứng đã dùng hỗ trợ.
3. Từ đã tra hoặc đang được đánh dấu: mở nghĩa và vùng chọn trong reader. Bỏ chọn từ chưa từng tra sẽ loại khỏi danh sách; dùng lựa chọn gần nhất.

Nghe/giải nghĩa là công cụ đã dùng, không suy ra năng lực yếu. Trẻ tự chọn/bỏ qua gợi ý; kết quả đọc từ và câu hỏi không gộp thành điểm chung. Chi tiết first/latest giữ trong dữ liệu để nhóm đối chiếu.

## Vòng đời gợi ý và nhận xét qua lượt

- `reviewRequested` là ý định hiện tại, không phải dấu đã từng vào màn ôn. Action `review_requested` còn hiệu lực tới khi được bỏ chọn hoặc có kết quả mới đúng/khớp; với bước 1–2 là thực hiện đúng hành động xem/nghe chủ động. Vào màn ôn, nghe mẫu ở bài tập chấm đáp án, bỏ qua, `unclear` hoặc lỗi mạng không giải quyết một kết quả chưa đúng/chưa khớp. `source_reviewed` không tạo ý định ôn.
- Mục chưa làm hoặc bỏ qua mà chưa có bằng chứng hợp lệ thuộc phần còn thiếu, dẫn bằng nút tiếp tục. Các lý do ôn được tính từ kết quả/ý định hiện tại; không tái tạo từ cờ lịch sử sau khi kết quả đã được giải quyết.
- Item read bổ sung `firstValidResult` (loại unclear/lỗi kỹ thuật) và `previousRoundResult` khi tổng hợp nhiều lượt. Lesson/chapter summary có `recentRound`, bỏ qua lượt mới hoàn toàn chưa có hoạt động và lọc đúng chủ tài khoản/phiên bản nội dung. `sourceReviews` giữ đúng mục và thời điểm để chỉ nhận xét việc xem nguồn trước đáp án mới. Không đổi các bảng hoặc cần migration.
- Khách ghi kết quả hợp lệ đầu tiên và thời điểm kết thúc ý định ôn trong snapshot; dùng cùng quy tắc gộp và nhận xét. Khi đọc lịch sử bài đọc cũ, cờ sinh từ việc xem nguồn được loại nếu không có lựa chọn ôn chủ động tương ứng. Snapshot cũ không đủ lịch sử thì chỉ hiện nhận xét có dữ liệu chứng minh, không suy đoán lượt đầu hợp lệ. Phonics hiện lưu một lượt cho mỗi mục ôn, nên phần nhận xét gọi đúng **Phần ôn gần nhất** thay vì coi một mục là toàn bộ lượt chọn nhiều mục.
- Phần **Để sau** là lựa chọn trình bày trong `sessionStorage` (`lexiease:review:deferred:`), theo tài khoản/hoạt động/phiên bản và bằng chứng tạo gợi ý. Có thể hiện lại, không sửa trạng thái hoàn thành và không đồng bộ lựa chọn này xuyên thiết bị. Bằng chứng mới không bị lựa chọn để sau cũ che mất.
- Nhận xét tách lượt hiện tại/gần nhất với tiến độ tích lũy; so cùng mục và phiên bản. Phản hồi đọc thành tiếng nói độ khớp nhận dạng; thay đổi sau hỗ trợ không phải kết luận về khả năng đọc hay hiệu quả dài hạn. Phản hồi hữu ích của khách được lưu trong snapshot; UI chỉ xác nhận sau khi lưu.

## Thao tác hỗ trợ và dữ liệu

Dùng bảng action hiện có với UUID chống ghi trùng: `word_explained`/`word_selected` nhận `word` có trong bài (1–180 ký tự), `word_selected` có `selected`; `passage_listened` không payload; `source_reviewed` có `sourceItemId` tùy chọn được kiểm tra theo catalog; `review_feedback` nhận `helpful` boolean. Tra từ chỉ đếm khi có kết quả. Thao tác hỗ trợ giữ nguyên vị trí bài tập và lưu được sau khi kết thúc lượt. Xem nguồn ngoài phạm vi ôn vẫn đánh dấu đúng mục trong tổng hợp.

Không thêm bảng, migration, AI hoặc lưu raw audio. Tài khoản dùng server; khách dùng local/session storage. Dữ liệu khách không tự gộp thành kết quả hoặc XP tài khoản khi đăng nhập. XP đã có không bị thu hồi, mức thưởng và khóa idempotent giữ nguyên; bài hoàn thành qua nhiều lượt/ôn riêng vẫn nhận sự kiện hoàn thành từ bằng chứng chuẩn của đúng tài khoản.

## Kiểm chứng

Regression: nhảy bước/bỏ qua, tổng hợp nhiều lượt/phiên bản, cập nhật cờ ôn ở tab cũ, bỏ chọn từ, giữ cursor khi tra từ, mất phản hồi tạo/kết thúc lượt, không đếm bỏ qua hai lần, phục hồi hàng đợi scoped review, bảo vệ tài khoản. Browser: 360px, theme sáng/tối, giảm chuyển động, bàn phím, ôn đúng câu/quiz, nhấn tiếp hai lần.

Thử người dùng và đối chiếu STT bằng người đánh giá vẫn là kiểm chứng thực tế theo kế hoạch gốc; kiểm thử tự động không thay thế phần đó.
