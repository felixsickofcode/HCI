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
  overlay?: boolean;
  onBack: () => void;
  onCheckStep3: () => void;
  onNext: () => void;
}

const KBD_SECONDARY =
  '-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-surface-container-highest dark:bg-white/[0.12] px-1.5 font-label text-sm font-emphasis leading-none text-on-surface-variant';

const KBD_PRIMARY =
  '-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-primary-container px-1.5 font-label text-sm font-emphasis leading-none text-on-primary';

/**
 * Thanh điều hướng dưới cùng cho các bước luyện âm (tham khảo hiển thị phím tắt kbd-01).
 */
export const PhonicsFooterNav: React.FC<PhonicsFooterNavProps> = ({
  currentStep,
  step3Ready,
  step3Correct = false,
  step3Answered = false,
  step4Answered = false,
  overlay = false,
  onBack,
  onCheckStep3,
  onNext,
}) => {
  const backLabel = 'Quay lại';
  const nextLabel = 'Tiếp tục';
  const checkDisabled = !step3Ready || step3Answered || step3Correct;
  const nextDisabled = currentStep === 4 && !step4Answered;

  return (
    <nav
      className={
        overlay
          ? 'w-full pt-3 flex flex-wrap items-center justify-between gap-3 shrink-0 select-none sm:pointer-events-none sm:absolute sm:inset-x-0 sm:bottom-0 sm:z-20 sm:pt-0'
          : 'w-full mt-auto pt-3 flex flex-wrap items-center justify-between gap-3 shrink-0 select-none'
      }
      aria-label="Điều hướng bài học"
    >
      <Button
        type="button"
        variant="secondary"
        size="lg"
        aria-label={backLabel}
        title="Quay lại (phím mũi tên trái)"
        onClick={onBack}
        className="pointer-events-auto"
      >
        <span>{backLabel}</span>
        <kbd className={KBD_SECONDARY} aria-hidden="true">
          ←
        </kbd>
      </Button>
      <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-3">
        {currentStep === 3 && (
          <Button
            variant="primary"
            size="lg"
            aria-label="Kiểm tra"
            title="Kiểm tra (phím Enter)"
            onClick={onCheckStep3}
            disabled={checkDisabled}
          >
            <span>Kiểm tra</span>
            <kbd className={!checkDisabled ? KBD_PRIMARY : KBD_SECONDARY} aria-hidden="true">
              ↵
            </kbd>
          </Button>
        )}
        <Button
          variant="primary"
          size="lg"
          aria-label={nextLabel}
          title="Tiếp tục (phím mũi tên phải)"
          onClick={onNext}
          disabled={nextDisabled}
        >
          <span>{nextLabel}</span>
          <kbd className={!nextDisabled ? KBD_PRIMARY : KBD_SECONDARY} aria-hidden="true">
            →
          </kbd>
        </Button>
      </div>
    </nav>
  );
};
