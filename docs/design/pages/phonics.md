# Trang Học đa giác quan (`/phonics`, `/phonics/:lessonId`, `src/screens/PhonicsPractice/`)

> Chỉ ghi phần riêng của trang luyện âm. Màu, chữ giao diện, bo góc, bóng, nguyên tắc chuyển động: xem [DESIGN.md](../DESIGN.md). Đường dẫn `src/…` tính từ thư mục `frontend/`.
> Tài liệu này mô tả trang đúng như code hiện tại.

## 1. Mục đích

Dạy âm và chữ tiếng Việt theo cách đa giác quan: **nhìn** (chữ to, nét viết), **nghe** (âm mẫu), **vận động** (viết theo bằng tay, kéo thả), rồi **tự làm**.

Hiện có một bài: **Bài 01 – Âm và chữ** (âm a, c, o, ô; dấu huyền, sắc, hỏi, nặng), khoảng 40 phút. Nội dung lấy từ `src/data/lessons/`. Khi người học đã đăng nhập, mỗi câu trả lời đúng được ghi XP (`recordLearningEvent`).

## 2. Bố cục

```
┌──────────────┬──────────────────────────────────────────────────┐
│ AppSidebar   │ Đầu bài: tên bài · thời lượng · "Tiến độ: x/4"    │
│ (danh sách   │ LessonStepper: 4 ô bước                           │
│  bài học)    │ [Thanh phụ của bước: Step1SubNav / số bài tập]    │
│              │ [FeedbackBanner: gợi ý / đúng / thử lại]          │
│              │ ── Khu nội dung của bước ──                       │
│              │ Thanh điều hướng: Quay lại ·· (Kiểm tra) Tiếp tục │
└──────────────┴──────────────────────────────────────────────────┘
```

| Vùng | Quy định |
| :--- | :--- |
| Trang | Không dùng Header/Footer chung; dùng **AppSidebar** bên trái (thu gọn được). Dưới 1024px sidebar ẩn, mở bằng nút ☰ (`Button variant="icon"`), đóng thì trả focus về nút mở |
| Vùng chính | `max-w-6xl`, lề `px-4 sm:px-6 lg:px-8`. Trên màn ≥ 1280px, trang vừa đúng một màn hình (`xl:h-screen`), không cuộn trang ngoài |
| Đầu bài | H1 tên bài + chip thời lượng (icon `schedule`) + "Tiến độ: x/4 bước" bên phải |
| Khu nội dung | Chiếm phần còn lại, mỗi bước một bố cục riêng (mục 4) |
| Thanh điều hướng | Dưới cùng: trái **Quay lại**, phải **Tiếp tục** (bước 3 thêm **Kiểm tra**). Ẩn ở màn hoàn thành |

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


## 4. Bốn bước của bài học

| Bước | Tên | Người học làm gì | Bố cục và thành phần |
| :--- | :--- | :--- | :--- |
| 1 | **Học đa giác quan** | Xem chữ được viết từng nét, nghe âm, viết theo bằng tay và đọc to | `Step1SubNav`: 4 âm + 1 mục thanh điệu, đánh dấu ô đã xem. Mỗi âm chia 2 cột ≥ 1280px: trái 2/3 là **StrokeGuide** (chữ lớn, nét vẽ động, nút phát âm), phải 1/3 là thẻ hướng dẫn giác quan + thẻ **Tuỳ chỉnh nét**. Mục cuối là **ToneCardsDisplay** (các thẻ dấu thanh, bấm để nghe) |
| 2 | **Xem và nghe cách ghép** | Bấm một ví dụ để nghe ghép phụ âm + vần + dấu thành tiếng | **GuidedBlendingGrid**: lưới ví dụ, phần đang đọc được tô theo từng pha ghép |
| 3 | **Nghe và tự ghép** | Nghe âm mẫu rồi bấm hoặc kéo thẻ âm vào ô, chọn dấu, bấm **Kiểm tra** | Hàng số bài tập (1–4, bài đã đúng hiện ✓). **ElkoninExercise**: ô Phụ âm + (ô Dấu trên ô Nguyên âm) → ô Kết quả; bên dưới là thẻ âm 100px và thẻ dấu 72px. Dòng phản hồi có chỗ giữ sẵn (`min-h-[52px]`) để không đẩy thẻ |
| 4 | **Tự đọc** | Nghe tiếng, chọn cách viết đúng trong 3 lựa chọn (bấm hoặc phím 1/2/3) | "Câu x / 4", nút **Nghe lại**, 3 thẻ đáp án cao 170px (số thứ tự góc trái, chữ `LetterDisplay` cỡ lg). Đúng thì hiện **Câu tiếp theo** / **Kết thúc bài** |
| — | **Hoàn thành** | Xem tóm tắt bài, học lại hoặc về trang chủ | Thẻ `rounded-panel`, icon ăn mừng nền `tertiary-fixed`, H2, danh sách đã học, 2 nút **Học lại** (phụ) · **Về trang chủ** (chính) |

Quy tắc chung của các bước:
- Chỉ bấm được các bước đã tới (`LessonStepper`); bước chưa tới bị khóa.
- Mỗi bước có đúng một hành động chính ở góc phải dưới.
- **Tiếp tục** bị khóa khi chưa xong yêu cầu của bước (ví dụ bước 3 chưa ghép đúng).

