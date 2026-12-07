import React from 'react';

export interface LineLabelProps {
  label: string;
  className?: string;
}

/**
 * Nhãn mục của trang chủ: một gạch mảnh màu hổ phách đứng trước chữ in hoa giãn rộng.
 * Gạch có `data-label-line` để hiệu ứng trang chủ kéo dài nó một lần; chữ không chuyển động riêng.
 * Các trang khác vẫn dùng `TagMarker`.
 */
export const LineLabel: React.FC<LineLabelProps> = ({ label, className = '' }) => (
  // Màn hình nhỏ: gạch ngắn hơn, chữ giãn ít hơn để nhãn nằm gọn một dòng ở 375px.
  <div className={`inline-flex items-center gap-3 sm:gap-4 select-none ${className}`}>
    <span data-label-line aria-hidden="true" className="block h-px w-6 sm:w-10 shrink-0 bg-tertiary origin-left" />
    <span className="text-xs font-label uppercase tracking-[0.1em] sm:tracking-[0.14em] text-on-surface-variant font-emphasis">
      {label}
    </span>
  </div>
);
