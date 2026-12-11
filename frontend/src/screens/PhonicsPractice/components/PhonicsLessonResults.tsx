import React from 'react';
import { useNavigate } from 'react-router-dom';
import { phonicsCurriculum } from '../../../data/lessons/phonicsCurriculum';
import { learningProgress } from '../../../lib/learning-progress';
import type { AuthUser } from '../../../lib/api';
import type { usePhonicsLearningSession } from '../usePhonicsLearningSession';
import type { usePhonicsLessonState } from '../usePhonicsLessonState';
import { ChapterResultsPanel } from './ChapterResultsPanel';

export const PhonicsLessonResults: React.FC<{
  lessonId: string; user: AuthUser | null; learning: ReturnType<typeof usePhonicsLearningSession>;
  lesson: ReturnType<typeof usePhonicsLessonState>; onChanged: () => void; onReturn: () => void;
  onRestart: () => Promise<boolean>; onWordCursor: (id: string) => void;
}> = props => {
  const navigate = useNavigate();
  const index = phonicsCurriculum.findIndex(chapter => chapter.lessons.some(item => item.id === props.lessonId));
  const chapter = phonicsCurriculum[index] ?? phonicsCurriculum[0];
  const returnToActivity = (target?: { step: number; itemId: string }) => {
    const items = props.learning.session?.items ?? [];
    if (target) {
      props.learning.markInteracted();
      props.lesson.restoreProgress({ currentStep: target.step, currentItemId: target.itemId, completed: false,
        correctItemIds: items.filter(item => item.latestValidResult?.outcome === 'correct').map(item => item.itemId),
        viewedItemIds: items.filter(item => item.status !== 'not_started').map(item => item.itemId) });
      if (target.step === 5) props.onWordCursor(target.itemId);
    }
    props.onReturn();
  };
  return <ChapterResultsPanel chapterId={chapter.id} user={props.user} onChanged={props.onChanged}
    onContinue={() => { const next = phonicsCurriculum[index + 1]?.lessons[0].id; navigate(next ? `/phonics/${next}` : '/achievement'); }}
    onResume={target => {
      if (target.lessonId === props.lessonId && props.learning.ready) returnToActivity(target);
      else navigate(`/phonics/${target.lessonId}?resume=${encodeURIComponent(target.itemId)}`);
    }}
    onClose={() => {
      if (props.learning.session?.status === 'completed') { void props.onRestart().then(ok => { if (ok) props.onReturn(); }); return; }
      returnToActivity(props.learning.session?.items.find(item => learningProgress([item]).remaining > 0));
    }} />;
};
