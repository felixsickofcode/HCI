import React from 'react';

export interface VietnameseToneGlyphProps {
  tone: string;
  className?: string;
}

/**
 * Ký hiệu dấu thanh tiếng Việt chuẩn (huyền, sắc, hỏi không chấm, ngã, nặng),
 * vẽ bằng SVG dùng currentColor để đồng nhất trên mọi font và trình duyệt.
 */
export const VietnameseToneGlyph: React.FC<VietnameseToneGlyphProps> = ({
  tone,
  className = 'w-8 h-7',
}) => {
  const key = tone.toLowerCase();

  return (
    <svg
      viewBox="0 0 32 28"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {key === 'huyền' && (
        <path
          d="M11.5 7 L20.5 19"
          stroke="currentColor"
          strokeWidth="3.4"
          strokeLinecap="round"
          fill="none"
        />
      )}
      {key === 'sắc' && (
        <path
          d="M20.5 7 L11.5 19"
          stroke="currentColor"
          strokeWidth="3.4"
          strokeLinecap="round"
          fill="none"
        />
      )}
      {key === 'hỏi' && (
        <path
          d="M11.5 10.5 C11.5 6.5 20.5 6.5 20.5 10.5 C20.5 13.8 16 14.8 16 20"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      )}
      {key === 'ngã' && (
        <path
          d="M7.5 16 C10 10.5 13.5 10.5 16 14 C18.5 17.5 22 17.5 24.5 12"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      )}
      {key === 'nặng' && <circle cx="16" cy="14" r="3.4" fill="currentColor" />}
      {key === 'ngang' && (
        <path
          d="M8 14 L24 14"
          stroke="currentColor"
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
      )}
    </svg>
  );
};
