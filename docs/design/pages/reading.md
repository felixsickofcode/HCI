# Trang chọn bài `/reading` và trình đọc `/reading/document`

`/reading` là màn Hỗ trợ đọc với tám bài mẫu chia đều A1, A2, B1, B2, có tìm kiếm không dấu và bộ lọc chủ đề. Nút mở khung dán/tải văn bản nằm trước danh sách; thu gọn giữ bản nháp. Nút Đọc tiếp mở tài liệu đang đọc. Trình đọc hiện có nằm ở `/reading/document`. Bài thư viện có phần luyện từng câu bằng micro, câu hỏi đọc hiểu/xem lại câu nguồn và kết quả riêng cuối bài. Dùng token, component common và công cụ đọc hiện có. Chi tiết dữ liệu/STT: [reading-lessons.md](../../modules/reading-lessons.md).

Mỗi bài mẫu có một tiêu đề, 7–12 câu trong 3–4 đoạn. Hiển thị thành đoạn văn liền mạch; mỗi câu vẫn là một mục luyện micro. Nghe mẫu tô đúng câu trong đoạn; xem nguồn của câu hỏi tô đúng câu liên quan. Nội dung đủ dài cho ngưỡng tóm tắt mặc định. Thẻ cùng kiểu, hai cột khi đủ chỗ và một cột trên điện thoại; mỗi thẻ có ảnh màu nước dọc 4:5, band, chủ đề, mô tả một câu, số câu/câu hỏi và nút Mở bài. Tìm trong tên/mô tả/chủ đề/nội dung; kết hợp mọi từ khóa với band và chủ đề. Hiện số kết quả, Bỏ lọc và thông báo khi không tìm thấy bài. Điều kiện nằm trong URL và được giữ khi quay lại từ trình đọc/kết quả.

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
- Luyện đọc câu: sau nhận dạng `not_matched`, tự đối chiếu từng từ và tô hồng bằng `reading-mismatch` / `on-reading-mismatch` trên câu mẫu và transcript. Từ bỏ sót tô ở câu mẫu, từ đọc thêm tô ở transcript; kèm chú thích chung và nhãn trợ năng trên từ. Bỏ qua hoa/thường, dấu câu và chuẩn hóa Unicode, giữ dấu tiếng Việt. Không tô lỗi với `unclear` hoặc transcript không có từ; thu lại/chuyển câu xóa phần đối chiếu cũ. Đây là đối chiếu chữ máy nhận dạng, không phải chấm phát âm.

## 2. Bố cục

