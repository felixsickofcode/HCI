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
  return <ChapterResultsPanel chapterId={chapter.id} user={props.user} onChanged={props.onChanged}
    onContinue={() => { const next = phonicsCurriculum[index + 1]?.lessons[0].id; navigate(next ? `/phonics/${next}` : '/achievement'); }}
    onClose={() => {
      if (props.learning.session?.status === 'completed') { void props.onRestart().then(ok => { if (ok) props.onReturn(); }); return; }
      const items = props.learning.session?.items ?? [];
      const missing = items.find(item => learningProgress([item]).remaining > 0);
      if (missing) {
        props.learning.markInteracted();
        props.lesson.restoreProgress({ currentStep: missing.step, currentItemId: missing.itemId, completed: false,
          correctItemIds: items.filter(item => item.latestValidResult?.outcome === 'correct').map(item => item.itemId),
          viewedItemIds: items.filter(item => item.status !== 'not_started').map(item => item.itemId) });
        if (missing.step === 5) props.onWordCursor(missing.itemId);
      }
      props.onReturn();
    }} />;
};
