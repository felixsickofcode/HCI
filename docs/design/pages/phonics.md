# Trang Học đa giác quan (`/phonics`, `/phonics/:lessonId`, `src/screens/PhonicsPractice/`)

> Chỉ ghi phần riêng của trang luyện âm. Màu, chữ giao diện, bo góc, bóng, nguyên tắc chuyển động: xem [DESIGN.md](../DESIGN.md). Đường dẫn `src/…` tính từ thư mục `frontend/`.
> Tài liệu này mô tả trang đúng như code hiện tại.

## 1. Mục đích

Dạy âm và chữ tiếng Việt theo cách đa giác quan: **nhìn** (chữ to, nét viết), **nghe** (âm mẫu), **vận động** (viết theo bằng tay, kéo thả), rồi **tự làm**.

Hiện có **28 bài trong 7 chương**, lấy từ `src/data/lessons/allLessons.ts` và `phonicsCurriculum.ts`. Mỗi bài có 5 bước; bước cuối luyện đọc 4–6 từ bằng micro. Khi đăng nhập, app lưu kết quả từng mục của cả 5 bước riêng với XP. Chi tiết API và dữ liệu: [word-reading.md](../../modules/word-reading.md).

## 2. Bố cục

```
┌──────────────┬──────────────────────────────────────────┬──────────┐
│ ReadingNav   │ Đầu bài: tên bài · "Tiến độ: x/5"        │ ToolRail │
│ (dùng chung  │ LessonStepper: 5 ô bước                  │ + Panel  │
│  + danh mục) │ [Thanh phụ của bước: Step1SubNav / câu]  │ Tuỳ chỉnh│
│              │ ── Khu nội dung của bước ──              │ (mở/đóng)│
│              │   (Thanh điều hướng trong khu nội dung:  │          │
│              │    Quay lại ·· (Kiểm tra) Tiếp tục)      │          │
└──────────────┴──────────────────────────────────────────┴──────────┘
```

| Vùng | Quy định |
| :--- | :--- |
| Trang | Không dùng Header/Footer chung; dùng **ReadingNav** bên trái dùng chung với `/reading` và `/vocabulary` (thu gọn được, đồng bộ `reader-nav-collapsed`), chỉ hiện danh mục bài học phonics khi ở `/phonics` và thanh bên đang mở rộng. Nút `SidebarTrigger` đầu trang: ≥ 1024px thì thu gọn/mở rộng, dưới 1024px thì thanh bên ẩn và nút này mở ngăn kéo (đủ 3 trang chính + danh mục): focus vào nút đóng, Tab chạy vòng trong ngăn kéo, đóng bằng `Esc`, nút đóng hoặc bấm ngoài thì trả focus về nút đã mở. Ngăn kéo và nền mờ hiện dần 150ms (`animate-ui-fade`), tắt khi giảm chuyển động |
| Vùng chính | `max-w-6xl`, lề `px-4 sm:px-6 lg:px-8`. Trên màn ≥ 1280px, trang vừa đúng một màn hình (`xl:h-screen`), vùng nội dung chính cuộn dọc bên trong (`xl:overflow-y-auto`) khi phóng to 200% |
| Đầu bài | H1 tên bài + "Tiến độ: x/5 bước" bên phải (`PhonicsLessonHeading`). `FeedbackBanner` nổi giữa thanh đầu trang khi có phản hồi |
| Khu nội dung | Chiếm phần còn lại, mỗi bước một bố cục riêng (mục 4) |
| Thanh điều hướng | Đặt ngay trong khu nội dung (`PhonicsFooterNav`). Ở Bước 1 (`StrokeGuide`) nằm nổi hai góc dưới (`sm:absolute sm:inset-x-0 sm:bottom-0`) để khung chữ chiếm trọn chiều cao; ở các bước khác nằm cuối nội dung (`mt-auto`). Bước 1–4: trái **Quay lại**, phải **Tiếp tục** (bước 3 thêm **Kiểm tra**). Bước 5 dùng nút riêng **Bỏ qua từ này** và **Từ tiếp theo** / **Xem kết quả**. Ẩn thanh chung ở bước 5 và màn hoàn thành |
| Thanh tuỳ chỉnh phải | `PhonicsSettingsSidebar` dùng lại `ToolRail` + `ReadingPanel` của `/reading` (dưới 1024px mở dạng ngăn kéo; dưới 768px mở bằng nút `tune` trên thanh đầu trang). Gồm: **Màu nền** (`ThemeDock`), **Kiểu nét vẽ** (`GlideSelect`: Lexend / Không chân / Đều nét, lưu `lexiease:phonics:stroke-font-style`), **Tốc độ** viết và đọc, **Âm lượng**, **Giọng đọc** (`PhonicsVoicePicker`) và **Đặt lại mặc định** |

