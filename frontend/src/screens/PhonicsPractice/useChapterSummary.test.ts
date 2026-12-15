import { expect, it, vi } from 'vitest';
import {
  deriveLessonStarsFromChapterSummary,
  loadChapterSummary,
  mergeLessonStars,
} from './useChapterSummary';
import type { LearningChapterSummary, LearningItemResult } from '../../lib/learning-results';
import * as api from '../../lib/word-reading';

const makeScoredItem = (id: string, step: number, outcome: 'correct' | 'incorrect'): LearningItemResult => ({
  itemId: id,
  step,
  kind: step === 3 ? 'tone_drag' : 'quiz',
  target: id,
  status: 'completed',
  attemptCount: 1,
  listenCount: 1,
  automaticListenCount: 0,
  skipCount: 0,
  technicalErrorCount: 0,
  reviewRequested: false,
  firstResult: { outcome, actionId: 'a1', recordedAt: '' },
  latestResult: { outcome, actionId: 'a1', recordedAt: '' },
  latestValidResult: { outcome, actionId: 'a1', recordedAt: '' },
  lastError: null,
  updatedAt: '',
});

it('includes microphone words as required items even though learningItems maps only steps 1–4', async () => {
  localStorage.clear();
  const spy = vi.spyOn(api, 'getWordPracticeCatalog').mockImplementation(async lessonId => ({ lessonId, chapterId: 'chapter-1', contentVersion: 'v1',
    items: [{ id: 'step5:cà', word: 'cà' }], learningItems: [{ id: 'step4:cá', step: 4, kind: 'quiz', index: 0 }] }));
  const summary = await loadChapterSummary('chapter-1', null);
  expect(summary.lessons[0].progress.total).toBe(2);
  expect(summary.lessons[0].items.map(item => item.itemId)).toEqual(['step4:cá', 'step5:cà']);
  spy.mockRestore();
});

it('derives 1-3 lesson stars from completed step 3 and step 4 items and ignores incomplete lessons', () => {
  const summary: LearningChapterSummary = {
    chapterId: 'chapter-1',
    isComplete: false,
    completedLessonIds: ['bai-01', 'bai-02', 'bai-03'],
    lessons: [
      {
        lessonId: 'bai-01',
        contentVersion: 'v1',
        items: [
          makeScoredItem('s3:1', 3, 'correct'),
          makeScoredItem('s3:2', 3, 'correct'),
          makeScoredItem('s4:1', 4, 'correct'),
          makeScoredItem('s4:2', 4, 'correct'),
        ],
        progress: { total: 4, completed: 4, remaining: 0, isComplete: true, missingItemIds: [] },
      },
      {
        lessonId: 'bai-02',
        contentVersion: 'v1',
        items: [
          makeScoredItem('s3:1', 3, 'correct'),
          makeScoredItem('s3:2', 3, 'correct'),
          makeScoredItem('s4:1', 4, 'incorrect'),
          makeScoredItem('s4:2', 4, 'incorrect'),
        ],
        progress: { total: 4, completed: 4, remaining: 0, isComplete: true, missingItemIds: [] },
      },
      {
        lessonId: 'bai-03',
        contentVersion: 'v1',
        items: [
          makeScoredItem('s3:1', 3, 'incorrect'),
          makeScoredItem('s3:2', 3, 'incorrect'),
          makeScoredItem('s4:1', 4, 'incorrect'),
          makeScoredItem('s4:2', 4, 'incorrect'),
        ],
        progress: { total: 4, completed: 4, remaining: 0, isComplete: true, missingItemIds: [] },
      },
      {
        lessonId: 'bai-04',
        contentVersion: 'v1',
        items: [makeScoredItem('s3:1', 3, 'correct')],
        progress: { total: 4, completed: 1, remaining: 3, isComplete: false, missingItemIds: ['s3:2'] },
      },
    ],
  };

  expect(deriveLessonStarsFromChapterSummary(summary)).toEqual({
    'bai-01': 3,
    'bai-02': 2,
    'bai-03': 1,
  });
});

it('merges derived and local lesson stars keeping the higher rating', () => {
  expect(
    mergeLessonStars({ 'bai-01': 2, 'bai-02': 3 }, { 'bai-01': 3, 'bai-02': 1, 'bai-03': 2 }),
  ).toEqual({
    'bai-01': 3,
    'bai-02': 3,
    'bai-03': 2,
  });
});
