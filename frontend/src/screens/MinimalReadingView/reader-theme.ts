import type { CSSProperties } from 'react';

/**
 * Style gốc của khung trang đọc (.reader-shell), dùng cho trang đọc và trang Từ khó.
 * Màu lấy thẳng từ token theme (src/theme.css), nên tự đổi theo theme đang bật;
 * màu phân biệt b/d/p/q khai báo trong reader-layout.css (bộ sáng / bộ tối theo lớp `dark`).
 */
export function buildReaderShellVars(): CSSProperties {
  return {
    backgroundColor: 'rgb(var(--c-background))',
    color: 'rgb(var(--c-on-surface))',
    fontFamily: "'Inter', system-ui, sans-serif",
    '--font-label': "'Inter', system-ui, sans-serif",
  } as CSSProperties;
}