### Danh mục bài học (`PhonicsLessonTree`)

- **Ô tìm kiếm:** `Input variant="filled"`, nền `surface-container` (tối: trắng 6%), không viền, bo `rounded-control`; focus nền sáng lên + vòng `primary/50` 2px. Tìm theo tên bài và âm; `Esc` xoá chữ đang tìm; không có kết quả thì hiện "Không có bài nào khớp …" (`role="status"`).
- **Hai mục điều hướng:** Luyện tập tự do và Tiến trình học cùng cao tối thiểu 55px, đệm dọc 4px. Hai mục bo `rounded-card`, cách nhau 8px; ba cột icon 18px, chữ và mũi tên 16px thẳng hàng. Cả hai có tiêu đề 15px/600 và mô tả 14px ("Nghe, ghép âm và dấu" / số vùng đất và bài từ giáo trình), không cắt chữ. Nhóm tự giãn đều hai hàng khi chữ lớn. Mục đang mở dùng nền `surface-container-high` và `aria-current="page"`; mục còn lại dùng `surface-container-lowest`, không viền hoặc bóng; mô tả gắn qua `aria-describedby`.
- **Cây chương → bài, ít chữ:** không đường kẻ dẫn, không icon trang trí. Chương chỉ ghi "Chương N" (Inter 14px/600 `on-surface`, như nhãn nhóm) + mũi tên `expand_more` (xoay −90° khi đóng); tên đầy đủ của chương nằm trong `aria-label` và `title`. Bài ghi số bài (Inter 14px, cột 24px, `on-surface-variant`) + các âm (**Lexend** 15px `on-surface`, cùng phông với chữ trong bài học), ví dụ "1  a, c, o, ô"; tên đầy đủ "Bài 1: a, c, o, ô" nằm trong `aria-label` và `title`. Bài đang mở nền `surface-container-high` (tối: trắng 10%), chữ `on-surface`, không đổi độ đậm, `aria-current="page"`. Mỗi dòng cao 44px, bo `rounded-control`, số bài thẳng hàng với chữ "Chương".
- **Dấu ✓:** icon `check` màu `primary` ở cuối dòng bài đã hoàn thành (nhãn trợ năng thêm "đã học xong"); chương có mọi bài đã xong cũng hiện ✓. Không có thẻ "Bài tiếp theo".
- Mở/đóng chương: danh sách trượt cao dần + hiện dần trong 0.3s (lưới `grid-rows` 0fr → 1fr), mũi tên xoay cùng lúc; tắt khi giảm chuyển động. Chương đang đóng có `inert` nên Tab không vào. Các chương mặc định đóng khi mới mở trang; tìm kiếm tự hiện các bài khớp. Mục **Tiến trình học** đặt trước Chương 1, dưới Luyện tập tự do và ngoài vùng cuộn danh sách chương.
- Thu gọn thanh bên: danh mục giữ độ rộng 272px và mờ dần 0.2s tuyến tính, không xuống dòng trong lúc đổi độ rộng.
- **Bàn phím** (mẫu tree WAI-ARIA, chỉ một mục nhận Tab): ↑/↓ chuyển mục, → mở chương / vào bài đầu, ← đóng chương / về chương, Home/End, Enter/Space mở bài.
- **Tiến trình:** lấy từ kết quả từng mục chuẩn của chương; XP vẫn dùng API thành tựu hiện có. Dấu hoàn thành lấy từ bằng chứng từng mục của tất cả các bài/chương, độc lập XP. Bỏ qua cho kết thúc lượt nhưng giữ phần còn thiếu. Khách giữ dữ liệu riêng trên máy, không tự nhập kết quả/XP vào tài khoản. Chi tiết ở [learning-summary.md](../../modules/learning-summary.md).

