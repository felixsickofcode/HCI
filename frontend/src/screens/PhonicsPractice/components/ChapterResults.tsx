import React, { useState } from 'react';
import { Button, Card } from '../../../components/common';
import { LearningJourneyHero } from '../../../components/learning/LearningJourneyHero';
import { LearningResultStats } from '../../../components/learning/LearningResultStats';
import { LearningRoundFeedback } from '../../../components/learning/LearningRoundFeedback';
import { phonicsCurriculum } from '../../../data/lessons/phonicsCurriculum';
import { learningItemDone } from '../../../lib/learning-progress';
import type { LearningChapterSummary } from '../../../lib/learning-results';
import { LESSON_FONT_CLASS } from '../../../types/phonics';
import { learningReviewReason } from '../../../lib/learning-review';
import { useReviewDeferrals } from '../../../hooks/useReviewDeferrals';
import { ChapterLessonReview } from './ChapterLessonReview';

export interface ReviewTarget { lessonId: string; itemId: string; step: number; target: string }

export interface ChapterResultsProps {
  summary: LearningChapterSummary;
  onReview: (items: ReviewTarget[]) => void;
  onContinue: () => void;
  onResume: (target: ReviewTarget) => void;
  learnerId?: number | null;
  initialExpandedLessonId?: string | null;
  onExpandedLessonChange?: (lessonId: string | null) => void;
}

