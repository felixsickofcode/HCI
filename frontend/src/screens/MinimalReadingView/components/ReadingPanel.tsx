import { useEffect, useState, type ReactNode, type Ref } from 'react';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';

interface ReadingPanelProps {
  id: string;
  title: string;
  theme: ThemePalette;
  modal: boolean;

  open: boolean;
  onClose: () => void;
  closeRef?: Ref<HTMLButtonElement>;
  footer?: ReactNode;
  /** Chiều rộng panel (mặc định 320px). */
  width?: number | string;

  resizable?: boolean;
  children: ReactNode;
}

export function ReadingPanel({
  id,
  title,
  theme,
  modal,
  open,
  onClose,
  closeRef,
  footer,
  width = 320,
  resizable = false,
  children,
}: ReadingPanelProps) {
  const [dragWidth, setDragWidth] = useState<number | null>(null);
  const [dragging, setDragging] = useState(false);


  useEffect(() => {
    if (!resizable) setDragWidth(null);
  }, [resizable]);

  useEffect(() => {
    if (!dragging) return;
    const handleMove = (event: MouseEvent) => {
      const next = Math.round(window.innerWidth - event.clientX);
      const minW = 340;
      const maxW = Math.round(window.innerWidth * 0.76);
      setDragWidth(Math.max(minW, Math.min(maxW, next)));
    };
    const handleUp = () => setDragging(false);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [dragging]);

  if (modal && !open) return null;

  const resolvedWidth = dragWidth ?? width;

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
          : `relative h-full shrink-0 overflow-hidden ${dragging ? '' : 'transition-all duration-300 ease-in-out'}`
      }
      style={
        modal
          ? {
              width: resolvedWidth,
              maxWidth: '92vw',
              backgroundColor: theme.panelBg,
              borderLeft: `1px solid ${theme.hair}`,
              color: theme.fg,
              boxShadow: theme.isDark ? '0 14px 38px rgba(0, 0, 0, 0.36)' : undefined,
            }
          : {
              width: open ? resolvedWidth : 0,
              backgroundColor: theme.panelBg,
              borderLeft: `1px solid ${open ? theme.hair : 'transparent'}`,
              color: theme.fg,
            }
      }
    >
      {!modal && open && resizable && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Kéo để thay đổi chiều rộng bảng tóm tắt"
          onMouseDown={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          className="group absolute inset-y-0 left-0 z-20 flex w-2.5 cursor-col-resize items-center justify-center hover:bg-black/5"
        >
          <span
            className="h-10 w-1 rounded-full opacity-35 transition-opacity group-hover:opacity-90"
            style={{ backgroundColor: theme.accent }}
          />
        </div>
      )}
      {/* Bọc w-full để nội dung co giãn mượt theo width được truyền vào. */}
      <div className="flex h-full w-full flex-col overflow-hidden">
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
