import React, { useState } from 'react';
import { Button, Card } from '../../../components/common';
import { LearningJourneyHero } from '../../../components/learning/LearningJourneyHero';
import { LearningResultStats } from '../../../components/learning/LearningResultStats';
import { LearningReviewChoice } from '../../../components/learning/LearningReviewChoice';
import { phonicsCurriculum } from '../../../data/lessons/phonicsCurriculum';
import { learningItemDone } from '../../../lib/learning-progress';
import type { LearningChapterSummary, LearningItemResult } from '../../../lib/learning-results';
import { LESSON_FONT_CLASS } from '../../../types/phonics';

export interface ReviewTarget { lessonId: string; itemId: string; step: number; target: string }

export interface ChapterResultsProps {
  summary: LearningChapterSummary;
  onReview: (items: ReviewTarget[]) => void;
  onContinue: () => void;
  onResume: (target: ReviewTarget) => void;
}

function reviewReason(item: LearningItemResult): string {
  if (item.latestResult?.outcome === 'unclear') return 'Máy chưa nghe rõ · Có thể thu lại hoặc bỏ qua';
  if (!learningItemDone(item)) {
    if (item.status === 'skipped') return 'Đã bỏ qua · Chưa tính là làm đủ';
    if (item.lastError) return 'Chưa có kết quả · Bạn có thể thử lại';
    if (item.step === 1) return 'Chưa xem · Xem và nghe âm mẫu';
    if (item.step === 2) return 'Chưa nghe · Nghe lại cách ghép';
    return 'Chưa làm · Luyện theo nhịp của bạn';
  }
  if (item.latestValidResult?.outcome === 'not_matched') return 'Chưa khớp · Nghe mẫu rồi đọc lại';
  if (item.latestValidResult?.outcome === 'incorrect') return 'Chưa đúng · Bạn có thể thử lại';
  return 'Bạn đã chọn ôn lại mục này';
}

export const ChapterResults: React.FC<ChapterResultsProps> = ({ summary, onReview, onContinue, onResume }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const chapter = phonicsCurriculum.find(chapter => chapter.id === summary.chapterId);
  const chapterLabel = chapter?.shortTitle ?? 'Chương đang học';
  const hasNextChapter = phonicsCurriculum.at(-1)?.id !== summary.chapterId;
  const items = summary.lessons.flatMap(lesson => lesson.items.map(item => ({ ...item, lessonId: lesson.lessonId })));
  const words = items.filter(item => item.step === 5);
  const exercises = items.filter(item => item.step === 3 || item.step === 4);
  const suggestions = items.filter(item => !learningItemDone(item) || item.reviewRequested ||
    ['not_matched', 'incorrect'].includes(item.latestValidResult?.outcome ?? '') || item.latestResult?.outcome === 'unclear');
  const chosen = suggestions.filter(item => selected.includes(`${item.lessonId}/${item.itemId}`));
  const onlyWords = suggestions.length > 0 && suggestions.every(item => item.step === 5);
  const chosenUnit = onlyWords ? 'từ' : 'mục';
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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-strong leading-relaxed text-primary">Bước tiếp theo</p>
          <h2 className="mt-2 text-xl font-strong leading-snug">{onlyWords ? 'Nghe và luyện lại một vài từ' : 'Chọn phần bạn muốn luyện tiếp'}</h2>
          <p id="chapter-review-description" className="mt-2 max-w-prose text-sm leading-relaxed text-on-surface-variant">
            {suggestions.length ? `Có ${suggestions.length} ${onlyWords ? 'từ' : 'mục'} để bạn xem lại; bạn có thể chọn hoặc bỏ chọn từng ô.` : 'Chưa có gợi ý ôn thêm; bạn có thể tiếp tục sang phần học tiếp theo.'}
          </p>
        </div>
        <Button icon="volume_up" iconPosition="left" className="w-full sm:w-auto" disabled={!chosen.length}
          onClick={() => onReview(chosen.map(({ lessonId, itemId, step, target }) => ({ lessonId, itemId, step, target })))}>
          Luyện {chosen.length} {chosenUnit} đã chọn
        </Button>
      </div>
      {suggestions.length > 0 && <div role="group" aria-label="Chọn phần muốn ôn" aria-describedby="chapter-review-description"
        className="mt-5 grid max-h-[32rem] grid-cols-1 gap-3 overflow-y-auto overscroll-contain p-1 sm:grid-cols-2">
        {suggestions.map(item => {
          const key = `${item.lessonId}/${item.itemId}`;
          return <LearningReviewChoice key={key} label={`Bài ${Number(item.lessonId.replace('bai-', ''))}, bước ${item.step}: ${item.target}`}
            title={item.target} titleClassName={LESSON_FONT_CLASS} context={`Bài ${Number(item.lessonId.replace('bai-', ''))} · ${['', 'Âm và dấu', 'Nghe cách ghép', 'Ghép âm', 'Chọn đáp án', 'Đọc từ'][item.step]}`}
            reason={reviewReason(item)} selected={selected.includes(key)}
            onChange={checked => setSelected(current => checked ? [...current, key] : current.filter(value => value !== key))} />;
        })}
      </div>}
    </Card>

    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
        <h2 className="mb-5 text-xl font-strong leading-snug">Kết quả đã ghi nhận</h2>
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
