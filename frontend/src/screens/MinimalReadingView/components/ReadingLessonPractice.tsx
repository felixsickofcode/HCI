import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, FeedbackBanner } from '../../../components/common';
import { getReadingLesson, locateReadingSentence, type ReadingLesson, type ReadingSentenceLocation } from '../../../lib/reading-lessons';
import { useReadingLessonSession } from '../useReadingLessonSession';
import { ReadingComprehension } from './ReadingComprehension';
import { SentenceReadingPractice } from './SentenceReadingPractice';

interface ReadingLessonPracticeProps {
  lessonId: string;
  documentText: string;
  userId: number | null;
  onSource: (location: ReadingSentenceLocation) => void;
  onListen: (location: ReadingSentenceLocation) => void;
  stopSpeech: () => void;
  registerStop: (stop: (() => void) | null) => void;
}

const LessonContent: React.FC<ReadingLessonPracticeProps & { lesson: ReadingLesson }> = props => {
  const { lesson } = props;
  const learning = useReadingLessonSession(lesson, props.userId);
  const [phase, setPhase] = useState<'speech' | 'questions' | null>(null);
  const session = learning.session;
  const items = session?.items ?? [];
  const source = (id: string) => {
    const location = locateReadingSentence(lesson, id);
    if (location) props.onSource(location);
  };
  const activePhase = phase ?? (session?.currentStep === 4 ? 'questions' : 'speech');
  const finished = session?.status === 'completed';
  const sentences = items.filter(item => item.kind === 'sentence_reading');
  const questions = items.filter(item => item.kind === 'reading_question');
  const wrongSentences = sentences.filter(item => item.status !== 'skipped' && item.latestResult?.outcome === 'not_matched');
  const reviewQuestions = questions.filter(item => item.reviewRequested || item.latestResult?.outcome === 'incorrect' || item.status === 'skipped');

  return <div className="my-10 border-t border-outline-variant pt-8 font-body text-on-surface">
    <p className="mb-5 text-sm leading-relaxed text-on-surface-variant">Đọc thành tiếng → Câu hỏi → Kết quả bài đọc</p>
    {learning.error && <div role="alert" className="mb-5 space-y-3">
      <FeedbackBanner type="info" message={learning.error} />
      <Button variant="secondary" disabled={learning.busy} onClick={learning.retry}>{learning.ready ? 'Thử lưu lại' : 'Thử mở lại lượt luyện'}</Button>
    </div>}
    {!learning.ready && !learning.error && <p role="status" className="text-base text-on-surface-variant">Đang chuẩn bị lượt luyện…</p>}
    {learning.ready && session && (finished ? <section aria-labelledby="reading-result-title" className="space-y-5">
      <h2 id="reading-result-title" className="text-2xl font-strong">Kết quả bài đọc</h2>
      <FeedbackBanner type="correct" message="Bạn đã kết thúc bài luyện. Bạn có thể xem lại hoặc chọn bài khác." />
      <div className="grid gap-4 sm:grid-cols-2">
        <Card hoverable={false} className="!p-5 motion-reduce:transition-none">
          <h3 className="mb-3 text-xl font-strong">Đọc thành tiếng</h3>
          <ul className="space-y-2 text-base leading-relaxed">
            <li>{sentences.filter(item => item.status !== 'skipped' && item.latestResult?.outcome === 'matched').length} câu có nội dung nhận dạng khớp</li>
            <li>{wrongSentences.length} câu cần xem lại</li>
            <li>{sentences.filter(item => item.status !== 'skipped' && item.latestResult?.outcome === 'unclear').length} câu máy chưa nghe rõ</li>
            <li>{sentences.filter(item => item.status === 'skipped').length} câu đã bỏ qua</li>
          </ul>
        </Card>
        <Card hoverable={false} className="!p-5 motion-reduce:transition-none">
          <h3 className="mb-3 text-xl font-strong">Đọc hiểu</h3>
          <ul className="space-y-2 text-base leading-relaxed">
            <li>{questions.filter(item => item.firstResult?.outcome === 'correct').length} câu đúng lần đầu</li>
            <li>{questions.filter(item => item.status !== 'skipped' && item.latestResult?.outcome === 'correct').length} / {lesson.questions.length} câu đúng ở lần gần nhất</li>
            <li>{questions.filter(item => item.status === 'skipped').length} câu hỏi đã bỏ qua</li>
          </ul>
        </Card>
      </div>
      {(wrongSentences.length > 0 || reviewQuestions.length > 0) && <div className="space-y-3">
        <h3 className="text-xl font-strong">Bạn muốn xem lại phần nào?</h3>
        <div className="flex flex-wrap gap-3">
          {wrongSentences.map(item => <Button key={item.itemId} variant="secondary" onClick={() => source(item.itemId)}>Xem lại câu {lesson.sentences.findIndex(sentence => sentence.id === item.itemId) + 1}</Button>)}
          {reviewQuestions.map(item => <Button key={item.itemId} variant="secondary" onClick={() => source(lesson.questions.find(question => question.id === item.itemId)!.sourceSentenceId)}>Xem lại câu hỏi {lesson.questions.findIndex(question => question.id === item.itemId) + 1}</Button>)}
        </div>
      </div>}
      <div className="flex flex-wrap items-center gap-4">
        <Button disabled={learning.busy} onClick={() => { void learning.restart().then(() => setPhase('speech')).catch(() => {}); }}>Luyện lại bài</Button>
        <Link to="/reading" className="inline-flex min-h-[44px] items-center text-primary underline underline-offset-4">Chọn bài khác</Link>
      </div>
    </section> : activePhase === 'speech' ? <SentenceReadingPractice key={session.sessionId}
      lesson={lesson} sessionId={session.sessionId} items={items} authenticated={props.userId !== null} busy={learning.busy}
      initialItemId={session.currentItemId ?? undefined} onAction={learning.record} onRefresh={learning.refresh}
      onComplete={async () => { await learning.record(lesson.questions[0].id, 'checkpoint'); setPhase('questions'); }}
      onListen={(index) => {
        const location = locateReadingSentence(lesson, lesson.sentences[index].id);
        if (location) props.onListen(location);
      }} stopSpeech={props.stopSpeech} registerStop={props.registerStop} />
      : <>
        <ReadingComprehension key={session.sessionId} lesson={lesson} items={items} busy={learning.busy}
          initialItemId={session.currentItemId ?? undefined} onAction={learning.record} onSource={source} onComplete={learning.complete} />
        <Button variant="ghost" className="mt-5" disabled={learning.busy} onClick={() => setPhase('speech')}>Quay lại luyện đọc</Button>
      </>)}
  </div>;
};