## 3. Màu

- Giao diện (khung, thẻ, nút, chữ) dùng token chung, nên đổi theo theme.
- **Màu loại âm** (`SOUND_COLORS` trong `src/types/phonics.ts`) là bộ màu cố định có ý nghĩa: phụ âm luôn xanh, nguyên âm luôn cam, để người học nhớ. Giá trị là biến CSS `--sound-*` trong `src/index.css`, có bộ sáng và bộ tối (theo lớp `dark`):

  | Loại âm | Theme sáng: chữ / nền | Theme tối: chữ / nền | Tương phản chữ |
  | :--- | :--- | :--- | :--- |
  | Phụ âm (`consonant`) | `#1F5FBF` / `#EAF2FD` | `#8CB8FF` / xanh mờ 14% | sáng ≥ 5.3:1 · tối ≥ 6.6:1 |
  | Nguyên âm (`vowel`) | `#C2410C` / `#FFEDE5` | `#FFA07A` / cam mờ 14% | sáng ≥ 4.5:1 · tối ≥ 6.7:1 |

  Quầng sáng (glow) dùng chính màu chữ mờ 25%.
  Chữ phụ âm và nguyên âm luôn đi kèm nhãn chữ ("phụ âm", "nguyên âm"), không chỉ dựa vào màu.
- **Màu nét viết**: 5 sắc xanh khai báo một chỗ là `STROKE_COLORS` trong `src/types/phonics.ts` (Sapphire đậm `#094cb2` là mặc định `DEFAULT_STROKE_COLOR`, Xanh da trời `#0284c7`, Xanh biển sâu `#0f2e5c`, Xanh lam tươi `#3b82f6`, Xanh ngọc bích `#0d9488`). Đây là lựa chọn của người học, không theo theme.
- Phản hồi: đúng dùng `success` (qua `FeedbackBanner type="correct"`, toast `success`); chưa đúng dùng **tông vàng ấm** `tertiary-fixed` (`tryAgain`, toast `encouragement`). **Không dùng màu đỏ** cho câu trả lời sai.
- Gợi ý từ hệ thống âm thanh: `FeedbackBanner type="hint"` (nền `primary-fixed` nhạt).
- Đáp án đúng ở bước 4: viền `primary`, nền `primary-fixed`. Lựa chọn đã thử: viền **nét đứt** `outline`, nền `surface-container`.


## 4. Năm bước của bài học

| Bước | Tên | Người học làm gì | Bố cục và thành phần |
| :--- | :--- | :--- | :--- |
| 1 | **Học đa giác quan** | Xem chữ được viết từng nét, nghe âm, viết theo bằng tay và đọc to | `Step1SubNav`: các âm của bài + mục thanh điệu, đánh dấu ô đã xem. Vùng giữa là **StrokeGuide** (nét vẽ mặc định dày `10`, chỉnh kiểu nét và tốc độ trong `PhonicsSettingsSidebar`). Mục cuối là **ToneCardsDisplay** |
| 2 | **Xem và nghe cách ghép** | Bấm một ví dụ để nghe ghép phụ âm + vần + dấu thành tiếng | **GuidedBlendingGrid**: lưới ví dụ, phần đang đọc được tô theo từng pha ghép |
| 3 | **Nghe và tự ghép** | Nghe âm mẫu rồi bấm hoặc kéo thẻ âm vào ô, chọn/bỏ dấu, bấm **Kiểm tra** | Hàng số bài tập (1–4, bài đã đúng hiện ✓). **ElkoninExercise**: ô Phụ âm + (ô Dấu trên ô Nguyên âm) → ô Kết quả; bên dưới là thẻ âm 80–100px và thẻ dấu 64–72px. Dòng phản hồi có chỗ giữ sẵn (`min-h-[52px]`) để không đẩy thẻ |
| 4 | **Nghe và chọn từ** | Nghe tiếng, chọn cách viết đúng trong 3 lựa chọn | "Câu x / 4", **Nghe lại**, 3 thẻ đáp án và phím 1/2/3. Đúng thì hiện **Câu tiếp theo**; câu cuối là **Sang bước 5** |
| 5 | **Luyện đọc từ** | Đọc một từ, thu bằng micro, xem transcript và phản hồi; có thể nghe mẫu, nghe bản thu, thu lại hoặc bỏ qua | `Step5WordReadingSection`: mỗi màn một từ Lexend lớn, "Từ x / n", **Nghe mẫu**, **Bắt đầu thu** / **Dừng thu**, trình phát bản thu, vùng phản hồi và nút chuyển từ. Micro cần đăng nhập và lượt học sẵn sàng |
| — | **Hoàn thành** | Xem lời xác nhận sau bước 5, sang bài tiếp theo hoặc học lại | `PhonicsLessonComplete`: thẻ ngắn xác nhận "Bạn đã học xong Bài N" (khi đủ mọi mục) hoặc "Bạn đã đi hết Bài N" (khi còn mục bỏ qua), nút chính **Học bài tiếp theo** (bài cuối là **Xem thành tựu**) và nút phụ **Học lại bài này** |

