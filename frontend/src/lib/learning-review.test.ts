import { describe, expect, it } from 'vitest';
import type { LearningItemResult } from './learning-results';
import { learningReviewReason, normalizeReviewIntent } from './learning-review';

const value = (changes: Partial<LearningItemResult> = {}): LearningItemResult => ({
  itemId: 'step5:cà', step: 5, kind: 'word_reading', target: 'cà', status: 'not_started', attemptCount: 0,
  listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0, reviewRequested: false,
  firstResult: null, latestResult: null, latestValidResult: null, lastError: null, updatedAt: '2026-12-12T00:00:00Z', ...changes,
});
const outcome = (type: 'matched' | 'not_matched' | 'unclear', second: number) => ({
  outcome: type, actionId: String(second), recordedAt: `2026-12-12T00:00:0${second}Z`,
});

describe('review eligibility and lifetime', () => {
  it('routes untouched or skipped-only work through continuation instead of review', () => {
    expect(learningReviewReason(value())).toBeNull();
    expect(learningReviewReason(value({ status: 'skipped', skipCount: 1 }))).toBeNull();
  });
  it('resolves an old request after a matching attempt, retaining a later explicit choice', () => {
    const matched = outcome('matched', 2);
    const item = value({ latestResult: matched, latestValidResult: matched, reviewRequested: true, reviewUpdatedAt: '2026-12-12T00:00:01Z' });
    expect(learningReviewReason(item)).toBeNull();
    expect(normalizeReviewIntent(item).reviewRequested).toBe(false);
    expect(learningReviewReason({ ...item, reviewUpdatedAt: '2026-12-12T00:00:03Z' })?.code).toBe('requested');
  });
  it('keeps an unclear latest recording separate from the earlier valid match', () => {
    const item = value({ latestValidResult: outcome('matched', 1), latestResult: outcome('unclear', 2) });
    expect(learningReviewReason(item)?.code).toBe('unclear');
    expect(item.latestValidResult?.outcome).toBe('matched');
  });
  it('ignores a stale technical error after a new valid outcome', () => {
    const latest = outcome('not_matched', 3);
    const item = value({ latestResult: latest, latestValidResult: latest, lastError: { code: 'timeout', recordedAt: '2026-12-12T00:00:01Z' } });
    expect(learningReviewReason(item)?.code).toBe('speech');
    expect(learningReviewReason({ ...item, lastError: { code: 'timeout', recordedAt: '2026-12-12T00:00:04Z' } })?.code).toBe('technical');
  });
  it('retains the actual order of server timestamps with microseconds', () => {
    const matched = { ...outcome('matched', 2), recordedAt: '2026-12-12T00:00:02.123200+00:00' };
    expect(learningReviewReason(value({ reviewRequested: true, reviewUpdatedAt: '2026-12-12T00:00:02.123100+00:00',
      latestResult: matched, latestValidResult: matched }))).toBeNull();
  });
});
