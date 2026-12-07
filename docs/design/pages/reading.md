# Trang đọc (`/reading`, `src/screens/MinimalReadingView/`)

> Chỉ ghi phần riêng của trang đọc. Màu, chữ giao diện, bo góc, bóng, nguyên tắc chuyển động: xem [DESIGN.md](../DESIGN.md). Đường dẫn `src/…` tính từ thư mục `frontend/`.
> Trang Từ khó (`/vocabulary`) dùng chung khung `.reader-shell`, thanh trượt và bảng Giao diện với trang đọc nên áp cùng các quy định ở đây.

## 1. Màu

- Trang đọc dùng **chung một hệ màu** với cả web, không còn bảng hex riêng.
  - Phần tô bằng `style` lấy theo vai trò từ `THEMES[settings.theme]`; mỗi vai trò trỏ về token (DESIGN.md mục 2.6).
  - Phần tô bằng class dùng token Tailwind như mọi trang.
- `src/screens/MinimalReadingView/reader-layout.css` chỉ dùng token (`rgb(var(--c-…))`, `var(--state-hover)`). Không thêm biến `--reader-*` mới cho màu.
- `buildReaderShellVars()` (`reader-theme.ts`) chỉ đặt nền, màu chữ và phông giao diện cho `.reader-shell`.
- **Ngoại lệ có chủ đích:**
  - Màu phân biệt b/d/p/q (`--reader-mirror-*`): 4 cặp màu riêng giúp phân biệt chữ dễ lẫn. Khai báo trong `reader-layout.css`: bộ sáng mặc định, bộ tối dưới `.dark`.
  - Trang xem tài liệu gốc (`OriginalDocumentView`) giữ nền xám trung tính `#e8e8e8` như trình xem PDF, để trang giấy gốc nổi lên đúng màu.
- Highlight từ đang đọc và từ khó: `tertiary-fixed` / `on-tertiary-fixed`, viền `tertiary`.

## 2. Bố cục

| Vùng | Quy định |
| :--- | :--- |
| Khung | `.reader-shell`, cao bằng màn hình, không cuộn trang ngoài; nội dung cuộn trong vùng đọc |
| Thanh điều hướng trái (`ReadingNav`, `src/components/layout/ReadingNav.tsx`) | Dùng chung cho `/reading`, `/vocabulary`, `/phonics`. 288px khi mở, 64px khi thu gọn; trạng thái lưu ở `reader-nav-collapsed` nên chuyển trang giữ nguyên độ rộng (chưa lưu thì màn < 1024px mặc định thu gọn). Nền `surface-container-low`, viền phải `on-surface` 8%. Trên cùng: logo `primary` 36px + chữ "LexiEase" 24px/700 (`tracking-display`), dòng 36px (bằng logo), không có dòng tên mục; logo luôn là link về trang chủ (đầu trang đọc không còn nút "Trang chủ" riêng). Khi thu gọn, chữ "LexiEase" mờ hẳn (0.2s) để không lộ mép chữ ở rail 64px. **Thu gọn/mở rộng** theo kiểu sidebar của shadcn: nút `SidebarTrigger` (icon `left_panel_close` / `left_panel_open`, 44px) đặt ở góc trên trái vùng nội dung của mỗi trang, ngoài thanh bên, cùng một chỗ ở cả 3 trang (cách mép thanh bên 12px, từ 1024px là 20px; cách trên 18px); dải mép phải thanh bên (rê chuột hiện vạch `outline`, bấm để đổi); phím Ctrl+B / ⌘B. 3 mục: cao 48px, `rounded-card`, chữ 15px/500 `on-surface-variant`; mục đang mở nền `surface-container-high`, chữ `on-surface` (không đổi độ đậm). Cuối: tài khoản (avatar 40px, tên 14px/500, "Học viên" `on-surface-variant`) hoặc Đăng nhập (`primary`), Cài đặt mở từ mục "Cài đặt" trong menu tài khoản; khách (chưa có menu tài khoản) có nút bánh răng 44px cạnh Đăng nhập, bị che khi thu gọn. Danh mục bài học chỉ hiện ở `/phonics` (xem [phonics.md](phonics.md)) |
| Vùng đọc | Giữa màn hình, độ rộng cột theo cài đặt (45–75 ký tự, hiển thị 560–760px) |
| Thanh công cụ phải (`ToolRail`) | 76px, 3 nút 52px: **Giao diện** · **Hỗ trợ đọc** · **Tóm tắt**. Nút đang mở nền `activeBg`, chữ `accent` |
| Bảng công cụ (`ReadingPanel`) | Mở bên phải, nền `panelBg`, viền trái `border`; theme tối thêm `var(--shadow-float)` |
| Thanh tiến độ (`ReadingProgressBar`) | Dải 3px trên cùng: rãnh `surface-container-highest`, phần đã đọc `primary` |
| Thanh phát âm (`AudioPlayerCapsule`) | Nổi phía dưới vùng đọc, viên thuốc, `var(--shadow-float)` |

