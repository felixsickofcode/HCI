import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../../../components/common';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';
import type { AuthUser } from '../../../lib/api';
import type { ReadingBlock } from '../../../lib/document';
import type { SummaryItem, SummaryLength } from '../../../lib/summary';
import type { useDocumentSummary, SummaryMethod } from '../../../hooks/useDocumentSummary';

interface SummaryPanelProps {
  theme: ThemePalette;
  summary: ReturnType<typeof useDocumentSummary>;
  user: AuthUser | null;
  showingSummaryView: boolean;
  bookmarkedIds: string[];
  copiedId: string | null;
  swappedLayout?: boolean;
  originalBlocks?: ReadingBlock[];
  onToggleSwapLayout?: () => void;
  speechSupported: boolean;
  segmentOrder: Map<string, number>;
  onEnterSummaryView: () => void;
  onExitSummaryView: () => void;
  onGenerate: (force?: boolean) => void;
  onReadSummary: () => void;
  onReadItem: (itemId: string) => void;
  onCopyItem: (itemId: string, text: string) => void;
  onToggleBookmark: (itemId: string) => void;
  onFocusItem: (item: SummaryItem, openDedicatedView?: boolean) => void;
  onMethodChange: (method: SummaryMethod) => void;
  onLengthChange: (length: SummaryLength) => void;
  onOpenPreview: () => void;
  onClearHighlight: () => void;
}


