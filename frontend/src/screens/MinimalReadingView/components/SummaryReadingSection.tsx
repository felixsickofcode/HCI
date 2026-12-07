import type { CSSProperties, RefObject } from 'react';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';
import type { ReadingDocument } from '../../../lib/document';
import { countWords } from '../../../lib/document';
import type { SpeechBoundaryEvent } from '../../../lib/speech';
import type { SummaryItem } from '../../../lib/summary';
import type { SummaryMethod } from '../../../hooks/useDocumentSummary';
import { renderMirrorText } from '../../../lib/mirror-letters';
import { RULER_ANCHOR_RATIO } from '../FixedReadingRuler';

interface SummaryReadingSectionProps {
  doc: ReadingDocument;
  theme: ThemePalette;
  items: SummaryItem[];
  summaryMethod: SummaryMethod;
  mirrorLetters: boolean;
  /** Kiểu chữ vùng đọc (fontFamily/fontSize/lineHeight/letterSpacing/wordSpacing). */
  typography: CSSProperties;
  activeBoundary: SpeechBoundaryEvent | null;
  /** Ý tóm tắt đang được tô sáng (đi nhanh / đối chiếu nguồn). */
  selectedItemId: string | null;
  bookmarkedIds: string[];
  copiedId: string | null;
  copyError: string;
  openMenuId: string | null;
  menuRef: RefObject<HTMLDivElement | null>;
  bodyRef: RefObject<HTMLDivElement | null>;
  rulerEnabled: boolean;
  speechSupported: boolean;
  sourcePreview: string;
  onBack: () => void;
  onBackToTop: () => void;
  onSelectItem: (item: SummaryItem) => void;
  onReadItem: (itemId: string) => void;
  onCopyItem: (itemId: string, text: string) => void;
  onToggleBookmark: (itemId: string) => void;
  onOpenSources: (itemId: string) => void;
  onOpenMenuChange: (openMenuId: string | null) => void;
  onRememberTarget: (target: EventTarget | null) => void;
}

