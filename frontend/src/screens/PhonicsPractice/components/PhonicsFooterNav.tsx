import React from 'react';
import { Button } from '../../../components/common';

export interface PhonicsFooterNavProps {
  currentStep: number;
  step3Exercise: number;
  step3Total?: number;
  step3Ready: boolean;
  step3Correct?: boolean;
  onBack: () => void;
  onCheckStep3: () => void;
  onNext: () => void;
}

const KBD_SECONDARY =
  '-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-surface-container-high dark:bg-white/[0.10] px-1.5 font-label text-sm font-emphasis leading-none text-on-surface-variant';

const KBD_PRIMARY =
  '-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-primary-container px-1.5 font-label text-sm font-emphasis leading-none text-on-primary';

/**
 * Thanh điều hướng dưới cùng cho các bước luyện âm (tham khảo hiển thị phím tắt kbd-01).
 */
export const PhonicsFooterNav: React.FC<PhonicsFooterNavProps> = ({
  currentStep,
  step3Ready,
  onBack,
  onCheckStep3,
  onNext,
}) => {
  const backLabel = 'Quay lại';
  const nextLabel = 'Tiếp tục';

  return (
    <nav
      className="w-full max-w-6xl mx-auto pt-3 flex flex-wrap items-center justify-between gap-3 shrink-0 select-none"
      aria-label="Điều hướng bài học"
    >
      <button
        type="button"
        aria-label={backLabel}
        title="Quay lại (phím mũi tên trái)"
        onClick={onBack}
        className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-surface-container-low px-7 py-3 font-label text-base font-strong text-on-surface shadow-card-subtle transition-all select-none hover:bg-surface-container hover:shadow-card-hover dark:hover:bg-white/[0.08] active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <span>{backLabel}</span>
        <kbd className={KBD_SECONDARY} aria-hidden="true">
          ←
        </kbd>
      </button>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {currentStep === 3 && (
          <Button
            variant="primary-solid"
            size="lg"
            aria-label="Kiểm tra"
            title="Kiểm tra (phím Enter)"
            onClick={onCheckStep3}
            disabled={!step3Ready}
            className="shadow-card-subtle hover:shadow-card-hover"
          >
            <span>Kiểm tra</span>
            <kbd className={step3Ready ? KBD_PRIMARY : KBD_SECONDARY} aria-hidden="true">
              ↵
            </kbd>
          </Button>
        )}
        <Button
          variant="primary-solid"
          size="lg"
          aria-label={nextLabel}
          title="Tiếp tục (phím mũi tên phải)"
          onClick={onNext}
          className="shadow-card-subtle hover:shadow-card-hover"
        >
          <span>{nextLabel}</span>
          <kbd className={KBD_PRIMARY} aria-hidden="true">
            →
          </kbd>
        </Button>
      </div>
    </nav>
  );
};
