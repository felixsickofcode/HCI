import React from 'react';
import { PhonicsVoicePicker } from './PhonicsVoicePicker';

export interface PhonicsHeaderProps {
  title: string;
  currentStep: number;
  totalSteps: number;
}

/**
 * Phần đầu bài học phonics: H1 và tiến độ bước.
 */
export const PhonicsHeader: React.FC<PhonicsHeaderProps> = ({
  title,
  currentStep,
  totalSteps,
}) => (
  <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pb-3">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h1 className="font-headline text-3xl sm:text-4xl font-bold tracking-display text-on-surface leading-tight">
        {title}
      </h1>
    </div>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <PhonicsVoicePicker />
      <span className="text-sm font-label text-on-surface-variant font-emphasis">
        Tiến độ: {currentStep}/{totalSteps} bước
      </span>
    </div>
  </header>
);
