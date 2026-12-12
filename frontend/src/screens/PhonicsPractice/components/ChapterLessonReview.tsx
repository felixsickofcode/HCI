import React, { useRef, useState } from 'react';
import { Button } from '../../../components/common';
import { LearningReviewChoice } from '../../../components/learning/LearningReviewChoice';
import type { useReviewDeferrals } from '../../../hooks/useReviewDeferrals';
import { learningItemDone } from '../../../lib/learning-progress';
import type { LearningItemResult, LearningLessonSummary } from '../../../lib/learning-results';
import type { LearningReviewReason } from '../../../lib/learning-review';
import { LESSON_FONT_CLASS } from '../../../types/phonics';
import type { ReviewTarget } from './ChapterResults';

export interface ChapterReviewItem extends LearningItemResult { lessonId: string; reason: LearningReviewReason }

export const ChapterLessonReview: React.FC<{
  lesson: LearningLessonSummary; sounds?: string; expanded: boolean; onToggle: () => void;
  items: ChapterReviewItem[]; selected: string[]; onSelect: (key: string, checked: boolean) => void;
  deferrals: ReturnType<typeof useReviewDeferrals>; onResume: (target: ReviewTarget) => void;
}> = ({ lesson, sounds, expanded, onToggle, items, selected, onSelect, deferrals, onResume }) => {
  const [showAll, setShowAll] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const number = Number(lesson.lessonId.replace('bai-', ''));
  const title = `Bài ${number}${sounds ? `: ${sounds}` : ''}`;
  const toggleId = `chapter-review-${lesson.lessonId}-toggle`;
  const contentId = `chapter-review-${lesson.lessonId}-content`;
  const keyOf = (item: ChapterReviewItem) => `${item.lessonId}/${item.itemId}`;
  const active = items.filter(item => !deferrals.isDeferred(keyOf(item), item.reason));
  const visible = deferrals.showDeferred ? items : active;
  const deferredCount = items.length - active.length;
  const selectedCount = active.filter(item => selected.includes(keyOf(item))).length;
  const missing = lesson.items.find(item => !learningItemDone(item));
  const description = [active.length ? `${active.length} phần có thể ôn` : '',
    lesson.progress.remaining ? `Còn ${lesson.progress.remaining} hoạt động` : 'Đã luyện đủ',
    deferredCount ? `${deferredCount} phần để sau` : '', selectedCount ? `Đã chọn ${selectedCount}` : ''].filter(Boolean).join(' · ');

  return <div className="min-w-0 border-b border-outline-variant py-1 last:border-b-0">
    <h3>
      <Button ref={toggleRef} id={toggleId} variant="ghost" className="w-full !justify-between !px-2 !py-4 text-left"
        aria-label={`Phần luyện Bài ${number}`} aria-describedby={`${toggleId}-description`}
        aria-expanded={expanded} aria-controls={contentId} onClick={onToggle}>
        <span className="min-w-0 space-y-1">
          <span className="block break-words text-base font-strong leading-relaxed text-on-surface">{title}</span>
          <span id={`${toggleId}-description`} className="block text-sm font-normal leading-relaxed text-on-surface-variant">{description}</span>
        </span>
        <span aria-hidden="true" className={`mr-2 h-2.5 w-2.5 shrink-0 border-b-2 border-r-2 border-current transition-transform motion-reduce:transition-none ${expanded ? 'rotate-[225deg]' : 'rotate-45'}`} />
      </Button>
    </h3>
    <div id={contentId} role="region" aria-labelledby={toggleId} hidden={!expanded} className="space-y-3 px-2 pb-4">
      {visible.length > 0 ? <div role="group" aria-label={`Chọn phần muốn ôn Bài ${number}`} className="space-y-1">
        {(showAll ? visible : visible.slice(0, 4)).map(item => {
          const key = keyOf(item);
          const deferred = deferrals.isDeferred(key, item.reason);
          return <LearningReviewChoice key={key} compact label={`Bài ${number}, bước ${item.step}: ${item.target}`}
            title={item.target} titleClassName={LESSON_FONT_CLASS} context={['', 'Âm và dấu', 'Nghe cách ghép', 'Ghép âm', 'Chọn đáp án', 'Đọc từ'][item.step]}
            reason={deferred ? `Đã để sau · ${item.reason.text}` : item.reason.text} selected={selected.includes(key)}
            onChange={checked => { if (checked) deferrals.restore(key); onSelect(key, checked); }}>
            <Button variant="ghost" size="sm" onClick={() => {
              if (deferred) deferrals.restore(key);
              else { onSelect(key, false); deferrals.defer(key, item.reason); }
              toggleRef.current?.focus();
            }}>{deferred ? 'Đưa lại vào phần ôn' : 'Để sau'}</Button>
          </LearningReviewChoice>;
        })}
        {visible.length > 4 && <Button variant="ghost" size="sm" onClick={() => setShowAll(value => !value)}>
          {showAll ? 'Thu gọn các phần ôn' : `Xem thêm ${visible.length - 4} phần`}
        </Button>}
      </div> : <p className="text-sm leading-relaxed text-on-surface-variant">
        {deferredCount ? 'Các phần ôn của bài này đang được để sau.' : 'Bài này chưa có phần cần ôn thêm.'}
      </p>}
      {missing && <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-3">
        <p className="text-sm leading-relaxed text-on-surface-variant">Tiếp tục từ hoạt động còn thiếu của bài.</p>
        <Button variant="secondary" onClick={() => onResume({ lessonId: lesson.lessonId, itemId: missing.itemId, step: missing.step, target: missing.target })}>
          Tiếp tục bài {number}
        </Button>
      </div>}
    </div>
  </div>;
};