| Vùng | Quy định |
| :--- | :--- |
| Khung | `.reader-shell`, cao bằng màn hình, không cuộn trang ngoài; nội dung cuộn trong vùng đọc |
| Thanh điều hướng trái (`ReadingNav`, `src/components/layout/ReadingNav.tsx`) | Dùng chung cho `/reading`, `/vocabulary`, `/phonics`. 288px khi mở, 64px khi thu gọn; trạng thái lưu ở `reader-nav-collapsed` nên chuyển trang giữ nguyên độ rộng (chưa lưu thì màn < 1024px mặc định thu gọn). Nền `surface-container-low`, viền phải `on-surface` 8%. Trên cùng: logo `primary` 36px + chữ "LexiEase" 24px/700 (`tracking-display`), dòng 36px (bằng logo), không có dòng tên mục; logo luôn là link về trang chủ (đầu trang đọc không còn nút "Trang chủ" riêng). Khi thu gọn, chữ "LexiEase" mờ hẳn (0.2s) để không lộ mép chữ ở rail 64px. **Thu gọn/mở rộng** theo kiểu sidebar của shadcn: nút `SidebarTrigger` (icon `left_panel_close` / `left_panel_open`, 44px) đặt ở góc trên trái vùng nội dung của mỗi trang, ngoài thanh bên, cùng một chỗ ở cả 3 trang (cách mép thanh bên 12px, từ 1024px là 20px; cách trên 18px); dải mép phải thanh bên (rê chuột hiện vạch `outline`, bấm để đổi); phím Ctrl+B / ⌘B. 3 mục: cao 48px, `rounded-card`, chữ 15px/500 `on-surface-variant`; mục đang mở nền `surface-container-high`, chữ `on-surface` (không đổi độ đậm). Cuối: tài khoản (avatar 40px, tên 14px/500, "Học viên" `on-surface-variant`) hoặc Đăng nhập (`primary`), Cài đặt mở từ mục "Cài đặt" trong menu tài khoản; khách (chưa có menu tài khoản) có nút bánh răng 44px cạnh Đăng nhập, bị che khi thu gọn. Danh mục bài học chỉ hiện ở `/phonics` (xem [phonics.md](phonics.md)) |
| Vùng đọc | Giữa vùng nội dung, độ rộng khung theo cài đặt 560–960px; tự co theo chỗ trống khi mở sidebar hoặc dùng màn nhỏ |
| Thanh công cụ phải (`ToolRail`) | 76px, 4 nút 52px: **Giao diện** · **Hỗ trợ đọc** · **Tóm tắt** · **Câu hỏi**. Nút đang mở nền `activeBg`, chữ `accent` |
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
| **Giao diện** (`AppearancePanel`, `src/components/reading/`; nút "Đặt lại mặc định" không đụng giọng đọc và "giảm chuyển động") | Ô chọn màu nền dùng chung **ThemeDock** (đổi theme cả web), lưới nút phông, 5 thanh trượt dùng chung `.range-slider` (`ReaderSlider`: nhãn 14px `on-surface-variant`, giá trị `on-surface`) |
| **Hỗ trợ đọc** (`ReadingAssistPanel`) | Thước đọc, phân biệt b/d/p/q, chia đoạn đánh số, khoảng cách từ |
| **Chế độ tập trung** (thước đọc) | Làm mờ phần còn lại (độ mờ 0.5–0.8), để sáng 1–3 dòng; có thể đi theo con trỏ. Dải sáng đặt ở 40% chiều cao vùng đọc, nền `tertiary-fixed` mờ 35% |
| **Đọc to** | Thanh phát âm: phát/dừng, chọn giọng, tốc độ. Giọng, tốc độ và âm lượng là cài đặt chung (Cài đặt → Âm thanh, lưu theo tài khoản), đổi ở đây cũng lưu luôn. Từ đang đọc được highlight. Lỗi giọng đọc hiện bằng chữ trên nền `error-container` |
| **Giải nghĩa từ** (`WordExplanationPopover`) | Bôi chọn từ thì hiện popup: nền `panelBg`, bo `rounded-card`, `var(--shadow-float)`, rộng tối đa 390px, phần nghĩa 17px, dòng 1.65. Nút Nghe / Đánh dấu / Giải nghĩa ở trên, nút Lưu vào Từ khó ở dưới |
| **Tóm tắt** (`SummaryPanel`, `SummaryReadingSection`) | Mỗi ý là một thẻ `rounded-card`, nghe riêng được; thẻ đang đọc có `var(--shadow-hover)`; nút đánh dấu đang bật nền `accent`, chữ `accentFg` |
| **Câu hỏi** (`ReadingReviewPanel`) | Chỉ mời sau khi bấm **Tôi đã đọc xong**. Hỏi **Bạn có muốn trả lời câu hỏi về bài đọc không?**, có **Có, trả lời câu hỏi** và **Để sau**. Đồng ý mới gọi AI; mục tiêu 10 câu, ưu tiên đánh dấu/tra từ hiện có rồi bổ sung từ đoạn khác. Bộ thiếu báo X/10 và chờ chọn Trả lời X câu hoặc Thử bổ sung. Xem nguồn giữ tiến độ, màn nhỏ có **Trở lại câu hỏi** |
| **Mục lục** (`TableOfContents`) | Nút full-width dưới dòng thông tin tài liệu, danh sách đề mục/đoạn |

## 5. Hình khối và tương tác

- Popup tra từ giữ **Đánh dấu** và **Lưu vào Từ khó**. Không có nút Đánh dấu để ôn riêng, không thêm ô ghi chú theo đoạn. Đánh dấu văn bản hiện có là tín hiệu ưu tiên câu hỏi; bỏ đánh dấu chỉ ảnh hưởng bộ được tạo tiếp theo.
- Nút **Tôi đã đọc xong** ở cuối bài và trong mục Câu hỏi. Cuộn hết/TTS đọc hết không tự xác nhận. **Để sau** đóng bảng và không tự mời lại khi cuộn; có thể mở mục Câu hỏi sau đó. Có thể hủy lúc đang sinh và tiếp tục đọc.

