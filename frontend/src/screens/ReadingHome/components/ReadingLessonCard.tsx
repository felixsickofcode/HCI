import React, { useId, useState } from 'react';
import { Button, Card } from '../../../components/common';
import type { ReadingLesson } from '../../../lib/reading-lessons';

export interface ReadingLessonCardProps {
  lesson: ReadingLesson;
  priority?: boolean;
  onOpen: (lesson: ReadingLesson) => void;
}

export const ReadingLessonCard: React.FC<ReadingLessonCardProps> = ({ lesson, priority = false, onOpen }) => {
  const titleId = useId();
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = lesson.coverImage;
  const coverClass = 'h-[120px] w-24 shrink-0 rounded-control object-cover object-center';

  return <Card role="article" aria-labelledby={titleId} hoverable={false}
    className="flex min-w-0 flex-col gap-4 !p-4 !shadow-none motion-reduce:transition-none sm:!p-5">
    <div className="flex min-w-0 items-start gap-3">
      {image && image !== failedImage ? <img src={image} alt="" width={480} height={600}
        loading={priority ? 'eager' : 'lazy'} decoding="async" className={coverClass} onError={() => setFailedImage(image)} />
        : <span aria-hidden="true" className={`flex items-center justify-center bg-primary-fixed text-primary ${coverClass}`}>
          <span className="material-symbols-outlined text-[36px]">{lesson.icon || 'menu_book'}</span>
        </span>}
      <div className="min-w-0 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2 text-sm leading-relaxed text-on-surface-variant">
          {lesson.level && <span className="rounded-full bg-surface-container-low px-2.5 py-0.5 font-strong text-on-surface">{lesson.level}</span>}
          {lesson.topic && <span>{lesson.topic}</span>}
        </div>
        <h3 id={titleId} className="break-words text-xl font-strong leading-snug">{lesson.title}</h3>
      </div>
    </div>
    <p className="max-w-prose text-base leading-relaxed text-on-surface-variant">{lesson.description}</p>
    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-1">
      <p className="text-sm leading-relaxed text-on-surface-variant">{lesson.sentences.length} câu · {lesson.questions.length} câu hỏi</p>
      <Button type="button" variant="secondary" size="sm" icon="arrow_forward" aria-label={`Mở bài: ${lesson.title}`}
        onClick={() => onOpen(lesson)}>Mở bài</Button>
    </div>
  </Card>;
};
