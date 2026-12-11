import React from 'react';
import { phonicsCurriculum } from '../../../data/lessons/phonicsCurriculum';

export const PhonicsResultsBreadcrumbs: React.FC<{ lessonId: string }> = ({ lessonId }) => {
  const chapter = phonicsCurriculum.find(chapter => chapter.lessons.some(lesson => lesson.id === lessonId));
  return <nav aria-label="Vị trí học" className="min-w-0 font-body text-sm leading-relaxed text-on-surface-variant">
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <li>Học đa giác quan</li>
      <li className="flex items-center gap-2" aria-current="page">
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">chevron_right</span>
        {chapter?.shortTitle ?? 'Kết quả chương'}
      </li>
    </ol>
  </nav>;
};
