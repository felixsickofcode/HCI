import React, { useEffect, useRef, useState } from 'react';
import { Button, Card, FeedbackBanner } from '../../../components/common';
import { LearningJourneyHero } from '../../../components/learning/LearningJourneyHero';
import { AudioButton, ElkoninExercise, type ElkoninExerciseHandle } from '../../../components/phonics';
import { getPhonicsLessonById } from '../../../data/lessons/allLessons';
import { usePhonicsAudio } from '../../../hooks/usePhonicsAudio';
import type { AuthUser } from '../../../lib/api';
import { learningProgress } from '../../../lib/learning-progress';
import { usePhonicsLearningSession } from '../usePhonicsLearningSession';
import { Step4QuizSection } from './Step4QuizSection';
import { Step5WordReadingSection } from './Step5WordReadingSection';
import type { ReviewTarget } from './ChapterResults';
import { LESSON_FONT_CLASS } from '../../../types/phonics';
import { phonicsReviewAudio } from '../../../lib/phonics-review';

const ReviewItem: React.FC<{ target: ReviewTarget; user: AuthUser | null; onNext: () => void; nextLabel: string }> = ({ target, user, onNext, nextLabel }) => {
  const runId = encodeURIComponent(target.itemId);
  const data = getPhonicsLessonById(target.lessonId)!;
  const learning = usePhonicsLearningSession(user, data, true, { itemIds: [target.itemId], runId });
  const audio = usePhonicsAudio();
  const stopAudio = audio.stop;
  useEffect(() => () => stopAudio(), [stopAudio]);
  const exercise = useRef<ElkoninExerciseHandle>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const finishing = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const marked = useRef(false);
  const saved = learning.session?.items.find(item => item.itemId === target.itemId);
  useEffect(() => {
    if (learning.ready && !marked.current) {
      marked.current = true;
      void learning.recordAction(target.itemId, 'review_requested');
      if (target.step === 1) void learning.recordAction(target.itemId, 'viewed');
    }
  }, [learning, target.itemId, target.step]);
  const play = (text: string, automatic = false, url = '') => {
    void learning.recordAction(target.itemId, 'listened', { automatic });
    audio.playAudio(url, { text });
  };
  const finish = async () => {
    if (finishing.current) return;
    finishing.current = true;
    setBusy(true);
    try { await learning.complete(); if (mounted.current) onNext(); }
    catch { finishing.current = false; /* Preserve the item for save retry. */ }
    finally { if (mounted.current) setBusy(false); }
  };
  if (!learning.ready) return <div className="space-y-3"><p role="status">Đang mở mục luyện…</p>{learning.error && <><FeedbackBanner type="info" message={learning.error} /><Button onClick={learning.retry}>Thử mở lại</Button></>}</div>;
  const blend = data.step3.items.find(item => `step3:${item.word}` === target.itemId);
  const choice = data.step4.items.find(item => `step4:${item.answer}` === target.itemId);
  const sample = phonicsReviewAudio(data, target.itemId);
  return <div className="space-y-4">
    {learning.error && <div role="alert"><FeedbackBanner type="info" message={learning.error} /><Button variant="secondary" onClick={learning.retry}>Thử lưu lại</Button></div>}
    {target.step <= 2 && <Card hoverable={false} className="space-y-5 !shadow-none">
      <p className={`break-words text-5xl leading-relaxed ${LESSON_FONT_CLASS}`}>{sample.display}</p>
      <AudioButton label="Nghe mẫu" isPlaying={audio.isPlaying} onClick={() => play(sample.text, false, sample.audio)} />
    </Card>}
    {target.step === 3 && blend && <>
      <ElkoninExercise ref={exercise} item={blend} exerciseIndex={0} onReplay={(_url, text, automatic) => play(text ?? blend.word, automatic)}
        onStateChange={state => setReady(state.isReady)} onSubmitAnswer={answer => { void learning.recordAction(target.itemId, 'answer_submitted', answer); }} />
      <Button disabled={!ready || busy} onClick={() => exercise.current?.checkAnswer()}>Kiểm tra</Button>
    </>}
    {target.step === 4 && choice && <Step4QuizSection items={[choice]} step4Item={0} step4Choice={saved?.latestResult?.answer?.choice ?? null} step4Dimmed={[]}
      isPlaying={audio.isPlaying} activeUrl={audio.activeUrl} onPlayAudio={() => play(choice.answer)} onChoose={value => { void learning.recordAction(target.itemId, 'answer_submitted', { choice: value }); }}
      onAdvance={() => { void finish(); }} onRestart={() => {}} onGoHome={onNext} busy={busy} finalActionLabel={nextLabel} />}
    {target.step === 5 && learning.catalog && <Step5WordReadingSection lessonId={target.lessonId} sessionId={learning.sessionId} authenticated={Boolean(user)}
      catalog={learning.catalog} onAction={learning.recordAction} onResult={learning.refresh} onComplete={finish} finalActionLabel={nextLabel} />}
    {target.step < 5 && !(target.step === 4 && saved?.latestValidResult?.outcome === 'correct') && <div className="flex flex-wrap gap-3">
      <Button disabled={busy || !saved || !learningProgress([saved]).isComplete} onClick={() => { void finish(); }}>{nextLabel}</Button>
      <Button variant="ghost" disabled={busy} onClick={onNext}>Bỏ qua mục ôn này</Button>
    </div>}
  </div>;
};

export const PhonicsSelectedReview: React.FC<{ items: ReviewTarget[]; user: AuthUser | null; onDone: () => void }> = ({ items, user, onDone }) => {
  const [index, setIndex] = useState(0);
  const advanced = useRef(new Set<number>());
  const next = () => { if (advanced.current.has(index)) return; advanced.current.add(index); if (index < items.length - 1) setIndex(index + 1); else onDone(); };
  return <section aria-labelledby="selected-review-title" className="mx-auto w-full max-w-5xl space-y-5 py-5 font-body text-on-surface">
    <LearningJourneyHero id="selected-review-title" headingLevel="h1" eyebrow="Luyện theo lựa chọn" title="Ôn phần đã chọn"
      description="Bạn có thể nghe mẫu, luyện lại hoặc bỏ qua khi chưa sẵn sàng."
      progress={{ value: index + 1, total: items.length, label: 'vị trí trong lượt ôn', ariaLabel: 'Vị trí trong lượt ôn' }} />
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-base font-emphasis leading-relaxed" role="status">Mục {index + 1} / {items.length}: {items[index].target}</p>
      <span className="rounded-full bg-surface-container-low px-3 py-1.5 text-sm leading-relaxed">Bài {Number(items[index].lessonId.replace('bai-', ''))}</span>
    </div>
    <ReviewItem key={`${index}:${items[index].lessonId}:${user?.id ?? 'guest'}`} target={items[index]} user={user} onNext={next}
      nextLabel={index === items.length - 1 ? 'Xem kết quả chương' : 'Mục ôn tiếp theo'} />
    <Button variant="ghost" icon="arrow_back" iconPosition="left" onClick={onDone}>Trở lại kết quả chương</Button>
  </section>;
};
