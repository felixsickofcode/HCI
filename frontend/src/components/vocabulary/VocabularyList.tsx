import { Button } from '../common';
import { WordCard, type WordCardProps } from './WordCard';
import type { EnrichedVocabularyEntry } from '../../types/vocabulary';

export interface VocabularyListProps extends Omit<WordCardProps, 'item'> {
  items: EnrichedVocabularyEntry[];
  total: number;
  onResetFilters: () => void;
}

export const VocabularyList: React.FC<VocabularyListProps> = ({ items, total, onResetFilters, ...cardProps }) => {
  return (
    <>
      <p className="my-4 font-label text-sm font-emphasis text-on-surface-variant">
        {total} từ/cụm từ phù hợp
      </p>

      {total === 0 ? (
        <div className="rounded-panel border border-outline-variant bg-surface-container-lowest px-6 py-10 text-center">
          <span className="material-symbols-outlined text-3xl text-on-surface-variant" aria-hidden="true">
            search_off
          </span>
          <h2 className="mt-3 font-headline text-xl font-strong text-on-surface">
            Không tìm thấy từ phù hợp
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-on-surface-variant">
            Thử đổi từ khóa hoặc bỏ bộ lọc để xem toàn bộ danh sách.
          </p>
          <Button type="button" variant="secondary" size="sm" onClick={onResetFilters} className="mt-5">
            Bỏ lọc
          </Button>
        </div>
      ) : (
        <ul className="space-y-4" aria-label="Danh sách từ khó">
          {items.map((item) => (
            <WordCard key={item.id} item={item} {...cardProps} />
          ))}
        </ul>
      )}
    </>
  );
};
