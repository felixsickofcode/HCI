import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { ExplanationResponse, WordSelection } from '../../lib/assist';
import { THEMES, type ThemePalette } from '../../context/DisplaySettingsProvider';
import { useWordPopoverPosition } from './useWordPopoverPosition';
import './word-popover.css';

export type PopoverCloseReason = 'restore-focus' | 'outside';

export function WordExplanationPopover({ selection, result, loading, error, signedIn, needsLogin,
  saveStatus, saveError, onExplain, onSave, onRead, onToggleHighlight, highlighted = false,
  speechSupported, onClose, readingAreaRef, theme = THEMES.cream }: {
  selection: WordSelection;
  result: ExplanationResponse | null;
  loading: boolean;
  error: string;
  signedIn: boolean;
  needsLogin: boolean;
  saveStatus: 'idle' | 'explaining' | 'saving' | 'saved' | 'duplicate';
  saveError: string;
  onExplain: () => void;
  onSave: () => void;
  onRead: () => void;
  onToggleHighlight: () => void;
  highlighted?: boolean;
  speechSupported: boolean;
  onClose: (reason: PopoverCloseReason) => void;
  readingAreaRef?: RefObject<HTMLElement | null>;
  theme?: ThemePalette;
}) {
  const actionRef = useRef<HTMLButtonElement>(null);
  const highlightRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const authenticated = signedIn && !needsLogin;
  useWordPopoverPosition(selection, dialogRef, bodyRef, contentRef, readingAreaRef);

  useLayoutEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    (authenticated ? actionRef.current : highlightRef.current)?.focus({ preventScroll: true });
  }, [selection, authenticated]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); onClose('restore-focus'); }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !dialogRef.current?.contains(event.target)) onClose('outside');
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [onClose]);

  const disabled = !authenticated || saveStatus === 'explaining' || saveStatus === 'saving';
  const controlStyle = { backgroundColor: theme.controlBg, border: `1px solid ${theme.borderStrong}`, color: theme.activeFg };
  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      tabIndex={-1}
      aria-label={`Giải nghĩa ${selection.selectedText}`}
      className="word-explanation-popover invisible fixed z-[80] flex w-[min(336px,calc(100vw-24px))] max-h-[calc(100vh-24px)] flex-col overflow-hidden rounded-2xl font-body text-sm"
      style={{
        backgroundColor: theme.panelBg, color: theme.fg, border: `1px solid ${theme.borderStrong}`,
        boxShadow: theme.isDark ? '0 20px 46px rgba(0, 0, 0, 0.55)' : '0 16px 38px rgba(27, 28, 29, 0.16)',
      }}
    >
      <div className="flex shrink-0 items-start justify-between gap-3 px-4 pb-3 pt-4" style={{ borderBottom: `1px solid ${theme.border}` }}>
        <strong className="max-h-24 min-w-0 overflow-y-auto break-words text-base font-semibold" style={{ color: theme.activeFg }}>{selection.selectedText}</strong>
        <button type="button" onClick={() => onClose('restore-focus')} aria-label="Đóng giải nghĩa" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-base font-semibold" style={{ backgroundColor: theme.surfaceBg, color: theme.secondaryText }}>×</button>
      </div>

      <div ref={bodyRef} tabIndex={0} role="region" aria-label="Nội dung giải nghĩa" className="min-h-0 flex-1 overflow-y-auto overscroll-contain outline-offset-[-2px]" style={{ scrollbarGutter: 'stable' }}>
        <div ref={contentRef} className="space-y-3 break-words px-4 py-3">
          <p className="text-xs leading-relaxed" style={{ color: theme.secondaryText }}>Nội dung chọn và đoạn chứa nó sẽ được gửi tới Groq khi bạn giải nghĩa. Highlight được lưu trong tài liệu đang mở.</p>
          {!speechSupported && <p className="text-xs" style={{ color: theme.secondaryText }}>Trình duyệt không hỗ trợ giọng đọc.</p>}
          {loading && <p role="status" className="text-xs font-medium" style={{ color: theme.secondaryText }}>Đang giải nghĩa…</p>}
          {error && <p role="alert" className="rounded-lg px-2.5 py-1.5 text-xs font-medium" style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}>{error}</p>}
          {saveError && <p role="alert" className="rounded-lg px-2.5 py-1.5 text-xs font-medium" style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}>{saveError}</p>}
          {result && (
            <div className="space-y-2.5">
              <p className="leading-relaxed">{result.meaning}</p>
              <p className="rounded-r-xl px-3 py-2 text-xs leading-relaxed" style={{ backgroundColor: theme.controlBg, borderLeft: `3px solid ${theme.accent}`, color: theme.secondaryText }}>
                <span className="font-semibold" style={{ color: theme.fg }}>Ví dụ:</span> {result.example}
              </p>
              <p className="text-[11px]" style={{ color: theme.secondaryText }}>Nội dung do AI tạo</p>
            </div>
          )}
        </div>
      </div>

      <div className="shrink-0 px-4 pb-4 pt-1" style={{ borderTop: `1px solid ${theme.border}` }}>
        <p className="word-popover-scroll-hint mb-1 h-4 text-center text-[10px]" style={{ color: theme.secondaryText }}>Cuộn để xem thêm ↓</p>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onRead} aria-label="Đọc phần đã chọn" disabled={!speechSupported} className="min-h-10 rounded-xl px-2 py-2 font-semibold disabled:opacity-60" style={controlStyle}>Nghe</button>
          <button ref={highlightRef} type="button" onClick={onToggleHighlight} aria-pressed={highlighted} className="min-h-10 rounded-xl px-2 py-2 font-semibold" style={{ ...controlStyle, backgroundColor: highlighted ? theme.highlightBg : theme.controlBg, color: highlighted ? theme.highlightFg : theme.activeFg }}>{highlighted ? 'Bỏ highlight' : 'Highlight'}</button>
          {authenticated ? (
            <>
              <button ref={actionRef} type="button" onClick={onExplain} disabled={loading} className="min-h-10 rounded-xl px-2 py-2 font-semibold disabled:opacity-60" style={{ backgroundColor: theme.accent, color: theme.accentFg }}>{loading ? 'Đang giải nghĩa…' : error ? 'Thử lại · Giải nghĩa' : 'Giải nghĩa'}</button>
              <button type="button" onClick={onSave} disabled={disabled} className="min-h-10 rounded-xl px-2 py-2 font-semibold disabled:opacity-60" style={{ ...controlStyle, backgroundColor: saveStatus === 'saved' ? theme.accentSoft : theme.controlBg }}>
                {saveStatus === 'explaining' ? 'Đang lấy nghĩa…' : saveStatus === 'saving' ? 'Đang lưu…' : saveStatus === 'saved' ? 'Đã lưu' : saveStatus === 'duplicate' ? 'Đã có trong Từ khó' : 'Lưu từ'}
              </button>
            </>
          ) : <Link to="/login" state={{ from: '/reading' }} className="col-span-2 rounded-xl px-3 py-2 text-center font-semibold" style={{ backgroundColor: theme.accent, color: theme.accentFg }}>Đăng nhập để tiếp tục</Link>}
        </div>
        {saveStatus === 'saved' && <p role="status" className="mt-2 text-xs font-semibold" style={{ color: theme.activeFg }}>Đã lưu từ và nghĩa</p>}
        {saveStatus === 'duplicate' && <p role="status" className="mt-2 text-xs font-semibold" style={{ color: theme.secondaryText }}>Từ đã có trong Từ khó</p>}
      </div>
    </div>, document.body,
  );
}
