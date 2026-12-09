# Module TTS (đọc thành tiếng)

## Vai trò

`POST /api/v1/tts/speech` nhận một đoạn văn và trả audio MP3 (base64) kèm mốc thời gian từng từ, để trang đọc phát bằng thẻ `audio` và tô sáng đúng chữ đang đọc. `GET /api/v1/tts/voices` trả danh sách giọng cho phép.

Nguồn giọng là gói Python `edge-tts` (miễn phí, không cần API key, dùng dịch vụ đọc của Microsoft Edge). Cả hai endpoint đều yêu cầu đăng nhập (`CurrentUser`).

## Luồng

1. `frontend/src/lib/tts.ts` gọi `POST /tts/speech` cho từng đoạn, đổi base64 thành Blob URL và cache tối đa 20 đoạn trong phiên.
2. `alignBoundaries(text, boundaries)` ghép mốc từ của máy chủ với offset ký tự trong đoạn, dò tuần tự nên từ lặp vẫn trỏ đúng lần xuất hiện.
3. `ServerSpeechController` (`frontend/src/lib/server-speech.ts`) phát audio, dùng `currentTime` để phát `onBoundary` giống `SpeechController` cũ.
4. `SpeechProxy` (`frontend/src/lib/speech-proxy.ts`) thử máy chủ trước, lỗi thì tự lùi về Web Speech API của trình duyệt. Trang đọc chỉ dùng `SpeechProxy`, không đổi UI.

## Invariant và bẫy

- `edge_tts.Communicate` mặc định chỉ trả `SentenceBoundary`. Phải truyền `boundary="WordBoundary"`, nếu không `boundaries` rỗng và highlight không chạy. Đã kiểm chứng bằng lời gọi thật: câu 6 từ cho 7 mốc, audio ~15 KB.
- Offset của `edge-tts` tính theo 100 nano giây; chia 10 000 để ra mili giây.
- `edge_tts` được import muộn trong provider: chưa cài gói thì endpoint trả 503 `TtsUnavailableError`, frontend lùi về giọng trình duyệt chứ không vỡ trang.
- Giới hạn `TTS_MAX_CHARS` (mặc định 2 000 ký tự/đoạn) vì audio trả về là base64 trong JSON; đoạn dài hơn nên chia theo đoạn của trang đọc.
- Quota `TTS_HOURLY_LIMIT` mỗi user mỗi giờ chỉ đếm trong một process (giống `ASSIST_HOURLY_LIMIT`), khởi động lại là reset.
- Cache audio trong process theo khoá `voice + rate + text`, giới hạn theo số mục và tổng byte; cache hit không tiêu quota.
- Không lưu audio vào DB hay đĩa. Đổi `rate` là một khoá cache khác, nên chỉ nên dùng các mức tốc độ của `SPEECH_SPEEDS`.
- Giọng chọn trong `AudioPlayerCapsule` vẫn là danh sách của trình duyệt; máy chủ dùng `TTS_DEFAULT_VOICE`. Muốn chọn giọng máy chủ trên UI thì phải thêm trường vào cài đặt hiển thị và migration.

## Kiểm chứng

- Backend: `python -m pytest tests/test_tts.py` (11 test, gồm test endpoint qua `TestClient` với dependency override).
- Frontend: `npx vitest run src/lib/tts.test.ts` (4 test: ghép mốc, bỏ từ không khớp, cache theo nội dung, cache theo tốc độ).
- Chưa có test tự động cho `ServerSpeechController`/`SpeechProxy` vì jsdom không phát audio; cần nghe thử trên trình duyệt thật.
