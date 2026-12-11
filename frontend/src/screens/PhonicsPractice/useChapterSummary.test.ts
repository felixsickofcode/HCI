import { renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { useChapterSummary } from './useChapterSummary';
import * as api from '../../lib/word-reading';

it('includes microphone words as required items even though learningItems maps only steps 1–4', async () => {
  localStorage.clear();
  const spy = vi.spyOn(api, 'getWordPracticeCatalog').mockImplementation(async lessonId => ({ lessonId, chapterId: 'chapter-1', contentVersion: 'v1',
    items: [{ id: 'step5:cà', word: 'cà' }], learningItems: [{ id: 'step4:cá', step: 4, kind: 'quiz', index: 0 }] }));
  const hook = renderHook(() => useChapterSummary('chapter-1', null, 0));
  await waitFor(() => expect(hook.result.current.summary).not.toBeNull());
  expect(hook.result.current.summary!.lessons[0].progress.total).toBe(2);
  expect(hook.result.current.summary!.lessons[0].items.map(item => item.itemId)).toEqual(['step4:cá', 'step5:cà']);
  spy.mockRestore();
});
