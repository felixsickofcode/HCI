import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card } from '../../../components/common';
import { LearningJourneyHero } from '../../../components/learning/LearningJourneyHero';
import { LearningResultStats } from '../../../components/learning/LearningResultStats';
import { LearningReviewChoice } from '../../../components/learning/LearningReviewChoice';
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
  const chosen = suggested.filter(item => selected.includes(item.itemId));
  const complete = learningProgress(items).isComplete;
  const words = support?.words.filter(word => word.selected || word.explainCount > 0) ?? [];

  return <section aria-labelledby="reading-result-title" className="space-y-5 font-body text-on-surface">
    <LearningJourneyHero id="reading-result-title" eyebrow={lesson.title} title="Kết quả bài đọc"
      description={complete ? 'Bạn đã luyện đủ nội dung; bạn muốn xem lại phần nào?' : 'Lượt luyện đã kết thúc; bạn có thể chọn phần còn thiếu để luyện tiếp.'}>
      <span className="material-symbols-outlined text-[32px]" aria-hidden="true">menu_book</span>
      <p className="mt-2 text-sm leading-relaxed">Đọc · Hiểu · Ôn lại</p>
    </LearningJourneyHero>

    <div className="grid gap-4 sm:grid-cols-2">
      <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
        <h3 className="flex items-center gap-2 text-xl font-strong leading-snug">
          <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">mic</span>Đọc thành tiếng
        </h3>
        <p className="mt-4 text-3xl font-strong leading-tight tabular-nums">{sentences.filter(learningItemDone).length} / {lesson.sentences.length}</p>
        <p className="mb-5 mt-2 text-sm leading-relaxed text-on-surface-variant">câu có kết quả đối chiếu</p>
        <LearningResultStats rows={[
          { label: 'Nội dung nhận dạng khớp', value: `${sentences.filter(item => item.latestValidResult?.outcome === 'matched').length} câu` },
          { label: 'Chưa khớp với câu mẫu', value: `${sentences.filter(item => item.latestValidResult?.outcome === 'not_matched' && item.latestResult?.outcome !== 'unclear').length} câu` },
          { label: 'Máy chưa nghe rõ', value: `${sentences.filter(item => item.latestResult?.outcome === 'unclear').length} câu` },
          { label: 'Đã bỏ qua, chưa tính là luyện đủ', value: `${sentences.filter(item => !learningItemDone(item) && item.status === 'skipped').length} câu` },
        ]} />
      </Card>
      <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
        <h3 className="flex items-center gap-2 text-xl font-strong leading-snug">
          <span className="material-symbols-outlined text-[22px] text-primary" aria-hidden="true">forum</span>Đọc hiểu
        </h3>
        <p className="mt-4 text-3xl font-strong leading-tight tabular-nums">{questions.filter(learningItemDone).length} / {lesson.questions.length}</p>
        <p className="mb-5 mt-2 text-sm leading-relaxed text-on-surface-variant">câu hỏi đã trả lời</p>
        <LearningResultStats rows={[
          { label: 'Trả lời đúng ở lần gần nhất', value: `${questions.filter(item => item.latestValidResult?.outcome === 'correct').length} câu` },
          { label: 'Chưa đúng ở lần gần nhất', value: `${questions.filter(item => item.latestValidResult?.outcome === 'incorrect').length} câu` },
          { label: 'Câu hỏi đã bỏ qua', value: `${questions.filter(item => !learningItemDone(item) && item.status === 'skipped').length} câu` },
        ]} />
        <p className="mt-5 text-sm leading-relaxed text-on-surface-variant">Bạn có thể xem lại câu trong bài trước khi trả lời lại.</p>
      </Card>
    </div>

    {suggested.length > 0 && <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-sm font-strong leading-relaxed text-primary">Bước tiếp theo</p>
          <h3 className="mt-2 text-xl font-strong leading-snug">Phần bạn có thể xem lại</h3>
          <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">Chọn câu đọc hoặc câu hỏi bạn muốn luyện tiếp.</p>
        </div>
        <Button disabled={!chosen.length || busy} icon="replay" iconPosition="left" className="w-full sm:w-auto" onClick={() => onReview(chosen.map(item => item.itemId))}>
          Luyện {chosen.length} mục đã chọn
        </Button>
      </div>
      <div role="group" aria-label="Chọn phần muốn ôn trong bài đọc" className="mt-5 grid gap-3 sm:grid-cols-2">
        {suggested.map(item => {
          const question = lesson.questions.find(question => question.id === item.itemId);
          const sentence = lesson.sentences.find(sentence => sentence.id === item.itemId);
          const index = question ? lesson.questions.indexOf(question) + 1 : lesson.sentences.findIndex(sentence => sentence.id === item.itemId) + 1;
          const label = `${question ? 'Câu hỏi' : 'Câu đọc'} ${index}`;
          const reason = item.latestResult?.outcome === 'unclear' ? 'Máy chưa nghe rõ · Có thể thu lại hoặc bỏ qua'
            : !learningItemDone(item) ? (item.status === 'skipped' ? 'Đã bỏ qua · Chưa tính là luyện đủ' : 'Chưa làm · Bạn có thể luyện tiếp')
              : item.latestValidResult?.outcome === 'incorrect' ? 'Chưa đúng · Xem lại câu trong bài'
                : item.latestValidResult?.outcome === 'not_matched' ? 'Chưa khớp · Nghe mẫu rồi đọc lại' : 'Bạn đã chọn ôn lại mục này';
          return <LearningReviewChoice key={item.itemId} label={label} context={label} title={question?.prompt ?? sentence?.text ?? item.target}
            reason={reason} selected={selected.includes(item.itemId)} disabled={busy} titleClassName="!text-base"
            onChange={checked => setSelected(current => checked ? [...current, item.itemId] : current.filter(id => id !== item.itemId))}>
            <Button variant="ghost" size="sm" icon="manage_search" iconPosition="left" disabled={busy}
              onClick={() => onSource(question?.sourceSentenceId ?? item.itemId, question?.id)}>
              {question ? `Xem lại đoạn cho câu hỏi ${index}` : `Xem lại câu ${index}`}
            </Button>
          </LearningReviewChoice>;
        })}
      </div>
    </Card>}

    <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
      <h3 className="text-xl font-strong leading-snug">Từ và công cụ bạn đã dùng</h3>
      {words.length > 0 && <>
        <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">Các từ bạn đã tra hoặc đang đánh dấu.</p>
        <div className="mt-4 flex flex-wrap gap-3">{words.map(word => <Button key={word.word} variant="secondary" icon="menu_book" iconPosition="left" disabled={busy} onClick={() => onWord(word.word)}>Xem nghĩa: {word.word}</Button>)}</div>
      </>}
      <p className="mt-4 max-w-prose text-sm leading-relaxed text-on-surface-variant">Đã nghe bài {support?.passageListenCount ?? 0} lần, giải nghĩa {support?.explainCount ?? 0} lần, xem lại đoạn {support?.sourceReviewCount ?? 0} lần.</p>
    </Card>

    <div className="flex flex-wrap items-center gap-3">
      <Button variant="secondary" icon="replay" iconPosition="left" disabled={busy} onClick={onRestart}>Luyện lại bài</Button>
      <Link to="/reading" className="inline-flex min-h-[44px] items-center gap-2 px-2 text-base text-primary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        Chọn bài khác<span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
      </Link>
    </div>
    <div className="space-y-3 border-t border-outline-variant pt-5">
      <p className="text-base leading-relaxed">Gợi ý có giúp bạn luyện tiếp không?</p>
      <div className="flex flex-wrap gap-3">{[true, false].map(value => <Button key={String(value)} variant="ghost" disabled={busy || feedback !== null} aria-pressed={feedback === value} onClick={() => { onFeedback(value); setFeedback(value); }}>{value ? 'Có ích' : 'Chưa giúp nhiều'}</Button>)}</div>
      {feedback !== null && <p role="status" className="text-sm leading-relaxed text-on-surface-variant">Cảm ơn bạn đã góp ý.</p>}
    </div>
  </section>;
};
