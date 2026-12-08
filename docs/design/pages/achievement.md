# Trang Thành tựu (`/achievement`, `src/screens/Achievement/Achievement.tsx`)

> Chỉ ghi phần riêng của trang Thành tựu. Màu, chữ, bo góc, bóng, nguyên tắc chuyển động: xem [DESIGN.md](../DESIGN.md). Đường dẫn `src/…` tính từ thư mục `frontend/`.

## 1. Mục đích

Cho người học thấy tiến bộ của mình và có động lực học tiếp: tiến độ khóa luyện âm, chuỗi ngày học, thời gian học, các mốc mở khóa và bộ sưu tập huy hiệu. Dữ liệu lấy từ `getAchievementProgress()` theo tài khoản.

## 2. Bố cục

Header → `main` (`max-w-7xl`, `px-5 sm:px-8 lg:px-12`, `pt-28 pb-16`) → Footer.

| Thứ tự | Khối | Quy định |
| :--- | :--- | :--- |
| 1 | **Đầu trang** | Nhãn nhóm "Hành trình của bạn" (14px, 600, `tertiary`, viết thường), H1 "Thành tựu học tập" (36 → 48px, 700, `tracking-display`), một câu mô tả. Bên phải: thẻ **Tổng kinh nghiệm** (XP, cấp) khi đã đăng nhập |
| 2 | **Tiến độ khóa học** + 2 thẻ số liệu | Lưới `lg:grid-cols-[1.15fr_0.85fr]`. Trái: vòng tiến độ tròn 176px (màu `primary` trên rãnh `surface-container-high`), "x / y bài đã học", thanh tiến độ 12px, gợi ý mốc tiếp theo (nền `primary-fixed/40`). Phải: thẻ **Chuỗi ngày học** (icon nền `tertiary-fixed`) và **Thời gian học** (icon nền `primary-fixed`) |
| 3 | **Các cột mốc** (bài học) | 4 thẻ: 1 · 3 · 5 · 10 bài. Lưới 1 → 2 → 4 cột |
| 4 | **Khám phá tài liệu PDF** | 5 thẻ: 1 · 5 · 20 · 100 · 500 PDF. Lưới 1 → 2 → 5 cột |
| 5 | **Huy hiệu thành tựu** | 31 huy hiệu (`BADGE_INFO` trong `src/data/achievements.ts`), lưới 1 → 2 → 3 cột, kèm số "đã mở khóa" |
| 6 | **Tiếp tục học** | Một nút chính dẫn tới `/phonics` |

Khối 2–5 là thẻ `surface-container-lowest`, bo `rounded-panel` (khối lớn) hoặc `rounded-card` (thẻ con), `shadow-card-subtle`, viền `outline-variant` nếu có.

## 3. Trạng thái

| Trạng thái | Hiển thị |
| :--- | :--- |
| **Đang tải** | Khung xương (skeleton) cùng bố cục, `animate-pulse` trên nền `surface-container-low`; có `aria-label="Đang tải thành tựu"` |
| **Chưa đăng nhập** | Một thẻ giữa trang: icon khóa, "Đăng nhập để lưu tiến độ", nút **Đăng nhập** (bo tròn, `primary`) |
| **Lỗi tải** | Dải `role="alert"` nền `error-container`, chữ `on-error-container`, nút **Thử lại** (bo tròn, cao 44px) |
| **Mốc / huy hiệu đã đạt** | Nền `tertiary-fixed/40`, viền `tertiary-fixed-dim`, nhãn "Đã đạt" (chip `tertiary-fixed`). Mốc PDF đã đạt thêm `shadow-card-subtle` |
| **Chưa đạt** | Nền `background` hoặc `surface-container-lowest/70`, viền `outline-variant`, huy hiệu mờ `opacity-70`; vẫn hiện tên, điều kiện và XP thưởng để người học biết cần làm gì |
| **Vừa mở khóa huy hiệu mới** | `ToastNotice` loại `achievement`: "Bạn vừa đạt thành tựu!" + tên huy hiệu + XP. So với danh sách đã biết lưu trong localStorage (`achievement-badges:<userId>`) để chỉ báo một lần |

## 4. Màu và số liệu

- Chỉ dùng token, kể cả vòng tiến độ (`conic-gradient` với `rgb(var(--c-primary))` / `rgb(var(--c-surface-container-high))`). Không dùng màu mặc định của Tailwind (`amber-50`, `sky-*`…). Ngoại lệ có chủ đích: màu `hsl(...)` riêng cho từng huy hiệu trong `BADGE_INFO`.
- Màu theo ý nghĩa:
  - `primary`: tiến độ, số phần trăm, nút.
  - `tertiary` (vàng): thành tựu, chuỗi ngày, huy hiệu đã đạt.
  - `error`: chỉ dùng cho lỗi tải.
- Số liệu không chỉ dựa vào màu: luôn kèm chữ ("Đã đạt", "x / y bài", "% hoàn thành"). Vòng tiến độ có `role="img"` và `aria-label`; thanh tiến độ có `role="progressbar"` và `aria-valuenow`.
- Không có hiệu ứng số chạy (count-up). Thanh tiến độ được phép trượt tới giá trị một lần khi tải; tắt khi giảm chuyển động.

## 5. Chữ

| Vai trò | Quy định |
| :--- | :--- |
| H1 | 36 → 48px, 700, `tracking-display` |
| Tiêu đề khối (H2) | 20 → 24px, 600, kèm nhãn nhóm 14px `tertiary` / `primary` phía trên |
| Số lớn (phần trăm, XP) | 36px, 700, `primary` |
| Nhãn, điều kiện huy hiệu | 14px (tối thiểu), `on-surface-variant`. Không in hoa cả câu |

## 6. Nút và tương tác

- Mọi nút bo tròn (`rounded-full`), cao ≥ 44px. Có 3 nút: Đăng nhập, Thử lại, Tiếp tục học. Nút chính nền `primary`, hover `primary-container`.
- Thẻ mốc và huy hiệu không bấm được, nên không có hiệu ứng hover nhấc thẻ.
- Trang chỉ có một nút chính ở cuối là **Tiếp tục học**.

## 7. Văn phong

- Câu ngắn, khích lệ nhẹ, không phóng đại: "Còn 2 bài để đạt mốc 5 bài", "Hoàn thành bài để nhận XP thưởng".
- Tên huy hiệu ngắn (2–4 chữ), mô tả là điều kiện đạt ("Hoàn thành 3 bài học").
