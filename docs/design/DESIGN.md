# LexiEase Design System

> Nguồn đúng là code. Khi tài liệu và code lệch nhau, sửa tài liệu theo code. Đường dẫn `src/…`, `tailwind.config.js` tính từ thư mục `frontend/`:
> `src/theme.css` (màu từng theme) · `tailwind.config.js` (tên token, font, bo góc, bóng) · `src/index.css` (nền, chữ, focus, thanh trượt, view transition) · `src/lib/motion-core.ts` + `src/lib/motion.ts` (chuyển động) · `src/context/DisplaySettingsProvider.tsx` (vai trò màu `THEMES`).
>
> File này là **quy định giao diện chung cho mọi trang** (thay cho `docs/ui.md` cũ). Quy ước viết code: [docs/frontend.md](../frontend.md). Phần riêng của từng trang nằm trong `pages/`: [homepage.md](pages/homepage.md) · [reading.md](pages/reading.md) · [phonics.md](pages/phonics.md) · [achievement.md](pages/achievement.md). File trang chỉ ghi phần khác và phần thêm, không chép lại token.

---

## 1. Overview (Brand & Style)

**LexiEase** là ứng dụng hỗ trợ đọc cho người khó đọc (dyslexia): dán văn bản hoặc tải tệp, app trình bày lại để đọc dễ hơn, có đọc to, giải nghĩa từ khó, tóm tắt và luyện âm.

**Phong cách:** tối giản, nhiều khoảng trống, ít chữ. Lấy cảm hứng từ hai trang, chỉ mượn phong cách, không dùng logo, nội dung hay thương hiệu của họ:
- **linear.app**: một họ chữ Inter, viền mảnh thay cho bóng đậm, nút viên thuốc, hover bằng nền bo tròn, dark mode thật.
- **notion.com**: ô nhập kiểu ô hỏi (ô chữ + thanh icon), dải kêu gọi hành động nền xám rất nhạt, bóng nhiều lớp rất nhẹ.

**Nguyên tắc:**
1. **Đọc trước, đẹp sau.** Chữ đọc ≥ 16px, tương phản ≥ 4.5:1, không in nghiêng để nhấn, không giãn chữ âm cho đoạn văn.
2. **Người dùng chọn nền.** 6 theme; theme của cả trang web đi theo màu nền trang đọc.
3. **Phân lớp rõ ràng, không lạm dụng viền.** Khung trang (Header, Footer, Sidebar, ô nhập) dùng viền mảnh 1px; **Thẻ (`Card`) và thông báo nổi** không viền, dùng bóng nhẹ `shadow-ui-float` (theme tối kèm viền sáng mảnh `--shadow-ring`); **Nút và Chip** phẳng theo Notion (theme tối kèm viền mảnh Linear cho nút phụ).
4. **Ít chữ, nhiều icon có nhãn.** Không câu quảng cáo, không chữ trang trí.
5. **Chuyển động ngắn, chạy một lần, tắt được.**

