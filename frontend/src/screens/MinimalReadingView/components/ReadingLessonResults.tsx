import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, FeedbackBanner } from '../../../components/common';
import { learningItemDone, learningProgress } from '../../../lib/learning-progress';
import type { LearningItemResult, LearningSupport } from '../../../lib/learning-results';
import type { ReadingLesson } from '../../../lib/reading-lessons';

export const ReadingLessonResults: React.FC<{
  lesson: ReadingLesson; items: LearningItemResult[]; support?: LearningSupport; busy: boolean;
  onSource: (id: string, questionId?: string) => void; onReview: (ids: string[]) => void;
  onWord: (word: string) => void; onRestart: () => void; onFeedback: (helpful: boolean) => void;
}> = ({ lesson, items, support, busy, onSource, onReview, onWord, onRestart, onFeedback }) => {
  const [selected, setSelected] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<boolean | null>(null);
  const sentences = items.filter(item => item.kind === 'sentence_reading');
  const questions = items.filter(item => item.kind === 'reading_question');
  const suggested = items.filter(item => !learningItemDone(item) || item.reviewRequested || ['incorrect', 'not_matched'].includes(item.latestValidResult?.outcome ?? '') || item.latestResult?.outcome === 'unclear');
  const complete = learningProgress(items).isComplete;
  return <section aria-labelledby="reading-result-title" className="space-y-5">
    <h2 id="reading-result-title" className="text-2xl font-strong">Kết quả bài đọc</h2>
    <FeedbackBanner type={complete ? 'correct' : 'info'} message={complete
      ? 'Bạn đã luyện đủ nội dung bài này. Bạn muốn xem lại phần nào?'
      : 'Bạn đã kết thúc lượt luyện. Bài còn mục chưa làm hoặc đã bỏ qua; bạn có thể chọn luyện tiếp.'} />
    <div className="grid gap-4 sm:grid-cols-2">
      <Card hoverable={false} className="!p-5">
        <h3 className="mb-3 text-xl font-strong">Đọc thành tiếng</h3>
        <ul className="space-y-2 text-base leading-relaxed">
          <li>{sentences.filter(item => item.latestValidResult?.outcome === 'matched').length} câu có nội dung nhận dạng khớp</li>
          <li>{sentences.filter(item => item.latestValidResult?.outcome === 'not_matched' && item.latestResult?.outcome !== 'unclear').length} câu cần xem lại</li>
          <li>{sentences.filter(item => item.latestResult?.outcome === 'unclear').length} câu máy chưa nghe rõ</li>
          <li>{sentences.filter(item => !learningItemDone(item) && item.status === 'skipped').length} câu đã bỏ qua</li>
        </ul>
      </Card>
      <Card hoverable={false} className="!p-5">
        <h3 className="mb-3 text-xl font-strong">Đọc hiểu</h3>
        <p className="text-base leading-relaxed">Đã trả lời {questions.filter(learningItemDone).length} / {lesson.questions.length} câu hỏi.</p>
        <p className="mt-2 text-base leading-relaxed">{questions.filter(item => item.latestValidResult?.outcome === 'correct').length} / {lesson.questions.length} câu đúng ở lần gần nhất.</p>
        <p className="mt-2 text-base leading-relaxed">{questions.filter(item => !learningItemDone(item) && item.status === 'skipped').length} câu hỏi đã bỏ qua.</p>
      </Card>
    </div>
    {suggested.length > 0 && <div className="space-y-3">
      <h3 className="text-xl font-strong">Bạn muốn xem lại phần nào?</h3>
      {suggested.map(item => {
        const question = lesson.questions.find(question => question.id === item.itemId);
        const index = question ? lesson.questions.indexOf(question) + 1 : lesson.sentences.findIndex(sentence => sentence.id === item.itemId) + 1;
        const label = `${question ? 'Câu hỏi' : 'Câu đọc'} ${index}`;
        const reason = item.latestResult?.outcome === 'unclear' ? 'Máy chưa nghe rõ; bạn có thể thu lại hoặc bỏ qua.'
          : !learningItemDone(item) ? 'Mục này chưa được luyện đủ.'
            : question ? 'Bạn có thể xem lại phần này trong bài.' : 'Bạn muốn nghe mẫu rồi đọc lại câu này không?';
        return <Card key={item.itemId} hoverable={false} className="!p-4">
          <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-base font-emphasis">
            <input type="checkbox" checked={selected.includes(item.itemId)} onChange={event => setSelected(current => event.target.checked ? [...current, item.itemId] : current.filter(id => id !== item.itemId))} className="h-5 w-5 accent-primary" />{label}
          </label>
          <p className="mt-2 text-base leading-relaxed text-on-surface-variant">{reason}</p>
          <Button variant="ghost" disabled={busy} onClick={() => onSource(question?.sourceSentenceId ?? item.itemId, question?.id)}>
            {question ? `Xem lại đoạn cho câu hỏi ${index}` : `Xem lại câu ${index}`}
          </Button>
        </Card>;
      })}
      <Button disabled={!selected.length || busy} onClick={() => onReview(selected)}>Ôn lại phần đã chọn</Button>
    </div>}
    {!!support?.words.some(word => word.selected || word.explainCount > 0) && <Card hoverable={false} className="!p-5">
      <h3 className="text-xl font-strong">Các từ bạn vừa tìm hiểu</h3>
      <div className="mt-3 flex flex-wrap gap-3">{support.words.filter(word => word.selected || word.explainCount > 0).map(word => <Button key={word.word} variant="secondary" disabled={busy} onClick={() => onWord(word.word)}>Xem nghĩa: {word.word}</Button>)}</div>
    </Card>}
    <p className="text-base leading-relaxed text-on-surface-variant">Công cụ đã dùng: nghe bài {support?.passageListenCount ?? 0} lần, giải nghĩa {support?.explainCount ?? 0} lần, xem lại đoạn {support?.sourceReviewCount ?? 0} lần.</p>
    <div className="flex flex-wrap gap-3">
      <Button variant="secondary" disabled={busy} onClick={onRestart}>Luyện lại bài</Button>
      <Link to="/reading" className="inline-flex min-h-[44px] items-center text-primary underline underline-offset-4">Chọn bài khác</Link>
    </div>
    <div className="space-y-2">
      <p className="text-base leading-relaxed">Gợi ý có giúp bạn luyện tiếp không?</p>
      <div className="flex gap-3">{[true, false].map(value => <Button key={String(value)} variant="ghost" disabled={busy || feedback !== null} aria-pressed={feedback === value} onClick={() => { onFeedback(value); setFeedback(value); }}>{value ? 'Có ích' : 'Chưa giúp nhiều'}</Button>)}</div>
    </div>
  </section>;
};
