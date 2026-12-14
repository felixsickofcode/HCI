import React from 'react';

export interface Step3HeaderBarProps {
  items: ReadonlyArray<{ word?: string; answer?: string }>;
  activeExercise: number;
  completedExercises: number[];
  onSelectExercise: (index: number) => void;
  label?: string;
  itemLabel?: string;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Thanh chọn bài tập / câu hỏi (1–4) dùng chung cho Bước 3 và Bước 4.
 */
export const Step3HeaderBar: React.FC<Step3HeaderBarProps> = ({
  items,
  activeExercise,
  completedExercises,
  onSelectExercise,
  label = 'Bài tập thực hành:',
  itemLabel = 'Bài tập',
}) => (
  <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-1.5 shrink-0 select-none">
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-label font-strong text-on-surface-variant mr-1">{label}</span>
      {items.map((item, index) => {
        const isCurrent = index === activeExercise;
        const isDone = completedExercises.includes(index);
        return (
          <button
            key={item.word ?? item.answer ?? index}
            type="button"
            onClick={() => onSelectExercise(index)}
            aria-label={`${itemLabel} ${index + 1}${isDone ? ', đã đúng' : ''}${isCurrent ? ', đang chọn' : ''}`}
            aria-current={isCurrent ? 'step' : undefined}
            className={`min-w-[44px] h-11 rounded-full px-3 font-label text-sm font-emphasis flex items-center justify-center transition-colors active:scale-press motion-reduce:transition-none ${FOCUS_RING} ${
              isCurrent
                ? 'bg-on-surface text-surface'
                : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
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
