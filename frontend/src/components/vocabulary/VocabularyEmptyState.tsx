import { Link } from 'react-router-dom';

export interface VocabularyEmptyStateProps {
  hasActiveDocument: boolean;
}

export const VocabularyEmptyState: React.FC<VocabularyEmptyStateProps> = ({ hasActiveDocument }) => {
  return (
    <section
      aria-label="Danh sách từ khó trống"
      className="mx-auto mt-10 max-w-xl rounded-panel border border-outline-variant bg-surface-container-lowest p-8 text-center sm:p-10"
    >
      <div
        className="mx-auto flex h-12 w-12 items-center justify-center rounded-card bg-surface-container-low text-primary"
        aria-hidden="true"
      >
        <span className="material-symbols-outlined text-[24px]">bookmark_border</span>
      </div>

      <h2 className="mt-4 font-headline text-2xl font-strong leading-snug text-on-surface">
        Chưa có từ khó nào
      </h2>

      <p className="mx-auto mt-2 max-w-prose text-base leading-relaxed text-on-surface-variant">
        Bôi chọn từ khi đang đọc để tra nghĩa và thêm vào đây.
      </p>

      <Link
        to={hasActiveDocument ? '/reading/document' : '/'}
        className="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-primary bg-primary px-6 py-2.5 font-label text-sm font-emphasis text-on-primary shadow-card-subtle transition-colors hover:border-primary-container hover:bg-primary-container active:scale-[0.98] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span>{hasActiveDocument ? 'Quay lại bài đang đọc' : 'Mở văn bản'}</span>
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
      </Link>
    </section>
  );
};
