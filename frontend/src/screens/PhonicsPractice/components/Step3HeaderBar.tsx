import React from 'react';
import type { ElkoninItem } from '../../../components/phonics/ElkoninExercise';

export interface Step3HeaderBarProps {
  items: ElkoninItem[];
  activeExercise: number;
  completedExercises: number[];
  onSelectExercise: (index: number) => void;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Thanh chọn bài tập (1–4) ở Bước 3.
 */
export const Step3HeaderBar: React.FC<Step3HeaderBarProps> = ({
  items,
  activeExercise,
  completedExercises,
  onSelectExercise,
}) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1.5 shrink-0">
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-label font-strong text-on-surface-variant mr-1">Bài tập thực hành:</span>
      {items.map((item, index) => {
        const isCurrent = index === activeExercise;
        const isDone = completedExercises.includes(index);
        return (
          <button
            key={item.word}
            type="button"
            onClick={() => onSelectExercise(index)}
            aria-label={`Bài tập ${index + 1}${isDone ? ', đã đúng' : ''}${isCurrent ? ', đang chọn' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
            className={`min-w-[44px] h-11 rounded-card font-label text-base font-strong flex items-center justify-center transition-ui active:scale-press ${FOCUS_RING} ${
              isCurrent
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest dark:hover:bg-white/[0.08] hover:text-on-surface'
            }`}
          >
            {isDone ? (
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">check</span>
            ) : (
              index + 1
            )}
          </button>
        );
      })}
    </div>
  </div>
);
