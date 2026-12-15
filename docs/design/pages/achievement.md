# Trang Thành tựu (`/achievement`, `src/screens/Achievement/Achievement.tsx`)

> Chỉ ghi phần riêng của trang Thành tựu. Màu, chữ, bo góc, bóng, nguyên tắc chuyển động: xem [DESIGN.md](../DESIGN.md). Đường dẫn `src/…` tính từ thư mục `frontend/`.

## 1. Mục đích

Cho người học thấy tiến bộ của mình và có động lực học tiếp: tiến độ khóa luyện âm, chuỗi ngày học, thời gian học, các mốc mở khóa, bộ sưu tập huy hiệu tương tác và 3 mục tiêu gần nhất. Dữ liệu lấy từ `getAchievementProgress()` theo tài khoản.

## 2. Bố cục

Header → `main` (`max-w-7xl`, `px-5 sm:px-8 lg:px-12`, `pt-28 pb-16`) → Footer.

| Thứ tự | Khối | Quy định |
| :--- | :--- | :--- |
| 1 | **Đầu trang** | Nhãn nhóm "Hành trình của bạn", H1 "Thành tựu học tập", mô tả ngắn. Bên phải: thẻ **Tổng kinh nghiệm** (danh hiệu, XP, nút `Cấp` mở rộng giải thích 25 → 7000 XP, thanh tiến độ cấp) khi đã đăng nhập |
| 2 | **Tiến độ khóa học** + 2 thẻ số liệu | Lưới `lg:grid-cols-[1fr_240px]`. Trái: vòng tiến độ tròn 176px (`conic-gradient` theo `primary`), "x / y bài đã học", thanh tiến độ, gợi ý mốc tiếp theo. Phải: thẻ **Chuỗi đăng nhập** và **Thời gian học đa giác quan** |
| 3 | **Bộ sưu tập huy hiệu** (`BadgeGridSection`) | Công tắc bật/tắt thông báo thành tựu (`role="switch"`), bộ lọc phân đoạn (**Tất cả / Đã đạt / Chưa đạt**), băng chuyền xem trước 5 thẻ (`BadgeShowcaseCarousel`, hỗ trợ phím mũi tên trái/phải), lưới huy hiệu 16 thẻ/trang kèm phân trang |
| 4 | **Các cột mốc & PDF** (`NearestGoalsSection`) | Các cột mốc bài học (1 · 3 · 5 · 10 bài, thu gọn/mở rộng được) và các mốc tải PDF (1 · 5 · 20 · 100 · 500 PDF) |
| 5 | **3 mục tiêu gần nhất** (`NearestGoalsSection`) | Tối đa 3 huy hiệu chưa đạt sắp xếp theo độ khó tăng dần (`getBadgeActionRoute`), dẫn trực tiếp sang `/reading`, `/vocabulary`, `/gop-y`, `/phonics/practice` hoặc `/phonics` |
| 6 | **Tiếp tục học** | Một nút chính dẫn tới `/phonics` |

Trang được tách gọn theo quy chuẩn: `Achievement.tsx`, `useAchievementState.ts` và 4 component con (`BadgeDetailDialog.tsx`, `BadgeShowcaseCarousel.tsx`, `BadgeGridSection.tsx`, `NearestGoalsSection.tsx`).

## 3. Trạng thái & Hộp thoại

| Trạng thái | Hiển thị |
| :--- | :--- |
| **Đang tải** | Khung chờ tĩnh cùng bố cục trên nền `surface-container-low`; có `aria-label="Đang tải thành tựu"` |
| **Chưa đăng nhập** | Thẻ giữa trang: icon khóa, "Đăng nhập để lưu tiến độ", nút **Đăng nhập** |
| **Lỗi tải** | Dải `role="alert"` nền `error-container`, chữ `on-error-container`, nút **Thử lại** (`Button` chuẩn, cao ≥ 44px) |
| **Huy hiệu đã đạt** | Nổi bật bằng viền quay `neon-spin`, hiệu ứng `badge-gentle-bob` & `badge-sparkle` ở thẻ tâm và vòng sáng `animate-pulse` ở lưới (tự tắt khi bật `prefers-reduced-motion` / `reduceMotion`) |
| **Chưa đạt** | Giảm sắc độ nhẹ ở biểu tượng để phân biệt với huy hiệu đã đạt, vẫn giữ đủ chữ tên và điều kiện |
| **Vừa mở khóa huy hiệu mới** | `BadgeDetailDialog` dùng `Dialog` chuẩn (`Esc`, focus trap, trả focus) hiện spotlight các huy hiệu mới chưa xem (`achievement-spotlight-seen:<userId>`) và `ToastNotice` loại `achievement` nếu bật thông báo |

## 4. Màu và số liệu

- Chỉ dùng token trong toàn bộ khung trang, chữ và nút; ngoại lệ có chủ đích là `accentGradient` trong `BADGE_INFO` (`src/data/achievements.ts`) để tạo bản sắc riêng cho từng huy hiệu.
- Số liệu không chỉ dựa vào màu: luôn kèm chữ ("Đã đạt", "Chưa mở", "x / y bài", "% hoàn thành"). Vòng tiến độ có `role="img"` và `aria-label`; thanh tiến độ có `role="progressbar"` và `aria-valuenow`.

## 5. Nút và tương tác

- Mọi nút và thẻ lọc/phân trang đều có vùng chạm `min-h-[44px]`, vòng focus chuẩn (`focus-visible:outline-primary`), và `aria-hidden="true"` cho icon trang trí.
- Nhãn cấp độ dùng tiếng Việt thống nhất (**Cấp**).
