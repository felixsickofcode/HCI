import React from 'react';
import { Button } from '../common';

export interface AudioButtonProps {
  label: string;
  isPlaying?: boolean;
  onClick: () => void;
  icon?: string;
  variant?: 'primary' | 'secondary' | 'subtle';
  size?: 'md' | 'lg';
  className?: string;
  disabled?: boolean;
}

export const AudioButton: React.FC<AudioButtonProps> = ({
  label,
  isPlaying = false,
  onClick,
  icon = 'volume_up',
  variant = 'primary',
  size = 'lg',
  className = '',
  disabled = false,
}) => {
  // Nút nghe trong bài học: vùng bấm ≥ 48px, chữ ≥ 16px (docs/design/DESIGN.md).
  const sizeStyles = {
    md: 'min-h-[48px] px-5 py-2.5 text-base font-emphasis gap-2',
    lg: 'min-h-[48px] px-7 py-3 text-base font-strong gap-2.5',
  };

  // Đang phát: đổi icon, đổi chữ "Đang phát...", nền đậm hơn một chút và có vòng. Không nhấp nháy.
  // Phát xong: trở về icon loa và nhãn ban đầu.
  const variantStyles = {
    primary: isPlaying
      ? 'bg-on-primary-fixed-variant text-on-primary ring-4 ring-primary-fixed-dim'
      : 'bg-primary text-on-primary hover:bg-primary-container active:scale-press',
    secondary: isPlaying
      ? 'bg-primary-fixed text-on-primary-fixed ring-4 ring-primary-fixed-dim'
      : 'bg-surface-container-high text-on-surface hover:bg-surface-container-highest active:scale-press',
    subtle: isPlaying
      ? 'bg-primary-fixed text-on-primary-fixed ring-2 ring-primary'
      : 'bg-surface-container-lowest border border-outline text-on-surface hover:bg-surface-container-low active:scale-press',
  };

  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={isPlaying}
      aria-label={`${isPlaying ? 'Đang phát: ' : ''}${label}`}
      variant={variant === 'primary' ? 'primary-solid' : variant === 'secondary' ? 'secondary' : 'ghost'}
      className={`inline-flex items-center justify-center rounded-card font-label transition-ui select-none ${
        sizeStyles[size]
      } ${variantStyles[variant]} ${className}`}
    >
      <span
        className={`material-symbols-outlined text-[24px] ${
          isPlaying && variant === 'primary' ? 'text-tertiary-fixed' : ''
        }`}
        style={isPlaying ? { fontVariationSettings: "'FILL' 1" } : undefined}
        aria-hidden="true"
      >
        {isPlaying ? 'graphic_eq' : icon}
      </span>
      <span>{isPlaying ? 'Đang phát...' : label}</span>
    </Button>
  );
};