// Chế độ xem tóm tắt tập trung (FR-08): mỗi ý là một thẻ có thể nghe riêng,
// sao chép, đánh dấu hoặc nhảy về đoạn nguồn trong tài liệu gốc.
export function SummaryReadingSection({
  doc,
  theme,
  items,
  summaryMethod,
  mirrorLetters,
  typography,
  activeBoundary,
  selectedItemId,
  bookmarkedIds,
  copiedId,
  copyError,
  openMenuId,
  menuRef,
  bodyRef,
  rulerEnabled,
  speechSupported,
  sourcePreview,
  onBack,
  onBackToTop,
  onSelectItem,
  onReadItem,
  onCopyItem,
  onToggleBookmark,
  onOpenSources,
  onOpenMenuChange,
  onRememberTarget,
}: SummaryReadingSectionProps) {
  const anchorCqh = `${Math.round(RULER_ANCHOR_RATIO * 100)}cqh`;
  const trailingCqh = `${100 - Math.round(RULER_ANCHOR_RATIO * 100)}cqh`;

  return (
    <section aria-label="Tóm tắt tài liệu" className="relative">
      <div style={rulerEnabled ? { minHeight: anchorCqh } : undefined}>
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={onBack}
              className="reader-surface-btn mb-4 inline-flex items-center gap-2 rounded-card px-3 py-2 font-label text-xs font-strong"
            >
              <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_back</span>
              Quay lại tài liệu
            </button>
            <div
              className="w-fit rounded-full px-3 py-1 font-label text-xs font-strong uppercase tracking-[0.2em]"
              style={{ color: theme.badgeText, backgroundColor: theme.badgeBg }}
            >
              {summaryMethod === 'llm' ? 'Tóm tắt bằng AI' : 'Đọc ý chính'}
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToTop}
            className="flex max-w-[min(100%,16rem)] items-center gap-3 rounded-card p-2 text-left transition-colors"
            style={{
              backgroundColor: theme.surfaceBg,
              border: `1px solid ${theme.border}`,
              color: theme.fg,
            }}
            aria-label="Thu nhỏ tài liệu gốc; bấm để quay lại"
          >
            <span
              aria-hidden="true"
              className="h-14 w-11 shrink-0 overflow-hidden rounded-control p-1.5 text-[4px] leading-[1.45] opacity-80"
              style={{
                backgroundColor: theme.controlBg,
                border: `1px solid ${theme.border}`,
                color: theme.secondaryText,
              }}
            >
              <span
                className="mb-1 block h-1 w-6 rounded"
                style={{ backgroundColor: theme.accent }}
              />
              {sourcePreview.slice(0, 220)}
            </span>
            <span className="min-w-0 font-label">
              <span className="block text-xs uppercase tracking-wider" style={{ color: theme.secondaryText }}>
                Tài liệu gốc
              </span>
              <span className="block truncate text-xs font-strong">{doc.title}</span>
              <span className="block text-xs font-strong" style={{ color: theme.activeFg }}>
                Bấm để quay lại
              </span>
            </span>
          </button>
        </div>

        <h1
          className="mb-2 break-words text-[clamp(26px,4.5vw,40px)] font-strong leading-[1.35] tracking-[-0.02em]"
          style={{ fontFamily: typography.fontFamily }}
        >
          {doc.title}
        </h1>
        <p className="mb-6 font-label text-xs sm:text-sm" style={{ color: theme.secondaryText }}>
          {items.length} ý chính ·{' '}
          {countWords(items.map((item) => item.text).join(' ')).toLocaleString('vi-VN')} từ
        </p>
      </div>

      <div
        ref={bodyRef}
        onFocusCapture={(e) => onRememberTarget(e.target)}
        onPointerDownCapture={(e) => onRememberTarget(e.target)}
        className="reading-body relative w-full text-left"
        style={{ ...typography, backgroundColor: theme.bg, color: theme.fg }}
      >
        <div className="space-y-4 break-words" role="list" aria-label="Các ý tóm tắt">
          {items.map((item, idx) => {
            let offset = 0;
            const segmentId = `summary-${item.id}`;
            const isBookmarked = bookmarkedIds.includes(item.id);
            const isSelected = item.id === selectedItemId;
            const tokens = item.text.split(/(\s+)/).filter(Boolean).map((token, tokenIndex) => {
              const start = offset;
              offset += token.length;
              if (/^\s+$/.test(token)) return <span key={tokenIndex}>{token}</span>;
              const active = activeBoundary?.segmentId === segmentId
                && start < activeBoundary.charIndex + activeBoundary.charLength
                && offset > activeBoundary.charIndex;
              return (
                <span
                  key={tokenIndex}
                  data-token-start={start}
                  data-token-end={offset}
                  aria-current={active ? 'true' : undefined}
                  className={active ? 'reader-word-active px-0.5' : undefined}
                >
                  {active ? token : renderMirrorText(token, mirrorLetters)}
                </span>
              );
            });
            return (
              <article
                key={item.id}
                role="listitem"
                data-segment-id={segmentId}
                data-segment-text={item.text}
                data-block-type="paragraph"
                aria-current={isSelected ? 'location' : undefined}
                tabIndex={0}
                onClick={() => onSelectItem(item)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onSelectItem(item);
                  }
                }}
                className="relative cursor-pointer rounded-card p-4 pr-14 transition-colors sm:p-5"
                style={{
                  backgroundColor: isSelected
                    ? theme.accentSoft
                    : isBookmarked
                      ? theme.warningBg
                      : theme.surfaceBg,
                  border: isSelected
                    ? `1.5px solid ${theme.accent}`
                    : isBookmarked
                      ? `1.5px solid ${theme.warningBorder}`
                      : `1px solid ${theme.border}`,
                  color: isBookmarked && !isSelected ? theme.warningFg : theme.fg,
                }}
              >
                <div className="mb-2 flex flex-wrap items-center gap-2 font-label text-xs">
                  <span
                    className="rounded-control px-2 py-0.5 font-bold"
                    style={{ backgroundColor: theme.controlBg, color: theme.activeFg }}
                  >
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  {isBookmarked && (
                    <span
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-strong"
                      style={{
                        backgroundColor: theme.warningBg,
                        border: `1px solid ${theme.warningBorder}`,
                        color: theme.warningFg,
                      }}
                    >
                      <span className="material-symbols-outlined text-sm" aria-hidden="true">flag</span>
                      Đã đánh dấu để xem lại
                    </span>
                  )}
                </div>
                <p className="whitespace-pre-line">{tokens}</p>
                {copiedId === item.id && (
                  <span role="status" className="mt-2.5 block font-label text-xs font-strong" style={{ color: theme.activeFg }}>
                    Đã sao chép ý này.
                  </span>
                )}

                <div
                  ref={openMenuId === item.id ? menuRef : undefined}
                  className="absolute right-2.5 top-2.5"
                  onClick={(event) => event.stopPropagation()}
                >
                  <button
                    type="button"
                    aria-label="Tùy chọn ý tóm tắt"
                    aria-haspopup="menu"
                    aria-expanded={openMenuId === item.id}
                    onClick={() => onOpenMenuChange(openMenuId === item.id ? null : item.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-control transition-colors"
                    style={{ backgroundColor: theme.controlBg, color: theme.secondaryText }}
                  >
                    <span className="material-symbols-outlined">more_horiz</span>
                  </button>
                  {openMenuId === item.id && (
                    <div
                      role="menu"
                      aria-label="Tùy chọn ý tóm tắt"
                      className="absolute right-0 top-10 z-30 w-56 rounded-card p-1.5 font-label text-sm shadow-ui-float"
                      style={{
                        backgroundColor: theme.panelBg,
                        border: `1px solid ${theme.border}`,
                        color: theme.fg,
                      }}
                    >
                      <button
                        role="menuitem"
                        type="button"
                        disabled={!speechSupported}
                        onClick={() => onReadItem(item.id)}
                        className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left transition-colors disabled:opacity-50"
                        style={{ color: theme.fg }}
                      >
                        <span className="material-symbols-outlined text-base" style={{ color: theme.activeFg }}>volume_up</span>
                        Đọc ý này
                      </button>
                      <button
                        role="menuitem"
                        type="button"
                        onClick={() => onCopyItem(item.id, item.text)}
                        className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left transition-colors"
                        style={{ color: theme.fg }}
                      >
                        <span className="material-symbols-outlined text-base" style={{ color: theme.activeFg }}>content_copy</span>
                        Sao chép ý
                      </button>
                      <button
                        role="menuitem"
                        type="button"
                        onClick={() => onToggleBookmark(item.id)}
                        className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left transition-colors"
                        style={{ color: theme.fg }}
                      >
                        <span className="material-symbols-outlined text-base" style={{ color: theme.activeFg }}>
                          {isBookmarked ? 'bookmark_remove' : 'bookmark_add'}
                        </span>
                        {isBookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu để xem lại'}
                      </button>
                      <button
                        role="menuitem"
                        type="button"
                        onClick={() => onOpenSources(item.id)}
                        className="flex w-full items-center gap-2 rounded-control px-3 py-2 text-left transition-colors"
                        style={{ color: theme.fg }}
                      >
                        <span className="material-symbols-outlined text-base" style={{ color: theme.activeFg }}>format_list_bulleted</span>
                        Xem nguồn ({item.sources.length})
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        {copyError && (
          <p
            role="alert"
            className="mt-3 rounded-card px-3 py-2 font-label text-sm"
            style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}
          >
            {copyError}
          </p>
        )}
      </div>

      <div style={rulerEnabled ? { minHeight: trailingCqh } : undefined} />
    </section>
  );
}
