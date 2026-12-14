import { Button } from '../common';

export interface VocabularyPaginationProps {
  pageIndex: number;
  totalPages: number;
  busy: boolean;
  onPageChange: (pageIndex: number) => void;
}

export const VocabularyPagination: React.FC<VocabularyPaginationProps> = ({
  pageIndex,
  totalPages,
  busy,
  onPageChange,
}) => {
  if (totalPages <= 1) return null;
  return (
    <nav
      aria-label="Phân trang danh sách từ khó"
      className="mt-8 flex items-center justify-center gap-4 font-label text-sm font-emphasis"
    >
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={pageIndex === 0 || busy}
        onClick={() => onPageChange(pageIndex - 1)}
      >
        Trang trước
      </Button>
      <span className="text-on-surface-variant">
        {pageIndex + 1} / {totalPages}
      </span>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={pageIndex + 1 >= totalPages || busy}
        onClick={() => onPageChange(pageIndex + 1)}
      >
        Trang sau
      </Button>
    </nav>
  );
};
