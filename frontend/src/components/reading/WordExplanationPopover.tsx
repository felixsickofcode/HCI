import { useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { ExplanationResponse, WordSelection } from '../../lib/assist';
import { THEMES, type ThemePalette } from '../../context/DisplaySettingsProvider';
import { useWordPopoverPosition } from './useWordPopoverPosition';
import './word-popover.css';

export type PopoverCloseReason = 'restore-focus' | 'outside';

function contextParts(selection: WordSelection) {
  const { contextText: text, start, end } = selection;
  const sentences = typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter('vi', { granularity: 'sentence' }).segment(text), part => part.index)
    : Array.from(text.matchAll(/[^.!?…\n]+[.!?…]*|\n+/gu), match => match.index);
  const left = sentences.findLast(index => index <= start) ?? 0;
  const right = sentences.find(index => index >= end) ?? text.length;
  return { before: text.slice(left, start).trimStart(), word: text.slice(start, end), after: text.slice(end, right).trimEnd() };
}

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
  const context = contextParts(selection);
  const saveLabel = saveStatus === 'explaining' ? 'Đang lấy nghĩa…'
    : saveStatus === 'saving' ? 'Đang lưu…'
    : saveStatus === 'saved' ? 'Đã lưu vào Từ khó'
    : saveStatus === 'duplicate' ? 'Đã có trong Từ khó' : 'Lưu vào Từ khó';
  const saved = saveStatus === 'saved' || saveStatus === 'duplicate';
  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      tabIndex={-1}
      aria-label={`Giải nghĩa ${selection.selectedText}`}
      className="word-explanation-popover invisible fixed z-[80] flex w-[min(390px,calc(100vw-24px))] max-h-[calc(100vh-24px)] flex-col overflow-hidden rounded-2xl font-body text-sm"
      style={{
        backgroundColor: theme.panelBg, color: theme.fg, border: `1px solid ${theme.borderStrong}`,
        boxShadow: theme.isDark ? '0 12px 36px rgba(0, 0, 0, 0.3)' : '0 10px 34px rgba(27, 28, 29, 0.12)',
        '--word-popover-hover-bg': theme.hoverBg,
        '--word-popover-focus': theme.accent,
      } as CSSProperties}
    >
      <div className="flex shrink-0 items-start justify-between gap-3 px-4 pt-4">
        <strong className="max-h-24 min-w-0 overflow-y-auto break-words text-[24px] font-semibold leading-[1.3] tracking-[-0.02em]">{selection.selectedText}</strong>
        <button type="button" onClick={() => onClose('restore-focus')} aria-label="Đóng giải nghĩa" className="word-popover-tool flex h-8 w-8 shrink-0 items-center justify-center rounded-lg" style={{ color: theme.secondaryText }}>
          <span className="material-symbols-outlined w-[19px] overflow-hidden text-[19px] leading-none" aria-hidden="true">close</span>
        </button>
      </div>

      <div role="group" className="flex shrink-0 flex-wrap items-center gap-1 px-3 pb-1 pt-2" aria-label="Thao tác với từ đã chọn">
        <button type="button" onClick={onRead} aria-label="Đọc phần đã chọn" disabled={!speechSupported} className="word-popover-tool inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 py-1 font-medium disabled:opacity-50" style={{ color: speechSupported ? theme.activeFg : theme.secondaryText }}>
          <span className="material-symbols-outlined w-[18px] shrink-0 overflow-hidden text-[17px] leading-none" aria-hidden="true">volume_up</span>Nghe
        </button>
        <button ref={highlightRef} type="button" onClick={onToggleHighlight} aria-pressed={highlighted} title="Đánh dấu trong tài liệu đang mở" className="word-popover-tool inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 py-1 font-medium" style={{ backgroundColor: highlighted ? theme.highlightBg : undefined, color: highlighted ? theme.highlightFg : theme.activeFg }}>
          <span className="material-symbols-outlined w-[18px] shrink-0 overflow-hidden text-[17px] leading-none" aria-hidden="true">border_color</span>{highlighted ? 'Bỏ đánh dấu' : 'Đánh dấu'}
        </button>
        {authenticated && (
          <button ref={actionRef} type="button" onClick={onExplain} disabled={loading} className="word-popover-tool inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2 py-1 font-medium disabled:opacity-50" style={{ color: theme.activeFg }}>
            <span className="material-symbols-outlined w-[18px] shrink-0 overflow-hidden text-[17px] leading-none" aria-hidden="true">auto_awesome</span>{loading ? 'Đang giải nghĩa…' : error ? 'Thử lại · Giải nghĩa' : 'Giải nghĩa'}
          </button>
        )}
      </div>

      <div ref={bodyRef} tabIndex={0} role="region" aria-label="Nội dung giải nghĩa" className="min-h-0 flex-1 overflow-y-auto overscroll-contain outline-offset-[-2px]" style={{ scrollbarGutter: 'stable' }}>
        <div ref={contentRef} className="space-y-4 break-words px-4 py-3">
          {!result && !loading && !error && <p className="text-[16px] leading-[1.7]" style={{ color: theme.secondaryText }}>Giải nghĩa từ này theo câu bạn đang đọc.</p>}
          {!speechSupported && <p className="text-xs" style={{ color: theme.secondaryText }}>Trình duyệt không hỗ trợ giọng đọc.</p>}
          {loading && <p role="status" className="text-xs font-medium" style={{ color: theme.secondaryText }}>Đang giải nghĩa…</p>}
          {error && <p role="alert" className="rounded-lg px-2.5 py-1.5 text-xs font-medium" style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}>{error}</p>}
          {saveError && <p role="alert" className="rounded-lg px-2.5 py-1.5 text-xs font-medium" style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}>{saveError}</p>}
          {result && (
            <div className="space-y-4">
              <p className="text-[17px] leading-[1.65]">{result.meaning}</p>
              <div className="rounded-xl px-3 py-2.5" style={{ backgroundColor: theme.surfaceBg, borderLeft: `2px solid ${theme.accent}` }}>
                <p className="mb-1 text-[13px] font-semibold">Ví dụ</p>
                <p className="text-[16px] leading-[1.6]" style={{ color: theme.secondaryText }}>{result.example}</p>
              </div>
            </div>
          )}
          <details className="word-popover-context" key={`${selection.segmentId}:${selection.start}:${selection.end}`}>
            <summary className="w-fit cursor-pointer text-[13px] font-medium" style={{ color: theme.activeFg }}>Xem câu gốc</summary>
            <p className="mt-2 whitespace-pre-wrap text-[14px] leading-[1.65]" style={{ color: theme.secondaryText }}>
              “{context.before}<mark className="rounded px-0.5" style={{ backgroundColor: theme.accentSoft, color: theme.fg }}>{context.word}</mark>{context.after}”
            </p>
          </details>
        </div>
      </div>

      <div className="shrink-0 px-4 pb-3 pt-1" style={{ borderTop: `1px solid ${theme.border}` }}>
        <p className="word-popover-scroll-hint mb-0.5 h-3.5 text-center text-[11px]" style={{ color: theme.secondaryText }}>Cuộn để xem thêm ↓</p>
        {authenticated ? (
          <button type="button" onClick={onSave} disabled={disabled || saved} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-[10px] px-3 py-2.5 font-medium disabled:opacity-70" style={{ backgroundColor: saved ? theme.accentSoft : theme.accent, color: saved ? theme.activeFg : theme.accentFg }}>
            <span className="material-symbols-outlined w-[18px] shrink-0 overflow-hidden text-[18px] leading-none" aria-hidden="true">{saved ? 'bookmark_added' : 'bookmark_add'}</span>{saveLabel}
          </button>
        ) : <Link to="/login" state={{ from: '/reading' }} className="flex min-h-11 w-full items-center justify-center rounded-[10px] px-3 py-2.5 text-center font-medium" style={{ backgroundColor: theme.accent, color: theme.accentFg }}>Đăng nhập để tiếp tục</Link>}
        <p role={saved ? 'status' : undefined} className="mt-2 text-[12px] leading-[1.55]" style={{ color: theme.secondaryText }}>
          {saveStatus === 'saved' ? 'Đã lưu từ và nghĩa' : saveStatus === 'duplicate' ? 'Từ đã có trong Từ khó' : result ? 'Giải thích bằng AI · Đối chiếu với ngữ cảnh khi cần.' : 'Giải nghĩa sẽ gửi từ và câu ngữ cảnh tới dịch vụ AI.'}
        </p>
      </div>
    </div>, document.body,
  );
}
