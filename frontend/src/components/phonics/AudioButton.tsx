import React from 'react';
import { Button } from '../common';

export interface AudioButtonProps {
  label: string;
  isPlaying?: boolean;
  onClick: () => void;
  icon?: string;
  shortcut?: string;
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
  shortcut,
  variant = 'primary',
  size = 'lg',
  className = '',
  disabled = false,
}) => {
  // Đang phát: đổi icon, đổi chữ "Đang phát...", có vòng nhấn. Không nhấp nháy.
  // Phát xong: trở về icon loa và nhãn ban đầu.
  const sizeStyles = {
    md: 'min-h-[48px] px-5 py-2.5 text-base font-emphasis gap-2',
    lg: 'min-h-[48px] px-6 py-3 text-base font-strong gap-2.5',
  };

  const playingStyles = {
    primary: 'bg-primary-container text-on-primary ring-4 ring-primary-fixed-dim',
    secondary: 'bg-primary-fixed text-on-primary-fixed border-primary ring-2 ring-primary-fixed-dim',
    subtle: 'bg-primary-fixed text-on-primary-fixed border-primary ring-2 ring-primary-fixed-dim',
  };

  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={isPlaying}
      aria-label={`${isPlaying ? 'Đang phát: ' : ''}${label}`}
      variant={variant === 'primary' ? 'primary-solid' : 'secondary'}
      className={`${sizeStyles[size]} shadow-card-subtle hover:shadow-card-hover ${isPlaying ? playingStyles[variant] : ''} ${className}`}
    >
      <span
        className="material-symbols-outlined text-[24px]"
        style={isPlaying ? { fontVariationSettings: "'FILL' 1" } : undefined}
        aria-hidden="true"
      >
        {isPlaying ? 'graphic_eq' : icon}
      </span>
      <span>{isPlaying ? 'Đang phát...' : label}</span>
      {shortcut && (
        <kbd
          className="-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-primary-container px-2 font-label text-sm font-emphasis leading-none text-on-primary"
          aria-hidden="true"
        >
          {shortcut}
        </kbd>
      )}
    </Button>
  );
};
