import { Link } from 'react-router-dom';
import type { ThemePalette } from '../../context/DisplaySettingsProvider';
import { DEFAULT_VOCABULARY_THEME } from './vocabulary-theme';

export interface VocabularyEmptyStateProps {
  hasActiveDocument: boolean;
  theme?: ThemePalette;
}

const STEPS = [
  {
    num: '01',
    title: 'Bôi chọn từ khó',
    desc: 'Chọn từ hoặc cụm từ ngay khi đang đọc',
  },
  {
    num: '02',
    title: 'Giải nghĩa & Lưu',
    desc: 'Nhận nghĩa dễ hiểu và lưu kèm câu gặp từ',
  },
  {
    num: '03',
    title: 'Nghe & Ghi chú',
    desc: 'Nghe phát âm và thêm mẹo nhớ riêng',
  },
] as const;

export function VocabularyEmptyState({
  hasActiveDocument,
  theme = DEFAULT_VOCABULARY_THEME,
}: VocabularyEmptyStateProps) {
  return (
    <section
      aria-label="Hướng dẫn lưu từ khó đầu tiên"
      className="mt-7 rounded-3xl p-6 sm:p-10"
      style={{
        backgroundColor: theme.panelBg,
        border: `1px solid ${theme.border}`,
        boxShadow: theme.isDark
          ? '0 12px 32px rgba(0, 0, 0, 0.3)'
          : '0 12px 30px -15px rgba(27, 28, 29, 0.05)',
      }}
    >
      <div className="mx-auto max-w-xl text-center">
        <div
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.accentSoft, color: theme.activeFg }}
          aria-hidden="true"
        >
          <span className="material-symbols-outlined text-[28px]">bookmark_added</span>
        </div>

        <h2 className="mt-5 font-headline text-2xl sm:text-[28px] font-semibold leading-snug" style={{ color: theme.fg }}>
          Bắt đầu từ một từ{' '}
          <em className="italic font-normal" style={{ color: theme.activeFg }}>
            bạn muốn nhớ
          </em>
        </h2>

        <p className="mt-2.5 text-sm leading-relaxed" style={{ color: theme.secondaryText }}>
          Khi gặp từ khó lúc đọc, hãy bôi chọn để xem giải nghĩa theo ngữ cảnh và lưu về đây.
        </p>

        <Link
          to={hasActiveDocument ? '/reading' : '/'}
          className="mt-5 inline-flex items-center gap-2 rounded-full px-6 py-3 font-label text-sm font-semibold shadow-sm transition-transform active:scale-[0.98]"
          style={{
            background: theme.isDark
              ? theme.accent
              : `linear-gradient(90deg, ${theme.accent}, #3366CC)`,
            color: theme.accentFg,
          }}
        >
          <span>{hasActiveDocument ? 'Quay lại bài đang đọc' : 'Bắt đầu đọc tài liệu'}</span>
        </Link>
      </div>

      {/* 3 bước dẫn hướng trực quan */}
      <div className="mt-8 grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        {STEPS.map((step) => (
          <div
            key={step.num}
            className="rounded-2xl p-4"
            style={{ backgroundColor: theme.surfaceBg }}
          >
            <span
              className="block font-label text-base font-bold"
              style={{ color: theme.activeFg }}
            >
              {step.num}
            </span>
            <h3 className="mt-1.5 text-sm font-semibold" style={{ color: theme.fg }}>
              {step.title}
            </h3>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.secondaryText }}>
              {step.desc}
            </p>
          </div>
        ))}
      </div>

      {/* Thẻ mẫu xem trước (không phụ thuộc tên tài liệu nguồn) */}
      <div
        aria-hidden="true"
        className="mt-6 rounded-2xl p-4 sm:p-5 select-none"
        style={{
          backgroundColor: theme.bg,
          border: `1px dashed ${theme.borderStrong}`,
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="rounded-full px-2.5 py-0.5 font-label text-[10px] font-bold uppercase tracking-wider"
            style={{ backgroundColor: theme.surfaceBg, color: theme.secondaryText }}
          >
            Ví dụ thẻ từ đã lưu
          </span>
          <span className="font-label text-xs" style={{ color: theme.secondaryText }}>
            Lưu hôm nay
          </span>
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-2">
          <span className="font-headline text-lg font-semibold" style={{ color: theme.activeFg }}>
            phát quang sinh học
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 font-label text-[11px] font-medium"
            style={{ backgroundColor: theme.surfaceBg, color: theme.secondaryText }}
          >
            Thuật ngữ
          </span>
          <span
            className="inline-flex h-6 w-6 items-center justify-center rounded-full"
            style={{ backgroundColor: theme.accentSoft, color: theme.activeFg }}
          >
            <span className="material-symbols-outlined text-[14px]">volume_up</span>
          </span>
        </div>

        <p className="mt-2 text-sm leading-relaxed" style={{ color: theme.fg }}>
          Nhiều loài sinh vật biển sâu có khả năng{' '}
          <span
            className="rounded px-1 py-0.5 font-semibold"
            style={{ backgroundColor: theme.highlightBg, color: theme.highlightFg }}
          >
            phát quang sinh học
          </span>{' '}
          để giao tiếp.
        </p>

        <p className="mt-1 text-xs leading-relaxed" style={{ color: theme.secondaryText }}>
          Khả năng sinh vật tự phát sáng nhờ phản ứng hóa học trong cơ thể.
        </p>
      </div>
    </section>
  );
}