Quy tắc chung của các bước:
- Khi đang học có thể bấm các bước 1–5 (`LessonStepper`); khi đã hoàn thành thì ngừng chuyển bước, muốn học lại tạo lượt mới.
- Mỗi bước có đúng một hành động chính ở góc phải dưới.
- **Tiếp tục** bị khóa khi chưa xong yêu cầu của bước (ví dụ bước 3 chưa ghép đúng).

### Bước 5: micro và phản hồi

- Micro chỉ mở khi bấm **Bắt đầu thu**, tự dừng sau tối đa 15 giây. Rời bước, đổi bài hoặc hủy thì dừng track và thu hồi URL bản thu trên máy.
- Khi luyện từng từ, micro có 700 ms chuẩn bị trước khi ghi; hiện hướng dẫn chờ và nút **Hủy thu**. Chỉ đọc khi hiện **Micro đang thu**, chờ một nhịp rồi dừng. Trước khi gửi Whisper, app kiểm tra bản quá ngắn, im lặng/quá nhỏ hoặc vỡ âm, cắt khoảng lặng dư và chỉnh âm lượng. Bản chưa đạt yêu cầu được nghe lại/thu lại, không gửi lên API và không ghi thành kết quả đọc sai. Các ngưỡng là điều kiện đầu vào đơn giản cho bản demo; chi tiết ở [word-reading.md](../../modules/word-reading.md).
- **Nghe mẫu** và bản thu không phát cùng lúc với thu âm; lúc đang thu/nhận dạng thì khóa nghe mẫu. Khách vẫn nghe mẫu và bỏ qua được.
- Phản hồi dùng **Khớp với từ cần đọc** (`correct`), **Chưa khớp với từ cần đọc** (`tryAgain`) hoặc **Máy chưa nghe rõ lần này** (`info`); hiện "Máy nghe được: …" khi có transcript. Mặc định đối chiếu chữ Groq; có thể bật thử Azure đánh giá theo từ mẫu mà vẫn giữ bài đọc một từ và các phản hồi này. Không hiện điểm %; ngưỡng thử nghiệm chưa được hiệu chỉnh bằng giọng thật. Cấu hình ở [word-reading.md](../../modules/word-reading.md).
- Lỗi micro, tệp hoặc dịch vụ hiện riêng với kết quả đọc. Lỗi mạng/dịch vụ tạm thời cho **Gửi lại bản thu** với cùng mã lượt thu; lỗi tệp yêu cầu thu lại. Người học luôn có thể **Bỏ qua từ này**; kết quả nhận dạng đến muộn không ghi đè lựa chọn bỏ qua.
- Có một kết quả nhận dạng bất kỳ thì có thể sang từ tiếp theo; từ cuối hiện **Xem kết quả**. Hoàn thành hoạt động không có nghĩa mọi từ đều đọc khớp.

## 5. Chữ

