import { useCallback, useMemo, useState } from 'react';
import { VOCABULARY_FETCH_LIMIT, VOCABULARY_PAGE_SIZE } from '../lib/vocabulary-constants';
import { filterAndSort, summarize } from '../lib/vocabulary-selectors';
import { dateBounds } from '../lib/vocabulary-validation';
import type { EnrichedVocabularyEntry, VocabularyFilters, VocabularyViewFilters } from '../types/vocabulary';

const DEFAULT_FILTERS: VocabularyViewFilters = {
  search: '', status: 'all', wordType: 'all', sort: 'review-first', from: '', to: '',
};

export function useVocabularyFilters() {
  const [filters, setFilters] = useState<VocabularyViewFilters>(DEFAULT_FILTERS);
  const [pageIndex, setPageIndex] = useState(0);

  const updateFilters = useCallback((patch: Partial<VocabularyViewFilters>) => {
    setFilters(current => ({ ...current, ...patch }));
    setPageIndex(0);
  }, []);

  const resetFilters = useCallback(() => {
    // Preserve the chosen sort order when clearing filters, as before.
    setFilters(current => ({ ...DEFAULT_FILTERS, sort: current.sort }));
    setPageIndex(0);
  }, []);

  const { queryFilters, dateError } = useMemo(() => {
    try {
      const queryFilters: VocabularyFilters = {
        ...dateBounds(filters.from, filters.to), skip: 0, limit: VOCABULARY_FETCH_LIMIT,
      };
      return { queryFilters, dateError: '' };
    } catch (error) {
      return { queryFilters: undefined, dateError: error instanceof Error ? error.message : 'Khoảng ngày không hợp lệ.' };
    }
  }, [filters.from, filters.to]);

  return { filters, updateFilters, resetFilters, pageIndex, setPageIndex, queryFilters, dateError };
}

/** Derived results stay separate from filter state and never write to storage. */
export function useVocabularyResults(items: EnrichedVocabularyEntry[], filters: VocabularyViewFilters, pageIndex: number) {
  return useMemo(() => {
    const organizedItems = filterAndSort(items, {
      q: filters.search, status: filters.status, wordType: filters.wordType, sort: filters.sort,
    });
    const totalPages = Math.max(1, Math.ceil(organizedItems.length / VOCABULARY_PAGE_SIZE));
    const safePageIndex = Math.max(0, Math.min(pageIndex, totalPages - 1));
    return {
      counts: summarize(items),
      total: organizedItems.length,
      totalPages,
      pageIndex: safePageIndex,
      items: organizedItems.slice(safePageIndex * VOCABULARY_PAGE_SIZE, (safePageIndex + 1) * VOCABULARY_PAGE_SIZE),
    };
  }, [items, filters, pageIndex]);
}
