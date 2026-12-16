/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      // Phong cách Linear (linear.app) trên nền sáng ngà: một họ chữ Inter,
      // viền mảnh thay cho bóng, màu nhấn chàm. Tên token giữ nguyên để component không đổi cách dùng.
      // Giá trị màu nằm ở biến CSS `--c-*` trong src/theme.css (5 bộ màu theo theme trang đọc);
      // các mã hex ghi chú bên dưới là bộ "Kem ấm" mặc định.
      colors: {
        // Bề mặt: nền ngà, card trắng, các lớp đậm dần cho vùng phụ
        "surface-container-lowest": "rgb(var(--c-surface-container-lowest) / <alpha-value>)",
        "surface-container-low": "rgb(var(--c-surface-container-low) / <alpha-value>)",
        "surface-container": "rgb(var(--c-surface-container) / <alpha-value>)",
        "surface-container-high": "rgb(var(--c-surface-container-high) / <alpha-value>)",
        "surface-container-highest": "rgb(var(--c-surface-container-highest) / <alpha-value>)",
        "surface-bright": "rgb(var(--c-surface-bright) / <alpha-value>)",
        "surface-dim": "rgb(var(--c-surface-dim) / <alpha-value>)",
        "surface-variant": "rgb(var(--c-surface-variant) / <alpha-value>)",
        "surface-tint": "rgb(var(--c-surface-tint) / <alpha-value>)",
        surface: "rgb(var(--c-surface) / <alpha-value>)",
        background: "rgb(var(--c-background) / <alpha-value>)",
        // Chữ: đậm #1f2024 (~15:1), phụ #4b4e57 (~8:1), viền/ghi chú #6b6e78 (~4.9:1) trên nền ngà
        "on-background": "rgb(var(--c-on-background) / <alpha-value>)",
        "on-surface": "rgb(var(--c-on-surface) / <alpha-value>)",
        "on-surface-variant": "rgb(var(--c-on-surface-variant) / <alpha-value>)",
        outline: "rgb(var(--c-outline) / <alpha-value>)",
        "outline-variant": "rgb(var(--c-outline-variant) / <alpha-value>)",
        "inverse-surface": "rgb(var(--c-inverse-surface) / <alpha-value>)",
        "inverse-on-surface": "rgb(var(--c-inverse-on-surface) / <alpha-value>)",
        "inverse-primary": "rgb(var(--c-inverse-primary) / <alpha-value>)",

        // Primary: chàm Linear, tối hơn một chút để chữ trắng trên nút đạt ~5.8:1
        primary: "rgb(var(--c-primary) / <alpha-value>)",
        "primary-container": "rgb(var(--c-primary-container) / <alpha-value>)",
        "primary-fixed": "rgb(var(--c-primary-fixed) / <alpha-value>)",
        "primary-fixed-dim": "rgb(var(--c-primary-fixed-dim) / <alpha-value>)",
        "on-primary": "rgb(var(--c-on-primary) / <alpha-value>)",
        "on-primary-container": "rgb(var(--c-on-primary-container) / <alpha-value>)",
        "on-primary-fixed": "rgb(var(--c-on-primary-fixed) / <alpha-value>)",
        "on-primary-fixed-variant": "rgb(var(--c-on-primary-fixed-variant) / <alpha-value>)",

        // Secondary: xám trung tính
        secondary: "rgb(var(--c-secondary) / <alpha-value>)",
        "secondary-container": "rgb(var(--c-secondary-container) / <alpha-value>)",
        "secondary-fixed": "rgb(var(--c-secondary-fixed) / <alpha-value>)",
        "secondary-fixed-dim": "rgb(var(--c-secondary-fixed-dim) / <alpha-value>)",
        "on-secondary": "rgb(var(--c-on-secondary) / <alpha-value>)",
        "on-secondary-container": "rgb(var(--c-on-secondary-container) / <alpha-value>)",
        "on-secondary-fixed": "rgb(var(--c-on-secondary-fixed) / <alpha-value>)",
        "on-secondary-fixed-variant": "rgb(var(--c-on-secondary-fixed-variant) / <alpha-value>)",

        // Tertiary: vàng Linear (#f0bf00), bản chữ tối để đủ tương phản
        tertiary: "rgb(var(--c-tertiary) / <alpha-value>)",
        "tertiary-container": "rgb(var(--c-tertiary-container) / <alpha-value>)",
        "tertiary-fixed": "rgb(var(--c-tertiary-fixed) / <alpha-value>)",
        "tertiary-fixed-dim": "rgb(var(--c-tertiary-fixed-dim) / <alpha-value>)",
        "on-tertiary": "rgb(var(--c-on-tertiary) / <alpha-value>)",
        "on-tertiary-container": "rgb(var(--c-on-tertiary-container) / <alpha-value>)",
        "on-tertiary-fixed": "rgb(var(--c-on-tertiary-fixed) / <alpha-value>)",
        "on-tertiary-fixed-variant": "rgb(var(--c-on-tertiary-fixed-variant) / <alpha-value>)",

        // Trạng thái (đỏ / xanh lá Linear, chỉnh tối cho chữ)
        error: "rgb(var(--c-error) / <alpha-value>)",
        "error-container": "rgb(var(--c-error-container) / <alpha-value>)",
        "on-error": "rgb(var(--c-on-error) / <alpha-value>)",
        "on-error-container": "rgb(var(--c-on-error-container) / <alpha-value>)",
        success: "rgb(var(--c-success) / <alpha-value>)",
        "success-container": "rgb(var(--c-success-container) / <alpha-value>)",
        "on-success-container": "rgb(var(--c-on-success-container) / <alpha-value>)",

        // Đối chiếu câu đọc: hồng dịu, tách với màu báo lỗi hệ thống.
        "reading-mismatch": "rgb(var(--c-reading-mismatch) / <alpha-value>)",
        "on-reading-mismatch": "rgb(var(--c-on-reading-mismatch) / <alpha-value>)",

        // Giấy ngà (tên cũ giữ lại)
        "paper-cream": "rgb(var(--c-paper-cream) / <alpha-value>)",
        "parchment-floor": "rgb(var(--c-parchment-floor) / <alpha-value>)",
        "parchment-sidebar": "rgb(var(--c-parchment-sidebar) / <alpha-value>)",
        "parchment-border": "rgb(var(--c-parchment-border) / <alpha-value>)",
        "parchment-hover": "rgb(var(--c-parchment-hover) / <alpha-value>)",
        "parchment-active": "rgb(var(--c-parchment-active) / <alpha-value>)",
        "stone-dark": "rgb(var(--c-stone-dark) / <alpha-value>)",
        "blue-link": "rgb(var(--c-blue-link) / <alpha-value>)",
      },
      fontFamily: {
        // Linear dùng một họ Inter cho cả tiêu đề lẫn chữ thường
        headline: ["'Inter'", "system-ui", "sans-serif"],
        display: ["'Inter'", "system-ui", "sans-serif"],
        body: ["'Inter'", "system-ui", "sans-serif"],
        label: ["'Inter'", "system-ui", "sans-serif"],
      },
      fontWeight: {
        // Linear dùng 510 / 590; làm tròn 500 / 600 để font đọc khác (Atkinson, Noto Serif)
        // không bị trình duyệt nhảy lên 700
        emphasis: "500",
        strong: "600",
      },
      letterSpacing: {
        // Chỉ cho tiêu đề lớn (>= 32px); chữ đọc giữ 0 vì người dùng dyslexia
        display: "-0.03em",
      },
      borderRadius: {
        control: "8px", // ô nhập, chip
        card: "12px",
        panel: "16px",
      },
      boxShadow: {
        // Linear gần như không dùng bóng: phân lớp bằng viền mảnh, bóng chỉ rất nhẹ.
        // Màu/độ đậm bóng theo theme (--shadow-ink, --shadow-k, --shadow-ring trong src/theme.css):
        // theme sáng bóng xám nhạt; theme tối bóng đen đậm hơn + viền sáng 1px để thẻ vẫn tách khỏi nền.
        "ambient-header": "0 1px 0 rgb(var(--shadow-ink) / calc(0.06 * var(--shadow-k)))",
        "ambient-footer": "0 -1px 0 rgb(var(--shadow-ink) / calc(0.05 * var(--shadow-k)))",
        "drop-zone": "var(--shadow-ring), 0 1px 2px rgb(var(--shadow-ink) / calc(0.04 * var(--shadow-k))), 0 8px 24px -12px rgb(var(--shadow-ink) / calc(0.08 * var(--shadow-k)))",
        "editorial": "var(--shadow-ring), 0 1px 2px rgb(var(--shadow-ink) / calc(0.04 * var(--shadow-k))), 0 12px 32px -16px rgb(var(--shadow-ink) / calc(0.10 * var(--shadow-k)))",
        "card-subtle": "var(--shadow-ring), 0 1px 2px rgb(var(--shadow-ink) / calc(0.04 * var(--shadow-k)))",
        "card-hover": "var(--shadow-ring), 0 1px 2px rgb(var(--shadow-ink) / calc(0.05 * var(--shadow-k))), 0 6px 16px -6px rgb(var(--shadow-ink) / calc(0.10 * var(--shadow-k)))",
        "manuscript": "var(--shadow-ring), 0 0 0 1px rgb(var(--shadow-ink) / calc(0.05 * var(--shadow-k))), 0 1px 2px rgb(var(--shadow-ink) / calc(0.04 * var(--shadow-k))), 0 16px 40px -20px rgb(var(--shadow-ink) / calc(0.10 * var(--shadow-k)))",
        // Bóng nhiều lớp kiểu notion.com (cùng cấu trúc 4 lớp, đậm gấp đôi để nổi trên nền ngà)
        soft: "var(--shadow-ring), 0 0.175px 1.04px rgb(var(--shadow-ink) / calc(0.02 * var(--shadow-k))), 0 0.8px 2.93px rgb(var(--shadow-ink) / calc(0.04 * var(--shadow-k))), 0 2.03px 7.85px rgb(var(--shadow-ink) / calc(0.055 * var(--shadow-k))), 0 4px 18px rgb(var(--shadow-ink) / calc(0.08 * var(--shadow-k)))",
        // Bóng nổi rõ cho vật thể cần tách khỏi nền (trang đọc mini trên trang chủ).
        // Tỏa đều bốn phía, không đẩy xuống dưới: trang đọc tràn khỏi mép dưới thẻ nên bóng phía dưới sẽ bị cắt.
        lift: "var(--shadow-ring), 0 0 0 1px rgb(var(--shadow-ink) / calc(0.04 * var(--shadow-k))), 0 2px 4px rgb(var(--shadow-ink) / calc(0.06 * var(--shadow-k))), 0 12px 32px -8px rgb(var(--shadow-ink) / calc(0.18 * var(--shadow-k)))",
        // Hiệu ứng giao diện: giá trị nằm ở biến CSS trong plugin bên dưới.
        "ui-hover": "var(--shadow-hover)",
        "ui-float": "var(--shadow-float)",
      },
      scale: {
        press: "var(--motion-press-scale)",
      },
    },
  },
  plugins: [
    // Hiệu ứng dùng chung: thời lượng, easing, bóng khai báo một lần bằng biến CSS.
    // Khi người dùng bật giảm chuyển động: không trượt, không scale, đổi màu tức thì.
    ({ addBase, addUtilities }) => {
      addBase({
        ":root": {
          "--motion-duration": "150ms",
          "--motion-ease": "ease-out",
          "--motion-enter-offset": "4px",
          "--motion-press-scale": "0.98",
          "--shadow-hover": "var(--shadow-ring), 0 1px 2px rgb(var(--shadow-ink) / calc(0.06 * var(--shadow-k))), 0 2px 6px rgb(var(--shadow-ink) / calc(0.06 * var(--shadow-k)))",
          "--shadow-float":
            "var(--shadow-ring), 0 0 0 1px rgb(var(--shadow-ink) / calc(0.06 * var(--shadow-k))), 0 4px 8px rgb(var(--shadow-ink) / calc(0.05 * var(--shadow-k))), 0 12px 28px rgb(var(--shadow-ink) / calc(0.10 * var(--shadow-k)))",
        },
        "@media (prefers-reduced-motion: reduce)": {
          ":root": {
            "--motion-duration": "0ms",
            "--motion-enter-offset": "0px",
            "--motion-press-scale": "1",
          },
        },
        "@keyframes ui-enter": {
          from: { opacity: "0", transform: "translateY(var(--motion-enter-offset))" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "@keyframes ui-fade": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
      });
      addUtilities({
        ".transition-ui": {
          "transition-property": "background-color, border-color, box-shadow, opacity, transform",
          "transition-duration": "var(--motion-duration)",
          "transition-timing-function": "var(--motion-ease)",
        },
        // `backwards`: không giữ transform sau khi chạy xong, tránh ảnh hưởng phần tử fixed bên trong.
        ".animate-ui-enter": {
          animation: "ui-enter var(--motion-duration) var(--motion-ease) backwards",
        },
        ".animate-ui-fade": {
          animation: "ui-fade var(--motion-duration) var(--motion-ease) backwards",
        },
        "@media (prefers-reduced-motion: reduce)": {
          ".animate-ui-enter": { animation: "none" },
          ".animate-ui-fade": { animation: "none" },
        },
      });
    },
  ],
};
