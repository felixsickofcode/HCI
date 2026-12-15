import React from 'react';
import { nearestSpeechSpeed, SPEECH_SPEEDS } from '../../lib/speech';

export interface SpeedChipsProps {
  value: number;
  speeds?: readonly number[];
  onChange: (speed: number) => void;
  ariaLabel?: string;
  className?: string;
}

/** Nhóm chip chọn tốc độ rời (0.6×, 0.8×, 1.0×, 1.2×), dùng chung ở Cài đặt âm thanh và Học đa giác quan. */
export const SpeedChips: React.FC<SpeedChipsProps> = ({
  value,
  speeds = SPEECH_SPEEDS,
  onChange,
  ariaLabel = 'Tốc độ đọc',
  className = '',
}) => {
  const activeSpeed = nearestSpeechSpeed(value, speeds);

  return (
    <div role="group" aria-label={ariaLabel} className={`flex flex-wrap gap-2 ${className}`}>
      {speeds.map((speed) => {
        const active = activeSpeed === speed;
        return (
          <button
            key={speed}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(speed)}
            className={`min-h-[44px] min-w-[56px] whitespace-nowrap rounded-full px-3 font-label text-sm font-emphasis tabular-nums transition-colors active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
              active
                ? 'bg-on-surface text-surface'
                : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
            }`}
          >
            {speed.toFixed(1)}×
          </button>
        );
      })}
    </div>
  );
};
