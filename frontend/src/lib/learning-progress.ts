import type { LearningItemResult, LearningProgress } from './learning-results';
import { learningTimestamp, normalizeReviewIntent } from './learning-review';

export function learningItemDone(item: LearningItemResult): boolean {
  if (item.step === 1) return ['viewed', 'completed'].includes(item.status) || item.listenCount > 0;
  if (item.step === 2) return item.listenCount > 0;
  return item.latestValidResult !== null;
}

export function learningProgress(items: LearningItemResult[]): LearningProgress {
  const missingItemIds = items.filter(item => !learningItemDone(item)).map(item => item.itemId);
  return { total: items.length, completed: items.length - missingItemIds.length, remaining: missingItemIds.length,
    isComplete: items.length > 0 && missingItemIds.length === 0, missingItemIds };
}

export function mergeLearningItems(definitions: LearningItemResult[], rounds: LearningItemResult[][]): LearningItemResult[] {
  return definitions.map(definition => {
    const candidates = rounds.flatMap(items => items.filter(item => item.itemId === definition.itemId)).map(normalizeReviewIntent);
    if (!candidates.length) return definition;
    const merged = { ...candidates.at(-1)! };
    for (const field of ['attemptCount', 'listenCount', 'automaticListenCount', 'skipCount', 'technicalErrorCount'] as const)
      merged[field] = candidates.reduce((sum, item) => sum + item[field], 0);
    for (const field of ['firstResult', 'latestResult', 'latestValidResult'] as const) {
      const values = candidates.flatMap(item => item[field] ? [item[field]!] : []).sort((a, b) => learningTimestamp(a.recordedAt) - learningTimestamp(b.recordedAt));
      merged[field] = (field === 'firstResult' ? values[0] : values.at(-1)) ?? null;
    }
    const firstValid = candidates.flatMap(item => item.firstValidResult ? [item.firstValidResult]
      : item.firstResult && item.firstResult.outcome !== 'unclear' ? [item.firstResult] : [])
      .sort((a, b) => learningTimestamp(a.recordedAt) - learningTimestamp(b.recordedAt));
    merged.firstValidResult = firstValid[0] ?? null;
    const previousRounds = candidates.flatMap(item => item.latestValidResult ? [item.latestValidResult] : [])
      .sort((a, b) => learningTimestamp(a.recordedAt) - learningTimestamp(b.recordedAt));
    merged.previousRoundResult = previousRounds.length > 1 ? previousRounds.at(-2)! : null;
    merged.lastError = candidates.flatMap(item => item.lastError ? [item.lastError] : [])
      .sort((a, b) => learningTimestamp(a.recordedAt) - learningTimestamp(b.recordedAt)).at(-1) ?? null;
    const meaningful = candidates.filter(item => item.reviewRequested || item.skipCount || item.listenCount || item.latestResult || item.status !== 'not_started');
    const latest = meaningful.sort((a, b) => learningTimestamp(a.updatedAt) - learningTimestamp(b.updatedAt)).at(-1) ?? merged;
    const review = candidates.filter(item => item.reviewUpdatedAt).sort((a, b) => learningTimestamp(a.reviewUpdatedAt) - learningTimestamp(b.reviewUpdatedAt)).at(-1) ?? latest;
    merged.reviewRequested = review.reviewRequested;
    merged.reviewUpdatedAt = review.reviewUpdatedAt;
    merged.status = latest.status;
    if (learningItemDone(merged) || (merged.step === 1 && candidates.some(learningItemDone))) merged.status = 'completed';
    return merged;
  });
}
