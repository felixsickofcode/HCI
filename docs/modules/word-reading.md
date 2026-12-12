# Luyện đọc từ và dữ liệu từng mục

Trang `/phonics/:lessonId` có 5 bước cho 28 bài trong 7 chương. Bước 5 cho đọc lại từng từ trong 4–6 từ của bài bằng micro và lưu bằng chứng từng mục của cả 5 bước. Mặc định đối chiếu transcript Groq; có thể bật thử đánh giá phát âm Azure cho riêng phần luyện từ. Thư viện bài đọc/đọc hiểu xem [reading-lessons.md](reading-lessons.md). Tiến độ theo bằng chứng, tổng kết chương và ôn đúng mục xem [learning-summary.md](learning-summary.md).

## Luồng và công nghệ

`useWordRecording` dùng `getUserMedia` + `MediaRecorder`, chỉ thu khi người học bấm, tối đa 15 giây. Bản thu có thể nghe lại trên trình duyệt; đổi bài/rời bước/hủy sẽ dừng micro và thu hồi URL. Nghe mẫu và thu âm không chạy cùng lúc. Khách có thể nghe mẫu/bỏ qua, còn gửi ASR phải đăng nhập.

`checkWordReading` chuyển bản thu luyện từ sang WAV PCM16, mono, 16 kHz ngay trong trình duyệt bằng Web Audio trước khi gửi. Bản nghe lại trên máy giữ nguyên bản thu gốc. Chuyển đổi, giải mã hoặc kiểm tra chất lượng đầu vào thất bại yêu cầu thu lại; bỏ qua/rời trang hủy cả bước chuyển đổi trước khi tải lên. Thu và gửi bản đọc câu vẫn dùng luồng cũ.

`POST /phonics/speech-attempts` nhận audio qua FastAPI, lấy từ mục tiêu từ snapshot của lượt học rồi chọn provider trong `WordReadingService`. Chế độ `groq` gọi `GroqAsrProvider` bằng `httpx`; request cố định `language=vi`, `temperature=0`, `response_format=verbose_json`, không gửi đáp án qua prompt/hotwords. Chế độ `azure` gửi bản thu cùng từ mẫu do server lấy, qua `AzurePronunciationProvider`. Backend không nhận từ mẫu hoặc điểm khớp do client tự chấm. Catalog có `kind=reading` luôn đi qua Groq, kể cả khi bật Azure cho luyện từ.

| Cấu hình backend | Mặc định / tác dụng |
| --- | --- |
| `GROQ_API_KEY` | Key Groq hiện có; không đưa xuống frontend |
| `GROQ_ASR_MODEL` | `whisper-large-v3` |
| `GROQ_ASR_TIMEOUT_SECONDS` | `30` giây |
| `ASR_HOURLY_LIMIT` | `120` lần nhận dạng/người dùng/giờ trong bộ nhớ mỗi process; retry gọi provider vẫn dùng lượt, cache thành công không dùng thêm |
| `WORD_READING_PROVIDER` | `groq` mặc định; đặt `azure` để bật đánh giá phát âm thử nghiệm cho từ |
| `AZURE_SPEECH_KEY` | Khóa của tài nguyên Azure Speech, chỉ ở backend |
| `AZURE_SPEECH_REGION` | Region của tài nguyên, ví dụ `southeastasia`; dùng khi không đặt endpoint |
| `AZURE_SPEECH_ENDPOINT` | Tùy chọn: endpoint gốc `https://<tài-nguyên>.cognitiveservices.azure.com`; ưu tiên hơn region |
| `AZURE_SPEECH_TIMEOUT_SECONDS` | `30` giây |
| `AZURE_PRONUNCIATION_MIN_ACCURACY` | `70` trên thang 100, ngưỡng thử nghiệm ở backend, chưa hiệu chỉnh; không hiện điểm % cho người học |

