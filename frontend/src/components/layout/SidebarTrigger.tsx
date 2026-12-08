import React from 'react';
import { Button } from '../common';

export interface SidebarTriggerProps {
  /** Thanh bên đang thu gọn (hoặc ngăn kéo đang đóng trên màn nhỏ). */
  collapsed: boolean;
  onClick: () => void;
  className?: string;
  ref?: React.Ref<HTMLButtonElement>;
}

/**
 * Nút thu gọn / mở rộng thanh bên `ReadingNav`, đặt ở góc trên bên trái vùng nội dung
 * (như `SidebarTrigger` của shadcn). Nút nằm ngoài thanh bên nên không bị che hay nhảy chỗ khi thanh bên đổi độ rộng.
 * Phím tắt Ctrl+B (⌘B) do `ReadingNav` lắng nghe.
 */
export const SidebarTrigger: React.FC<SidebarTriggerProps> = ({ collapsed, onClick, className = '', ref }) => {
  const label = collapsed ? 'Mở rộng thanh bên' : 'Thu gọn thanh bên';
  return (
    <Button
      ref={ref}
      variant="ghost"
      onClick={onClick}
      aria-label={label}
      aria-expanded={!collapsed}
      title={`${label} (Ctrl+B)`}
      className={`h-11 w-11 shrink-0 !p-0 ${className}`}
    >
      <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
        {collapsed ? 'left_panel_open' : 'left_panel_close'}
      </span>
    </Button>
  );
};