export function SummaryPanel({
  theme,
  summary,
  user,
  showingSummaryView,
  bookmarkedIds,
  copiedId,
  swappedLayout = false,
  originalBlocks = [],
  onToggleSwapLayout,
  speechSupported,
  segmentOrder,
  onGenerate,
  onReadSummary,
  onReadItem,
  onCopyItem,
  onToggleBookmark,
  onFocusItem,
  onMethodChange,
  onLengthChange,
  onOpenPreview,
  onClearHighlight,
}: SummaryPanelProps) {
  const [mergedView, setMergedView] = useState(false);
  const [copiedMerged, setCopiedMerged] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
  }, []);

  const mergedParagraphs = (summary.result?.items ?? []).reduce<{ segNum: number | undefined; texts: string[] }[]>(
    (acc, item) => {
      const segNum = segmentOrder.get(item.sources[0]);
      const last = acc[acc.length - 1];
      if (last && last.segNum === segNum) {
        last.texts.push(item.text);
      } else {
        acc.push({ segNum, texts: [item.text] });
      }
      return acc;
    },
    [],
  );
  const mergedText = mergedParagraphs.map((group) => group.texts.join(' ')).join('\n\n');

  const handleCopyMerged = () => {
    if (!mergedText || !navigator.clipboard?.writeText) return;
    void navigator.clipboard.writeText(mergedText).then(() => {
      setCopiedMerged(true);
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = window.setTimeout(() => setCopiedMerged(false), 1800);
    }).catch(() => {});
  };
  return (
    <section
      role="region"
      aria-labelledby="reader-summary-heading"
      aria-live="polite"
      className="flex flex-col gap-3.5"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 id="reader-summary-heading" className="font-headline text-[17px] font-normal leading-snug">
          Tóm tắt tài liệu
        </h3>
        <div className="flex items-center gap-2">
          {summary.result && onToggleSwapLayout && (
            <button
              type="button"
              aria-pressed={swappedLayout}
              onClick={onToggleSwapLayout}
              className="reader-btn-tactile inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-label text-sm font-strong"
              style={
                swappedLayout
                  ? {
                      backgroundColor: theme.accent,
                      color: theme.accentFg,
                      boxShadow: 'var(--shadow-hover)',
                    }
                  : {
                      backgroundColor: theme.controlBg,
                      border: `1px solid ${theme.border}`,
                      color: theme.fg,
                    }
              }
            >
              <span className="material-symbols-outlined text-sm" aria-hidden="true">swap_horiz</span>
              <span>{swappedLayout ? 'Đang hoán đổi' : 'Hoán đổi khung'}</span>
            </button>
          )}
          {summary.result && summary.activeItemId && !showingSummaryView && (
            <button
              type="button"
              onClick={onClearHighlight}
              className="shrink-0 font-label text-sm font-strong underline-offset-2 hover:underline"
              style={{ color: theme.activeFg }}
            >
              Bỏ tô sáng
            </button>
          )}
        </div>
      </div>

      <div
        className="relative grid grid-cols-2 rounded-card p-1"
        role="radiogroup"
        aria-label="Phương pháp tóm tắt"
        style={{ backgroundColor: theme.controlBg, border: `1px solid ${theme.border}` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-control transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          style={{
            backgroundColor: theme.surfaceBg,
            boxShadow: 'var(--shadow-hover)',
            transform: summary.method === 'llm' ? 'translateX(100%)' : 'translateX(0%)',
          }}
        />
        {([
          { value: 'extractive', title: 'Đọc ý chính' },
          { value: 'llm', title: 'AI tóm tắt' },
        ] as const).map((option) => {
          const active = summary.method === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={summary.loading}
              onClick={() => onMethodChange(option.value)}
              className="relative z-10 rounded-control px-2.5 py-2 text-center font-label text-sm font-strong transition-colors duration-200 disabled:opacity-60"
              style={{
                backgroundColor: 'transparent',
                color: active ? theme.activeFg : theme.secondaryText,
              }}
            >
              {option.title}
            </button>
          );
        })}
      </div>

      {!user || summary.needsLogin ? (
        <div
          className="space-y-2.5 rounded-card p-3.5"
          style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
        >
          <p className="font-label text-sm leading-relaxed" style={{ color: theme.secondaryText }}>
            Tính năng tóm tắt tài liệu yêu cầu đăng nhập.
          </p>
          <Link
            to="/login"
            state={{ from: '/reading/document' }}
            className="inline-flex w-full items-center justify-center rounded-card px-3.5 py-2.5 font-label text-sm font-strong transition-opacity hover:opacity-95"
            style={{ backgroundColor: theme.accent, color: theme.accentFg }}
          >
            Đăng nhập
          </Link>
        </div>
      ) : (
        <button
          type="button"
          disabled={summary.loading}
          onClick={() => onGenerate(Boolean(summary.result))}
          className="flex w-full items-center justify-center gap-2 rounded-card px-4 py-2.5 font-label text-sm font-strong transition-opacity disabled:opacity-60"
          style={{ backgroundColor: theme.accent, color: theme.accentFg }}
        >
          <span
            className={`material-symbols-outlined text-[17px] ${summary.loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          >
            {summary.loading ? 'progress_activity' : 'auto_awesome'}
          </span>
          <span>
            {summary.loading
              ? 'Đang tóm tắt…'
              : summary.result
                ? 'Tạo lại tóm tắt'
                : 'Tạo tóm tắt'}
          </span>
        </button>
      )}

      {summary.loading && summary.progress && (
        <div
          role="status"
          aria-live="polite"
          className="space-y-2 rounded-card border border-outline-variant bg-surface-container-low p-3.5 text-on-surface"
        >
          <p className="font-label text-sm leading-relaxed text-on-surface-variant">
            Văn bản khá dài nên có thể mất thêm một chút thời gian. Bạn hãy đợi trong giây lát nhé.
          </p>
          <div className="h-2 w-full overflow-hidden rounded-full bg-surface-container-highest">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${Math.round((summary.progress.completed / summary.progress.total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {summary.error && !summary.needsLogin && (
        <div
          role="alert"
          className="rounded-card px-3 py-2.5 font-label text-sm font-emphasis leading-snug"
          style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}
        >
          {summary.error}
        </div>
      )}

      {!summary.loading && summary.result?.method === 'extractive' && summary.result.variants?.length ? (
        <div
          className="relative grid grid-cols-3 rounded-card p-1"
          role="radiogroup"
          aria-label="Độ dài tóm tắt"
          style={{ backgroundColor: theme.controlBg, border: `1px solid ${theme.border}` }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1 left-1 w-[calc(33.333%-2.67px)] rounded-control transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              backgroundColor: theme.surfaceBg,
              boxShadow: 'var(--shadow-hover)',
              transform:
                summary.length === 'short'
                  ? 'translateX(0%)'
                  : summary.length === 'medium'
                    ? 'translateX(100%)'
                    : 'translateX(200%)',
            }}
          />
          {([
            ['short', 'Ngắn'],
            ['medium', 'Vừa'],
            ['long', 'Dài'],
          ] as const).map(([len, label]) => {
            const active = summary.length === len;
            return (
              <button
                key={len}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onLengthChange(len)}
                className="relative z-10 rounded-control px-2 py-1.5 text-center font-label text-sm font-strong transition-colors duration-200"
                style={{
                  backgroundColor: 'transparent',
                  color: active ? theme.activeFg : theme.secondaryText,
                }}
              >
                {label}
              </button>
            );
          })}
        </div>
      ) : null}

      {!summary.loading && summary.result && (
        <div className="flex flex-col gap-3">
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-card px-3 py-2.5 font-label"
            style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
          >
            <span className="text-sm font-strong" style={{ color: theme.fg }}>
              {summary.result.items.length} ý chính
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-pressed={mergedView}
                onClick={() => setMergedView((prev) => !prev)}
                className="reader-btn-tactile inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-label text-sm font-strong"
                style={
                  mergedView
                    ? {
                        backgroundColor: theme.accentSoft,
                        border: `1px solid ${theme.accent}`,
                        color: theme.activeFg,
                      }
                    : {
                        backgroundColor: theme.controlBg,
                        border: `1px solid ${theme.border}`,
                        color: theme.fg,
                      }
                }
              >
                <span className="material-symbols-outlined text-sm" aria-hidden="true">
                  {mergedView ? 'view_agenda' : 'merge_type'}
                </span>
                <span>{mergedView ? 'Tách ý' : 'Ghép ý'}</span>
              </button>
              {speechSupported && (
                <button
                  type="button"
                  onClick={onReadSummary}
                  className="reader-btn-tactile inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-label text-sm font-strong hover:opacity-95"
                  style={{ backgroundColor: theme.accent, color: theme.accentFg }}
                >
                  <span className="material-symbols-outlined text-sm" aria-hidden="true">play_arrow</span>
                  <span>Nghe ý chính</span>
                </button>
              )}
            </div>
          </div>

          <div
            className={`grid transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              mergedView ? 'grid-rows-[1fr] opacity-100 translate-y-0' : 'grid-rows-[0fr] opacity-0 -translate-y-1 pointer-events-none'
            }`}
            aria-hidden={!mergedView}
          >
            <div className="overflow-hidden">
              <div
                className="rounded-card p-4 shadow-card-subtle"
                style={{
                  backgroundColor: theme.surfaceBg,
                  border: `1.5px solid ${theme.accent}`,
                }}
              >
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-label text-sm font-bold" style={{ color: theme.activeFg }}>
                    <span className="material-symbols-outlined text-base" aria-hidden="true">article</span>
                    Bản ghép liền mạch
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleCopyMerged}
                    className={`min-h-0 px-2.5 py-1 hover:bg-surface-container dark:hover:bg-white/[0.08] ${
                      copiedMerged ? '!text-primary' : '!text-on-surface-variant'
                    }`}
                  >
                    <span className="material-symbols-outlined text-sm" aria-hidden="true">
                      {copiedMerged ? 'check' : 'content_copy'}
                    </span>
                    <span>{copiedMerged ? 'Đã chép' : 'Sao chép'}</span>
                  </Button>
                </div>
                <div className="space-y-3 font-body text-[15px] leading-[1.75]" style={{ color: theme.fg }}>
                  {mergedParagraphs.map((group, idx) => (
                    <p key={`${group.segNum ?? 'none'}-${idx}`}>{group.texts.join(' ')}</p>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={onOpenPreview}
              className="flex w-full items-center justify-center gap-2 rounded-card px-3 py-2 font-label text-sm font-strong transition-colors"
              style={{
                backgroundColor: theme.controlBg,
                border: `1px solid ${theme.border}`,
                color: theme.fg,
              }}
            >
              <span
                className="material-symbols-outlined text-[17px]"
                style={{ color: theme.activeFg }}
                aria-hidden="true"
              >
                preview
              </span>
              <span>Xem &amp; xuất bản hoàn chỉnh</span>
            </button>
          </div>

          <div
            className="flex items-center justify-between gap-2 rounded-card px-3.5 py-2.5"
            style={{
              backgroundColor: theme.accentSoft,
              border: `1px solid ${theme.accent}`,
            }}
          >
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]" style={{ color: theme.activeFg }} aria-hidden="true">
                auto_awesome
              </span>
              <span className="font-label text-sm font-bold" style={{ color: theme.activeFg }}>
                {summary.result.items.length} ý chính nổi bật
              </span>
            </div>
            <span className="font-label text-sm font-emphasis" style={{ color: theme.activeFg }}>
              {summary.method === 'llm' ? 'AI tóm tắt' : 'Đọc ý chính'}
            </span>
          </div>

          {swappedLayout ? (
            <div
              key={`orig-${summary.method}-${summary.length}`}
              className="reader-content-swap space-y-3 rounded-card p-4"
              style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
            >
              <div className="flex items-center justify-between gap-2 border-b pb-2" style={{ borderColor: theme.hair }}>
                <span className="inline-flex items-center gap-1.5 font-label text-sm font-bold" style={{ color: theme.activeFg }}>
                  <span className="material-symbols-outlined text-base" aria-hidden="true">menu_book</span>
                  Văn bản gốc (đối chiếu)
                </span>
                <span className="font-label text-sm" style={{ color: theme.secondaryText }}>
                  Tóm tắt đang ở khung chính
                </span>
              </div>
              <div className="space-y-3 font-body text-[15px] leading-[1.75]" style={{ color: theme.fg }}>
                {originalBlocks
                  .filter((block) => block.text.trim().length > 0)
                  .map((block) => (
                    <p key={block.id} className={block.type === 'heading' ? 'font-headline text-base font-bold' : ''}>
                      {block.text}
                    </p>
                  ))}
              </div>
            </div>
          ) : (
            <ol
              key={`sum-${summary.method}-${summary.length}`}
              className="reader-content-swap list-none space-y-3.5 p-0"
              aria-label="Danh sách câu cốt lõi"
            >
            {summary.result.items.map((item, idx) => {
              const active = summary.activeItemId === item.id;
              const bookmarked = bookmarkedIds.includes(item.id);
              const copied = copiedId === item.id;
              const segNum = segmentOrder.get(item.sources[0]);
              return (
                <li
                  key={item.id}
                  className={`group rounded-card p-4 text-on-surface shadow-ui-float transition-colors duration-200 ${
                    bookmarked
                      ? 'bg-tertiary-fixed ring-2 ring-tertiary'
                      : active
                        ? 'bg-surface-container-lowest ring-1 ring-primary/50'
                        : 'bg-surface-container-lowest'
                  }`}
                >
                  <div className="mb-2 flex items-center justify-between gap-2 font-label text-sm font-bold">
                    <button
                      type="button"
                      aria-pressed={active}
                      onClick={() => onFocusItem(item)}
                      className="inline-flex items-center gap-2 text-left transition-transform duration-150 active:scale-[0.97]"
                      style={{ color: bookmarked ? theme.warningFg : theme.activeFg }}
                    >
                      <span
                        className={`inline-flex h-5 min-w-[24px] items-center justify-center rounded-control px-1.5 text-sm font-bold ${
                          bookmarked
                            ? 'bg-tertiary-fixed-dim text-on-tertiary-fixed'
                            : active
                              ? 'bg-primary text-on-primary'
                              : 'bg-surface-container-lowest text-on-surface'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      {bookmarked && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-tertiary-fixed-dim px-2 py-0.5 text-sm font-bold uppercase tracking-wide text-on-tertiary-fixed">
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">flag</span>
                          Đã đánh dấu
                        </span>
                      )}
                      <span className="font-normal" style={{ color: active ? theme.activeFg : theme.secondaryText }}>
                        {segNum ? `Đoạn ${segNum}` : 'Nguồn'}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 transition-opacity">
                      {speechSupported && (
                        <Button
                          type="button"
                          variant="ghost"
                          title="Nghe ý này"
                          aria-label={`Nghe ý ${idx + 1}`}
                          onClick={() => onReadItem(item.id)}
                          className="reader-btn-tactile h-9 w-9 min-h-0 !p-0 !text-on-surface-variant hover:bg-surface-container dark:hover:bg-white/[0.08]"
                        >
                          <span className="material-symbols-outlined text-base" aria-hidden="true">volume_up</span>
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        title={copied ? 'Đã sao chép' : 'Sao chép'}
                        aria-label={`Sao chép ý ${idx + 1}`}
                        onClick={() => onCopyItem(item.id, item.text)}
                        className={`h-9 w-9 min-h-0 !p-0 hover:bg-surface-container dark:hover:bg-white/[0.08] ${
                          copied ? '!text-primary' : '!text-on-surface-variant'
                        }`}
                      >
                        <span className="material-symbols-outlined text-base" aria-hidden="true">
                          {copied ? 'check' : 'content_copy'}
                        </span>
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        title={bookmarked ? 'Bỏ đánh dấu' : 'Đánh dấu'}
                        aria-label={`Đánh dấu ý ${idx + 1}`}
                        aria-pressed={bookmarked}
                        onClick={() => onToggleBookmark(item.id)}
                        className={`h-9 w-9 min-h-0 !p-0 hover:bg-surface-container dark:hover:bg-white/[0.08] ${
                          bookmarked ? '!text-on-tertiary-fixed' : '!text-on-surface-variant'
                        }`}
                      >
                        <span className="material-symbols-outlined text-base" aria-hidden="true">flag</span>
                      </Button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onFocusItem(item)}
                    className="block w-full text-left font-body text-[15px] leading-[1.7] transition-opacity duration-150 active:opacity-80"
                  >
                    {item.text}
                  </button>
                </li>
              );
            })}
          </ol>
          )}
        </div>
      )}
    </section>
  );
}