| Vai trò | Quy định |
| :--- | :--- |
| **Chữ bài học** (âm, tiếng, thẻ, ô ghép) | **Lexend** cố định (`LESSON_FONT_CLASS`), không theo cài đặt phông của trang đọc: đủ dấu tiếng Việt, hình chữ ổn định cho trẻ và người mới học |
| Chữ cái mẫu (`LetterDisplay`) | sm 24 → 30px (ô ≥ 48px) · md 36 → 48px (ô ≥ 72px) · lg 60 → 72px (ô ≥ 96px); đậm 700 |
| Chữ trong ô ghép và thẻ âm | 36–48px, đậm 700; kết quả ghép đúng màu `primary` |
| H1 tên bài | 30 → 36px (`text-3xl sm:text-4xl`), 700, `tracking-display` |
| H2 trong bước | 24px, 600 (màn hoàn thành 30px) |
| Chữ hướng dẫn | 16px (`text-base`), nhãn phụ 14px (tối thiểu) |


## 6. Hình khối, nút và tương tác

- **Hai loại vùng bấm:**
  - **Nút hành động** (Quay lại, Tiếp tục, Kiểm tra, Nghe, Nghe lại, Phát lại, Học lại…) dùng `Button` dùng chung, bo tròn (`rounded-full`), cao 48px (`size="lg"`).
  - **Ô/thẻ học tập** (ô bước, thẻ âm, thẻ dấu, ô ghép, thẻ đáp án) là khối lớn để bấm hoặc kéo, bo `rounded-card` (12px) hoặc `rounded-panel` (16px), không bo tròn hẳn.
- Vùng bấm ≥ 44px. Thẻ âm 100px, thẻ dấu 72px, thẻ đáp án cao 170px để dễ bấm, dễ kéo.
- **Kéo thả luôn có cách bấm thay thế:** bấm thẻ để chọn (vòng `ring-4 ring-primary`), rồi bấm ô để đặt. Bước 4 có phím tắt 1/2/3; bước 1 có Enter để qua âm kế tiếp.
- **Trạng thái được chọn:** `ring-4 ring-primary`. Chưa chọn: `ring-1 ring-outline-variant`.
- **Focus:** viền `primary` 2px, cách 2px (`FOCUS_RING`), trên mọi nút và ô.
- **Chuyển động:** dùng hệ chung `animate-ui-fade` / `animate-ui-enter` (150ms) khi đổi âm, đổi câu, hiện phản hồi; nhấn thu `scale-press` (0.98). Nét viết của StrokeGuide chạy theo tốc độ người học chọn và dừng khi xong; tắt khi giảm chuyển động.
- **Âm thanh:** phát khi người học bấm; bước 4 có phát mẫu tự động khi vào câu. Đổi bước hoặc đổi bài tập thì dừng âm đang phát.


## 7. Văn phong

- Xưng "bạn", câu ngắn, khích lệ nhẹ: "Đúng rồi!", "Chưa khớp lần này", "Cứ bình tĩnh nghe lại âm mẫu rồi thử tiếp nhé."
- Hướng dẫn nói rõ hành động: "Chọn hoặc kéo thẻ âm vào ô tương ứng", "Đọc tiếng và chọn cách viết đúng".
- Không chê, không đếm số lần sai. Lựa chọn đã thử chỉ ghi "Đã thử".
- Khi chọn chưa đúng: không màu đỏ, không dấu X, không âm báo lỗi; lựa chọn đã thử dùng viền nét đứt và nhãn **Đã thử**, cho thử lại.
- Không chấm điểm %, không có màn hình "thua". Lời khen ngắn, ấm áp.
- Không biến lỗi nhận dạng hoặc "máy chưa nghe rõ" thành lời chê về khả năng đọc.

## 8. Component

