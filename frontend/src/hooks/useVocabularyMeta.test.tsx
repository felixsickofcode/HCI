import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { useVocabularyMeta } from './useVocabularyMeta';
import { VOCABULARY_META_KEY, vocabularyMetaStore } from '../lib/vocabulary-meta';

beforeEach(() => localStorage.clear());
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it('switches owner without exposing old notes and observes changes from another tab', () => {
  vocabularyMetaStore.updateItem('user:1', 7, { personalNote: 'Ghi chú Alice' });
  vocabularyMetaStore.updateItem('user:2', 7, { personalNote: 'Ghi chú Bob' });
  const { result, rerender } = renderHook(({ owner }) => useVocabularyMeta(owner), { initialProps: { owner: 'user:1' } });
  expect(result.current.entries['7'].personalNote).toBe('Ghi chú Alice');
  rerender({ owner: 'user:2' });
  expect(result.current.entries['7'].personalNote).toBe('Ghi chú Bob');

  act(() => {
    const stored = JSON.parse(localStorage.getItem(VOCABULARY_META_KEY)!);
    stored.owners['user:2']['7'].personalNote = 'Đã sửa ở tab khác';
    localStorage.setItem(VOCABULARY_META_KEY, JSON.stringify(stored));
    window.dispatchEvent(new StorageEvent('storage', { key: VOCABULARY_META_KEY }));
  });
  expect(result.current.entries['7'].personalNote).toBe('Đã sửa ở tab khác');
  expect(vocabularyMetaStore.getItem('user:1', 7).personalNote).toBe('Ghi chú Alice');
});

it('returns a quota failure and retains the last persisted note', () => {
  vocabularyMetaStore.updateItem('guest', 7, { personalNote: 'Ghi chú cũ' });
  const { result } = renderHook(() => useVocabularyMeta('guest'));
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => { throw new DOMException('quota'); });
  let saved;
  act(() => { saved = result.current.updateItem(7, { personalNote: 'Ghi chú mới' }); });
  expect(saved).toEqual({ ok: false, message: expect.stringContaining('bộ nhớ') });
  expect(result.current.entries['7'].personalNote).toBe('Ghi chú cũ');
});
