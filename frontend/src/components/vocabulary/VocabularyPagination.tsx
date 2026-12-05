import type { ThemePalette } from '../../context/DisplaySettingsProvider';

interface VocabularyPaginationProps {
  pageIndex: number;
  totalPages: number;
  busy: boolean;
  theme: ThemePalette;
  onPageChange: (pageIndex: number) => void;
}

export function VocabularyPagination({ pageIndex, totalPages, busy, theme, onPageChange }: VocabularyPaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav
      aria-label="Phân trang danh sách từ khó"
      className="mt-7 flex items-center justify-center gap-4 font-label text-xs font-semibold"
    >
      <button
        type="button"
        disabled={pageIndex === 0 || busy}
        onClick={() => onPageChange(pageIndex - 1)}
        className="rounded-full px-4 py-2 disabled:opacity-40"
        style={{
          backgroundColor: theme.panelBg,
          border: `1px solid ${theme.border}`,
          color: theme.fg,
        }}
      >
        Trang trước
      </button>
      <span style={{ color: theme.secondaryText }}>
        {pageIndex + 1} / {totalPages}
      </span>
      <button
        type="button"
        disabled={pageIndex + 1 >= totalPages || busy}
        onClick={() => onPageChange(pageIndex + 1)}
        className="rounded-full px-4 py-2 disabled:opacity-40"
        style={{
          backgroundColor: theme.panelBg,
          border: `1px solid ${theme.border}`,
          color: theme.fg,
        }}
      >
        Trang sau
      </button>
    </nav>
  );
}