| Component | Vai trò |
| :--- | :--- |
| `LessonStepper` | Trang truyền 5 ô bước; ô hiện tại nền `primary`, ô trước đó nền `primary-fixed` + ✓ |
| `Step1SubNav` | Chọn âm trong bước 1, đánh dấu đã xem |
| `StrokeGuide` | Chữ lớn + nét viết động (độ dày mặc định `10`, hỗ trợ 3 kiểu chữ đứng: Lexend, Không chân, Đều nét) |
| `PhonicsSettingsSidebar` | Thanh tuỳ chỉnh bên phải (`ToolRail` + `ReadingPanel`): màu nền, kiểu nét vẽ (`GlideSelect`), tốc độ, âm lượng, giọng đọc |
| `PhonicsFooterNav` | Thanh điều hướng Quay lại / Kiểm tra / Tiếp tục đặt trong khu nội dung (overlay ở Bước 1 `StrokeGuide`) |
| `PhonicsLessonComplete` | Màn xác nhận ngắn sau bước 5: sang bài tiếp theo (hoặc Thành tựu) và học lại bài |
| `LessonCompleteModal` | Popup hoàn thành bài học hiển thị số sao (1–3 sao) với hiệu ứng xuất hiện từng sao và gom các nút điều hướng (Bài tiếp / Sang vùng đất mới, Học lại, Tiến trình học, Luyện tự do, Trang chủ) |
| `ChapterTransitionModal` | Clip chuyển vùng đất cuối chương (avatar nhảy từ vùng đất cũ sang vùng đất mới); tự bỏ qua khi bật giảm chuyển động (`reduceMotion` hoặc `prefers-reduced-motion`) |
| `PhonicsProgressView` / `PhonicsWorldMap` | Trang `/phonics/progress` mở từ mục **Tiến trình học** phía trên danh sách chương: 7 tiểu cảnh 3D WebP trong suốt, đường đi chữ S (4 vùng trên, 3 vùng dưới) khi bản đồ rộng từ 52rem; màn nhỏ dùng hành trình dọc. Cùng một danh sách giữ thứ tự Tab Chương 1–7; tên vùng không cắt bớt. Vị trí "Bạn đang ở đây" (chương chưa hoàn thành đầu tiên), vùng đang chọn và chương đã hoàn thành hiển thị độc lập; chữ, thẻ và đường nối đổi theo theme |
| `ToneCardsDisplay` | Thẻ dấu thanh, bấm để nghe |
| `GuidedBlendingGrid` | Ví dụ ghép âm có hướng dẫn |
| `ElkoninExercise` | Bài tập ghép âm (ô Elkonin) |
| `LetterDisplay` | Chữ cái có màu loại âm, 3 cỡ |
| `AudioButton` | Nút nghe / nghe lại, có trạng thái đang phát |
| `Step5WordReadingSection` | Từ lớn, micro, nghe mẫu/bản thu, phản hồi và chuyển từ |
| `useWordRecording` / `useWordReadingPractice` | Vòng đời micro, bản thu, nhận dạng và thử lại; tách lỗi kỹ thuật với kết quả |
| `usePhonicsLearningSession` | Lưu và khôi phục lượt học, kết quả từng mục; khách lưu cục bộ, tài khoản lưu riêng trên server |
| `ReadingNav` (layout) | Thanh điều hướng trái dùng chung với `/reading`, `/vocabulary`; hiện danh mục bài học phonics khi ở `/phonics` |
| `PhonicsLessonTree` (layout) | Danh mục bài dạng cây trong `ReadingNav`: ô tìm kiếm + chương → bài, dấu ✓ cho bài đã xong |

- Khi hoàn thành bước 5, hệ thống tính 1–3 sao (`calculateLessonStars`) dựa trên tỷ lệ trả lời đúng ngay lần đầu ở Bước 3 và Bước 4 (không cho retry để cày điểm), lưu cục bộ và đồng bộ từ `learning_sessions`. Chỉ kích hoạt chuyển vùng đất khi vừa hoàn thành toàn bộ bài trong chương lần đầu hoặc vừa học xong bài cuối của chương.

## 9. Lịch sử dọn code

Đã đưa trang về quy định chung (12/2026): màu loại âm có bộ cho theme tối; H1 đúng chuẩn; bo góc dùng tên token (`rounded-control` / `rounded-card` / `rounded-panel`); xóa các component cũ không dùng (`LearningToolbar`, `MultisensoryOptionCard`, `VisualLetterCard`, `AudioWaveformPlayer`, `ListenAndChoose`, `KeywordCard`, `SoundBoxes`, `StrokeCustomizerModal`, và bộ `ChapterResults*` / `PhonicsSelectedReview` thay bằng `PhonicsLessonComplete`); màu nét mặc định chỉ khai báo một chỗ; đưa chọn kiểu nét vẽ vào `PhonicsSettingsSidebar` và chuyển `PhonicsFooterNav` vào khu nội dung chính.
