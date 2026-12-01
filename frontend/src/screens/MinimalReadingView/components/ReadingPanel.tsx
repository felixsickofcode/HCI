import type { ReactNode, Ref } from 'react';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';

interface ReadingPanelProps {
  id: string;
  title: string;
  theme: ThemePalette;
  modal: boolean;
  /** Đang mở (desktop giữ panel mounted để chạy hiệu ứng pop đóng/mở). */
  open: boolean;
  onClose: () => void;
  closeRef?: Ref<HTMLButtonElement>;
  footer?: ReactNode;
  children: ReactNode;
}

// Panel phải theo mẫu: nền card, viền trái hairline, tiêu đề Noto Serif 19px + nút đóng.
// Desktop: pop mở/đóng bằng transition width 0↔320px trong 300ms — đồng bộ thanh menu trái.
// Chế độ modal (di động) giữ hành vi overlay như bản cũ.
export function ReadingPanel({ id, title, theme, modal, open, onClose, closeRef, footer, children }: ReadingPanelProps) {
  if (modal && !open) return null;

  return (
    <aside
      id={id}
      role={modal ? 'dialog' : undefined}
      aria-modal={modal || undefined}
      aria-label={title}
      aria-hidden={!open || undefined}
      inert={!open}
      className={
        modal
          ? 'fixed inset-y-0 right-0 z-50 shrink-0 overflow-hidden'
          : 'h-full shrink-0 overflow-hidden transition-all duration-300 ease-in-out'
      }
      style={
        modal
          ? {
              width: 320,
              maxWidth: '92vw',
              backgroundColor: theme.panelBg,
              borderLeft: `1px solid ${theme.hair}`,
              color: theme.fg,
              boxShadow: theme.isDark ? '0 14px 38px rgba(0, 0, 0, 0.36)' : undefined,
            }
          : {
              width: open ? 320 : 0,
              backgroundColor: theme.panelBg,
              borderLeft: `1px solid ${open ? theme.hair : 'transparent'}`,
              color: theme.fg,
            }
      }
    >
      {/* Bọc cố định 320px để nội dung không reflow trong lúc pop. */}
      <div className="flex h-full w-[320px] max-w-[92vw] flex-col overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-2 px-6 pt-[22px]">
          <h2 className="m-0 font-headline text-[19px] font-normal leading-tight">{title}</h2>
          <button
            type="button"
            ref={closeRef}
            onClick={onClose}
            aria-label="Đóng bảng"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors"
            style={{ color: theme.secondaryText }}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-[22px] overflow-y-auto px-6 pb-6 pt-[22px]">
          {children}
        </div>
        {footer && <div className="shrink-0 px-6 pb-5">{footer}</div>}
      </div>
    </aside>
  );
}