- Bo góc theo bậc chung: nút icon và mục danh sách `rounded-control` / `rounded-full`, thẻ và popup `rounded-card`, khối lớn `rounded-panel`. Không dùng `rounded-lg/xl/2xl`.
- Hover: `hoverBg` (`--state-hover`), theme sáng là nền `surface-container`, theme tối là trắng 8%.
- Vùng bấm ≥ 44px (nút nav 44px, nút công cụ 52px).
- Chuyển động: mở/đóng bảng và popup ngắn (≤ 0.2s), tắt khi giảm chuyển động. Không có gì chuyển động liên tục sau chữ đọc.
- Thu gọn/mở rộng thanh trái: đổi độ rộng 0.2s tuyến tính (`ease-linear`, như shadcn), một lần; tắt khi giảm chuyển động (`motion-reduce:transition-none`). Logo, icon mục và avatar neo cố định ở giữa rail 64px, phần còn lại chỉ bị che dần nên không có gì nhảy chỗ.

## 6. Việc còn lại để code sạch hơn

- Nhiều chỗ vẫn tô màu bằng `style={{ color: theme.x }}` (khoảng 260 chỗ). Màu đã đúng hệ token, nhưng nên dần đổi sang class Tailwind (`text-on-surface`, `bg-surface-container-low`…) khi sửa từng component, để code giống các trang khác.

## Sidebar và mở văn bản khác

- Bảng Giao diện và Hỗ trợ đọc cùng rộng 360px. Bảng Giao diện có đệm ngang 12px, sáu phông ba cột trên máy tính, hai cột ở màn nhỏ; tên phông giữ một dòng.
- Hàng sáu màu giữ kiểu dock, có khoảng trống phía trên để hiện chú thích khi hover hoặc focus. Chỉ cuộn dọc trong bảng.
- Icon Đọc văn bản khác sau ba công cụ, có nút tương ứng trên di động; nút cuối bài dùng cùng hộp thoại. Dán văn bản hoặc chọn PDF/DOCX/ảnh; hủy/lỗi giữ tài liệu cũ. Chuyển thành công dừng giọng đọc cũ; Escape đóng và trả focus.


## Kết quả và ôn bài thư viện — phần 3

Khung kết quả cuối bài tách đọc thành tiếng và đọc hiểu, giữ riêng chưa rõ/bỏ qua, không coi bỏ qua là luyện đủ. Nhận xét **Lượt ôn vừa rồi/Ở lượt gần nhất** chỉ nói hoạt động của lượt đang xem; các bộ đếm ghi rõ là tổng hợp qua nhiều lượt. Trạng thái mới nhất chưa rõ không đồng thời được đếm vào nhóm nhận dạng khớp; bằng chứng hợp lệ trước đó vẫn giữ cho tiến độ.

Nội dung chưa làm dẫn bằng **Tiếp tục phần còn lại**. Phần ôn chỉ chứa lý do hiện tại và lựa chọn chủ động; kết quả mới đúng/khớp kết thúc nhu cầu cũ. Người học chọn câu/câu hỏi muốn ôn hoặc **Để sau** đúng bằng chứng trong phiên trình duyệt, có thể hiện lại. Lượt ôn chỉ mở các mục đã chọn, sau đó tổng hợp lại toàn bài. Xem nguồn mở đúng câu, xem nghĩa mở đúng vùng chọn với popover hiện có. Xem nguồn/tra từ/nghe chỉ là công cụ hỗ trợ, không suy ra đọc yếu hay tự giữ yêu cầu ôn vô thời hạn. Từ đã bỏ đánh dấu và chưa từng tra không xuất hiện trong gợi ý. Câu hỏi về độ hữu ích chỉ cảm ơn sau khi lưu thành công; lỗi cho thử lại. API/quy tắc: [learning-summary.md](../../modules/learning-summary.md).