## 5. Chữ

| Vai trò | Quy định |
| :--- | :--- |
| **Chữ bài học** (âm, tiếng, thẻ, ô ghép) | **Lexend** cố định (`LESSON_FONT_CLASS`), không theo cài đặt phông của trang đọc: đủ dấu tiếng Việt, hình chữ ổn định cho trẻ và người mới học |
| Chữ cái mẫu (`LetterDisplay`) | sm 24 → 30px (ô ≥ 48px) · md 36 → 48px (ô ≥ 72px) · lg 60 → 72px (ô ≥ 96px); đậm 700 |
| Chữ trong ô ghép và thẻ âm | 36–48px, đậm 700; kết quả ghép đúng màu `primary` |
| H1 tên bài | 36px, 700, `tracking-display` (chuẩn H1 chung, giữ cỡ nhỏ nhất vì màn bài học phải vừa một màn hình) |
| H2 trong bước | 24px, 600 (màn hoàn thành 30px) |
| Chữ hướng dẫn | 16px (`text-base`), nhãn phụ 14px (tối thiểu) |


## 6. Hình khối, nút và tương tác

- **Hai loại vùng bấm:**
  - **Nút hành động** (Quay lại, Tiếp tục, Kiểm tra, Nghe lại, Học lại…) dùng `Button` dùng chung, bo tròn, cao 48px (`size="lg"`).
  - **Ô/thẻ học tập** (ô bước, thẻ âm, thẻ dấu, ô ghép, thẻ đáp án) là khối lớn để bấm hoặc kéo, bo `rounded-card` (12px) hoặc `rounded-panel` (16px), không bo tròn hẳn.
- Vùng bấm ≥ 44px. Thẻ âm 100px, thẻ dấu 72px, thẻ đáp án cao 170px để dễ bấm, dễ kéo.
- **Kéo thả luôn có cách bấm thay thế:** bấm thẻ để chọn (vòng `ring-4 ring-primary`), rồi bấm ô để đặt. Bước 4 có phím tắt 1/2/3; bước 1 có Enter để qua âm kế tiếp.
- **Trạng thái được chọn:** `ring-4 ring-primary`. Chưa chọn: `ring-1 ring-outline-variant`.
- **Focus:** viền `primary` 2px, cách 2px (`FOCUS_RING`), trên mọi nút và ô.
- **Chuyển động:** dùng hệ chung `animate-ui-fade` / `animate-ui-enter` (150ms) khi đổi âm, đổi câu, hiện phản hồi; nhấn thu `scale-press` (0.98). Nét viết của StrokeGuide chạy theo tốc độ người học chọn và dừng khi xong; tắt khi giảm chuyển động.
- **Âm thanh:** chỉ phát khi người học bấm; đổi bước hoặc đổi bài tập thì dừng âm đang phát.


## 7. Văn phong

- Xưng "bạn", câu ngắn, khích lệ nhẹ: "Đúng rồi!", "Chưa khớp lần này", "Cứ bình tĩnh nghe lại âm mẫu rồi thử tiếp nhé."
- Hướng dẫn nói rõ hành động: "Chọn hoặc kéo thẻ âm vào ô tương ứng", "Đọc tiếng và chọn cách viết đúng".
- Không chê, không đếm số lần sai. Lựa chọn đã thử chỉ ghi "Đã thử".
- Khi chọn sai: không màu đỏ, không dấu X, không âm báo lỗi; làm mờ nhẹ lựa chọn đã thử và cho thử lại không giới hạn.
- Không chấm điểm %, không có màn hình "thua". Lời khen ngắn, ấm áp.
- Quy định cho bài mới (bài 01 chưa có): hiện gợi ý sau 2 lần chọn sai liên tiếp.

## 8. Component

| Component | Vai trò |
| :--- | :--- |
| `LessonStepper` | 4 ô bước, ô hiện tại nền `primary`, ô đã xong nền `primary-fixed` + ✓ |
| `Step1SubNav` | Chọn âm trong bước 1, đánh dấu đã xem |
| `StrokeGuide` | Chữ lớn + nét viết động + nút phát âm |
| `StrokeCustomizerModal` | Màu nét (5 sắc xanh), tốc độ, độ dày, kiểu chữ |
| `ToneCardsDisplay` | Thẻ dấu thanh, bấm để nghe |
| `GuidedBlendingGrid` | Ví dụ ghép âm có hướng dẫn |
| `ElkoninExercise` | Bài tập ghép âm (ô Elkonin) |
| `LetterDisplay` | Chữ cái có màu loại âm, 3 cỡ |
| `AudioButton` | Nút nghe / nghe lại, có trạng thái đang phát |
| `AppSidebar` (layout) | Danh sách bài học bên trái |

## 9. Lịch sử dọn code

Đã đưa trang về quy định chung (12/2026): màu loại âm có bộ cho theme tối; H1 đúng chuẩn; bo góc dùng tên token (`rounded-control` / `rounded-card` / `rounded-panel`); xóa 7 component không trang nào dùng (`LearningToolbar`, `MultisensoryOptionCard`, `VisualLetterCard`, `AudioWaveformPlayer`, `ListenAndChoose`, `KeywordCard`, `SoundBoxes`); màu nét mặc định chỉ khai báo một chỗ.
