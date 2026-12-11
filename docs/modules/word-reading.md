# Luyện đọc từ và dữ liệu từng mục

Trang `/phonics/:lessonId` có 5 bước cho 28 bài trong 7 chương. Bước 5 cho đọc 4–6 từ của mỗi bài bằng micro, đối chiếu transcript với từ cần đọc và lưu bằng chứng từng mục của cả 5 bước. Thư viện bài đọc/đọc hiểu xem [reading-lessons.md](reading-lessons.md). Tiến độ theo bằng chứng, tổng kết chương và ôn đúng mục xem [learning-summary.md](learning-summary.md).

## Luồng và công nghệ

`useWordRecording` dùng `getUserMedia` + `MediaRecorder`, chỉ thu khi người học bấm, tối đa 15 giây. Bản thu có thể nghe lại trên trình duyệt; đổi bài/rời bước/hủy sẽ dừng micro và thu hồi URL. Nghe mẫu và thu âm không chạy cùng lúc. Khách có thể nghe mẫu/bỏ qua, còn gửi ASR phải đăng nhập.

`POST /phonics/speech-attempts` nhận audio qua FastAPI, lấy từ mục tiêu từ snapshot của lượt học, gọi `GroqAsrProvider` bằng `httpx`, rồi so khớp trong `WordReadingService`. Request Groq cố định `language=vi`, `temperature=0`, `response_format=verbose_json`; không gửi đáp án qua prompt/hotwords. Backend không nhận điểm khớp do client tự chấm.

| Cấu hình backend | Mặc định / tác dụng |
| --- | --- |
| `GROQ_API_KEY` | Key Groq hiện có; không đưa xuống frontend |
| `GROQ_ASR_MODEL` | `whisper-large-v3` |
| `GROQ_ASR_TIMEOUT_SECONDS` | `30` giây |
| `ASR_HOURLY_LIMIT` | `120` lần nhận dạng/người dùng/giờ trong bộ nhớ mỗi process; retry gọi provider vẫn dùng lượt, cache thành công không dùng thêm |

