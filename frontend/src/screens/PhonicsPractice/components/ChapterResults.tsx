import React, { useState } from 'react';
import { Button, Card, FeedbackBanner } from '../../../components/common';
import { phonicsCurriculum } from '../../../data/lessons/phonicsCurriculum';
import { learningItemDone } from '../../../lib/learning-progress';
import type { LearningChapterSummary } from '../../../lib/learning-results';

export interface ReviewTarget { lessonId: string; itemId: string; step: number; target: string }

export const ChapterResults: React.FC<{
  summary: LearningChapterSummary; onReview: (items: ReviewTarget[]) => void; onContinue: () => void;
}> = ({ summary, onReview, onContinue }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const chapter = phonicsCurriculum.find(chapter => chapter.id === summary.chapterId);
  const hasNextChapter = phonicsCurriculum.at(-1)?.id !== summary.chapterId;
  const items = summary.lessons.flatMap(lesson => lesson.items.map(item => ({ ...item, lessonId: lesson.lessonId })));
  const words = items.filter(item => item.step === 5);
  const exercises = items.filter(item => item.step === 3 || item.step === 4);
  const suggestions = items.filter(item => !learningItemDone(item) || item.reviewRequested ||
    ['not_matched', 'incorrect'].includes(item.latestValidResult?.outcome ?? '') || item.latestResult?.outcome === 'unclear');
  return <section aria-labelledby="chapter-result-title" className="mx-auto w-full max-w-4xl space-y-5 py-5 font-body">
    <h2 id="chapter-result-title" className="text-2xl font-strong text-on-surface">Kết quả {chapter?.shortTitle.toLocaleLowerCase('vi') ?? 'chương'}</h2>
    <FeedbackBanner type={summary.isComplete ? 'correct' : 'info'} message={summary.isComplete
      ? 'Bạn đã hoàn thành các bài và phần luyện từ của chương này. Bạn muốn ôn lại phần nào?'
      : 'Chương này còn phần chưa hoàn thành. Kết quả đã làm được giữ lại để bạn tiếp tục.'} />
    <div className="grid gap-4 sm:grid-cols-2">
      <Card hoverable={false} className="!p-5">
        <h3 className="text-xl font-strong">Các bài trong chương</h3>
        <p className="mt-2 text-base leading-relaxed">{summary.completedLessonIds.length} / {summary.lessons.length} bài đã làm đủ nội dung.</p>
        <p className="mt-2 text-base leading-relaxed">{exercises.filter(learningItemDone).length} / {exercises.length} bài tập ghép âm, chọn đáp án đã làm.</p>
        <ul className="mt-3 space-y-2 text-base leading-relaxed">{summary.lessons.map(lesson => <li key={lesson.lessonId}>
          {chapter?.lessons.find(item => item.id === lesson.lessonId)?.title ?? lesson.lessonId}: {lesson.progress.isComplete ? 'đã làm đủ' : `còn ${lesson.progress.remaining} mục`}.
        </li>)}</ul>
      </Card>
      <Card hoverable={false} className="!p-5">
        <h3 className="text-xl font-strong">Luyện đọc từ</h3>
        <ul className="mt-3 space-y-2 text-base leading-relaxed">
          <li>{words.filter(learningItemDone).length} / {words.length} từ đã có kết quả đối chiếu.</li>
          <li>{words.filter(item => item.latestValidResult?.outcome === 'not_matched' && item.latestResult?.outcome !== 'unclear').length} từ chưa khớp, có thể nghe rồi đọc lại.</li>
          <li>{words.filter(item => item.latestResult?.outcome === 'unclear').length} từ máy chưa nghe rõ.</li>
          <li>{words.filter(item => !learningItemDone(item) && item.status === 'skipped').length} từ đã bỏ qua, chưa tính là luyện đủ.</li>
          <li>Đã dùng nghe mẫu {items.reduce((sum, item) => sum + item.listenCount, 0)} lần.</li>
        </ul>
      </Card>
    </div>
    {suggestions.length > 0 && <Card hoverable={false} className="!p-5">
      <h3 className="text-xl font-strong">Chọn phần muốn luyện tiếp</h3>
      <p className="mt-2 text-base leading-relaxed text-on-surface-variant">Bạn có thể chọn hoặc bỏ qua gợi ý. Máy chưa nghe rõ chỉ cần thu lại hoặc bỏ qua.</p>
      <div className="mt-4 max-h-80 overflow-y-auto space-y-2">{suggestions.map(item => {
        const key = `${item.lessonId}/${item.itemId}`;
        const reason = item.latestResult?.outcome === 'unclear' ? 'máy chưa nghe rõ'
          : !learningItemDone(item) ? (item.status === 'skipped' ? 'đã bỏ qua' : 'chưa làm')
            : item.reviewRequested ? 'bạn đã chọn ôn' : 'có thể thử lại';
        return <label key={key} className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-control px-2 py-2 hover:bg-surface-container-low">
          <input type="checkbox" checked={selected.includes(key)} onChange={event => setSelected(current => event.target.checked ? [...current, key] : current.filter(value => value !== key))}
            className="h-5 w-5 accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary" />
          <span className="text-base leading-relaxed">Bài {Number(item.lessonId.replace('bai-', ''))}, bước {item.step}: {item.target} — {reason}</span>
        </label>;
      })}</div>
    </Card>}
    <div className="flex flex-wrap gap-3">
      <Button disabled={!selected.length} onClick={() => onReview(items.filter(item => selected.includes(`${item.lessonId}/${item.itemId}`)).map(({ lessonId, itemId, step, target }) => ({ lessonId, itemId, step, target })))}>Ôn lại phần đã chọn</Button>
      <Button variant="secondary" disabled={!summary.isComplete} onClick={onContinue}>{hasNextChapter ? 'Sang chương tiếp theo' : 'Xem thành tựu'}</Button>
    </div>
  </section>;
};
