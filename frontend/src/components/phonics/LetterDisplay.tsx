import React from 'react';
import { LESSON_FONT_CLASS, SOUND_COLORS, type SoundType } from '../../types/phonics';

export interface LetterDisplayProps {
  letter: string;
  type: SoundType;
  size?: 'sm' | 'md' | 'lg' | 'hero';
  highlighted?: boolean;
  interactive?: boolean;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}

export const LetterDisplay: React.FC<LetterDisplayProps> = ({
  letter,
  type,
  size = 'hero',
  highlighted = false,
  interactive = false,
  onClick,
  className = '',
  ariaLabel,
}) => {
  const color = SOUND_COLORS[type] || SOUND_COLORS.consonant;

  // Responsive font sizes to ensure fit within 1366x768 without vertical scrolling
  const sizeClasses = {
    sm: 'text-2xl sm:text-3xl min-w-[48px] min-h-[48px] px-3 py-1.5',
    md: 'text-4xl sm:text-5xl min-w-[72px] min-h-[72px] px-5 py-2.5',
    lg: 'text-6xl sm:text-7xl min-w-[96px] min-h-[96px] px-6 py-4',
    hero: 'text-[clamp(140px,18vh,220px)] leading-none select-none py-2 px-8',
  };

  const Component = interactive || onClick ? 'button' : 'div';

  return (
    <Component
      type={Component === 'button' ? 'button' : undefined}
      onClick={onClick}
      disabled={Component === 'button' && !interactive && !onClick}
      aria-label={ariaLabel || `Chữ cái ${letter}, loại ${type === 'consonant' ? 'phụ âm' : 'nguyên âm'}`}
      className={`inline-flex items-center justify-center font-bold rounded-panel transition-ui ${LESSON_FONT_CLASS} ${
        sizeClasses[size]
      } ${
        interactive
          ? 'cursor-pointer hover:bg-surface-container-low active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
          : ''
      } ${
        // Đang nhấn mạnh: nền nhạt và bóng rất nhẹ, không phóng to, không phát sáng.
        highlighted
          ? 'bg-surface-container-low shadow-ui-hover'
          : ''
      } ${className}`}
      style={{
        // Màu âm vị lấy từ SOUND_COLORS theo docs/design/DESIGN.md.
        color: color.text,
        borderColor: highlighted ? color.border : undefined,
      }}
    >
      <span className="leading-none">{letter}</span>
    </Component>
  );
};