Groq có Free tier, nhưng quota tài khoản đang dùng chưa được xác minh; `ASR_HOURLY_LIMIT` chỉ là giới hạn của app, không phải cam kết quota Groq. Xem [STT](https://console.groq.com/docs/speech-to-text) và [giới hạn tài khoản](https://console.groq.com/docs/rate-limits).

Backend giới hạn tệp 2 MiB; chấp nhận WebM, OGG, WAV và MP4/M4A với kiểm tra header. WAV kiểm tra thời lượng trước ASR; các định dạng khác kiểm tra thêm thời lượng do provider trả về. Không cần cài thư viện ASR mới; `httpx` và `python-multipart` đã có trong `requirements.txt`.

## Đối chiếu và lỗi

Chuẩn hóa NFC, hoa/thường, khoảng trắng và dấu câu ngoài chuỗi; giữ nguyên mọi dấu tiếng Việt, kể cả `đ`. So toàn bộ chuỗi: `cá` khác `ca`, `cà` và `con cá`.

| `outcome` | Ý nghĩa hiển thị |
| --- | --- |
| `matched` | Transcript khớp từ cần đọc |
| `not_matched` | Có transcript đủ điều kiện đối chiếu nhưng chưa khớp |
| `unclear` | Trống, thiếu metadata hoặc bộ lọc chất lượng nhận dạng chưa đạt |

Bộ lọc tạm trả `unclear` khi segment có `no_speech_prob >= 0.6` hoặc `avg_logprob < -1.0`. Đây chưa phải ngưỡng đã hiệu chỉnh cho giọng trẻ hay điểm phát âm. Trước khi dùng với trẻ cần đối chiếu mẫu có người đánh giá, gồm khác dấu, giọng vùng miền, im lặng và tiếng ồn; không công bố độ chính xác khi chưa đo.

Lỗi HTTP riêng: 401 xác thực; 409 đang xử lý/đã hủy/xung đột; 413 quá lớn; 415 định dạng; 422 dữ liệu hoặc tệp không hợp lệ; 429 giới hạn; 502 kết quả provider hỏng; 503 chưa sẵn sàng; 504 timeout. Lỗi micro nằm phía trình duyệt. Các lỗi kỹ thuật không trở thành `not_matched` và không tăng số lần trả lời của trẻ.

## Catalog

Nguồn học liệu chuẩn là `frontend/src/data/lessons/allLessons.ts` và `phonicsCurriculum.ts`. `scripts/export_phonics_catalog.cjs` xuất `app/data/phonics_word_practice.json`, gồm mục của bước 1–5. Chạy từ gốc:

```powershell
node scripts/export_phonics_catalog.cjs
node scripts/export_phonics_catalog.cjs --check
```

Danh sách bước 5 được chọn trong exporter từ `step2.result`, `step3.word`, `step4.answer` hoặc ví dụ dấu thanh; không lấy distractor/chips. ID theo nội dung như `step1:sound:a`, `step1:tone:sắc`, `step3:cò`, `step5:cá`. `contentVersion` là hash nội dung; mỗi lượt học giữ snapshot để thay đổi catalog không chấm lại kết quả cũ bằng đáp án mới.

## API

Mọi đường dẫn dưới đây có tiền tố `/api/v1`. JSON dùng camelCase.

| Method / đường dẫn | Dữ liệu chính | Xác thực |
| --- | --- | --- |
| `GET /phonics/lessons/{lessonId}/word-practice` | `{lessonId, chapterId, contentVersion, items:[{id,word}], learningItems:[{id,step,index,kind}]}`; `learningItems` ánh xạ bước 1–4 | Công khai |
| `POST /phonics/speech-attempts` | Multipart `lessonId`, `itemId`, `attemptId` UUID, `sessionId` UUID, `audio`; trả `{attemptId,itemId,transcript,outcome,provider,model}` | Bắt buộc |
| `POST /me/learning-sessions` | `{sessionId,lessonId,contentVersion}`; tạo hoặc trả cùng lượt đã có | Bắt buộc |
| `GET /me/learning-sessions?lessonId=…&contentVersion=…` | Lượt đang học gần nhất, hoặc `null` | Bắt buộc |
| `GET /me/learning-sessions/{sessionId}` | Lượt học của chính người dùng | Bắt buộc |
| `POST /me/learning-sessions/{sessionId}/actions` | `{actionId,itemId,actionType,payload}` | Bắt buộc |
| `POST /me/learning-sessions/{sessionId}/complete` | Kết thúc lượt khi các từ đã được xử lý/bỏ qua, không còn nhận dạng chạy; chỉ hoàn thành nếu đủ bằng chứng của toàn phạm vi | Bắt buộc |

Client gửi thao tác `viewed`, `listened`, `answer_submitted`, `skipped`, `review_requested`, `technical_error`, `checkpoint`. Đáp án bước 3 là `{consonant,vowel,tone}`, bước 4 là `{choice}` và được server chấm theo snapshot. Kết quả ASR chỉ được service nội bộ ghi.

## Lưu kết quả, thử lại và riêng tư

| Bảng | Nội dung |
| --- | --- |
| `learning_sessions` | Chủ sở hữu, bài/chương, phiên bản và snapshot catalog, trạng thái, vị trí đang học, mốc thời gian |
| `learning_item_results` | Mỗi mục bước 1–5: mục tiêu, trạng thái, số lần làm/nghe/bỏ qua/lỗi kỹ thuật, yêu cầu luyện lại, kết quả đầu/gần nhất/gần nhất hợp lệ |
| `learning_item_actions` | Thao tác UUID, thứ tự, payload/kết quả và trạng thái; ASR có mốc bắt đầu xử lý riêng cho mỗi lần thử lại |

`unclear` được lưu là lần nhận dạng nhưng không ghi đè kết quả hợp lệ gần nhất. Nghe mẫu tự động và nghe do bấm được đếm riêng. Dữ liệu này độc lập với XP; không suy ra năng lực đọc từ điểm thưởng.

Mỗi `actionId`/`attemptId` chống ghi trùng. ASR đặt chỗ trong DB trước khi gọi provider; request trùng đang chạy trả 409, request đã thành công trả cache. Lỗi 429/502/503/504 hoặc lượt bị gián đoạn có thể gửi lại cùng bản thu, cùng UUID; chỉ kết quả thành công được tính một lần. Lỗi 413/415/422 giữ kết quả lỗi và cần thu lại với UUID mới. Bỏ qua hủy lượt nhận dạng đang chạy; phản hồi đến muộn trả 409 và không ghi đè trạng thái bỏ qua.

Audio gốc không lưu trong database hoặc log của app; backend chỉ giữ tạm để gửi Groq. URL bản thu ở trình duyệt chỉ dùng trong phiên hiện tại. Transcript, outcome, provider/model và lỗi kỹ thuật được lưu riêng theo tài khoản; API kiểm tra quyền sở hữu lượt học. Khách lưu tiến độ cục bộ, không gọi ASR; không tự đồng bộ transcript của khách lên tài khoản.

Hoàn tất bước 5 dùng lại màn hoàn thành bài hiện có và mới ghi dấu hoàn thành/XP. Nền dữ liệu từng mục đã có để phát triển phần 3 sau; hiện chưa có màn phân tích hoặc báo cáo chương.

## Migration và kiểm tra

Chuỗi migration mới nối tiếp nhau: `b8f31c50d7ea → f12a6c8d904e` (ba bảng kết quả) `→ fa53b9e1c742` (mốc xử lý lại ASR). Có hai revision mới, không phải hai head độc lập. Với database phát triển đã được đối chiếu đúng schema/revision, chạy `python -m alembic upgrade head` trước khi dùng API.

Kiểm tra backend dùng provider giả, không gọi Groq thật: `tests/test_word_reading.py`, `test_word_reading_api.py` và `test_learning_results.py`. Catalog có kiểm tra lệch nguồn FE. Các test DB phải chạy tuần tự trên database `_test`; fixture có thể tạo lại schema. Đối chiếu giọng thật với người đánh giá là bước kiểm chứng riêng chưa được thay thế bởi unit test.
