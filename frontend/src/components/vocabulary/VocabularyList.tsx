import { WordCard, type WordCardProps } from './WordCard';
import { DEFAULT_VOCABULARY_THEME } from './vocabulary-theme';
import type { EnrichedVocabularyEntry } from '../../types/vocabulary';

interface VocabularyListProps extends Omit<WordCardProps, 'item'> {
  items: EnrichedVocabularyEntry[];
  total: number;
  onResetFilters: () => void;
}

export function VocabularyList({ items, total, onResetFilters, theme = DEFAULT_VOCABULARY_THEME, ...cardProps }: VocabularyListProps) {
  return (
    <>
      <p className="my-4 font-label text-xs font-medium" style={{ color: theme.secondaryText }}>
        {total} từ/cụm từ phù hợp
      </p>

      {total === 0 ? (
        <div
          className="rounded-3xl px-6 py-12 text-center"
          style={{
            backgroundColor: theme.panelBg,
            border: `1px dashed ${theme.borderStrong}`,
          }}
        >
          <span
            className="material-symbols-outlined text-3xl"
            style={{ color: theme.secondaryText }}
            aria-hidden="true"
          >
            search_off
          </span>
          <h2 className="mt-3 font-headline text-xl font-semibold" style={{ color: theme.fg }}>
            Chưa tìm thấy từ phù hợp
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed" style={{ color: theme.secondaryText }}>
            Thử đổi từ khóa tìm kiếm, trạng thái mức độ nhớ hoặc bỏ bộ lọc để xem lại toàn bộ danh sách.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-5 rounded-full px-5 py-2 font-label text-xs font-semibold"
            style={{
              backgroundColor: theme.accentSoft,
              color: theme.activeFg,
            }}
          >
            Bỏ lọc
          </button>
        </div>
      ) : (
        <ul className="space-y-4" aria-label="Danh sách từ khó">
          {items.map(item => <WordCard key={item.id} item={item} theme={theme} {...cardProps} />)}
        </ul>
      )}
    </>
  );
}
