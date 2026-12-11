import React, { useState } from 'react';
import { Button, Card, FeedbackBanner } from '../../../components/common';
import type { LearningActionType, LearningItemResult } from '../../../lib/learning-results';
import type { ReadingLesson } from '../../../lib/reading-lessons';

interface ReadingComprehensionProps {
  lesson: ReadingLesson;
  items: LearningItemResult[];
  busy: boolean;
  onAction: (id: string, type: LearningActionType, payload?: Record<string, unknown>) => Promise<unknown>;
  onSource: (id: string) => void;
  onComplete: () => void | Promise<void>;
  initialItemId?: string;
}

export const ReadingComprehension: React.FC<ReadingComprehensionProps> = props => {
  const { lesson, items, onAction, onSource, onComplete, busy } = props;
  const [index, setIndex] = useState(() => Math.max(0, lesson.questions.findIndex(item => item.id === props.initialItemId)));
  const [choices, setChoices] = useState<Record<string, string>>({});
  const [showSource, setShowSource] = useState(false);
  const [working, setWorking] = useState(false);
  const question = lesson.questions[index];
  const saved = items.find(item => item.itemId === question.id);
  const choice = choices[question.id] ?? saved?.latestResult?.answer?.choice ?? '';
  const result = saved?.status !== 'skipped' && saved?.latestResult?.answer?.choice === choice ? saved.latestResult : null;
  const source = lesson.sentences.find(item => item.id === question.sourceSentenceId)!;
  const disabled = busy || working;

  async function check() {
    setWorking(true);
    try { await onAction(question.id, 'answer_submitted', { choice }); }
    catch { /* session displays its save error */ }
    finally { setWorking(false); }
  }
  async function advance(skip: boolean) {
    setWorking(true);
    try {
      if (skip && saved?.status !== 'skipped') await onAction(question.id, 'skipped');
      if (index === lesson.questions.length - 1) await onComplete();
      else {
        await onAction(lesson.questions[index + 1].id, 'checkpoint');
        setIndex(value => value + 1); setShowSource(false);
      }
    } catch { /* keep the question open if its save failed */ }
    finally { setWorking(false); }
  }
  async function viewSource() {
    setShowSource(true); onSource(question.sourceSentenceId);
    try { await onAction(question.id, 'review_requested'); } catch { /* may retry */ }
  }

  return <section aria-labelledby="comprehension-title" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="comprehension-title" className="text-2xl font-strong">Câu hỏi đọc hiểu</h2>
      <p className="text-sm text-on-surface-variant" role="status">Câu hỏi {index + 1} / {lesson.questions.length}</p>
    </div>
    <Card hoverable={false} className="!p-5 sm:!p-6 motion-reduce:transition-none">
      <h3 className="text-xl font-strong leading-relaxed">{question.prompt}</h3>
      <div role="group" aria-label={question.prompt} className="mt-5 flex flex-col gap-3">
        {question.options.map(option => <Button key={option} type="button" variant={choice === option ? 'primary-solid' : 'secondary'}
          aria-pressed={choice === option} disabled={disabled} onClick={() => setChoices(current => ({ ...current, [question.id]: option }))} className="justify-start text-left">{option}</Button>)}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="button" disabled={!choice || disabled} onClick={() => void check()}>Kiểm tra đáp án</Button>
        <Button type="button" variant="ghost" disabled={disabled} onClick={() => void viewSource()}>Xem lại câu trong bài</Button>
      </div>
      {result && <div className="mt-5"><FeedbackBanner type={result.outcome === 'correct' ? 'correct' : 'tryAgain'}
        message={result.outcome === 'correct' ? 'Bạn đã chọn đúng. Bạn có thể tiếp tục.' : 'Bạn xem lại câu trong bài rồi chọn đáp án lần nữa nhé.'} /></div>}
      {showSource && <div className="mt-5 rounded-card border border-primary bg-primary-fixed p-4 text-on-surface" role="note">
        <p className="mb-2 text-sm font-emphasis">Câu trong bài</p><p className="text-lg leading-relaxed">{source.text}</p>
      </div>}
    </Card>
    <div className="flex flex-wrap justify-between gap-3">
      <Button type="button" variant="ghost" disabled={disabled} onClick={() => void advance(true)}>Bỏ qua câu hỏi</Button>
      <Button type="button" disabled={disabled || result?.outcome !== 'correct'} onClick={() => void advance(false)}>
        {index === lesson.questions.length - 1 ? 'Xem kết quả bài đọc' : 'Câu hỏi tiếp theo'}
      </Button>
    </div>
  </section>;
};