## 3. Chữ trong vùng đọc

Người dùng tự chỉnh; giá trị mặc định và giới hạn lấy từ `DEFAULTS` / `LIMITS` trong `DisplaySettingsProvider`.

| Cài đặt | Mặc định | Giới hạn |
| :--- | :--- | :--- |
| Phông | Inter | Inter, Lexend, Atkinson Hyperlegible, Verdana, Arial, Merriweather, OpenDyslexic (cả 7 đều đã nạp, xem DESIGN.md mục 3). Thêm phông mới thì phải nạp phông đó trước khi đưa vào danh sách |
| Cỡ chữ | 19px | 16–30px |
| Khoảng cách dòng | 2.1 | 1.5–2.6 |
| Khoảng cách chữ | 0.035em | 0–0.12em |
| Khoảng cách từ | 0.08em | 0–0.4em |
| Độ rộng cột | 75 ký tự (760px) | 45–75 ký tự |

- Chữ giao diện quanh vùng đọc (nav, bảng, nhãn) theo DESIGN.md mục 3: Inter, tối thiểu 14px.
- Không giãn chữ âm, không in nghiêng trong vùng đọc.

## 4. Công cụ hỗ trợ đọc

| Công cụ | Quy định |
| :--- | :--- |
| **Giao diện** (`AppearancePanel`, `src/components/reading/`; nút "Đặt lại mặc định" không đụng giọng đọc và "giảm chuyển động") | Ô chọn màu nền dùng chung **ThemeDock** (đổi theme cả web), lưới nút phông, 5 thanh trượt dùng chung `.range-slider` (`ReaderSlider`: nhãn 14px `on-surface-variant`, giá trị `on-surface`) |
| **Hỗ trợ đọc** (`ReadingAssistPanel`) | Thước đọc, phân biệt b/d/p/q, chia đoạn đánh số, khoảng cách từ |
| **Chế độ tập trung** (thước đọc) | Làm mờ phần còn lại (độ mờ 0.5–0.8), để sáng 1–3 dòng; có thể đi theo con trỏ. Dải sáng đặt ở 40% chiều cao vùng đọc, nền `tertiary-fixed` mờ 35% |
| **Đọc to** | Thanh phát âm: phát/dừng, chọn giọng, tốc độ. Giọng, tốc độ và âm lượng là cài đặt chung (Cài đặt → Âm thanh, lưu theo tài khoản), đổi ở đây cũng lưu luôn. Từ đang đọc được highlight. Lỗi giọng đọc hiện bằng chữ trên nền `error-container` |
| **Giải nghĩa từ** (`WordExplanationPopover`) | Bôi chọn từ thì hiện popup: nền `panelBg`, bo `rounded-card`, `var(--shadow-float)`, rộng tối đa 390px, phần nghĩa 17px, dòng 1.65. Nút Nghe / Đánh dấu / Giải nghĩa ở trên, nút Lưu vào Từ khó ở dưới |
| **Tóm tắt** (`SummaryPanel`, `SummaryReadingSection`) | Mỗi ý là một thẻ `rounded-card`, nghe riêng được; thẻ đang đọc có `var(--shadow-hover)`; nút đánh dấu đang bật nền `accent`, chữ `accentFg` |
| **Mục lục** (`TableOfContents`) | Nút full-width dưới dòng thông tin tài liệu, danh sách đề mục/đoạn |

## 5. Hình khối và tương tác

- Bo góc theo bậc chung: nút icon và mục danh sách `rounded-control` / `rounded-full`, thẻ và popup `rounded-card`, khối lớn `rounded-panel`. Không dùng `rounded-lg/xl/2xl`.
- Hover: `hoverBg` (`--state-hover`), theme sáng là nền `surface-container`, theme tối là trắng 8%.
- Vùng bấm ≥ 44px (nút nav 44px, nút công cụ 52px).
- Chuyển động: mở/đóng bảng và popup ngắn (≤ 0.2s), tắt khi giảm chuyển động. Không có gì chuyển động liên tục sau chữ đọc.
- Thu gọn/mở rộng thanh trái: đổi độ rộng 0.2s tuyến tính (`ease-linear`, như shadcn), một lần; tắt khi giảm chuyển động (`motion-reduce:transition-none`). Logo, icon mục và avatar neo cố định ở giữa rail 64px, phần còn lại chỉ bị che dần nên không có gì nhảy chỗ.

## 6. Việc còn lại để code sạch hơn

- Nhiều chỗ vẫn tô màu bằng `style={{ color: theme.x }}` (khoảng 260 chỗ). Màu đã đúng hệ token, nhưng nên dần đổi sang class Tailwind (`text-on-surface`, `bg-surface-container-low`…) khi sửa từng component, để code giống các trang khác.
- Hai lỗi lint cũ: biến không dùng `_onEnterSummaryView`, `_onExitSummaryView` trong `SummaryPanel.tsx`, và `setState` trong `useEffect` ở `ReadingPanel.tsx`.
