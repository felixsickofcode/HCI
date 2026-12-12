import React, { useId } from 'react';
import { Card } from '../common';

export interface LearningReviewChoiceProps {
  label: string;
  title: string;
  context?: string;
  reason: string;
  selected: boolean;
  disabled?: boolean;
  onChange: (selected: boolean) => void;
  titleClassName?: string;
  compact?: boolean;
  children?: React.ReactNode;
}

export const LearningReviewChoice: React.FC<LearningReviewChoiceProps> = ({
  label, title, context, reason, selected, disabled = false, onChange, titleClassName = '', compact = false, children,
}) => {
  const reasonId = useId();
  if (compact) return <div className={`flex flex-wrap items-center gap-x-3 rounded-control px-2 ${selected ? 'bg-primary-fixed' : ''}`}>
    <label className={`flex min-h-[64px] min-w-0 flex-1 items-start gap-3 py-3 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
      <input type="checkbox" aria-label={label} aria-describedby={reasonId} checked={selected} disabled={disabled}
        onChange={event => onChange(event.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" />
      <span className="min-w-0 space-y-1">
        <span className="block break-words text-base leading-relaxed text-on-surface">
          {context && <span className="text-on-surface-variant">{context} · </span>}
          <span className={`font-emphasis ${titleClassName}`}>{title}</span>
        </span>
        <span id={reasonId} className="block text-sm leading-relaxed text-on-surface-variant">{reason}</span>
      </span>
    </label>
    {children && <div className="flex flex-wrap items-center gap-2 pb-2 sm:pb-0">{children}</div>}
  </div>;
  return <Card hoverable={false} className={`min-w-0 !p-0 !shadow-none motion-reduce:transition-none ${selected ? '!border-primary !bg-primary-fixed' : ''}`}>
    <label className={`flex min-h-[100px] gap-3 p-4 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
      <input type="checkbox" aria-label={label} aria-describedby={reasonId} checked={selected} disabled={disabled}
        onChange={event => onChange(event.target.checked)}
        className="mt-1 h-5 w-5 shrink-0 accent-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary" />
      <span className="min-w-0 space-y-2">
        {context && <span className="block text-sm leading-relaxed text-on-surface-variant">{context}</span>}
        <span className={`block break-words text-xl font-emphasis leading-relaxed text-on-surface ${titleClassName}`}>{title}</span>
        <span id={reasonId} className="block text-sm leading-relaxed text-on-surface-variant">{reason}</span>
      </span>
    </label>
    {children && <div className="px-4 pb-3">{children}</div>}
  </Card>;
};
