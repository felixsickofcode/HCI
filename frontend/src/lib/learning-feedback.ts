import { learningItemDone } from './learning-progress';
import { isPositiveResult, learningTimestamp } from './learning-review';
import type { LearningItemResult, LearningSession } from './learning-results';

export interface LearningRoundFeedback { summary: string; observation: string | null }

export function learningRoundFeedback(round: LearningSession | null | undefined, accumulated: LearningItemResult[]): LearningRoundFeedback | null {
  if (!round) return null;
  const done = round.items.filter(learningItemDone);
  const scope = round.reviewItemIds?.length;
  const reading = round.items.some(item => ['sentence_reading', 'reading_question'].includes(item.kind));
  const lessonNumber = Number(round.lessonId.replace('bai-', ''));
  let summary: string;
  if (scope === 1 && !reading && round.items[0]) {
    const item = round.items[0];
    const activity = ['', 'âm và dấu', 'nghe cách ghép', 'ghép âm', 'chọn đáp án', 'đọc từ'][item.step];
    summary = done.length ? `Bạn vừa ôn phần ${activity}: “${item.target}” của Bài ${lessonNumber}.`
      : `Phần ${activity}: “${item.target}” của Bài ${lessonNumber} vẫn có thể luyện tiếp.`;
  } else if (scope) summary = done.length === round.items.length
    ? `Bạn đã luyện đủ ${done.length} phần đã chọn trong lượt này.`
    : `Lượt này bạn đã luyện ${done.length} / ${round.items.length} phần đã chọn; các phần còn lại vẫn được giữ để tiếp tục.`;
  else if (!done.length) summary = 'Bạn có thể tiếp tục những phần đã để lại trong lượt vừa rồi.';
  else if (reading) {
    const questions = done.filter(item => item.kind === 'reading_question').length;
    const sentences = done.filter(item => item.kind === 'sentence_reading').length;
    summary = `Lượt này bạn đã ${[questions ? `trả lời ${questions} câu hỏi` : '', sentences ? `luyện ${sentences} câu đọc` : ''].filter(Boolean).join(' và ')}.`;
  } else summary = `Lượt gần nhất bạn đã thực hiện ${done.length} hoạt động của Bài ${lessonNumber}.`;

  const latest = round.items.filter(item => item.latestValidResult
    && accumulated.find(value => value.itemId === item.itemId)?.latestValidResult?.actionId === item.latestValidResult.actionId);
  const sourceCorrections = latest.filter(item => {
    if (item.kind !== 'reading_question' || item.latestValidResult?.outcome !== 'correct') return false;
    const first = item.firstValidResult ?? (item.firstResult?.outcome !== 'unclear' ? item.firstResult : null);
    const previous = first?.outcome === 'incorrect' ? first
      : accumulated.find(value => value.itemId === item.itemId)?.previousRoundResult;
    return previous?.outcome === 'incorrect' && (round.support?.sourceReviews ?? []).some(source => source.itemId === item.itemId
      && learningTimestamp(source.recordedAt) >= learningTimestamp(previous.recordedAt)
      && learningTimestamp(source.recordedAt) <= learningTimestamp(item.latestValidResult!.recordedAt));
  });
  if (sourceCorrections.length) return { summary, observation: `Bạn đã xem lại đoạn nguồn rồi trả lời đúng ${sourceCorrections.length} câu hỏi.` };

  const improved = latest.filter(item => {
    const previous = accumulated.find(value => value.itemId === item.itemId)?.previousRoundResult;
    return isPositiveResult(item.latestValidResult) && previous && ['incorrect', 'not_matched'].includes(previous.outcome)
      && previous.actionId !== item.latestValidResult?.actionId;
  });
  if (improved.length) {
    const spoken = improved.filter(item => item.step === 5);
    return { summary, observation: spoken.length === improved.length
      ? `Có ${spoken.length} ${reading ? 'câu' : 'từ'} chưa khớp ở lượt trước mà lượt này máy đã đối chiếu khớp.`
      : `Bạn đã trả lời đúng ${improved.length} phần từng chưa đúng ở lượt trước.` };
  }
  const corrected = latest.filter(item => {
    const first = item.firstValidResult ?? item.firstResult;
    return first && ['incorrect', 'not_matched'].includes(first.outcome) && isPositiveResult(item.latestValidResult)
      && first.actionId !== item.latestValidResult?.actionId;
  });
  if (corrected.length) return { summary, observation: corrected.every(item => item.step === 5)
    ? `Sau khi luyện lại trong lượt này, máy đã đối chiếu khớp ${corrected.length} ${reading ? 'câu' : 'từ'}.`
    : `Bạn đã trả lời lại đúng ${corrected.length} phần trong lượt này.` };
  const unclear = round.items.filter(item => item.latestResult?.outcome === 'unclear').length;
  return { summary, observation: unclear ? `Máy chưa nghe rõ ${unclear} ${reading ? 'câu' : 'từ'} ở lần thu mới nhất. Bạn có thể thu lại hoặc để sau.` : null };
}
