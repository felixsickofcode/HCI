import React from 'react';
import { Button } from '../../../components/common';

export interface PhonicsFooterNavProps {
  currentStep: number;
  step3Exercise: number;
  step3Total?: number;
  step3Ready: boolean;
  step3Correct?: boolean;
  step3Answered?: boolean;
  step4Answered?: boolean;
  onBack: () => void;
  onCheckStep3: () => void;
  onNext: () => void;
}

/**
 * Thanh điều hướng dưới cùng cho các bước luyện âm.
 */
export const PhonicsFooterNav: React.FC<PhonicsFooterNavProps> = ({
  currentStep,
  step3Exercise,
  step3Total = 4,
  step3Ready,
  step3Correct = false,
  step3Answered = false,
  step4Answered = false,
  onBack,
  onCheckStep3,
  onNext,
}) => {
  const backLabel = currentStep === 3 ? 'Bài tập trước' : 'Quay lại';
  const nextLabel = currentStep === 3
    ? (step3Exercise >= step3Total - 1 ? 'Sang bước 4' : 'Bài tập tiếp theo')
    : 'Tiếp tục';
  const nextDisabled = currentStep === 4 && !step4Answered;

  return (
    <nav
      className="w-full max-w-6xl mx-auto pt-3 flex flex-wrap items-center justify-between gap-3 shrink-0 select-none"
      aria-label="Điều hướng bài học"
    >
      <Button
        variant="secondary"
        size="lg"
        icon="arrow_back"
        iconPosition="left"
        aria-label={backLabel}
        onClick={onBack}
        className="border border-outline"
      >
        {backLabel}
      </Button>
      <div className="flex flex-wrap items-center justify-end gap-3">
        {currentStep === 1 && (
          <p className="hidden sm:flex items-center gap-1.5 font-label text-sm text-on-surface-variant">
            Phím tắt:
            <kbd
              className="inline-flex items-center justify-center rounded-control border border-outline bg-surface-container-lowest px-2 py-0.5 text-on-surface"
              aria-label="Enter"
            >
              <span className="material-symbols-outlined text-[18px] leading-none" aria-hidden="true">
                keyboard_return
              </span>
            </kbd>
            để qua âm kế tiếp
          </p>
        )}
        {currentStep === 3 && (
          <Button
            variant="primary-solid"
            size="lg"
            icon="spellcheck"
            iconPosition="left"
            aria-label="Kiểm tra"
            onClick={onCheckStep3}
            disabled={!step3Ready || step3Answered || step3Correct}
          >
            Kiểm tra
          </Button>
        )}
        <Button
          variant="primary-solid"
          size="lg"
          icon="arrow_forward"
          aria-label={nextLabel}
          onClick={onNext}
          disabled={nextDisabled}
        >
          {nextLabel}
        </Button>
      </div>
    </nav>
  );
};
