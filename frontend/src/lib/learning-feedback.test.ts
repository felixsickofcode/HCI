import { describe, expect, it } from 'vitest';
import { learningRoundFeedback } from './learning-feedback';
import type { LearningItemResult, LearningSession } from './learning-results';

const wrong = { outcome: 'incorrect' as const, actionId: 'old', recordedAt: '2026-12-12T00:00:01Z' };
const correct = { outcome: 'correct' as const, actionId: 'new', recordedAt: '2026-12-12T00:00:03Z' };
const question: LearningItemResult = { itemId: 'q1', target: 'Lan', kind: 'reading_question', step: 4, status: 'completed',
  attemptCount: 2, listenCount: 0, automaticListenCount: 0, skipCount: 0, technicalErrorCount: 0,
  reviewRequested: false, firstResult: wrong, firstValidResult: wrong, latestResult: correct, latestValidResult: correct,
  lastError: null, updatedAt: correct.recordedAt };
function round(items: LearningItemResult[], changes: Partial<LearningSession> = {}): LearningSession {
  return { sessionId: 'round', lessonId: 'reading:one', chapterId: 'reading-library', contentVersion: 'one',
    status: 'completed', currentStep: 4, currentItemId: 'q1', startedAt: '2026-12-12T00:00:00Z', updatedAt: correct.recordedAt,
    finishedAt: correct.recordedAt, items, ...changes };
}

describe('evidence-based round feedback', () => {
  it('acknowledges a correct answer only when source review preceded it', () => {
    const session = round([question], { support: { words: [], explainCount: 0, passageListenCount: 0, sourceReviewCount: 1,
      sourceReviews: [{ itemId: 'q1', recordedAt: '2026-12-12T00:00:02Z' }] } });
    expect(learningRoundFeedback(session, [question])?.observation).toContain('xem lại đoạn nguồn rồi trả lời đúng 1');
    session.support!.sourceReviews![0].recordedAt = '2026-12-12T00:00:04Z';
    expect(learningRoundFeedback(session, [question])?.observation).not.toContain('xem lại đoạn nguồn');
  });
  it('distinguishes an earlier round from corrections within this round', () => {
    const current = { ...question, firstResult: correct, firstValidResult: correct };
    expect(learningRoundFeedback(round([current]), [current])?.observation).toBeNull();
    expect(learningRoundFeedback(round([current]), [{ ...current, previousRoundResult: wrong }])?.observation).toContain('ở lượt trước');
  });
  it('does not interpret an unclear first recording as an incorrect attempt', () => {
    const unclear = { ...wrong, outcome: 'unclear' as const };
    const current = { ...question, firstResult: unclear, firstValidResult: correct };
    expect(learningRoundFeedback(round([current]), [current])?.observation).toBeNull();
  });
  it('describes only the selected round rather than the accumulated whole lesson', () => {
    const other = { ...question, itemId: 'q2' };
    const feedback = learningRoundFeedback(round([question], { reviewItemIds: ['q1'] }), [question, other]);
    expect(feedback?.summary).toContain('1 phần đã chọn');
    expect(feedback?.summary).not.toContain('2');
  });
  it('does not claim improvement if this tab holds an older result', () => {
    expect(learningRoundFeedback(round([question]), [{ ...question, latestValidResult: { ...correct, actionId: 'newer-tab' }, previousRoundResult: wrong }])?.observation).toBeNull();
  });
  it('does not attribute a later source view to an answer within the same millisecond', () => {
    const answer = { ...correct, recordedAt: '2026-12-12T00:00:03.123100+00:00' };
    const current = { ...question, latestResult: answer, latestValidResult: answer };
    const session = round([current], { support: { words: [], explainCount: 0, passageListenCount: 0, sourceReviewCount: 1,
      sourceReviews: [{ itemId: 'q1', recordedAt: '2026-12-12T00:00:03.123200+00:00' }] } });
    expect(learningRoundFeedback(session, [current])?.observation).not.toContain('xem lại đoạn nguồn');
  });
});