Groq có Free tier, nhưng quota tài khoản đang dùng chưa được xác minh; `ASR_HOURLY_LIMIT` chỉ là giới hạn của app, không phải cam kết quota Groq. Xem [STT](https://console.groq.com/docs/speech-to-text) và [giới hạn tài khoản](https://console.groq.com/docs/rate-limits).

Backend giới hạn tệp 2 MiB; chấp nhận WebM, OGG, WAV và MP4/M4A với kiểm tra header. WAV kiểm tra thời lượng trước ASR; các định dạng khác kiểm tra thêm thời lượng do provider trả về. Azure kiểm tra thêm WAV mono PCM16 16 kHz, tối đa 15 giây và đủ dữ liệu PCM trước khi gọi mạng. Không cần cài thư viện mới; `httpx` và `python-multipart` đã có trong `requirements.txt`.

## Demo luyện từ với Whisper

Hướng dùng cho bài tập lớn là giữ `WORD_READING_PROVIDER=groq`, dùng `whisper-large-v3` với `language=vi`, `temperature=0`; không cần tài nguyên Azure. Từ cần đọc vẫn lấy từ bài học, không đưa đáp án vào prompt.

- Bấm **Bắt đầu thu**: mở micro với yêu cầu một kênh, khử tiếng vọng, giảm nhiễu và tự chỉnh gain nếu trình duyệt hỗ trợ. Chờ 700 ms ở trạng thái **Đang chuẩn bị micro**, rồi mới bắt đầu ghi khi hiện **Micro đang thu**. Hủy, đổi bước hoặc rời trang trong lúc chuẩn bị cũng dừng micro và hủy timer.
- Thu trong phòng yên tĩnh, nói rõ một từ, để bản thu khoảng 1–3 giây; chờ một nhịp rồi bấm **Dừng thu**. Không cần kéo dài âm hoặc đọc thêm cả câu.
- Trước khi gửi, `word-recording-quality.ts` loại DC, kiểm tra trên các khung 20 ms: bản thu phải dài ít nhất 0,8 giây, có ít nhất 120 ms khung năng lượng RMS ≥ 0,008 và không quá 1% mẫu chạm mức 0,995 trong các khung này. Bản quá nhỏ/im lặng, quá ngắn hoặc nghi vỡ âm báo rõ cách thu lại, không gọi API và không ghi thành câu trả lời sai.
- Bản đạt yêu cầu được cắt khoảng lặng dư, giữ/thêm 250 ms ở hai đầu vùng có năng lượng, đủ tối thiểu 1 giây; chỉnh peak về tối đa 0,8 với gain không quá 3 lần. Sau đó mới mã hóa WAV để gửi Whisper. Chỉ vùng vượt ngưỡng năng lượng được phát hiện; đây không phải mô hình VAD hay bộ đo chính xác tiếng ồn nền.

Kiểm tra demo: thu im lặng → hiện gợi ý thu lại và không có request `speech-attempts`; thu một từ rõ → gửi WAV và hiện transcript; cố ý đọc từ khác → quan sát transcript và kết quả so khớp; thử **Thu lại**, **Gửi lại bản thu** sau lỗi mạng và đổi bước để kiểm tra vòng đời. Unit/E2E xác nhận lọc tín hiệu và luồng ứng dụng; nhận dạng từ thật vẫn cần thử micro của người demo, không suy ra từ kiểm thử dùng âm thanh giả.

## Bật thử Azure cho từng từ (tùy chọn)

1. Tạo tài nguyên **Speech** trong [Azure Portal](https://portal.azure.com/), vào **Keys and Endpoint**, lấy một khóa và giá trị **Location/Region** của chính tài nguyên đó. Xem [ngôn ngữ hỗ trợ](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/language-support?tabs=pronunciation-assessment); Azure hiện liệt kê `vi-VN` cho đánh giá phát âm. Dùng hạn mức và chi phí theo tài khoản Azure của nhóm.
2. Thêm vào `.env` ở gốc dự án, không đưa khóa lên frontend, chat hoặc Git:

   ```dotenv
   WORD_READING_PROVIDER=azure
   AZURE_SPEECH_KEY=<khóa-của-tài-nguyên-Speech>
   AZURE_SPEECH_REGION=southeastasia
   AZURE_SPEECH_ENDPOINT=
   AZURE_SPEECH_TIMEOUT_SECONDS=30
   AZURE_PRONUNCIATION_MIN_ACCURACY=70
   ```

   Thay `southeastasia` bằng region thật. Nếu tài nguyên có endpoint riêng, có thể đặt `AZURE_SPEECH_ENDPOINT=https://<tên-tài-nguyên>.cognitiveservices.azure.com` thay cho region. Chỉ nhận HTTPS tới miền tài nguyên Speech; không nhận đường dẫn/query tùy ý.
3. Khởi động lại backend để nạp cấu hình: `.venv/Scripts/python.exe -m uvicorn app.main:app --reload`. Chạy frontend bằng `npm run dev` trong `frontend/` rồi tải lại trang.
4. Đăng nhập, mở bài Học đa giác quan, đến **Luyện đọc từ**, thu đúng một từ như trước. Phản hồi API thành công có `provider=azure`, `model=pronunciation-assessment-vi-VN` (nhãn tích hợp của app, không phải mã phiên bản mô hình Azure). Lượt thu đã xử lý được lấy từ cache; dùng **Thu lại** để tạo lượt mới khi thử đổi provider.
5. Để quay về Groq, đặt `WORD_READING_PROVIDER=groq` rồi khởi động lại backend. Khi chọn Azure mà thiếu/sai khóa hoặc dịch vụ lỗi, app báo lỗi kỹ thuật; không âm thầm chuyển sang Whisper.

Azure dùng REST short audio với `language=vi-VN`, kết quả `detailed`, header `Pronunciation-Assessment` chứa từ mẫu và `EnableMiscue=true`. Xem [hợp đồng REST](https://learn.microsoft.com/en-us/azure/ai-services/speech-service/rest-speech-to-text-short). Không bật đánh giá ngữ điệu hoặc chấm độ trôi chảy cho một từ.

## Đối chiếu và lỗi

Chuẩn hóa NFC, hoa/thường, khoảng trắng và dấu câu ngoài chuỗi; giữ nguyên mọi dấu tiếng Việt, kể cả `đ`. So toàn bộ chuỗi: `cá` khác `ca`, `cà` và `con cá`.

| `outcome` | Ý nghĩa hiển thị |
| --- | --- |
| `matched` | Transcript khớp từ cần đọc |
| `not_matched` | Có transcript đủ điều kiện đối chiếu nhưng chưa khớp |
| `unclear` | Trống, thiếu metadata hoặc bộ lọc chất lượng nhận dạng chưa đạt |

Bộ lọc tạm trả `unclear` khi segment có `no_speech_prob >= 0.6` hoặc `avg_logprob < -1.0`. Đây chưa phải ngưỡng đã hiệu chỉnh cho giọng trẻ hay điểm phát âm. Trước khi dùng với trẻ cần đối chiếu mẫu có người đánh giá, gồm khác dấu, giọng vùng miền, im lặng và tiếng ồn; không công bố độ chính xác khi chưa đo.

Trong chế độ Azure, `matched` còn đòi hỏi transcript và toàn bộ danh sách từ cùng khớp mục tiêu có dấu, confidence ≥ 0.5, đủ metadata, không có lỗi đọc thừa/thiếu/phát âm và điểm accuracy tổng/từng từ đạt ngưỡng cấu hình. Chỉ xét ứng viên đầu tiên, không tìm một ứng viên khớp đáp án trong danh sách. Im lặng, `NoMatch`, confidence thấp hoặc thiếu metadata trả `unclear`; lỗi HTTP/payload là lỗi kỹ thuật. Ngưỡng này chỉ dành cho thử nghiệm, chưa chứng minh khả năng phân biệt dấu thanh bằng giọng thật.

Kiểm chứng trước khi dùng rộng: cùng các từ trong bài, thu nhiều giọng đọc đúng và cố ý sai dấu/sai từ, đọc thừa, im lặng và tiếng ồn. Đối chiếu với người nghe; đo riêng tỷ lệ đọc đúng bị từ chối và đọc sai được chấp nhận. Có hỗ trợ `vi-VN` chưa đủ để khẳng định phù hợp với giọng trẻ/vùng miền. Không dùng kết quả như chẩn đoán khả năng đọc.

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

Audio gốc không lưu trong database hoặc log của app; backend chỉ giữ tạm để gửi provider đã chọn (Groq hoặc Azure). URL bản thu ở trình duyệt chỉ dùng trong phiên hiện tại. Transcript, outcome, provider/model và lỗi kỹ thuật được lưu riêng theo tài khoản; không lưu điểm Azure thành điểm năng lực. API kiểm tra quyền sở hữu lượt học. Khách lưu tiến độ cục bộ, không gọi ASR; không tự đồng bộ transcript của khách lên tài khoản.

Hoàn tất bước 5 dùng lại màn hoàn thành bài hiện có và mới ghi dấu hoàn thành/XP. Nền dữ liệu từng mục đã có để phát triển phần 3 sau; hiện chưa có màn phân tích hoặc báo cáo chương.

## Migration và kiểm tra

Chuỗi migration mới nối tiếp nhau: `b8f31c50d7ea → f12a6c8d904e` (ba bảng kết quả) `→ fa53b9e1c742` (mốc xử lý lại ASR). Có hai revision mới, không phải hai head độc lập. Với database phát triển đã được đối chiếu đúng schema/revision, chạy `python -m alembic upgrade head` trước khi dùng API.

Kiểm tra backend dùng provider giả/HTTP transport giả, không gọi dịch vụ thật: `tests/test_azure_pronunciation.py`, `test_word_reading.py`, `test_word_reading_api.py` và `test_learning_results.py`. Frontend có test WAV/upload và test Chromium `e2e/word-recording-audio.spec.ts` với bản thu Opus thật do trình duyệt tạo. Catalog có kiểm tra lệch nguồn FE. Các test DB phải chạy tuần tự trên database `_test`; fixture có thể tạo lại schema. Đối chiếu giọng thật với người đánh giá là bước kiểm chứng riêng chưa được thay thế bởi unit test.
