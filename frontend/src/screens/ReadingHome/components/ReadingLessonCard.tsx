import React, { useId } from 'react';
import { Button, Card } from '../../../components/common';
import type { ReadingLesson } from '../../../lib/reading-lessons';

const LESSON_ILLUSTRATIONS: Record<string, string> = {
  'reading:chu-meo-cua-lan': '/assets/reading/cat-window.png',
  'reading:buoi-sang-o-vuon': '/assets/reading/morning-garden.png',
  'reading:chiec-o-mau-xanh': '/assets/reading/blue-umbrella.png',
};

export interface ReadingLessonCardProps {
  lesson: ReadingLesson;
  featured?: boolean;
  onOpen: (lesson: ReadingLesson) => void;
}

export const ReadingLessonCard: React.FC<ReadingLessonCardProps> = ({ lesson, featured = false, onOpen }) => {
  const titleId = useId();
  const image = LESSON_ILLUSTRATIONS[lesson.id];
  const actionLabel = featured ? 'Đọc bài này' : 'Mở bài';
  const excerpt = lesson.sentences.slice(0, 2).map(sentence => sentence.text).join(' ');
  const illustrationClass = featured ? 'h-48 w-full sm:h-full sm:min-h-64' : 'h-28 w-20 shrink-0 sm:h-32 sm:w-24';

  return <Card role="article" aria-labelledby={titleId} hoverable={false}
    className={`!p-4 !shadow-none motion-reduce:transition-none sm:!p-5 ${featured ? 'xl:row-span-2' : ''}`}>
    <div className={featured ? 'grid h-full min-w-0 gap-5 sm:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)]' : 'flex min-w-0 gap-4'}>
      {image ? <img src={image} alt="" width={1122} height={1402} loading={featured ? 'eager' : 'lazy'} decoding="async"
        className={`rounded-card object-cover object-center ${illustrationClass}`} />
        : <span aria-hidden="true" className={`flex items-center justify-center rounded-card bg-primary-fixed text-primary ${illustrationClass}`}>
          <span className="material-symbols-outlined text-[40px]">{lesson.icon || 'menu_book'}</span>
        </span>}
      <div className="flex min-w-0 flex-col">
        <h3 id={titleId} className={`break-words font-bold leading-snug ${featured ? 'text-2xl' : 'text-xl'}`}>{lesson.title}</h3>
        {featured && <p className="mt-3 max-w-prose text-base leading-relaxed text-on-surface-variant">{lesson.description}</p>}
        <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">{lesson.sentences.length} câu · {lesson.questions.length} câu hỏi</p>
        {featured ? <>
          {excerpt && <p className="my-4 rounded-card bg-primary-fixed p-3 text-base leading-relaxed text-on-primary-fixed">{excerpt}</p>}
          <Button icon="arrow_forward" iconPosition="left" className="mt-auto w-full" aria-label={`${actionLabel}: ${lesson.title}`} onClick={() => onOpen(lesson)}>{actionLabel}</Button>
        </> : <div className="mt-3 flex flex-1 flex-wrap items-end justify-between gap-3">
          <p className="min-w-0 flex-1 basis-28 text-base leading-relaxed text-on-surface-variant">{lesson.description}</p>
          <Button variant="secondary" size="sm" icon="arrow_forward" iconPosition="left" aria-label={`${actionLabel}: ${lesson.title}`} onClick={() => onOpen(lesson)}>{actionLabel}</Button>
        </div>}
      </div>
    </div>
  </Card>;
};