Thiết kế cũ trên Google Stitch (chỉ để tham khảo lịch sử): [HCI trên Stitch](https://stitch.google.com/projects/6505256836065510605).

---

## 2. Colors

### 2.1 Cách hoạt động

- Có **6 theme**, trùng 6 màu nền của trang đọc: **Trắng** (mặc định), **Kem ấm**, **Bạc hà**, **Xanh êm** (sáng) và **Tối**, **Đen** (tối). Khóa kỹ thuật: `white`, `cream`, `mint`, `blue`, `dark`, `navy`. Đen giữ khóa `navy`; cài đặt phông cũ `atkinson` chuyển sang `inter`.
- Token màu trong `tailwind.config.js` có dạng `rgb(var(--c-<tên>) / <alpha-value>)`, nên dùng được `/opacity` (ví dụ `bg-primary/20`). Giá trị của các token nằm trong `src/theme.css`, sinh bằng script cho đủ 6 theme.
- Màu sinh bằng script `frontend/scripts/theme/gen_theme.py` (dữ liệu Kem ấm ở `cream.json` cạnh script). Không sửa tay `theme.css`.
- Theme gắn bằng `data-theme` trên `<html>`. Theme tối thêm lớp `dark` và `color-scheme: dark`. Khối `:root` (Trắng) phải đứng **đầu** `theme.css`, vì `:root` và `[data-theme]` cùng độ ưu tiên, khối viết sau sẽ thắng.
- Chỉ có **một nguồn** là `settings.theme` của cài đặt đọc (`DisplaySettingsProvider`): đổi ở mini trang đọc, trang đọc hay trang Từ khó đều đổi cả web, lưu localStorage và đồng bộ tài khoản. `index.html` gắn theme đã lưu trước khi React chạy để không nháy màu. Backend chấp nhận cả 6 khóa, mặc định `white`.
- **Một hệ màu duy nhất.** Component chỉ dùng token, không ghi mã hex hay màu mặc định của Tailwind.
  - Dùng class Tailwind (`bg-primary`, `text-on-surface`…) là cách chính.
  - Khi phải tô màu bằng `style` (trang đọc, Từ khó, thanh phát âm), lấy theo **vai trò** từ `THEMES[theme]` trong `DisplaySettingsProvider`. Mỗi vai trò chỉ là tham chiếu tới token, giống nhau ở mọi theme (bảng 2.6).
  - Ngoại lệ duy nhất: `THEMES[key].swatch` là mã hex thật, chỉ để vẽ mẫu màu của theme **khác** trong ô chọn màu (ThemeDock).
  - Màu phân biệt b/d/p/q (hỗ trợ "chữ gương") là bộ màu riêng có chủ đích, khai báo trong `reader-layout.css` (bộ sáng mặc định, bộ tối theo lớp `dark`).

### 2.2 Primary (màu nhấn): mỗi theme một màu

Dùng cho nút chính, link, vòng focus, chữ nhấn, thanh trượt, chấm đánh dấu.

| Token | Trắng | Kem ấm | Bạc hà | Xanh êm | Tối | Đen |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `primary` | `#0070D6` xanh | `#A3471F` đất nung | `#1F6B45` xanh rừng | `#5A3E9E` tím | `#E08463` cam đất | `#828FFF` chàm |
| `primary-container` (hover nút) | `#005BAD` | `#86391A` | `#185737` | `#4A3285` | `#E99A7D` | `#9CA6FF` |
| `on-primary` (chữ trên nút) | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#1A1513` | `#08090A` |
| `primary-fixed` (nền nhạt màu nhấn) | `#E3F0FC` | `#F8E1D3` | `#D4EBDD` | `#E7E0F6` | `#4A2E24` | `#18182F` |
| `primary-fixed-dim` | `#B9D8F5` | `#EFC2A8` | `#A9D3B9` | `#CDBFEE` | `#6B3F30` | `#2A2A55` |
| `on-primary-fixed` | `#002A52` | `#3A1405` | `#0B2E1C` | `#22124A` | `#F7D9CD` | `#D6D9FF` |
| `on-primary-fixed-variant` | `#005BAD` | `#86391A` | `#1A5A3A` | `#4A3285` | `#F0B9A5` | `#B4BAFF` |
| `inverse-primary` | `#9CC8F2` | `#F2B08F` | `#8FD1AC` | `#CDBFEE` | `#B4533A` | `#5E6AD2` |

Cảm hứng: Trắng giống Notion (trắng–đen–xanh) · Kem ấm "giấy vàng" · Tối giống Claude · Đen giống Linear.

### 2.3 Nền, chữ, viền

| Token | Trắng | Kem ấm | Bạc hà | Xanh êm | Tối | Đen | Dùng cho |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `background` / `surface` | `#FFFFFF` | `#FBF6EA` | `#E8F3EB` | `#E6F1FA` | `#262624` | `#08090A` | Nền trang |
| `surface-container-lowest` | `#FFFFFF` | `#FFFCF5` | `#F6FBF7` | `#F5FAFE` | `#30302E` | `#111213` | Thẻ, ô nhập |
| `surface-container-low` | `#F7F7F7` | `#F5EEDD` | `#E2EEE5` | `#DFEBF6` | `#2B2B29` | `#0F1011` | Khối phụ, chip, hover (theme sáng), dải CTA |
| `surface-container` | `#F1F1F1` | `#F0E7D3` | `#DBE9DF` | `#D8E6F3` | `#30302E` | `#141516` | Hover của chip, disabled |
| `surface-container-high` | `#EBEBEB` | `#E9DFC8` | `#D3E4D8` | `#D0E1EF` | `#3A3A37` | `#1C1C1F` | Mục đang chọn trên navbar, rãnh thanh trượt |
| `surface-container-highest` | `#E4E4E4` | `#E2D6BD` | `#CADDCF` | `#C6DAEA` | `#44443F` | `#232326` | Thanh tiến trình |
| `on-surface` | `#191919` | `#2A2118` | `#17211A` | `#14202B` | `#F5F4EF` | `#F7F8F8` | Chữ chính, icon |
| `on-surface-variant` | `#4A4A4A` | `#594C3D` | `#3B4A40` | `#3A4856` | `#C2C0B6` | `#D0D6E0` | Chữ phụ, mô tả, nhãn |
| `outline` | `#666666` | `#6B5E4E` | `#536559` | `#536373` | `#A8A69E` | `#8A8F98` | Placeholder, metadata, icon phụ |
| `outline-variant` | `#E6E6E6` | `#E6DCC6` | `#C6D9CB` | `#C3D5E5` | `#3E3E3A` | `#23252A` | Viền 1px của header, ô nhập, divider |
| `inverse-surface` / `inverse-on-surface` | `#191919` / `#FFFFFF` | `#2A2118` / `#FBF6EA` | `#17211A` / `#E8F3EB` | `#14202B` / `#E6F1FA` | `#F5F4EF` / `#262624` | `#F7F8F8` / `#08090A` | Tooltip (tên màu ở ThemeDock), cột trái trang đăng nhập |

Tên cũ vẫn dùng được và trỏ về cùng giá trị: `paper-cream`, `parchment-floor` = `background`; `parchment-sidebar` = `surface-container-low`; `parchment-border` = `outline-variant`; `stone-dark` = `on-surface`; `blue-link` = `primary-container`.

### 2.4 Trạng thái và điểm nhấn phụ

| Token | 4 theme sáng | 2 theme tối | Dùng cho |
| :--- | :--- | :--- | :--- |
| `success` / `success-container` / `on-success-container` | `#1A7432` / `#E2F4E6` / `#145A27` | `#86D69B` / `#1E3A27` / `#B7EBC3` | Đúng, hoàn thành (`FeedbackBanner type="correct"`) |
| `error` / `error-container` / `on-error-container` | `#C4302F` / `#FDE5E3` / `#8A1C1C` | `#FFB4AB` / `#472126` / `#FFC7CC` | Lỗi hệ thống, lỗi nhập liệu |
| `tertiary` | `#7A5C00` | `#E6C65C` | Icon nhấn màu vàng |
| `tertiary-container` | `#F0BF00` | `#F0BF00` | Khối vàng đậm |
| `tertiary-fixed` / `on-tertiary-fixed` | `#FBEAA8` / `#2A2000` | `#4A3F10` / `#F9E37A` | Highlight, vùng bôi đen chữ (`::selection`), phản hồi "Thử lại" |
| `secondary` | Trắng `#5E5E5E`, Kem `#6B5E4E`, Bạc hà `#53605A`, Xanh êm `#525E6A` | Tối `#B5B3AA`, Đen `#8A8F98` | Icon phụ |

Câu trả lời sai trong bài luyện dùng tông vàng ấm (`tertiary-fixed`), không dùng đỏ.

Riêng đối chiếu từng từ trong luyện đọc câu dùng nền hồng `reading-mismatch` / chữ `on-reading-mismatch`: theme sáng `#FADCEB` / `#632442`, theme tối `#532D46` / `#FFE1F0`. Chỗ chưa khớp có chú thích chung và nhãn trợ năng mô tả đọc khác, chưa nghe thấy hoặc đọc thêm; không chỉ dựa vào màu và không tô lỗi khi nhận dạng chưa rõ.

### 2.5 Tương phản (WCAG)

| Theme | Chữ chính / nền | Chữ phụ / nền | `outline` / nền | `primary` / nền | Chữ trên nút |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Trắng | 17.6 | 8.9 | 5.7 | 4.9 | 4.9 |
| Kem ấm | 14.6 | 7.7 | 5.8 | 5.6 | 6.0 |
| Bạc hà | 14.5 | 8.2 | 5.5 | 5.7 | 6.5 |
| Xanh êm | 14.4 | 8.2 | 5.4 | 7.0 | 8.0 |
| Tối | 13.8 | 8.3 | 6.2 | 5.5 | 6.6 |
| Đen | 18.7 | 13.6 | 6.1 | 6.9 | 6.9 |

Mọi cặp chữ/nền chính ≥ 4.5:1. Ngoại lệ đã biết: chữ `primary` của theme Tối đặt trên `surface-container-high` chỉ khoảng 4.4:1, nên tránh đặt chữ màu nhấn lên lớp nền đó. `outline-variant` là viền trang trí, không cần đạt 4.5:1.

Quy tắc màu khác:
- Không dùng đen `#000` cho chữ; chữ chính luôn là `on-surface`.
- Không truyền thông tin chỉ bằng màu: luôn kèm chữ hoặc icon (đúng/sai, đã đạt, loại âm…).
- Không nền hoa văn, chấm bi hay ảnh phía sau chữ.

### 2.6 Vai trò màu cho style (`THEMES`)

| Vai trò | Token | Vai trò | Token |
| :--- | :--- | :--- | :--- |
| `bg` | `background` | `border` | `outline-variant` |
| `fg` | `on-surface` | `borderStrong` | `outline` |
| `secondaryText`, `badgeText` | `on-surface-variant` | `accent`, `activeFg`, `brandBadgeBg` | `primary` |
| `card`, `panelBg`, `controlBg` | `surface-container-lowest` | `accentFg`, `brandBadgeFg` | `on-primary` |
| `surfaceBg`, `sidebarBg`, `badgeBg` | `surface-container-low` | `accentSoft` | `primary-fixed` |
| `activeBg` | `surface-container-high` | `highlightBg` / `highlightFg` / `highlightOutline` | `tertiary-fixed` / `on-tertiary-fixed` / `tertiary` |
| `hoverBg` | `--state-hover` (sáng: `surface-container`; tối: trắng 8%) | `warningBg` / `warningFg` / `warningBorder` | `tertiary-fixed` / `on-tertiary-fixed-variant` / `tertiary-fixed-dim` |
| `hair` | `on-surface` mờ 8% | `errorBg` / `errorFg` | `error-container` / `on-error-container` |
| `brandDot` | `tertiary` | `tooltipBg` / `tooltipFg` | `inverse-surface` / `inverse-on-surface` |

Bóng trong `style` dùng biến chung: `var(--shadow-hover)`, `var(--shadow-float)`.

---

## 3. Typography

- **Một họ chữ: Inter** (Google Fonts, trục độ đậm 300–700) cho `font-headline`, `font-display`, `font-body`, `font-label`. Không dùng serif ở giao diện.
- **Phông trong trang đọc** do người dùng chọn (`FONT_STACKS`), giữ đủ 6 phông: Inter, Lexend, Verdana, Arial, Merriweather, OpenDyslexic. Inter nạp từ Google Fonts trong `index.css`; Lexend (400/700), OpenDyslexic (400), Merriweather (400/700) nạp bằng `@fontsource` trong `main.tsx`; Verdana, Arial có sẵn trên máy. Bài luyện âm dùng cố định Lexend (`LESSON_FONT_CLASS`).
  - Lưu ý: **OpenDyslexic thiếu một số chữ có dấu tiếng Việt** (ă, ơ, ư, dấu thanh chồng…); chữ thiếu sẽ hiện bằng phông dự phòng. Người dùng vẫn có thể chọn phông này.
  - Thêm phông mới: nạp bằng `@fontsource` (có subset `vietnamese`, nạp cả 400 và 700 để không bị đậm giả), không thêm `@import` Google Fonts.

**Kiểu chữ (bắt buộc ở mọi trang):**

| Mục | Quy định |
| :--- | :--- |
| Căn lề | Căn trái. Cấm `text-justify`. Căn giữa chỉ cho tiêu đề, nút hoặc đoạn ≤ 2 dòng |
| Nghiêng | Cấm `italic`, `<em>`, `<i>` ở mọi chữ, kể cả trích dẫn và khẩu hiệu. Nhấn bằng độ đậm, màu `primary` hoặc nền highlight `tertiary-fixed` |
| Gạch chân | Chỉ cho link |
| In hoa | Cấm in hoa cả câu, cả đoạn. Nhãn ≤ 3 từ được phép |
| Độ đậm | ≥ 400. Cấm `font-light`, `font-thin`, `font-extralight` |
| Làm mờ chữ | Cấm `text-…/NN`, `opacity-…` trên chữ, placeholder mờ. Chữ phụ dùng `on-surface-variant` hoặc `outline` |
| Cỡ nhỏ nhất | **14px** (`text-sm`). Cấm `text-xs` và mọi `text-[9px]` … `text-[13px]` |
| Dòng đoạn văn | ≥ 1.5 (`leading-relaxed` trở lên); cách nhau giữa đoạn ≥ 1.5em |
| Độ rộng đoạn văn | Ngoài trang đọc và Từ khó ≤ 70 ký tự (`max-w-prose`); hai trang này dùng khung 560–960px theo cài đặt, tự co khi mở sidebar |
| Chịu được giãn chữ | Bố cục không vỡ khi người dùng giãn chữ 0.2em, giãn từ 0.4em, dòng 2.6 |

| Token | Giá trị | Ghi chú |
| :--- | :--- | :--- |
| `font-normal` | 400 | Chữ thường. Không dùng 300 |
| `font-emphasis` | 500 | Nút, nhãn, link navbar (Linear dùng 510; làm tròn để phông đọc khác không bị nhảy lên 700) |
| `font-strong` | 600 | Nút lớn, tiêu đề nhỏ |
| `font-bold` | 700 | Tiêu đề trang và mục |
| `tracking-display` | -0.03em | **Chỉ** tiêu đề ≥ 24px; chữ đọc và chữ giao diện giữ 0 |

| Vai trò | Cỡ | Độ đậm | Dòng | Ở đâu |
| :--- | :--- | :--- | :--- | :--- |
| H1 trang | 36 → 48px (`text-4xl` → `sm:text-5xl`) | 700 | 1.08, `tracking-display` | Tiêu đề trang: Thành tựu, Trợ năng, Góp ý, mục lớn trang chủ |
| H2 khối | 20 → 24px (`text-xl` / `text-2xl`) | 600 | 1.3 | Tiêu đề thẻ, khối trong trang |
| Nhãn nhóm (eyebrow) | 14px, viết thường | 600, màu `tertiary` hoặc `primary` | — | Dòng nhỏ phía trên H1/H2 ("Hành trình của bạn"). Không in hoa cả câu |
| Chữ thường | 16–18px | 400 | 1.6 | Đoạn văn, mô tả |
| Navbar | 15px | 500 cho mọi mục | — | Link, Đọc tiếp, Đăng nhập, Đăng ký, tên tài khoản (mục đang chọn chỉ khác nền, không đổi độ đậm) |
| Logo | 20px | 600 | — | "LexiEase" |
| Nút | 14–16px | 500 (nút lớn 600) | — | `Button`, nút CTA |
| Nhãn, metadata | 14px (nhỏ nhất được phép) | 400–500 | 1.4 | Nhãn form, chip, tên màu, footer |

---

## 4. Layout & Spacing

| Thành phần | Quy định |
| :--- | :--- |
| Khung trang | `max-w-7xl`, lề `px-6 lg:px-12` |
| Khoảng cách giữa các mục | `py-16 lg:py-24` |
| Header | Cố định trên cùng, cao **72px**, khung `max-w-7xl`, lề `px-4 sm:px-6 lg:px-8`. `main` của mọi trang chừa chỗ cho header (`pt-20` trở lên) |
| Footer | Viền trên 1px, `py-10`. Trái là ghi công và thành viên (2 cột từ 640px), phải là link phụ |
| Trang nội dung thường | `main` khung `max-w-7xl` (trang dài) hoặc `max-w-4xl` / `max-w-2xl` (trang đọc chữ, form), `pt-28`–`pt-32` |
| Nhịp khoảng cách | Bội số của 4px |
| Vùng bấm | ≥ 44 × 44px; giữa các vùng bấm ≥ 8px |
| Điện thoại và phóng to | Dùng được ở màn rộng **360px** và khi phóng to **200%**: không cuộn ngang, chữ đọc ≥ 16px |

---

## 5. Elevation & Depth

**Phân lớp theo vai trò:**
- **Khung cố định & ô nhập** (Header, Footer, Sidebar, Input, Dialog, divider): dùng viền 1px `outline-variant`.
- **Thẻ (`Card`), thẻ học tập, popup, toast, `FeedbackBanner`, menu `GlideSelect`**: không viền ở theme sáng, dùng bóng `shadow-ui-float` / `shadow-soft` (ở 2 theme tối tự có viền sáng mảnh `--shadow-ring`).
- **Nút (`Button`) và `Choice / Chip`**: phẳng, không bóng (ở 2 theme tối, nút `secondary` và `icon` có viền mảnh `white/10%` kiểu Linear).

**Bóng đi theo theme** (biến trong `theme.css`, mọi token bóng đều dùng):

| Biến | Theme sáng | Theme tối |
| :--- | :--- | :--- |
| `--shadow-ink` | `31 32 36` (xám đậm) | `0 0 0` (đen) |
| `--shadow-k` (hệ số độ đậm) | 1 | 4 |
| `--shadow-ring` | không có | `0 0 0 1px rgb(255 255 255 / 0.07)`: viền sáng mảnh kiểu Linear |

| Token | Thành phần (độ đậm ở theme sáng) | Dùng cho |
| :--- | :--- | :--- |
| `shadow-card-subtle` | `0 1px 2px` 4% | Ô nhập tài liệu (`DropZoneInput`), khối tĩnh cần tách nhẹ |
| `shadow-card-hover` | `0 1px 2px` 5% + `0 6px 16px -6px` 10% | Thẻ khi rê chuột (khi bật `hoverable`) |
| `shadow-soft` | 4 lớp kiểu Notion, lớp ngoài `0 4px 18px` 8% | `Card variant="subtle"` (thẻ hướng dẫn nhẹ ở `StrokeGuide`), cửa sổ nhẹ trong thẻ |
| `shadow-lift` | viền 1px 4% + `0 2px 4px` 6% + `0 12px 32px -8px` 18% | Trang đọc mini (vật thể cần nổi rõ) |
| `shadow-ui-float` | viền 1px 6% + `0 4px 8px` 5% + `0 12px 28px` 10% | `Card` mặc định, thẻ học tập `/phonics`, `FeedbackBanner`, thẻ mini trang đọc khi rê chuột, toast, menu (`GlideSelect`), popup |
| `shadow-ui-hover` | `0 1px 2px` 6% + `0 2px 6px` 6% | Phản hồi rê chuột nhỏ |
| `shadow-drop-zone`, `shadow-editorial`, `shadow-manuscript` | bóng mềm dài | Giữ cho các trang cũ |
| `shadow-ambient-header` / `-footer` | đường 1px | Không còn dùng (header và footer dùng viền) |

**Hover (nền khi rê chuột):**
- Theme sáng: nền bo tròn `surface-container-low` (với chip đang có nền sẵn thì lên `surface-container`).
- Theme tối: kiểu Linear `dark:hover:bg-white/[0.08]` + chữ sáng lên `on-surface`.

**Thẻ mini trang đọc:** đứng yên không có bóng; hiện `shadow-ui-float` khi rê chuột hoặc khi focus bằng bàn phím bên trong (`has-[:focus-visible]`), bấm chuột không làm bóng dính lại.

---

## 6. Shapes

| Lớp | Giá trị | Dùng cho |
| :--- | :--- | :--- |
| `rounded-sm` | 2px | Highlight ký tự (`mark`) |
| `rounded-md` | 6px | Chip nhỏ trong trang cũ |
| `rounded-control` | 8px | Ô nhập một dòng, tooltip, ô icon trong toast |
| `rounded-card` | 12px | Card, banner, toast, menu, trang đọc mini, ô nội dung góp ý |
| `rounded-panel` | 16px | Khối lớn: ô nhập tài liệu, thẻ mini trang đọc, modal |
| `rounded-full` | 9999px | **Mọi nút** (gồm nút CTA, chip "Thử với", nút phông, nút loại góp ý), mẫu màu ThemeDock, avatar, chấm |

Không dùng `rounded-2xl`, `rounded-3xl`, `rounded-[2rem]`. Không trộn nút bo tròn với nút bo vuông trên cùng một trang.

---

## 7. Motion & Micro-interaction

### 7.1 Giới hạn cho người khó đọc

- Mỗi chuyển động **dưới 0.8s**, chạy **một lần** khi xuất hiện hoặc khi bấm, xong thì đứng yên.
- **Không** làm chữ rung, tách, xáo, mờ hay nhấp nháy; **không** có gì chuyển động liên tục sau chữ; **không** đổi số chạy.
- **Tắt hết** khi người dùng bật `prefers-reduced-motion` **hoặc** bật "Luôn giảm chuyển động" trong Cài đặt (lớp `reduce-motion` trên `<html>`; CSS chung trong `index.css`; code JS hỏi `motionAllowed()` trong `motion-core.ts`, không tự gọi `matchMedia`): nội dung hiện sẵn, đổi theme ngay, không phóng to.
- **Không dùng Lenis** (cuộn mượt): cuộn phải dừng đúng chỗ người đọc dừng tay.
- Dùng chung hệ thống: `MOTION` và `revealThemeChange` trong `src/lib/motion-core.ts` (không phụ thuộc GSAP), `useReveal` và GSAP trong `src/lib/motion.ts`. Không tạo hệ thống song song.

### 7.2 Token

| Token | Giá trị |
| :--- | :--- |
| `MOTION.duration` | 0.5s |
| `MOTION.ease` | `power2.out` (CSS tương đương `cubic-bezier(0.5, 1, 0.89, 1)`) |
| `MOTION.start` | `top 85%` (mép trên khối chạm 85% chiều cao màn hình) |
| `MOTION.themeReveal` | 0.6s |
| `MOTION.pageEnter` | 0.2s |
| `--motion-duration` / `--motion-ease` | 150ms / `ease-out` (về 0ms khi giảm chuyển động) |
| `--motion-press-scale` | 0.98 (về 1 khi giảm chuyển động) |
| Hover nền và màu | `transition-colors` 150ms |

### 7.3 Hiệu ứng dùng chung

Hiệu ứng riêng của từng trang ghi trong file trang (`pages/`).

| Ở đâu | Khi nào | Người dùng thấy gì | Thời lượng |
| :--- | :--- | :--- | :--- |
| Chuyển trang | Đường dẫn thay đổi | Trang mới hiện dần cả khối, không trượt; không chạy lại khi nhập liệu hay đổi query. Tắt khi giảm chuyển động | 200ms |
| Đổi theme | Bấm một màu | Theme mới lan ra bằng hình tròn từ chỗ bấm (bấm bằng bàn phím thì lan từ giữa nút), trang cũ tối dần (độ sáng 1 → 0.86) cho mép hình tròn rõ. Dùng View Transitions API; trình duyệt chưa hỗ trợ thì đổi ngay | 0.6s |
| Ô chọn màu (ThemeDock) | Rê chuột / Tab tới | Riêng ô đó to lên 1.25 lần và nhích lên 6px; tên màu hiện phía trên | 150ms |
| Nút | Nhấn | Thu nhỏ 0.98 | 150ms |
| Toast | Xuất hiện | Rơi xuống 20px + hiện dần | 360ms |
| Thanh trượt | Rê chuột / focus | Vòng mờ 4px màu `primary` quanh núm | 150ms |

---

## 8. Voice & Content Strategy

- **Ngôn ngữ:** tiếng Việt, xưng "bạn".
- **Câu ngắn, nói thẳng việc cần làm.** Ví dụ tốt: "Dán văn bản cần đọc…", "Đọc ngay", "Thử với". Mỗi mô tả tối đa một câu.
- **Không** viết câu quảng cáo hay câu trang trí kiểu AI ("không gian tĩnh tại", "nuôi dưỡng từng con chữ", "giải phóng áp lực thị giác"…). Không nhãn trang trí (badge "Accessible Reading", overline in hoa vô nghĩa).
- **Icon có nhãn:** dùng icon thay câu dài nhưng luôn kèm chữ ngắn (Word · PDF · Ảnh · Văn bản dán · Không lưu tệp). Nút chỉ có icon thì phải có `aria-label` và `title`.
- **Không thêm link, trang hay nút** khi chưa có yêu cầu. Mọi link phải trỏ tới trang có thật.
- **Thông báo lỗi:** nói nguyên nhân và cách sửa, đặt ngay dưới chỗ lỗi, có `role="alert"` (ví dụ "Bạn hãy viết vài dòng góp ý trước khi gửi.").
- **Trạng thái đang tải:** nói bằng chữ (tên tệp đang xử lý, "Tệp scan hoặc ảnh có thể mất vài chục giây"), không chỉ dùng màu hay vòng quay.
- **Thông tin thật:** trang Trợ năng chỉ liệt kê tính năng có thật; văn bản mẫu ở Hero (`src/mocks/sampleTexts.ts`) là nội dung tự viết, không phải tin tức thật.

---

## 9. Components

### 9.0 Quy tắc tương tác chung

- Dùng thẻ đúng nghĩa: `<button>` để bấm, `<a>`/`<Link>` để chuyển trang. Mỗi trang đúng một `<h1>`, tiêu đề theo thứ tự.
- Nút chỉ có icon phải có `aria-label` tiếng Việt. Icon trang trí có `aria-hidden="true"`.
- Công tắc bật/tắt dùng `role="switch"` + `aria-checked`; nút chọn dùng `aria-pressed`.
- Mô tả công dụng phải hiện thành chữ dưới nhãn. `title` chỉ để bổ sung (không hiện trên điện thoại).
- Menu, popover, hộp thoại: đóng bằng Esc và khi bấm ra ngoài, trả focus về nút đã mở.
- Báo lỗi bằng câu nói rõ cách sửa, đặt ngay dưới chỗ lỗi; không chỉ đổi màu viền.
- Nội dung thay đổi tự động (kết quả tra từ, thông báo) đặt trong `role="status"` hoặc `aria-live="polite"`.
- Có component dùng chung thì dùng, không tự viết nút, ô nhập, thẻ riêng. Còn thiếu (chưa có, cần thì báo nhóm để một người làm): `Switch` (công tắc), `SegmentedControl` (nhóm nút chọn một), `Menu` + hook `useDismiss` (menu, popover), `Avatar` (chữ viết tắt).

### 9.1 Dùng chung (`src/components/common/`)

**Button** (theo phong cách nút phẳng của Notion)
- Mọi variant bo tròn (`rounded-full`), cao tối thiểu 44px (`lg`: 48px). Cỡ chữ: `sm` 14px, `md`/`lg` 16px.
- `primary` (và alias `primary-solid`): nền `primary` phẳng, chữ `on-primary`, không viền, không bóng; hover `primary-container`; nhấn thu 0.98.
- `secondary`: **4 theme sáng** theo Notion (nền `surface-container`, không viền, không bóng, hover `surface-container-high`); **2 theme tối** theo Linear (nền `surface-container-high`, viền sáng mảnh `1px white/10%`, hover nền `white/12%` + viền `white/16%`); chữ `on-surface`, nhấn thu 0.98.
- `ghost`: không nền, không viền, không bóng; hover nền `surface-container-low` (tối: `white/8%`).
- `icon`: tròn 44px, viền mảnh (`outline-variant`, tối: `white/10%`); hover chuyển sang nền `primary`.
- `danger`: nền `error`, chữ `on-error`, không viền, không bóng; chỉ cho hành động không hoàn tác được (Xoá tài khoản), luôn sau một bước xác nhận.
- Disabled: nền `surface-container`, chữ `on-surface-variant`, không viền, `cursor-not-allowed`. Focus: viền `primary` 2px, cách 2px.
- **Button kèm phím tắt (`<kbd>`)** (cảm hứng từ `kbd-01`): đặt cuối bên phải nội dung nút (`[icon tuỳ chọn] + <span>nhãn</span> + <kbd>`), bỏ icon trang trí thừa khi ký hiệu phím đã thể hiện hướng (`←`, `→`).
  - Hình khối & cỡ: `-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control px-1.5` (nhãn dài như `Space` dùng `px-2`), `font-label text-sm font-emphasis leading-none`, **không viền**, không bóng.
  - 2 cặp màu theo trạng thái nút: nút `primary` đang bật dùng nền `primary-container` chữ `on-primary`; nút `secondary` hoặc nút `primary` đang `disabled` dùng nền `surface-container-highest` (2 theme tối: `white/12%`) chữ `on-surface-variant`.
  - Trợ năng: `<kbd>` gắn `aria-hidden="true"`, đặt `aria-label` gọn theo tên hành động và ghi tên phím trong `title` (ví dụ `title="Kiểm tra (phím Enter)"`). Dùng ở `PhonicsFooterNav` (`←`, `↵`, `→`), `StrokeGuide` (`Space`), `AudioButton`, `FreePracticeView`, `ChapterTransitionModal` (`Esc`).
  - *(Gợi ý phím đứng ngoài nút như `1` `2` `3` ở `Step4QuizSection` / `ToneQuizSection` dùng `rounded-control border border-outline bg-surface-container-lowest px-2 text-sm text-on-surface`.)*
- **3 nhóm nút đặc thù bố cục (không gộp vào `Button.tsx`)**:
  - `Choice / Chip`: nút chọn một trong nhóm theo chuẩn Trang chủ (`ReadingPreviewSection`), bo `rounded-full`, cao tối thiểu `44px`, **không viền, không bóng**; nghỉ: nền `surface-container-low`, chữ `on-surface`, hover `surface-container` (tối: `white/8%`); đang chọn (`aria-pressed="true"` / `aria-selected="true"` / `aria-current="step"`): nền `on-surface`, chữ `surface`. Dùng cho chọn phông chữ, tốc độ đọc (`SoundTab`), lọc độ khó (`ReadingLibraryFilters`), lọc từ vựng (`VocabularyFilterBar`), lọc huy hiệu (`Achievement`), loại góp ý và đánh giá (`Feedback`), chọn âm/dấu thanh Bước 1 (`Step1SubNav`) và chọn bài tập/câu 1–4 Bước 3–4 (`Step3HeaderBar`).
  - `Tool`: nút công cụ vuông bo `rounded-card` (12px), cao 44–52px (`ToolRail`).
  - `Nav / Tab`: nút điều hướng / bước (`Header`, `ReadingNav`, `LessonStepper`, tab `SettingsDialog`), dùng đúng ngữ nghĩa WAI-ARIA (`role="tab"`, `aria-current`).

**GlideSelect** (`src/components/common/GlideSelect.tsx`, cảm hứng từ React Bits *Glide Select*): dropdown chọn dùng chung (giọng đọc ở `/phonics`, `SoundTab`, `AudioPlayerCapsule`; kiểu nét vẽ ở `PhonicsSettingsSidebar`; lọc chủ đề ở `ReadingLibraryFilters`; lọc loại từ và sắp xếp ở `VocabularyFilterBar`; phần liên quan ở `Feedback`). Nút mở bo `rounded-control`, nền `surface-container` (tối: `white/6%`), không viền, hover/mở lên `surface-container-high` (tối: `white/12%`), nhấn thu `scale-[0.97]`, mũi tên xoay `200ms` theo hướng mở; menu nổi `rounded-card`, `shadow-ui-float`, bung `180ms` / thu `120ms` (`cubic-bezier(0.23, 1, 0.32, 1)`), dải highlight trượt mượt `220ms` (`surface-container-high` / tối `white/12%`), hỗ trợ giữ chuột kéo chọn (pointer scrubbing), đổi nhãn blur-in `160ms` (tắt chuyển động khi giảm chuyển động) và điều hướng bàn phím WAI-ARIA (`combobox`/`listbox`/`option`).

**Input / FormControl (`Input`, `Textarea`, `Select`):** cao tối thiểu 44px, `rounded-control`, nền `surface-container-lowest`, viền `outline-variant`; focus viền `primary` + vòng `ring-primary/20`. Chữ 16px. Riêng **mọi ô tìm kiếm (`Input variant="filled"`)** trong app (`/phonics`, `/reading`, `/vocabulary`, sidebar): một màu nền cố định `surface-container` (tối: `white/6%`), không viền, không đổi màu khi hover hay focus.

**Dialog** (hộp thoại): portal ra `<body>`, nền mờ (`on-surface` 40%, tối: `background` 80%), khung `surface-container-lowest`, `rounded-panel`, viền `outline-variant`, `shadow-ui-float`; dưới 640px chiếm toàn màn hình. Có tiêu đề (`aria-labelledby`), nút ✕ 44px góc phải. Đóng bằng Esc, bấm nền, ✕; giữ Tab bên trong; trả focus về nút đã mở (`returnFocusRef`). Hiện dần 150ms, tắt khi giảm chuyển động.

**SettingsDialog** (`src/components/settings/`, cửa sổ **Cài đặt**, theo Settings của Claude): dòng tiêu đề "Cài đặt" cao 64px, viền dưới 1px `outline-variant`; tab dọc bên trái rộng 224px, viền phải 1px `outline-variant` (dưới 768px tab thành hàng ngang, viền dưới); nội dung bên phải rộng tối đa 672px. **Chỉ chứa cài đặt có tác dụng ở cả app**; cài đặt riêng một trang ở lại trang đó (chữ trang đọc, thước đọc, b/d/p/q ở bảng Giao diện/Hỗ trợ đọc của trang đọc; kiểu nét ở bài phonics). Hai nơi chỉnh cùng một cài đặt thì cùng đọc/ghi `useDisplaySettings`. 4 tab: **Tài khoản** (nhóm *Hồ sơ* = avatar, ngày tham gia, sửa họ tên, email; *Phiên đăng nhập* = Đăng xuất; *Dữ liệu tài khoản* = Xoá tài khoản, phải gõ đúng email) · **Giao diện** (màu nền `ThemeDock`, công tắc **Luôn giảm chuyển động**, Đặt lại; dòng dẫn sang trang đọc để chỉnh chữ) · **Âm thanh** (âm lượng chung 0–100% cho giọng đọc và âm mẫu bài phonics, 0% = tắt tiếng, không đổi âm lượng máy; giọng đọc mặc định, tốc độ 0.8/1.0/1.2/1.5×, Nghe thử, Đặt lại; nút tốc độ trên thanh phát âm ghi vào cùng cài đặt) · **Thành tựu** (XP, cấp, chuỗi ngày, bài đã học, huy hiệu đã mở, link `/achievement`). Mỗi nhóm có tiêu đề 15px/600, các dòng ngăn bằng viền 1px `outline-variant` (`SettingsGroup`, `SettingsRow`: nhãn 15px/500 `on-surface` + mô tả 14px `on-surface-variant` bên trái, điều khiển bên phải). Khách thấy lời mời đăng nhập ở Tài khoản và Thành tựu. Đã đăng nhập: mở bằng mục "Cài đặt" trong menu tài khoản (Header và thanh bên), không có nút riêng. Khách: nút bánh răng cạnh Đăng nhập.

**DropZoneInput** (ô nhập tài liệu, kiểu ô hỏi của Notion), kích thước cố định:
- Khung `rounded-panel`, viền `outline-variant`, `shadow-card-subtle`.
- Trên: ô chữ cao 76px, placeholder "Dán văn bản cần đọc…", dán dài thì cuộn bên trong, không nở ra.
- Dưới, thanh icon:
  - Trái: nút **+** tải tệp (DOCX, PDF, ảnh).
  - Giữa: tên tệp đang xử lý, một dòng.
  - Phải: nút tròn **↑** để đọc. Xám và khóa khi chưa có chữ, màu `primary` khi có chữ; đổi thành nút **dừng** khi đang xử lý.
- Kéo thả tệp chỉ đổi viền/nền sang `primary`, không đổi kích thước.
- Dòng trạng thái bên dưới giữ sẵn chỗ: lỗi (`text-error`, `role="alert"`) hoặc ghi chú khi đang xử lý.

**ClickSpark:** chuyển từ React Bits *Click Spark*, viết lại cho Tailwind 3. Vẽ 8 tia ngắn trên canvas quanh chỗ bấm, 0.4s; màu `primary` của theme lúc bấm; tắt khi giảm chuyển động. Đang gắn vào nút gửi của DropZoneInput.

**ThemeDock** (ô chọn màu nền, lấy cảm hứng từ React Bits *Dock*), dùng chung cho trang chủ, trang đọc, `/phonics`, Từ khó, Cài đặt:
- 6 mẫu màu tròn 32px trong vùng bấm 44px, cách nhau 8px, không khay bọc, không viền, chỉ một bóng nhẹ phía dưới. Màu mẫu lấy từ `THEMES[key].swatch`.
- Rê chuột hoặc Tab tới thì **riêng ô đó** to 1.25 lần và nhích lên 6px; tên màu hiện phía trên (nền `inverse-surface`).
- Chấm nhỏ `on-surface` dưới ô đang dùng. Mỗi ô có `aria-label`, `aria-pressed`. Chọn là đổi theme cả trang (hình tròn lan ra).

**AudioPlayerCapsule** (thanh phát âm): màu lấy từ token (nền `surface-container-lowest`, viền `outline-variant`, nút `primary`, lỗi `error-container`, cảnh báo `tertiary-fixed`), bóng `var(--shadow-float)`.

**Card / ReadingCard / PillarCard** (theo phong cách thẻ mini trang đọc khi đang nổi):
- **Mặc định (`variant="default"`, `Card`, `ReadingCard`, `PillarCard`)**: nền `surface-container-lowest`, **không viền**, bo `rounded-card` (12px; khối lớn dùng `rounded-panel` 16px), **luôn có bóng nổi `shadow-ui-float`** (ở 2 theme tối tự có viền sáng mảnh `--shadow-ring`). Dùng cho thẻ nội dung, Bước 5 luyện đọc từ, Kết quả chương, thẻ bài đọc, form.
- **Nổi nhẹ (`variant="subtle"`)**: nền `surface-container-lowest` (hoặc `primary-fixed` cho thẻ nhắc ngắn), **không viền**, bo `rounded-card`, luôn có bóng nhẹ `shadow-soft`. Dùng cho thẻ hướng dẫn/chú thích nhỏ (4 thẻ giác quan và nhãn *"Hãy thực hiện đồng thời"* ở `StrokeGuide`).
- **Thẻ tương tác / học tập (thẻ bấm hoặc kéo thả trên `/phonics`)**:
  - Nghỉ: nền `surface-container-lowest`, **không viền**, bóng nổi `shadow-ui-float`, bo `rounded-card` (thẻ đáp án lớn dùng `rounded-panel`).
  - Hover: nền `surface-container-low` (tối: `dark:hover:bg-white/[0.08]`), nhấn thu `scale-press` (`0.98`).
  - Đang chọn / đúng: nền `primary-fixed`, vòng nhấn `ring-2 ring-primary` (thẻ kéo thả đang chọn dùng `ring-4 ring-primary`).
  - Đã thử (chưa đúng): nền `surface-container`, viền nét đứt `border-2 border-dashed border-outline`, không bóng.
  - Ô chờ thả trống (Bước 3): nền `surface-container-low`, viền `border-2 border-outline-variant`; khi đã đặt âm/dấu chuyển sang nền `surface-container-lowest`, bóng `shadow-ui-float`, vòng `ring-2 ring-primary`.

**FeedbackBanner:** `rounded-card`, **không viền**, bóng nổi `shadow-ui-float`, nền theo loại: `correct` xanh lá (`success-container`), `tryAgain` vàng ấm (`tertiary-fixed`), `info` xám (`surface-container`), `hint` xanh nhạt (`primary-fixed`). Tự ẩn sau `3.5s` khi không có nút hành động. Nút hành động bo tròn, viền mảnh.

**ToastNotice:** `rounded-card`, viền mảnh, `shadow-ui-float`, dải màu trái 4px, icon trong ô `rounded-control`, tự đóng sau 4.3s, `aria-live="polite"`.

**TagMarker / CategoryBadge / HighlightMark** (`Badge.tsx`): `TagMarker` và `CategoryBadge` dạng viên thuốc nền `surface-container-lowest`, viền mảnh (nhãn chủ đề/phân loại); `HighlightMark` tô nền `tertiary-fixed/40` bo `rounded-sm`.

**DocumentFormats** (`DocumentFormats.tsx`): dải icon + nhãn ngắn các định dạng hỗ trợ (`Word · PDF · Ảnh · Văn bản dán | Không lưu tệp`), dùng chung dưới `DropZoneInput` ở Trang chủ, `/reading`, và hộp thoại mở tài liệu mới.

### 9.2 Bố cục (`src/components/layout/`)

**Header (navbar)**
- Cố định, cao 72px, nền `background/80` + làm mờ 20px, chỉ một viền 1px phía dưới, không bóng.
- Logo "LexiEase" chữ 20px/600, không chấm trang trí.
- 4 mục: **Hỗ trợ đọc** (`/reading`) · Học đa giác quan (`/phonics`) · Từ khó (`/vocabulary`) · Thành tựu (`/achievement`). Mỗi mục bo tròn, cao 44px, chữ 15px/500. Mục đang mở có nền `surface-container-high` và `aria-current="page"`.
- Bên phải: "Đọc tiếp" (khi đang có văn bản), nút bánh răng **Cài đặt** (44px, chỉ khi chưa đăng nhập), Đăng nhập, Đăng ký (nút `primary`), hoặc avatar + menu tài khoản (XP, cấp, Cài đặt, Thành tựu, Đăng xuất).
- Dưới 768px: ẩn 4 mục, còn icon Từ khó.

**Footer**
- Viền trên 1px, không bóng, không khẩu hiệu.
- Trái: "© {năm} LexiEase · Đồ án môn HCI" và 4 thành viên (họ tên · mã sinh viên). Lấy từ `PROJECT_CREDIT`, `TEAM_MEMBERS` trong `src/config/site.ts`.
- Phải: **Trợ năng** · **Góp ý**.
- Mặc định cách nội dung phía trên 96px; trang chủ truyền `mt-0` để nằm sát dải CTA.

### 9.3 Trang phụ

- **Trợ năng** (`/tro-nang`, `src/screens/Accessibility/`): danh sách icon + mô tả ngắn theo ba nhóm: **Nhìn và theo dõi văn bản** (chỉnh chữ, phông, 6 màu nền, thước đọc, phân biệt b/d/p/q, chia đoạn đánh số), **Nghe, hiểu và luyện đọc** (đọc to, giải nghĩa/lưu từ khó, tóm tắt, câu hỏi đọc hiểu, học đa giác quan, luyện micro, tiếp tục/ôn bài), **Tập trung và thao tác** (nhắc nhở bằng webcam, giảm chuyển động theo thiết bị hoặc cài đặt riêng, bàn phím). Tiêu đề nhóm H2, từng công cụ H3; một cột trên điện thoại, hai cột từ 640px. Mô tả micro nêu yêu cầu đăng nhập; nhắc nhở nêu bật/hiệu chuẩn webcam và xử lý ảnh trong trình duyệt. Cuối trang có link sang Góp ý.
- **Góp ý** (`/gop-y`, `src/screens/Feedback/`): ba loại Trải nghiệm / Báo lỗi / Đề xuất cải tiến, chọn tính năng liên quan. Trải nghiệm cần mức độ dễ dùng; hai loại còn lại cần nội dung. Email phản hồi không bắt buộc.
  - Gửi trực tiếp qua `POST /api/v1/feedback`, chỉ báo thành công khi server đã lưu; đang gửi khóa form, lỗi giữ nội dung để thử lại. Không bắt buộc đăng nhập.

### 9.4 Thanh trượt (`.range-slider` trong `index.css`)

Kiểu Slider của shadcn, dựng trên `<input type="range">` gốc để giữ bàn phím và trình đọc màn hình:
- Rãnh 6px bo tròn, nền `surface-container-high`.
- Phần đã kéo tô `primary` (biến `--fill` do component đặt).
- Núm tròn 18px, nền `surface-container-lowest`, viền `primary` 2px; rê chuột hoặc focus thì hiện vòng mờ `primary/20` 4px.

---

## 10. Do's and Don'ts

| Nên | Không nên |
| :--- | :--- |
| Dùng token (`bg-primary`, `text-on-surface`, `border-outline-variant`) | Ghi mã hex hoặc màu mặc định của Tailwind (`bg-white`, `text-stone-600`, `bg-blue-50`) trong component |
| Kiểm tra cả 6 theme, nhất là 2 theme tối | Chỉ thử ở theme Trắng |
| Chữ đọc ≥ 16px, chữ nhỏ nhất 14px, tương phản ≥ 4.5:1 | `text-xs`, chữ < 14px, chữ mảnh 300, chữ bị làm mờ bằng opacity |
| `tracking-display` chỉ cho tiêu đề ≥ 24px | Giãn chữ âm cho đoạn văn; in nghiêng, căn đều hai bên |
| Vùng bấm ≥ 44px, focus luôn thấy được | Nút icon không có `aria-label` |
| Phân lớp đúng vai trò: khung/input dùng viền 1px, Card dùng bóng `shadow-ui-float`, Button/Chip phẳng | Viền dày, viền quanh mọi thứ, trộn viền + bóng bừa bãi, bóng đậm ở theme sáng |
| Mọi nút bo tròn | Trộn nút bo tròn với nút bo vuông |
| Hiệu ứng < 0.8s, chạy một lần, dùng `motion-core.ts` / `motion.ts`, tắt khi giảm chuyển động | Chữ chạy, xáo, mờ, nhấp nháy; nền chuyển động liên tục sau chữ (Aurora, Silk, Threads, Dot Grid); Lenis; tạo hệ thống chuyển động riêng |
| Ô nhập và khung có kích thước cố định, cuộn bên trong | Ô tự nở ra làm xô lệch bố cục |
| Ít chữ, icon kèm nhãn ngắn, thông tin thật | Câu quảng cáo, nhãn trang trí, link tới trang không tồn tại |
| Sửa màu bằng `frontend/scripts/theme/gen_theme.py` rồi chạy lại; khối `:root` (Trắng) luôn đứng đầu `theme.css` | Sửa tay `theme.css`; đặt khối theme khác trước `:root` |
| Thêm phông vào trang đọc kèm việc tải phông đó | Đưa ra lựa chọn phông chưa được tải |

### Checklist trước khi commit giao diện

1. Không mã hex, không màu mặc định của Tailwind, không `style={{ color }}` mới (trừ ngoại lệ ở mục 2.1).
2. Không chữ nhỏ hơn 14px, không `text-xs`.
3. Không `italic`, `<em>`, `text-justify`, `font-light`.
4. Không chữ bị làm mờ (`text-…/NN`, `opacity` trên chữ).
5. Đoạn văn line-height ≥ 1.5; ngoài trang đọc và Từ khó, rộng ≤ 70 ký tự.
6. Nút ≥ 44px, có vòng focus; nút icon có `aria-label`.
7. Dùng component có sẵn (mục 9) thay vì tự viết.
8. Đã thử bằng bàn phím, ở màn 360px, ở cả theme sáng và theme tối, và khi bật giảm chuyển động.

Tự kiểm tra các dòng vừa thêm (chạy ở gốc repo, trong Git Bash; không in gì là đạt):

```bash
git diff -U0 main -- frontend/src | grep -nE '^\+.*(#[0-9A-Fa-f]{6}|text-xs|text-\[(9|1[0-3])px\]|italic|<em|text-justify|font-light|(stone|gray|slate|zinc|neutral|amber|sky|blue|red|green)-[0-9]{2,3}|text-[a-z-]+/[0-9]{2})'
```
