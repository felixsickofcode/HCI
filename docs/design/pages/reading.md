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
| Thanh điều hướng trái (`ReadingNav`) | 288px khi mở, 64px khi thu gọn. Gồm logo, các trang chính, mục lục, tài khoản. Nút icon 44px |
| Vùng đọc | Giữa vùng nội dung, độ rộng khung theo cài đặt 560–960px; tự co theo chỗ trống khi mở sidebar hoặc dùng màn nhỏ |
| Thanh công cụ phải (`ToolRail`) | 76px, 3 nút 52px: **Giao diện** · **Hỗ trợ đọc** · **Tóm tắt**. Nút đang mở nền `activeBg`, chữ `accent` |
| Bảng công cụ (`ReadingPanel`) | Mở bên phải, nền `panelBg`, viền trái `border`; theme tối thêm `var(--shadow-float)` |
| Thanh tiến độ (`ReadingProgressBar`) | Dải 3px trên cùng: rãnh `surface-container-highest`, phần đã đọc `primary` |
| Thanh phát âm (`AudioPlayerCapsule`) | Nổi phía dưới vùng đọc, viên thuốc, `var(--shadow-float)` |

## 3. Chữ trong vùng đọc

Người dùng tự chỉnh; giá trị mặc định và giới hạn lấy từ `DEFAULTS` / `LIMITS` trong `DisplaySettingsProvider`.

| Cài đặt | Mặc định | Giới hạn |
| :--- | :--- | :--- |
| Phông | Inter | Inter, Lexend, Verdana, Arial, Merriweather, OpenDyslexic (cả 6 đều đã nạp, xem DESIGN.md mục 3). Thêm phông mới thì phải nạp phông đó trước khi đưa vào danh sách |
| Cỡ chữ | 19px | 16–30px |
| Khoảng cách dòng | 2.1 | 1.5–2.6 |
| Khoảng cách chữ | 0.035em | 0–0.12em |
| Khoảng cách từ | 0.08em | 0–0.4em |
| Độ rộng cột | 960px | 560–960px, bước 40px |

- Chữ giao diện quanh vùng đọc (nav, bảng, nhãn) theo DESIGN.md mục 3: Inter, tối thiểu 14px.
- Độ rộng vẫn lưu theo thang 45–75 để tương thích cài đặt cũ và API, rồi quy đổi ra pixel; đây không phải số ký tự thực tế trên mỗi dòng.
- Không giãn chữ âm, không in nghiêng trong vùng đọc.

## 4. Công cụ hỗ trợ đọc

| Công cụ | Quy định |
| :--- | :--- |
| **Giao diện** (`AppearancePanel`) | Ô chọn màu nền dùng chung **ThemeDock** (đổi theme cả web), lưới nút phông, 5 thanh trượt dùng chung `.range-slider` (`ReaderSlider`: nhãn 14px `on-surface-variant`, giá trị `on-surface`) |
| **Hỗ trợ đọc** (`ReadingAssistPanel`) | Thước đọc, phân biệt b/d/p/q, chia đoạn đánh số, khoảng cách từ |
| **Chế độ tập trung** (thước đọc) | Làm mờ phần còn lại (độ mờ 0.5–0.8), để sáng 1–3 dòng; có thể đi theo con trỏ. Dải sáng đặt ở 40% chiều cao vùng đọc, nền `tertiary-fixed` mờ 35% |
| **Đọc to** | Thanh phát âm: phát/dừng, chọn giọng, tốc độ. Từ đang đọc được highlight. Lỗi giọng đọc hiện bằng chữ trên nền `error-container` |
| **Giải nghĩa từ** (`WordExplanationPopover`) | Bôi chọn từ thì hiện popup: nền `panelBg`, bo `rounded-card`, `var(--shadow-float)`, rộng tối đa 390px, phần nghĩa 17px, dòng 1.65. Nút Nghe / Đánh dấu / Giải nghĩa ở trên, nút Lưu vào Từ khó ở dưới |
| **Tóm tắt** (`SummaryPanel`, `SummaryReadingSection`) | Mỗi ý là một thẻ `rounded-card`, nghe riêng được; thẻ đang đọc có `var(--shadow-hover)`; nút đánh dấu đang bật nền `accent`, chữ `accentFg` |
| **Mục lục** (`TableOfContents`) | Nút full-width dưới dòng thông tin tài liệu, danh sách đề mục/đoạn |

## 5. Hình khối và tương tác

- Bo góc theo bậc chung: nút icon và mục danh sách `rounded-control` / `rounded-full`, thẻ và popup `rounded-card`, khối lớn `rounded-panel`. Không dùng `rounded-lg/xl/2xl`.
- Hover: `hoverBg` (`--state-hover`), theme sáng là nền `surface-container`, theme tối là trắng 8%.
- Vùng bấm ≥ 44px (nút nav 44px, nút công cụ 52px).
- Chuyển động: mở/đóng bảng và popup ngắn (≤ 0.2s), tắt khi giảm chuyển động. Không có gì chuyển động liên tục sau chữ đọc.

## 6. Việc còn lại để code sạch hơn

- Nhiều chỗ vẫn tô màu bằng `style={{ color: theme.x }}` (khoảng 260 chỗ). Màu đã đúng hệ token, nhưng nên dần đổi sang class Tailwind (`text-on-surface`, `bg-surface-container-low`…) khi sửa từng component, để code giống các trang khác.

## Sidebar và mở văn bản khác

- Bảng Giao diện và Hỗ trợ đọc cùng rộng 360px. Bảng Giao diện có đệm ngang 12px, sáu phông ba cột trên máy tính, hai cột ở màn nhỏ; tên phông giữ một dòng.
- Hàng sáu màu giữ kiểu dock, có khoảng trống phía trên để hiện chú thích khi hover hoặc focus. Chỉ cuộn dọc trong bảng.
- Icon Đọc văn bản khác sau ba công cụ, có nút tương ứng trên di động; nút cuối bài dùng cùng hộp thoại. Dán văn bản hoặc chọn PDF/DOCX/ảnh; hủy/lỗi giữ tài liệu cũ. Chuyển thành công dừng giọng đọc cũ; Escape đóng và trả focus.
