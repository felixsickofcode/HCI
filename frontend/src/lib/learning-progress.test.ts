import { describe, expect, it } from 'vitest';
import { learningProgress, mergeLearningItems } from './learning-progress';
import type { LearningItemResult } from './learning-results';

const item = (step: number, overrides: Partial<LearningItemResult> = {}): LearningItemResult => ({
  itemId: `step${step}:cà`, step, kind: 'word_reading', target: 'cà', status: 'not_started', attemptCount: 0,
  listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0, reviewRequested: false,
  firstResult: null, latestResult: null, latestValidResult: null, lastError: null, updatedAt: '2026-12-11T00:00:00Z', ...overrides,
});
const wrong = { outcome: 'incorrect' as const, actionId: 'one', recordedAt: '2026-12-11T00:00:01Z' };

describe('learning progress', () => {
  it('does not count skipped words or navigation-only exercises as done', () => {
    expect(learningProgress([item(3, { status: 'viewed' }), item(5, { status: 'skipped' })]).completed).toBe(0);
  });
  it('counts an actual wrong answer independently from correctness', () => {
    expect(learningProgress([item(4, { latestValidResult: wrong })]).isComplete).toBe(true);
  });
  it('does not treat unclear as a valid reading attempt, and preserves earlier valid work', () => {
    const unclear = { ...wrong, outcome: 'unclear' as const };
    expect(learningProgress([item(5, { latestResult: unclear })]).isComplete).toBe(false);
    expect(learningProgress([item(5, { latestResult: unclear, latestValidResult: { ...wrong, outcome: 'matched' } })]).isComplete).toBe(true);
  });
  it('merges unique items across rounds and an untouched replay cannot erase results', () => {
    const merged = mergeLearningItems([item(4)], [[item(4, { attemptCount: 1, latestValidResult: wrong, latestResult: wrong })], [item(4)]]);
    expect(merged).toHaveLength(1);
    expect(merged[0].attemptCount).toBe(1);
    expect(merged[0].latestValidResult?.outcome).toBe('incorrect');
    expect(learningProgress(merged).completed).toBe(1);
  });
});
