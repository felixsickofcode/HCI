# Trang chủ (`/`, `src/screens/MinimalHomepage/`)

> Chỉ ghi phần riêng của trang chủ. Màu, chữ, bo góc, bóng, nguyên tắc chuyển động: xem [DESIGN.md](../DESIGN.md). Đường dẫn `src/…` tính từ thư mục `frontend/`.

## 1. Bố cục

Thứ tự từ trên xuống: Header → Hero → Mini trang đọc → Call To Action → Footer (`mt-0`, sát dải CTA).

| Phần | Quy định |
| :--- | :--- |
| Hero | Cao bằng màn hình đầu (`min-h-[calc(100svh-5rem)]`), nội dung căn giữa, khung `max-w-6xl`. Mô tả `max-w-xl`. Ô nhập và hàng định dạng `max-w-3xl` (768px) |
| Mini trang đọc | Thẻ cao cố định **500px** trên màn ≥ 1024px. Lưới 2 cột: cột cài đặt **400px**, cột trang đọc mini chiếm phần còn lại. Dưới 1024px: cài đặt ở trên, trang đọc ở dưới (cao 380px) |
| Call To Action | Dải trải hết chiều ngang, `py-24 lg:py-40` |

## 2. Chữ riêng của trang chủ

| Vai trò | Cỡ | Độ đậm | Dòng |
| :--- | :--- | :--- | :--- |
| H1 Hero | 44 → 88px (`text-[44px]` · `sm:text-6xl` · `lg:text-7xl` · `xl:text-[88px]`) | 700 | 1.3 (`leading-heading`), `tracking-display`, 2 dòng |
| Mô tả Hero | 16 → 18px | 400 | 1.6, một câu, `max-w-xl` |
| H2 mini trang đọc | 36 → 48px | 700 | 1.3 (`leading-heading`), `tracking-display` |
| H2 Call To Action | 30 → 42px (`text-3xl` → `lg:text-[42px]`) | 700 | 1.3 (`leading-heading`), một dòng trên màn ≥ 1024px |

## 3. Hiệu ứng riêng

| Ở đâu | Khi nào | Người dùng thấy gì | Thời lượng |
| :--- | :--- | :--- | :--- |
| Hero | Tải trang | Hai dòng tiêu đề hiện lần lượt (cả dòng, nhích lên 16px, cách nhau 0.12s); sau đó mô tả, ô nhập, chip, hàng định dạng hiện dần (nhích 10px, cách nhau 0.06s) | 0.5s mỗi khối |
| Mini trang đọc | Cuộn tới | Tiêu đề và thẻ hiện dần, nhích lên 12px | 0.5s |
| Call To Action | Cuộn tới | Dải nền mở ra từ một vòng tròn ở giữa, rồi tiêu đề và nút hiện dần | 0.6s + 0.35s |
| Nút gửi ô nhập | Bấm | `ClickSpark`: 8 tia ngắn màu `primary` bắn ra quanh chỗ bấm | 0.4s |

## 4. Từng phần

**Hero**
- Tiêu đề 2 dòng "Trải nghiệm đọc êm dịu, / không rào cản"; cụm "không rào cản" màu `primary`, không gạch hay vệt nền.
- Mô tả: "Dán văn bản hoặc tải tệp lên, LexiEase trình bày lại để bạn đọc dễ hơn và bớt mỏi mắt."
- DropZoneInput rộng 768px.
- Hàng chip **"Thử với"**: Truyện ngắn · Bài báo · Bài học. Bấm là điền văn bản mẫu vào ô; chip đang chọn nền `on-surface`.
- Hàng icon định dạng: Word · PDF · Ảnh · Văn bản dán │ 🔒 Không lưu tệp.
- Không có nhãn trang trí, quầng màu mờ hay đường kẻ dọc.

**Mini trang đọc** (`ReadingPreviewSection`)
- Tiêu đề "Chỉnh trang đọc cho vừa mắt bạn."
- Một thẻ nền `surface-container-lowest`, `rounded-panel`, không viền, cao 500px, chỉ có bóng khi rê chuột.
- Cột trái, cài đặt nằm thẳng trên thẻ, không khung riêng:
  - **Màu nền**: ThemeDock. Đổi theme cả trang và được lưu.
  - **Phông chữ**: đủ 7 phông của trang đọc (Inter, Lexend, Atkinson, Verdana, Arial, Merriweather, OpenDyslexic), mỗi nút bo tròn rộng theo tên, xuống 2 hàng; nút hiện bằng chính phông đó; phông đang chọn nền `on-surface`.
  - **Cỡ chữ** (16–30px), **Khoảng cách dòng** (1.5–2.6), **Khoảng cách chữ** (0–12%): thanh trượt kiểu shadcn.
  - Không có nút Đặt lại. Phông, cỡ chữ và khoảng cách chỉ để xem thử, không lưu.
- Cột phải: trang đọc mini nổi trong thẻ, `rounded-card` đủ 4 góc, `shadow-lift`, nền và chữ theo `THEMES`. Dòng đầu "Văn bản sẽ trông như thế này". Chữ to hơn khung thì cuộn bên trong (vùng cuộn dùng được bằng bàn phím).

**ThemeDock** (`components/common/ThemeDock.tsx`, xem DESIGN.md mục 9.1) dùng ở cột cài đặt:
- 6 mẫu màu tròn 32px trong vùng bấm 44px, cách nhau 8px, không khay bọc, không viền, chỉ một bóng nhẹ phía dưới.
- Rê chuột hoặc Tab tới thì **riêng ô đó** to lên 1.25 lần và nhích lên 6px; tên màu hiện phía trên (nền `inverse-surface`).
- Chấm nhỏ `on-surface` dưới ô đang dùng. Mỗi ô có `aria-label`, `aria-pressed`.

**Call To Action**
- Theo dải "Bắt đầu ngay hôm nay" của Notion: nền `surface-container-low` trải hết chiều ngang.
- Tiêu đề "Hãy để đôi mắt được nghỉ ngơi chiều nay", một dòng trên màn rộng.
- Đúng một nút **Đọc ngay** (bo tròn, nền `primary`, cao 44px) dẫn tới `/reading`.
- Không mô tả, không nút đăng ký.
