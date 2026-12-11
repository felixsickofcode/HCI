import { renderHook, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { newSession } from './useReadingLessonSession';
import { useReadingLessonSummary } from './useReadingLessonSummary';
import type { ReadingLesson } from '../../lib/reading-lessons';

it('keeps the original reading and tool evidence after a scoped guest review', async () => {
  sessionStorage.clear();
  const lesson: ReadingLesson = { id: 'reading:cat', title: 'Mèo', description: '', icon: 'pets', contentVersion: 'v1',
    sentences: [{ id: 's1', text: 'Lan có mèo.' }], questions: [{ id: 'q1', prompt: 'Ai có mèo?', options: ['Lan', 'Nam'], answer: 'Lan', sourceSentenceId: 's1' }] };
  const original = newSession(lesson);
  original.support!.words = [{ word: 'mèo', explainCount: 1, selected: true }];
  const first = { outcome: 'incorrect' as const, actionId: 'one', recordedAt: '2026-12-11T00:00:00Z' };
  original.items[1] = { ...original.items[1], firstResult: first, latestResult: first, latestValidResult: first, attemptCount: 1 };
  sessionStorage.setItem(`lexiease:reading:session:guest:reading:cat:v1:history:${original.sessionId}`, JSON.stringify({ session: original }));
  const review = newSession(lesson, ['q1']);
  review.finishedAt = '2026-12-11T00:00:01Z';
  const latest = { ...first, outcome: 'correct' as const, actionId: 'two', recordedAt: '2026-12-11T00:00:01Z' };
  review.items[0] = { ...review.items[0], firstResult: latest, latestResult: latest, latestValidResult: latest, attemptCount: 1 };
  const hook = renderHook(() => useReadingLessonSummary(lesson, review, null));
  await waitFor(() => expect(hook.result.current.value).not.toBeNull());
  const question = hook.result.current.value!.items.find(item => item.itemId === 'q1')!;
  expect(question.firstResult?.outcome).toBe('incorrect');
  expect(question.latestValidResult?.outcome).toBe('correct');
  expect(question.attemptCount).toBe(2);
  expect(hook.result.current.value!.support?.words[0].word).toBe('mèo');
});
