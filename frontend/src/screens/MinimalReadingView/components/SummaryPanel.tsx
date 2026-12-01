import { Link } from 'react-router-dom';
import type { ThemePalette } from '../../../context/DisplaySettingsProvider';
import type { AuthUser } from '../../../lib/api';
import type { SummaryItem, SummaryLength } from '../../../lib/summary';
import type { useDocumentSummary, SummaryMethod } from '../../../hooks/useDocumentSummary';

interface SummaryPanelProps {
  theme: ThemePalette;
  summary: ReturnType<typeof useDocumentSummary>;
  user: AuthUser | null;
  showingSummaryView: boolean;
  bookmarkedIds: string[];
  speechSupported: boolean;
  segmentOrder: Map<string, number>;
  onEnterSummaryView: () => void;
  onExitSummaryView: () => void;
  onGenerate: (force?: boolean) => void;
  onReadSummary: () => void;
  onFocusItem: (item: SummaryItem, openDedicatedView?: boolean) => void;
  onMethodChange: (method: SummaryMethod) => void;
  onLengthChange: (length: SummaryLength) => void;
  onOpenPreview: () => void;
  onClearHighlight: () => void;
}

// Nội dung tab "Tóm tắt": phương pháp, độ dài, danh sách ý chính, điều hướng nhanh.
// Giữ nguyên toàn bộ tính năng FR-08 của bản trước, chỉ thay lớp trình bày.
export function SummaryPanel({
  theme,
  summary,
  user,
  showingSummaryView,
  bookmarkedIds,
  speechSupported,
  segmentOrder,
  onEnterSummaryView,
  onExitSummaryView,
  onGenerate,
  onReadSummary,
  onFocusItem,
  onMethodChange,
  onLengthChange,
  onOpenPreview,
  onClearHighlight,
}: SummaryPanelProps) {
  return (
    <section
      role="region"
      aria-labelledby="reader-summary-heading"
      aria-live="polite"
      className="flex flex-col gap-3.5"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 id="reader-summary-heading" className="font-headline text-[18px] font-normal leading-snug">
            Tóm tắt tài liệu
          </h3>
          <p className="mt-0.5 font-label text-[13px] leading-relaxed" style={{ color: theme.secondaryText }}>
            Chọn cách rút ý chính, đối chiếu câu nguồn hoặc mở chế độ đọc tóm tắt riêng.
          </p>
        </div>
        {summary.result && summary.activeItemId && !showingSummaryView && (
          <button
            type="button"
            onClick={onClearHighlight}
            className="shrink-0 font-label text-[11px] font-semibold underline-offset-2 hover:underline"
            style={{ color: theme.activeFg }}
          >
            Bỏ tô sáng
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Phương pháp tóm tắt">
        {([
          { value: 'extractive', title: 'Đọc ý chính', desc: 'Rút gọn câu cốt lõi' },
          { value: 'llm', title: 'AI tóm tắt', desc: 'Diễn đạt mạch lạc' },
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
              className="rounded-xl px-3 py-2.5 text-left font-label text-xs transition-colors disabled:opacity-60"
              style={
                active
                  ? {
                      backgroundColor: theme.accentSoft,
                      border: `1.5px solid ${theme.accent}`,
                      color: theme.activeFg,
                    }
                  : {
                      backgroundColor: theme.controlBg,
                      border: `1px solid ${theme.border}`,
                      color: theme.fg,
                    }
              }
            >
              <span className="block font-semibold">{option.title}</span>
              <span
                className="mt-0.5 block text-[11px]"
                style={{ color: active ? theme.activeFg : theme.secondaryText }}
              >
                {option.desc}
              </span>
            </button>
          );
        })}
      </div>

      {!user || summary.needsLogin ? (
        <div
          className="space-y-2.5 rounded-2xl p-3.5"
          style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
        >
          <p className="font-label text-xs leading-relaxed" style={{ color: theme.secondaryText }}>
            Tính năng tóm tắt tài liệu yêu cầu đăng nhập.
          </p>
          <Link
            to="/login"
            state={{ from: '/reading' }}
            className="inline-flex w-full items-center justify-center rounded-xl px-3.5 py-2.5 font-label text-xs font-semibold transition-opacity hover:opacity-95"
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
          className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-label text-xs font-semibold transition-opacity disabled:opacity-60"
          style={{ backgroundColor: theme.accent, color: theme.accentFg }}
        >
          <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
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

      {summary.error && !summary.needsLogin && (
        <div
          role="alert"
          className="rounded-xl px-3 py-2.5 font-label text-xs font-medium leading-snug"
          style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}
        >
          {summary.error}
        </div>
      )}

      {summary.result?.method === 'extractive' && summary.result.variants?.length ? (
        <fieldset
          className="space-y-2 rounded-2xl p-3"
          style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
        >
          <legend className="px-1 font-label text-xs font-semibold" style={{ color: theme.fg }}>
            Độ dài tóm tắt
          </legend>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Độ dài tóm tắt">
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
                  className="rounded-lg px-2 py-2 font-label text-xs transition-colors"
                  style={
                    active
                      ? {
                          backgroundColor: theme.accentSoft,
                          border: `1.5px solid ${theme.accent}`,
                          color: theme.activeFg,
                          fontWeight: 700,
                        }
                      : {
                          backgroundColor: theme.controlBg,
                          border: `1px solid ${theme.border}`,
                          color: theme.fg,
                        }
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
      ) : null}

      {summary.result && (
        <div className="flex flex-col gap-3">
          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3 py-2.5 font-label"
            style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
          >
            <span className="text-xs font-semibold" style={{ color: theme.fg }}>
              {summary.result.items.length} ý chính
            </span>
            <div className="flex items-center gap-1.5">
              {speechSupported && (
                <button
                  type="button"
                  onClick={onReadSummary}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-label text-[11px] font-semibold transition-opacity hover:opacity-95"
                  style={{ backgroundColor: theme.accent, color: theme.accentFg }}
                >
                  <span className="material-symbols-outlined text-[14px]" aria-hidden="true">play_arrow</span>
                  <span>Nghe ý chính</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={() => (showingSummaryView ? onExitSummaryView() : onEnterSummaryView())}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 font-label text-xs font-semibold transition-colors"
              style={{
                backgroundColor: showingSummaryView ? theme.surfaceBg : theme.accentSoft,
                border: `1px solid ${showingSummaryView ? theme.border : theme.accent}`,
                color: showingSummaryView ? theme.fg : theme.activeFg,
              }}
            >
              <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                {showingSummaryView ? 'menu_book' : 'article'}
              </span>
              <span>{showingSummaryView ? 'Quay lại tài liệu gốc' : 'Mở bản tóm tắt tập trung'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenPreview}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 font-label text-xs font-semibold transition-colors"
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
            className="space-y-2 rounded-2xl p-3"
            style={{ backgroundColor: theme.surfaceBg, border: `1px solid ${theme.border}` }}
          >
            <p className="font-label text-xs font-semibold" style={{ color: theme.fg }}>
              Đi nhanh tới ý tóm tắt
            </p>
            <div
              className="grid max-h-32 grid-cols-5 gap-1.5 overflow-y-auto"
              role="group"
              aria-label="Chọn block tóm tắt"
            >
              {summary.result.items.map((item, index) => {
                const selected = summary.activeItemId === item.id;
                const bookmarked = bookmarkedIds.includes(item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Đi tới ý ${index + 1}`}
                    aria-pressed={selected}
                    onClick={() => onFocusItem(item)}
                    className="flex h-8 items-center justify-center gap-1 rounded-lg font-label text-xs font-semibold transition-colors"
                    style={
                      selected
                        ? {
                            backgroundColor: theme.accent,
                            border: `1.5px solid ${theme.accent}`,
                            color: theme.accentFg,
                          }
                        : bookmarked
                          ? {
                              backgroundColor: theme.warningBg,
                              border: `1.5px solid ${theme.warningBorder}`,
                              color: theme.warningFg,
                            }
                          : {
                              backgroundColor: theme.controlBg,
                              border: `1px solid ${theme.border}`,
                              color: theme.fg,
                            }
                    }
                  >
                    {bookmarked && (
                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">flag</span>
                    )}
                    {index + 1}
                  </button>
                );
              })}
            </div>
          </div>

          <ol className="list-none space-y-2 p-0" aria-label="Danh sách câu cốt lõi">
            {summary.result.items.map((item, idx) => {
              const active = summary.activeItemId === item.id;
              const bookmarked = bookmarkedIds.includes(item.id);
              const segNum = segmentOrder.get(item.sources[0]);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onFocusItem(item)}
                    className="w-full space-y-1.5 rounded-2xl p-3 text-left transition-colors"
                    style={{
                      backgroundColor: active ? theme.accentSoft : theme.surfaceBg,
                      border: active
                        ? `1.5px solid ${theme.accent}`
                        : bookmarked
                          ? `1.5px solid ${theme.warningBorder}`
                          : `1px solid ${theme.border}`,
                      color: theme.fg,
                    }}
                  >
                    <span className="flex items-center justify-between gap-2 font-label text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1" style={{ color: theme.activeFg }}>
                        {bookmarked && (
                          <span
                            className="material-symbols-outlined text-[13px]"
                            style={{ color: theme.warningFg }}
                            aria-label="Đã đánh dấu"
                          >
                            flag
                          </span>
                        )}
                        Ý chính {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span style={{ color: active ? theme.activeFg : theme.secondaryText }}>
                        {segNum ? `Đoạn ${segNum}` : 'Nguồn'}{active ? ' ✓' : ' →'}
                      </span>
                    </span>
                    <span className="block font-body text-xs leading-relaxed">{item.text}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