export const ReadingLessonPractice: React.FC<ReadingLessonPracticeProps> = props => {
  const [lesson, setLesson] = useState<ReadingLesson | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    getReadingLesson(props.lessonId, controller.signal).then(value => {
      if (!controller.signal.aborted) setLesson(value);
    }).catch(() => {
      if (!controller.signal.aborted) setError('Chưa tải được phần luyện bài. Bạn vẫn có thể đọc nội dung phía trên và thử tải lại.');
    });
    return () => controller.abort();
  }, [props.lessonId, attempt]);
  if (error) return <div className="my-8 space-y-3"><FeedbackBanner type="info" message={error} />
    <Button variant="secondary" onClick={() => { setError(''); setAttempt(value => value + 1); }}>Tải lại phần luyện bài</Button></div>;
  if (!lesson) return <p role="status" className="my-8 text-base text-on-surface-variant">Đang tải phần luyện bài…</p>;
  const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
  if (normalize(props.documentText) !== normalize(lesson.sentences.map(item => item.text).join(' '))) {
    return <div className="my-8 space-y-3"><FeedbackBanner type="info" message="Nội dung bài đã cập nhật. Bạn hãy chọn lại bài để luyện với câu hỏi phù hợp." />
      <Link to="/reading" className="inline-flex min-h-[44px] items-center text-primary underline">Chọn lại bài</Link></div>;
  }
  return <LessonContent key={`${props.userId ?? 'guest'}:${lesson.id}`} {...props} lesson={lesson} />;
};
