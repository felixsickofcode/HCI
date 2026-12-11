import React from 'react';
import { learningRoundFeedback } from '../../lib/learning-feedback';
import type { LearningItemResult, LearningSession } from '../../lib/learning-results';

export const LearningRoundFeedback: React.FC<{
  round?: LearningSession | null; items: LearningItemResult[]; headingLevel?: 'h2' | 'h3';
}> = ({ round, items, headingLevel: Heading = 'h2' }) => {
  const feedback = learningRoundFeedback(round, items);
  if (!feedback) return null;
  return <section aria-label="Nhận xét lượt luyện gần nhất" className="space-y-2 px-1 font-body text-on-surface">
    <Heading className="text-base font-strong leading-relaxed">{round?.reviewItemIds?.length === 1 && round.chapterId !== 'reading-library'
      ? 'Phần ôn gần nhất' : round?.reviewItemIds?.length ? 'Lượt ôn vừa rồi' : 'Ở lượt gần nhất'}</Heading>
    <div role="status" className="space-y-2 text-base leading-relaxed">
      <p>{feedback.summary}</p>
      {feedback.observation && <p>{feedback.observation}</p>}
    </div>
  </section>;
};
