# Quy tắc giao diện

Đọc khi làm bất cứ thứ gì người dùng nhìn thấy. Người dùng chính là người dyslexia đọc tiếng Việt, nên dễ đọc quan trọng hơn đẹp.

- Giá trị có ghi **(chờ chốt)** là đề xuất, nhóm chưa chọn xong. Tất cả gom ở [mục 8](#8-giá-trị-chờ-chốt); đổi thì chỉ sửa ở đó.
- Mẫu thiết kế cũ (ảnh và HTML từ Stitch) ở `frontend/design/`, chỉ để tham khảo bố cục. Khi mẫu khác file này, theo file này.
- Code cũ còn nhiều chỗ trái quy tắc. Code mới phải đúng; code cũ chỉ sửa khi đang sửa đúng chỗ đó.

## 1. Chữ

### Font

| Loại chữ | Quy tắc | Trong code hiện tại |
|---|---|---|
| Chữ đọc: đoạn văn, tiêu đề trong bài, nội dung bài học | Font người dùng chọn. Mặc định Lexend **(chờ chốt)**. Tiêu đề trong bài dùng cùng font, chỉ khác cỡ và độ đậm | Trang đọc: `FONT_STACKS[settings.fontFamily]` trong `DisplaySettingsProvider.tsx`. Trang khác: `font-body` |
| Chữ giao diện: nút, nhãn, menu, tiêu đề trang | Public Sans **(chờ chốt)** | `font-label` |
| Serif (Noto Serif, `font-headline`) | Chỉ cho logo. Không dùng cho chữ mới | Code cũ còn 65 chỗ, đổi dần |

- Mọi font phải có đủ dấu tiếng Việt (ă, â, đ, ê, ô, ơ, ư và 5 dấu thanh). OpenDyslexic và Atkinson Hyperlegible đang cài **thiếu** dấu tiếng Việt: chữ thiếu sẽ hiện bằng font khác, lẫn font trong một từ.
- Font mới nạp qua `@fontsource` (subset `vietnamese`, nạp cả weight 400 và 700 để không bị đậm giả), không thêm `@import` Google Fonts.

### Cỡ chữ

| Dùng cho | Class | px |
|---|---|---|
| Nhãn phụ, thời gian, chú thích (nhỏ nhất được phép) | `text-sm` | 14 **(chờ chốt)** |
| Nút, menu, ô nhập, chữ trong giao diện | `text-base` | 16 |
| Đoạn văn mô tả ngoài trang đọc | `text-base` hoặc `text-lg` | 16–18 |
| Tiêu đề thẻ, h3 | `text-xl` | 20 |
| Tiêu đề mục, h2 | `text-2xl` hoặc `text-3xl` | 24–30 |
| Tiêu đề trang, h1 | `text-3xl` hoặc `text-4xl` | 30–36 |

- Cấm `text-xs` và mọi `text-[9px]` tới `text-[13px]`.
- Trang đọc và bài học: người dùng chỉnh 16–32px, mặc định 20px **(chờ chốt)**. Tiêu đề trong bài: h2 ≥ 1.25em, h3 ≥ 1.1em, đậm 600–700.
- Chữ trong bài đọc (kể cả trích dẫn, bảng, danh sách) phải đổi theo thanh trượt cỡ chữ. Không ép cỡ cố định (`text-lg`, `0.82em`).

### Khoảng cách và độ rộng

| Mục | Quy tắc |
|---|---|
| Line-height đoạn văn | ≥ 1.5 (`leading-relaxed` = 1.625 trở lên). Trang đọc mặc định 2.0 **(chờ chốt)** |
| Line-height tiêu đề | ≥ 1.3. `leading-none`, `leading-tight` chỉ cho nhãn đúng một dòng |
| Giãn chữ | ≥ 0. Cấm giá trị âm (`tracking-tight`, `tracking-[-0.02em]`). Trang đọc mặc định 0.05em **(chờ chốt)** |
| Giãn chữ khi người dùng tăng | Bố cục không vỡ khi giãn chữ 0.2em, giãn từ 0.4em, line-height 2.6 |
| Giãn từ | Trang đọc mặc định 0.16em **(chờ chốt)**, người dùng chỉnh 0–0.4em |
| Khoảng cách giữa đoạn | ≥ 1.5em (ví dụ `mb-6` với chữ 16px) |
| Độ rộng dòng trang đọc | 45–75 ký tự, mặc định 65 **(chờ chốt)**. Đo bằng `ch` theo cỡ chữ, không quy ra px cố định |
| Độ rộng đoạn văn ở trang khác | ≤ 70 ký tự: `max-w-prose` (65ch) |

### Kiểu chữ

| Mục | Quy tắc |
|---|---|
| Căn lề | Căn trái. Cấm `text-justify`. Căn giữa chỉ cho tiêu đề hoặc nút ≤ 2 dòng |
| Nghiêng | Cấm `italic`, `<em>`, `<i>` ở mọi chữ, kể cả trích dẫn và câu khẩu hiệu |
| Nhấn mạnh | Đậm (`font-semibold`, `font-bold`) hoặc nền highlight (`bg-tertiary-fixed text-on-tertiary-fixed`) |
| Gạch chân | Chỉ cho link |
| In hoa | Cấm cho câu và đoạn. Nhãn ≤ 3 từ được phép, giãn chữ ≤ 0.08em |
| Độ đậm | ≥ 400. Cấm `font-light`, `font-thin`, `font-extralight` |

## 2. Màu

Chỉ dùng token trong `frontend/tailwind.config.js`. Tỉ lệ tương phản tính trên nền kem `#FAF7F2`.

| Token | Mã | Dùng cho | Tương phản |
|---|---|---|---|
| `on-surface` | #1B1C1D | Chữ chính | 16:1 |
| `on-surface-variant` | #434653 | Chữ phụ, mô tả, nhãn | 8.8:1 |
| `secondary` | #5A5F63 | Icon phụ, chữ phụ | 6.0:1 |
| `primary` | #094CB2 | Link, nút chính, trạng thái đang chọn | 7.3:1 |
| `on-primary` | #FFFFFF | Chữ trên nền `primary` | 7.8:1 |
| `tertiary` | #6D5E00 | Điểm nhấn nhỏ (chấm, ký hiệu) | 6.0:1 |
| `tertiary-fixed` + `on-tertiary-fixed` | #F9E37A + #211B00 | Highlight từ, đoạn | 13.3:1 |
| `error` | #BA1A1A | Lỗi hệ thống. Không dùng trong bài học | 6.0:1 |
| `outline` | #737784 | Viền ô nhập, viền nút, rãnh công tắc, icon trang trí. **Không dùng cho chữ** | 4.2:1 |
| `outline-variant` | #C3C6D5 | Đường kẻ phân cách trang trí. **Không dùng cho viền ô nhập hay công tắc** | 1.6:1 |
| `surface-container-lowest` … `-highest` | #FFFFFF … #E3E2E3 | Nền thẻ, panel, thanh tiến trình | — |

Quy tắc:
- Nền trang: không đặt màu nền riêng cho trang mới; `body` đã có nền kem (`frontend/src/index.css`). Khối cần nền thì dùng `surface-container-*`.
- Không dùng `#FFFFFF` làm nền trang hay nền khối văn bản dài. Thẻ nhỏ, popover được phép.
- Cấm nền hoa văn, chấm bi, ảnh sau chữ (`bg-paper-texture` là code cũ).
- Không dùng màu đen `#000` cho chữ.
- Tương phản: thân bài trang đọc ≥ 7:1; mọi chữ khác, kể cả chữ phụ và placeholder, ≥ 4.5:1; viền ô nhập, rãnh công tắc, vòng focus ≥ 3:1.
- Cấm làm mờ chữ: `text-…/40` tới `/90`, `opacity-…` trên chữ, `placeholder:text-outline/70`. Chữ phụ dùng `on-surface-variant`.
- Không truyền thông tin chỉ bằng màu; kèm chữ hoặc icon.

Trang đọc có 5 theme (`THEMES` trong `frontend/src/context/DisplaySettingsProvider.tsx`). Trong trang đọc, lấy màu từ biến `--reader-*` (class trong `reader-layout.css`, hoặc `bg-[var(--reader-panel-bg)]`). Không thêm prop `theme` mới, không thêm màu mới vào `THEMES` khi chưa báo nhóm. Theme áp dụng cho toàn app **(chờ chốt)**.

## 3. Bố cục

| Mục | Giá trị |
|---|---|
| Khung trang | `max-w-7xl mx-auto`, lề `px-4 sm:px-6 lg:px-12` |
| Khoảng cách giữa các phần lớn | `py-16 lg:py-24` |
| Bo góc | Nút nhỏ, chip: `rounded-lg`. Ô nhập, nút trong panel: `rounded-xl`. Panel: `rounded-2xl`. Thẻ: `rounded-3xl`. Nút chính, ô tìm kiếm: `rounded-full` |
| Bóng | Chỉ dùng token: `shadow-ambient-header`, `shadow-card-subtle`, `shadow-card-hover`, `shadow-drop-zone`, `shadow-manuscript`. Không tự viết `shadow-[…]` |
| Icon | Material Symbols: `<span className="material-symbols-outlined" aria-hidden="true">tên_icon</span>`, cỡ 20–24px |

## 4. Tương tác và trợ năng

- Vùng bấm ≥ 44×44px. Nút nghe trong bài học ≥ 48×48px.
- Vòng focus luôn thấy được: `focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary`. Không `outline-none` nếu không có vòng focus thay thế.
- Nút chỉ có icon phải có `aria-label` bằng tiếng Việt.
- Trạng thái bật/tắt dùng `role="switch"` + `aria-checked`; nút chọn dùng `aria-pressed`.
- Mô tả công dụng hiện thành chữ dưới nhãn. `title` chỉ để bổ sung (không hiện trên điện thoại).
- Menu, popover, hộp thoại: đóng được bằng phím Esc và bấm ra ngoài; trả focus về nút đã mở.
- Báo lỗi bằng câu rõ ràng, nói cách sửa; không chỉ đổi màu viền.
- Chuyển động 150–300ms, thêm `motion-reduce:transition-none` hoặc kiểm tra `prefers-reduced-motion`. Không nhấp nháy, không chữ tự chạy.
- Mọi trang dùng được trên điện thoại rộng 360px và khi phóng to 200%.

## 5. Bài học phonics

- Màu âm vị: phụ âm `#1F5FBF`, nguyên âm `#C2410C`. Lấy từ `SOUND_COLORS` (`frontend/src/types/phonics.ts`), không viết lại mã màu.
- Chọn sai: không màu đỏ, không dấu X, không âm báo lỗi. Làm mờ nhẹ, cho thử lại không giới hạn, gợi ý sau 2 lần sai.
- Không chấm điểm %, không màn hình thua. Lời khen ngắn, ấm áp.
- Mọi bài tập làm được bằng bàn phím (Tab, Enter, Space, phím số).

## 6. Cần gì thì dùng component nào

Tất cả ở `frontend/src/components/`. "Sẽ có" nghĩa là chưa tồn tại: đừng tự tạo trong lúc làm việc khác, báo nhóm để một người làm, tránh có 4 phiên bản.

| Cần | Dùng | Trạng thái |
|---|---|---|
| Nút có chữ | `Button` (`common/Button.tsx`), variant `primary`, `primary-solid`, `secondary`, `ghost`; size `md` hoặc `lg` | Đã có. Size `sm` và `md` trên điện thoại đang dùng chữ 12px, sẽ sửa |
| Nút chỉ có icon | `Button variant="icon"` + `aria-label` | Đã có. Đang 32px, sẽ sửa lên 44px |
| Ô nhập văn bản, tải tệp ở trang chủ | `DropZoneInput` (`common/Input.tsx`) | Đã có |
| Ô nhập thường | `Input` (`common/Input.tsx`) | Đã có. Placeholder đang bị làm mờ, sẽ sửa |
| Thẻ | `Card`, `ReadingCard`, `PillarCard` (`common/Card.tsx`) | Đã có |
| Nhãn, đánh dấu | `TagMarker`, `CategoryBadge`, `HighlightMark` (`common/Badge.tsx`) | Đã có |
| Thông báo trong trang, phản hồi bài học | `FeedbackBanner` | Đã có |
| Toast | `ToastNotice` + `useToastNotice`; toàn app: phát sự kiện `gamification-toast` | Đã có, sẽ gộp thành một kênh |
| Văn bản đọc | `ReadingText` | Đã có |
| Thanh nghe đọc to | `AudioPlayerCapsule` | Đã có |
| Nút nghe trong bài học | `AudioButton` (`phonics/`) | Đã có |
| Khung trang thường | `Header` + `Footer` (`layout/`) | Đã có |
| Khung bài học | `AppSidebar` (`layout/`) | Đã có |
| Công tắc bật/tắt | `Switch` | Sẽ có |
| Nhóm nút chọn một | `SegmentedControl` | Sẽ có |
| Menu, popover | `Menu` + hook `useDismiss` | Sẽ có |
| Avatar chữ viết tắt | `Avatar` | Sẽ có |

## 7. Checklist trước khi commit giao diện

1. Không có mã hex, màu mặc định Tailwind, `style={{ color }}` mới.
2. Không có chữ nhỏ hơn cỡ tối thiểu, không `text-xs`.
3. Không `italic`, `<em>`, `text-justify`, `font-light`, giãn chữ âm.
4. Không chữ bị làm mờ (`text-…/NN`, `opacity`), không `outline` hay `outline-variant` làm màu chữ.
5. Đoạn văn có line-height ≥ 1.5 và độ rộng ≤ 70 ký tự.
6. Nút ≥ 44px, có vòng focus, nút icon có `aria-label`.
7. Dùng component trong bảng mục 6 thay vì tự viết.
8. Đã thử bằng bàn phím và ở màn hình rộng 360px.

Tự kiểm tra các dòng vừa thêm (chạy ở gốc repo, trong Git Bash):

```bash
git diff -U0 origin/main -- frontend/src | grep -nE '^\+.*(#[0-9A-Fa-f]{6}|text-xs|text-\[(9|1[0-3])px\]|italic|<em|text-justify|font-light|tracking-tight|(stone|gray|slate|zinc|neutral|amber)-[0-9]{2,3}|text-[a-z-]+/[0-9]{2})'
```

Không in gì là đạt.

## 8. Giá trị chờ chốt

Nhóm chọn A hoặc B rồi sửa bảng này. Cột "Đang dùng" là giá trị mọi người làm theo cho tới khi chốt.

| # | Vấn đề | A | B | Đang dùng |
|---|---|---|---|---|
| 1 | Font đọc mặc định | Lexend: đủ dấu tiếng Việt, backend đã mặc định | Verdana: font hệ thống, không phải tải; Android/Linux không có | A |
| 2 | Font giao diện | Public Sans; chỉ chữ đọc theo người dùng | Mọi chữ theo font người dùng chọn; font rộng dễ làm vỡ nút | A |
| 3 | Font cho người dùng chọn | Chỉ font đủ dấu tiếng Việt: Lexend, Inter, Verdana, Arial | Giữ cả 7, ghi chú "thiếu dấu" cạnh OpenDyslexic, Atkinson | A |
| 4 | Tên token màu | Giữ tên Material 3 hiện có, chỉ thêm token thiếu | Đổi sang bộ tên ngắn: `bg`, `surface`, `text`, `text-muted`, `border`, `accent` | A |
| 5 | Phạm vi theme | Theme người dùng chọn áp cho toàn app | Chỉ trang đọc và bài học; trang khác nền kem cố định | A |
| 6 | Mặc định trang đọc | 20px, line-height 1.8, giãn chữ 0.02em, 60 ký tự | 20px, line-height 2.0, giãn chữ 0.05em, giãn từ 0.16em, 65 ký tự | B |
| 7 | Cỡ chữ nhỏ nhất | 14px cho mọi chữ | 12px cho nhãn phụ, cấm dưới 12px | A |
| 8 | `CLAUDE.md` và `AGENTS.md` | `CLAUDE.md` chứa quy tắc, `AGENTS.md` trỏ sang | `AGENTS.md` chứa quy tắc, `CLAUDE.md` chỉ có `@AGENTS.md` | A |

Lưu ý: số trong code (`DEFAULTS`, `LIMITS` ở `DisplaySettingsProvider.tsx` và `app/schemas/display_settings.py`) chưa khớp bảng này. Sửa trong bước làm token chung, không sửa lẻ.
