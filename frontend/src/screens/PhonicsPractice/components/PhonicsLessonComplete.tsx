import React from 'react';
import { Button, Card } from '../../../components/common';

export interface PhonicsLessonCompleteProps {
  lessonNumber: number;
  /** Mọi mục của bài đã đủ (cùng điều kiện với dấu ✓ trong danh mục). */
  complete: boolean;
  /** Không còn bài sau (bài cuối của chương cuối) thì nút chính mở Thành tựu. */
  hasNextLesson: boolean;
  onNext: () => void;
  onRestart: () => void;
}

/** Màn ngắn sau khi kết thúc bước 5: xác nhận đã học xong và mời sang bài tiếp theo. */
export const PhonicsLessonComplete: React.FC<PhonicsLessonCompleteProps> = ({
  lessonNumber,
  complete,
  hasNextLesson,
  onNext,
  onRestart,
}) => (
  <div className="flex min-h-full items-center justify-center py-10">
    <Card className="w-full max-w-xl text-center animate-ui-enter">
      <span className="material-symbols-outlined text-[40px] text-primary" aria-hidden="true">
        {complete ? 'check_circle' : 'flag'}
      </span>
      <h1 className="mt-3 font-headline text-3xl sm:text-4xl font-bold leading-tight tracking-display text-on-surface">
        {complete ? `Bạn đã học xong Bài ${lessonNumber}` : `Bạn đã đi hết Bài ${lessonNumber}`}
      </h1>
      {!complete && (
        <p className="mx-auto mt-3 max-w-prose font-body text-base leading-relaxed text-on-surface-variant">
          Còn vài mục bạn đã bỏ qua. Học lại bài khi bạn muốn làm đủ.
        </p>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Button variant="primary" size="lg" icon="arrow_forward" onClick={onNext}>
          {hasNextLesson ? 'Học bài tiếp theo' : 'Xem thành tựu'}
        </Button>
        <Button variant="secondary" size="lg" icon="replay" iconPosition="left" onClick={onRestart}>
          Học lại bài này
        </Button>
      </div>
    </Card>
  </div>
);
