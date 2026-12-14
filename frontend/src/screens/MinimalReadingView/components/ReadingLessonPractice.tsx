import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Button, FeedbackBanner } from '../../../components/common';
import { LearningJourneyHero } from '../../../components/learning/LearningJourneyHero';
import { learningItemDone } from '../../../lib/learning-progress';
import { getReadingLesson, locateReadingSentence, type ReadingLesson, type ReadingSentenceLocation } from '../../../lib/reading-lessons';
import { useReadingLessonSession } from '../useReadingLessonSession';
import { ReadingComprehension } from './ReadingComprehension';
import { SentenceReadingPractice } from './SentenceReadingPractice';
import { ReadingLessonResults } from './ReadingLessonResults';
import { useReadingLessonSummary } from '../useReadingLessonSummary';
import { READING_ACTIVITY_EVENT, type ReadingActivity } from '../../../lib/reading-activity';
import { readingLibraryHref } from '../../../lib/reading-library';

interface ReadingLessonPracticeProps {
  lessonId: string;
  documentText: string;
  onWord: (word: string) => void;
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
  const finished = Boolean(session?.finishedAt) || session?.status === 'completed';
  const summary = useReadingLessonSummary(lesson, session, props.userId);
  const queued = useRef<ReadingActivity[]>([]);
  const current = useRef(learning);
  const practiceQuestions = session?.reviewItemIds ? lesson.questions.filter(item => session.reviewItemIds!.includes(item.id)) : lesson.questions;
  useEffect(() => { current.current = learning; });
  useEffect(() => {
    const listener = (event: Event) => {
      const activity = (event as CustomEvent<ReadingActivity>).detail;
      if (activity.lessonId !== lesson.id || activity.userId !== props.userId) return;
      const learning = current.current;
      const target = learning.session?.items[0]?.itemId;
      const payload = activity.word ? { word: activity.word, ...(activity.selected !== undefined ? { selected: activity.selected } : {}) } : {};
      if (learning.ready && target) void learning.record(target, activity.type, payload).catch(() => {});
      else queued.current.push(activity);
    };
    window.addEventListener(READING_ACTIVITY_EVENT, listener);
    return () => window.removeEventListener(READING_ACTIVITY_EVENT, listener);
  }, [lesson.id, props.userId]);
  useEffect(() => {
    if (!learning.ready || !session?.items[0]) return;
    const pending = queued.current.splice(0);
    for (const activity of pending) void learning.record(session.items[0].itemId, activity.type,
      activity.word ? { word: activity.word, ...(activity.selected !== undefined ? { selected: activity.selected } : {}) } : {}).catch(() => {});
  }, [learning, session]);
  const restart = (ids?: string[]) => {
    props.stopSpeech();
    void learning.restart(ids).then(() => setPhase(null)).catch(() => {});
  };

  return <div className="my-10 border-t border-outline-variant pt-8 font-body text-on-surface">
    {!finished && (session?.reviewItemIds ? <div className="mb-6">
      <LearningJourneyHero id="reading-review-title" eyebrow={lesson.title} title="Ôn phần đã chọn"
        description={`Lượt này chỉ mở ${session.reviewItemIds.length} mục bạn đã chọn; kết thúc lượt sẽ trở lại kết quả toàn bài.`}
        progress={{ value: items.filter(learningItemDone).length, total: session.reviewItemIds.length, label: 'mục đã làm đủ', ariaLabel: 'Tiến độ phần ôn đã chọn' }} />
    </div> : <p className="mb-5 text-sm leading-relaxed text-on-surface-variant">Đọc thành tiếng → Câu hỏi → Kết quả bài đọc</p>)}
    {learning.error && <div role="alert" className="mb-5 space-y-3">
      <FeedbackBanner type="info" message={learning.error} />
      <Button variant="secondary" disabled={learning.busy} onClick={learning.retry}>{learning.ready ? 'Thử lưu lại' : 'Thử mở lại lượt luyện'}</Button>
    </div>}
    {!learning.ready && !learning.error && <p role="status" className="text-base text-on-surface-variant">Đang chuẩn bị lượt luyện…</p>}
    {learning.ready && session && (finished ? (summary.error ? <div role="alert" className="space-y-3"><FeedbackBanner type="info" message={summary.error} /><Button onClick={summary.retry}>Tải lại kết quả bài đọc</Button></div>
      : summary.value ? <ReadingLessonResults key={session.sessionId} lesson={lesson} items={summary.value.items} support={summary.value.support}
        round={session} learnerId={props.userId}
        busy={learning.busy} onReview={restart} onRestart={() => restart()} onWord={props.onWord}
        onSource={(id, questionId) => {
          source(id);
          const target = items.find(item => item.itemId === (questionId ?? id))?.itemId ?? items[0]?.itemId;
          if (target) void learning.record(target, 'source_reviewed', { sourceItemId: questionId ?? id }).catch(() => {});
        }}
        onFeedback={async helpful => { if (items[0]) await learning.record(items[0].itemId, 'review_feedback', { helpful }); }} />
        : <p role="status">Đang tổng hợp kết quả bài đọc…</p>) : activePhase === 'speech' ? <SentenceReadingPractice key={session.sessionId}
      lesson={lesson} itemIds={session.reviewItemIds ?? undefined} sessionId={session.sessionId} items={items} authenticated={props.userId !== null} busy={learning.busy}
      initialItemId={session.currentItemId ?? undefined} onAction={learning.record} onRefresh={learning.refresh}
      finalActionLabel={practiceQuestions.length ? 'Trả lời câu hỏi' : 'Xem kết quả bài đọc'}
      onComplete={async () => { if (!practiceQuestions.length) await learning.complete(); else { await learning.record(practiceQuestions[0].id, 'checkpoint'); setPhase('questions'); } }}
      onListen={(index) => {
        const location = locateReadingSentence(lesson, lesson.sentences[index].id);
        if (location) props.onListen(location);
      }} stopSpeech={props.stopSpeech} registerStop={props.registerStop} />
      : <>
        <ReadingComprehension key={session.sessionId} lesson={{ ...lesson, questions: practiceQuestions }} items={items} busy={learning.busy}
          initialItemId={session.currentItemId ?? undefined} onAction={learning.record} onSource={source} onComplete={learning.complete} />
        {(!session.reviewItemIds || lesson.sentences.some(item => session.reviewItemIds!.includes(item.id))) && <Button variant="ghost" className="mt-5" disabled={learning.busy} onClick={() => setPhase('speech')}>Quay lại luyện đọc</Button>}
      </>)}
  </div>;
};

export const ReadingLessonPractice: React.FC<ReadingLessonPracticeProps> = props => {
  const { search } = useLocation();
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
      <Link to={readingLibraryHref(search)} className="inline-flex min-h-[44px] items-center text-primary underline">Chọn lại bài</Link></div>;
  }
  return <LessonContent key={`${props.userId ?? 'guest'}:${lesson.id}`} {...props} lesson={lesson} />;
};