export const ChapterResults: React.FC<ChapterResultsProps> = ({ summary, onReview, onContinue, onResume, learnerId = null,
  initialExpandedLessonId = null, onExpandedLessonChange }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [expandedLesson, setExpandedLesson] = useState<string | null>(initialExpandedLessonId);
  const deferrals = useReviewDeferrals(`${learnerId ?? 'guest'}:chapter:${summary.chapterId}:${summary.lessons.map(lesson => lesson.contentVersion).join(',')}`);
  const chapter = phonicsCurriculum.find(chapter => chapter.id === summary.chapterId);
  const chapterLabel = chapter?.shortTitle ?? 'Chương đang học';
  const hasNextChapter = phonicsCurriculum.at(-1)?.id !== summary.chapterId;
  const items = summary.lessons.flatMap(lesson => lesson.items.map(item => ({ ...item, lessonId: lesson.lessonId })));
  const words = items.filter(item => item.step === 5);
  const exercises = items.filter(item => item.step === 3 || item.step === 4);
  const suggestions = items.flatMap(item => { const reason = learningReviewReason(item); return reason ? [{ ...item, reason }] : []; });
  const chosen = suggestions.filter(item => selected.includes(`${item.lessonId}/${item.itemId}`)
    && !deferrals.isDeferred(`${item.lessonId}/${item.itemId}`, item.reason));
  const deferredCount = suggestions.filter(item => deferrals.isDeferred(`${item.lessonId}/${item.itemId}`, item.reason)).length;
  const nextLesson = summary.lessons.find(lesson => !lesson.progress.isComplete);
  const nextItem = nextLesson?.items.find(item => !learningItemDone(item));
  const nextLessonNumber = nextLesson ? Number(nextLesson.lessonId.replace('bai-', '')) : null;
  const notMatched = words.filter(item => item.latestValidResult?.outcome === 'not_matched' && item.latestResult?.outcome !== 'unclear').length;
  const unclear = words.filter(item => item.latestResult?.outcome === 'unclear').length;
  const skipped = words.filter(item => !learningItemDone(item) && item.status === 'skipped').length;

  return <section aria-labelledby="chapter-result-title" className="mx-auto w-full max-w-5xl space-y-5 py-5 font-body text-on-surface">
    <LearningJourneyHero id="chapter-result-title" headingLevel="h1" eyebrow={`Hành trình ${chapterLabel.toLocaleLowerCase('vi')}`}
      title={summary.isComplete ? 'Bạn đã làm đủ các bài trong chương' : 'Tiếp tục từ chỗ bạn đã học'}
      description={summary.isComplete ? 'Bạn có thể chọn phần muốn ôn hoặc tiếp tục hành trình học.' : `Bạn đã làm đủ ${summary.completedLessonIds.length} bài; còn ${summary.lessons.length - summary.completedLessonIds.length} bài để tiếp tục.`}
      progress={{ value: summary.completedLessonIds.length, total: summary.lessons.length, label: 'bài đã làm đủ', ariaLabel: `Tiến độ ${chapterLabel.toLocaleLowerCase('vi')}` }} />

    <LearningRoundFeedback round={summary.recentRound} items={items} />

    <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-strong leading-snug">Các bài trong chương</h2>
        <span className="rounded-full bg-surface-container-low px-3 py-1.5 text-sm leading-relaxed">{chapterLabel}</span>
      </div>
      <ol className="mt-5 grid grid-cols-2 gap-5 lg:grid-cols-4">
        {summary.lessons.map(lesson => {
          const definition = chapter?.lessons.find(item => item.id === lesson.lessonId);
          const active = lesson.lessonId === nextLesson?.lessonId;
          return <li key={lesson.lessonId} aria-current={active ? 'step' : undefined}
            className={`min-w-0 border-t-[3px] pt-4 ${lesson.progress.isComplete ? 'border-success' : active ? 'border-primary' : 'border-outline-variant'}`}>
            <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-sm leading-relaxed ${active ? 'bg-primary-fixed text-on-primary-fixed-variant' : 'bg-surface-container-low text-on-surface'}`}>
              {lesson.progress.isComplete && <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check</span>}
              Bài {Number(lesson.lessonId.replace('bai-', ''))}
            </span>
            <p className={`mt-3 break-words text-base font-emphasis leading-relaxed ${LESSON_FONT_CLASS}`}>{definition?.sounds ?? definition?.title ?? lesson.lessonId}</p>
            <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">
              {lesson.progress.isComplete ? 'Đã làm đủ' : active && lesson.progress.completed > 0 ? `Đang học · Còn ${lesson.progress.remaining} hoạt động` : `Còn ${lesson.progress.remaining} hoạt động`}
            </p>
          </li>;
        })}
      </ol>
    </Card>

    <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
      <div>
        <p className="text-sm font-strong leading-relaxed text-primary">Bước tiếp theo</p>
        <h2 className="mt-2 text-xl font-strong leading-snug">Chọn bài để luyện tiếp</h2>
        <p id="chapter-review-description" className="mt-2 text-sm leading-relaxed text-on-surface-variant">Mở một bài để chọn phần muốn ôn hoặc tiếp tục phần chưa học.</p>
      </div>
      <div aria-describedby="chapter-review-description" className="mt-4 border-t border-outline-variant">
        {summary.lessons.map(lesson => <ChapterLessonReview key={lesson.lessonId} lesson={lesson}
          sounds={chapter?.lessons.find(item => item.id === lesson.lessonId)?.sounds}
          expanded={expandedLesson === lesson.lessonId} onToggle={() => {
            const next = expandedLesson === lesson.lessonId ? null : lesson.lessonId;
            setExpandedLesson(next); onExpandedLessonChange?.(next);
          }}
          items={suggestions.filter(item => item.lessonId === lesson.lessonId)} selected={selected} deferrals={deferrals} onResume={onResume}
          onSelect={(key, checked) => setSelected(current => checked ? [...new Set([...current, key])] : current.filter(value => value !== key))} />)}
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm leading-relaxed text-on-surface-variant">{chosen.length ? `Đã chọn ${chosen.length} phần` : 'Chưa chọn phần ôn'}</p>
        <Button icon="replay" iconPosition="left" className="w-full sm:w-auto" disabled={!chosen.length}
          onClick={() => onReview(chosen.map(({ lessonId, itemId, step, target }) => ({ lessonId, itemId, step, target })))}>
          {chosen.length ? `Luyện ${chosen.length} phần đã chọn` : 'Chọn phần muốn ôn'}
        </Button>
      </div>
      {deferredCount > 0 && <Button variant="ghost" size="sm" className="mt-2" onClick={deferrals.toggleDeferred}>
        {deferrals.showDeferred ? 'Ẩn phần để sau' : `Hiện ${deferredCount} phần đã để sau`}
      </Button>}
    </Card>

    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
        <h2 className="mb-5 text-xl font-strong leading-snug">Kết quả tích lũy đến nay</h2>
        <LearningResultStats rows={[
          { label: 'Bài tập ghép âm, chọn đáp án đã làm', value: `${exercises.filter(learningItemDone).length} / ${exercises.length}` },
          { label: 'Từ có kết quả đối chiếu', value: `${words.filter(learningItemDone).length} / ${words.length}` },
          { label: 'Chưa khớp với mẫu', value: `${notMatched} từ` },
          { label: 'Máy chưa nghe rõ', value: `${unclear} từ` },
          { label: 'Đã bỏ qua, chưa tính là luyện đủ', value: `${skipped} từ` },
          { label: 'Đã dùng nghe mẫu', value: `${items.reduce((sum, item) => sum + item.listenCount, 0)} lần` },
        ]} />
      </Card>
      <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
        <h2 className="text-xl font-strong leading-snug">Bạn muốn học tiếp?</h2>
        <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">{summary.isComplete ? 'Các bài đã làm đủ; bạn có thể tiếp tục hành trình.' : 'Tiếp tục từ hoạt động còn thiếu trong chương.'}</p>
        <Button variant="secondary" icon="arrow_forward" iconPosition="left" className="mt-4 w-full"
          disabled={!summary.isComplete && !nextItem}
          onClick={() => {
            if (summary.isComplete) onContinue();
            else if (nextLesson && nextItem) onResume({ lessonId: nextLesson.lessonId, itemId: nextItem.itemId, step: nextItem.step, target: nextItem.target });
          }}>
          {summary.isComplete ? (hasNextChapter ? 'Sang chương tiếp theo' : 'Xem thành tựu') : `Tiếp tục bài ${nextLessonNumber ?? ''}`}
        </Button>
      </Card>
    </div>
  </section>;
};
