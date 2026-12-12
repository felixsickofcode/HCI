import type { LearningItemResult, LearningOutcomeRecord, LearningSession } from './learning-results';

export const isPositiveResult = (result: LearningOutcomeRecord | null | undefined) =>
  result?.outcome === 'correct' || result?.outcome === 'matched';

/** Preserve server microseconds when deciding whether support preceded an answer. */
export function learningTimestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return 0;
  const fractional = value.match(/\.(\d+)/)?.[1] ?? '';
  return milliseconds * 1000 + Number(fractional.padEnd(6, '0').slice(3, 6));
}

export function resolveReviewIntent(item: LearningItemResult, recordedAt: string) {
  item.reviewRequested = false;
  item.reviewUpdatedAt = recordedAt;
}

export function normalizeReviewIntent(item: LearningItemResult): LearningItemResult {
  const result = item.latestValidResult;
  if (!isPositiveResult(result) || !result) return item;
  if (item.reviewUpdatedAt && learningTimestamp(item.reviewUpdatedAt) >= learningTimestamp(result.recordedAt)) return item;
  return { ...item, reviewRequested: false, reviewUpdatedAt: result.recordedAt };
}

export interface LearningReviewReason {
  code: 'answer' | 'speech' | 'unclear' | 'technical' | 'requested';
  text: string;
  evidenceId: string;
}

export function learningReviewReason(original: LearningItemResult): LearningReviewReason | null {
  const item = normalizeReviewIntent(original);
  const result = item.latestResult;
  if (item.lastError && (!result || learningTimestamp(item.lastError.recordedAt) > learningTimestamp(result.recordedAt))) {
    return { code: 'technical', text: 'Chưa có kết quả mới · Bạn có thể thử lại', evidenceId: `error:${item.lastError.recordedAt}` };
  }
  if (result?.outcome === 'unclear') {
    return { code: 'unclear', text: 'Máy chưa nghe rõ · Có thể thu lại hoặc để sau', evidenceId: `unclear:${result.actionId}` };
  }
  if (item.latestValidResult?.outcome === 'not_matched') {
    return { code: 'speech', text: 'Chưa khớp · Nghe mẫu rồi đọc lại', evidenceId: `speech:${item.latestValidResult.actionId}` };
  }
  if (item.latestValidResult?.outcome === 'incorrect') {
    return { code: 'answer', text: 'Chưa đúng · Bạn có thể thử lại', evidenceId: `answer:${item.latestValidResult.actionId}` };
  }
  if (item.reviewRequested) {
    return { code: 'requested', text: 'Bạn đã chọn ôn lại phần này', evidenceId: `requested:${item.reviewUpdatedAt ?? item.updatedAt}` };
  }
  return null;
}

export function recentLearningRound(rounds: LearningSession[]): LearningSession | null {
  return rounds.filter(round => round.items.some(item => item.latestResult || item.listenCount || item.skipCount
    || ['viewed', 'completed'].includes(item.status)))
    .sort((a, b) => learningTimestamp(a.startedAt) - learningTimestamp(b.startedAt) || a.sessionId.localeCompare(b.sessionId)).at(-1) ?? null;
}
