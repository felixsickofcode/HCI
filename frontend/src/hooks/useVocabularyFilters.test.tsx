import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useVocabularyFilters, useVocabularyResults } from './useVocabularyFilters';
import { enrichAll } from '../lib/vocabulary-selectors';
import type { VocabularyEntry } from '../types/vocabulary';

const entries: VocabularyEntry[] = Array.from({ length: 21 }, (_, index) => ({
  id: index, term: 'từ ' + index, contextText: 'Ngữ cảnh ' + index, createdAt: new Date(2026, 0, index + 1).toISOString(),
}));
const items = enrichAll(entries, {});

it('resets pagination when filters change and clamps it after the last item is removed', () => {
  const { result, rerender } = renderHook(({ items }) => {
    const state = useVocabularyFilters();
    return { ...state, results: useVocabularyResults(items, state.filters, state.pageIndex) };
  }, { initialProps: { items } });

  act(() => result.current.setPageIndex(1));
  expect(result.current.results.items).toHaveLength(1);
  rerender({ items: items.slice(0, 20) });
  expect(result.current.results.pageIndex).toBe(0);
  expect(result.current.results.items).toHaveLength(20);

  act(() => result.current.updateFilters({ search: 'từ 20', sort: 'alphabetical' }));
  expect(result.current.pageIndex).toBe(0);
  expect(result.current.results.total).toBe(0);
  act(() => result.current.resetFilters());
  expect(result.current.filters.search).toBe('');
  expect(result.current.filters.sort).toBe('alphabetical');
});

it('rejects a reversed date range and recovers after correction', () => {
  const { result } = renderHook(() => useVocabularyFilters());
  act(() => result.current.updateFilters({ from: '2026-11-14', to: '2026-11-13' }));
  expect(result.current.dateError).toContain('Khoảng ngày không hợp lệ');
  expect(result.current.queryFilters).toBeUndefined();
  act(() => result.current.updateFilters({ to: '2026-11-14' }));
  expect(result.current.dateError).toBe('');
  expect(result.current.queryFilters?.from).toBeDefined();
});
