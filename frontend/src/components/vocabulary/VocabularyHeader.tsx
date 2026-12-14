import { Link } from 'react-router-dom';

export interface VocabularyHeaderProps {
  total: number;
  hasActiveDocument: boolean;
}

export const VocabularyHeader: React.FC<VocabularyHeaderProps> = ({ total, hasActiveDocument }) => {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant pb-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-headline text-3xl sm:text-4xl font-bold tracking-display text-on-surface">
          Từ khó
        </h1>
        {total > 0 && (
          <span className="rounded-full border border-outline-variant bg-surface-container-low px-3 py-1 font-label text-sm font-emphasis text-on-surface-variant">
            {total} từ
          </span>
        )}
      </div>

      <Link
        to={hasActiveDocument ? '/reading/document' : '/'}
        aria-label={hasActiveDocument ? 'Tiếp tục đọc' : 'Mở văn bản'}
        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-primary bg-primary px-5 py-2.5 font-label text-sm font-emphasis text-on-primary shadow-card-subtle transition-colors hover:border-primary-container hover:bg-primary-container active:scale-[0.98] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span>{hasActiveDocument ? 'Tiếp tục đọc' : 'Mở văn bản'}</span>
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
      </Link>
    </header>
  );
};
