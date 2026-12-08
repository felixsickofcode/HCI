import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  /** Tiêu đề hộp thoại; dùng làm tên cho trình đọc màn hình. */
  title: string;
  /** Ẩn tiêu đề khỏi màn hình (nội dung tự có tiêu đề riêng), vẫn giữ cho trình đọc màn hình. */
  hideTitle?: boolean;
  children: React.ReactNode;
  /** Lớp thêm cho khung hộp thoại (độ rộng, chiều cao, padding). */
  className?: string;
  /** Phần tử nhận lại focus khi đóng; mặc định là phần tử đang focus lúc mở (nếu nó còn trên trang). */
  returnFocusRef?: React.RefObject<HTMLElement | null>;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]';

/**
 * Hộp thoại (modal) dùng chung: nền mờ, đóng bằng Esc / bấm nền / nút ✕,
 * giữ Tab bên trong, trả focus về phần tử đã mở khi đóng (DESIGN.md mục 9.0).
 * Hiện dần 150ms (`animate-ui-fade`, `animate-ui-enter`), tắt khi giảm chuyển động.
 */
export const Dialog: React.FC<DialogProps> = ({ open, onClose, title, hideTitle = false, children, className = '', returnFocusRef }) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const onCloseRef = useRef(onClose);
  const returnRef = useRef(returnFocusRef);
  useEffect(() => {
    onCloseRef.current = onClose;
    returnRef.current = returnFocusRef;
  }, [onClose, returnFocusRef]);

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const focusables = () =>
      Array.from(panel?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []).filter((element) => element.tabIndex >= 0);
    (focusables()[0] ?? panel)?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const items = focusables();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };
    // capture: Esc đóng hộp thoại trước, không lọt xuống menu / ngăn kéo phía dưới.
    window.addEventListener('keydown', onKeyDown, true);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      document.body.style.overflow = overflow;
      const target = returnRef.current?.current ?? opener;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;

  // Portal ra <body>: Header có backdrop-filter, sẽ giam phần tử `fixed` bên trong nó.
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-0 sm:p-6">
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-on-surface/40 animate-ui-fade dark:bg-background/80"
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`relative flex max-h-full w-full flex-col overflow-hidden bg-surface-container-lowest text-on-surface shadow-ui-float animate-ui-enter focus:outline-none sm:rounded-panel sm:border sm:border-outline-variant ${className}`}
      >
        <h2 id={titleId} className={hideTitle ? 'sr-only' : 'flex min-h-[64px] shrink-0 items-center border-b border-outline-variant pl-6 pr-16 font-headline text-xl font-strong'}>
          {title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng"
          title="Đóng"
          className="absolute right-3 top-2.5 z-10 flex h-11 w-11 items-center justify-center rounded-full text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface dark:hover:bg-white/[0.08]"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">close</span>
        </button>
        {children}
      </div>
    </div>,
    document.body,
  );
};
