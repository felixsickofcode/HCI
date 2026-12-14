import React from 'react';

export interface LessonStepperProps {
  currentStep: number;
  /** Các bước đã xong mọi mục (đánh số từ 1); không suy ra từ vị trí bước đang mở. */
  completedSteps: number[];
  totalSteps?: number;
  stepTitles?: string[];
  onStepClick?: (step: number) => void;
  className?: string;
}

const DEFAULT_TITLES = [
  'Học đa giác quan',
  'Xem & nghe ghép',
  'Nghe & tự ghép',
  'Nghe và chọn từ',
];

export const LessonStepper: React.FC<LessonStepperProps> = ({
  currentStep,
  completedSteps,
  totalSteps = 4,
  stepTitles = DEFAULT_TITLES,
  onStepClick,
  className = '',
}) => {
  return (
    <nav
      className={`grid grid-cols-2 ${totalSteps === 5 ? 'md:grid-cols-5' : 'md:grid-cols-4'} gap-2 mb-3 shrink-0 select-none ${className}`}
      aria-label={`Tiến trình ${totalSteps} bước bài học: Bước ${currentStep} trên ${totalSteps}`}
    >
      {Array.from({ length: totalSteps }).map((_, index) => {
        const stepNumber = index + 1;
        const isCompleted = completedSteps.includes(stepNumber);
        const isCurrent = stepNumber === currentStep;
        const title = stepTitles[index] || `Bước ${stepNumber}`;
        const isClickable = Boolean(onStepClick);

        return (
          <button
            key={stepNumber}
            type="button"
            disabled={!onStepClick}
            onClick={() => onStepClick && onStepClick(stepNumber)}
            title={`Bước ${stepNumber}: ${title}`}
            aria-current={isCurrent ? 'step' : undefined}
            className={`min-h-[44px] flex items-center gap-2 py-2 px-3 rounded-card font-label text-sm text-left leading-snug transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              isCurrent
                ? 'bg-primary text-on-primary font-strong'
                : isCompleted
                ? 'bg-primary-fixed text-on-primary-fixed hover:bg-primary-fixed-dim font-emphasis'
                : 'bg-surface-container text-on-surface-variant font-normal hover:bg-surface-container-high hover:text-on-surface dark:border dark:border-white/[0.10] dark:bg-surface-container-high dark:hover:bg-white/[0.12] dark:hover:border-white/[0.16]'
            } ${isClickable ? 'cursor-pointer active:scale-press' : 'cursor-default'}`}
          >
            <span
              className={`w-6 h-6 rounded-full flex items-center justify-center text-sm font-strong shrink-0 ${
                isCurrent
                  ? 'bg-on-primary text-primary'
                  : isCompleted
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-highest text-on-surface-variant'
              }`}
              aria-hidden={isCompleted ? 'true' : undefined}
            >
              {isCompleted ? (
                <span className="material-symbols-outlined text-[16px] leading-none">check</span>
              ) : (
                stepNumber
              )}
            </span>
            <span>{title}</span>
            {isCompleted && <span className="sr-only">, đã xong</span>}
          </button>
        );
      })}
    </nav>
  );
};
