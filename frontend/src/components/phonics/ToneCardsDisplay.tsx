import React from 'react';
import { LESSON_FONT_CLASS } from '../../types/phonics';
import { VietnameseToneGlyph } from './VietnameseToneGlyph';

export interface ToneItem {
  name: string;
  example: string;
  audio: string;
}

export interface ToneCardsDisplayProps {
  tones: ToneItem[];
  onPlayTone: (audioUrl: string, text?: string) => void;
  isPlaying?: boolean;
  activeUrl?: string | null;
  className?: string;
}

export const ToneCardsDisplay: React.FC<ToneCardsDisplayProps> = ({
  tones,
  onPlayTone,
  isPlaying = false,
  activeUrl = null,
  className = '',
}) => {
  const gridColsClass = tones.length >= 5
    ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
    : 'grid-cols-2 lg:grid-cols-4';

  return (
    <div className={`w-full flex flex-col justify-center gap-5 py-2 select-none ${className}`}>
      <h2 className="text-2xl font-label font-strong text-on-surface leading-snug text-center">
        Làm quen 5 dấu thanh
      </h2>

      <div className={`grid ${gridColsClass} gap-3 sm:gap-4 w-full items-stretch`}>
        {tones.map((tone) => {
          const spokenText = tone.example;
          const isCurrentPlaying = isPlaying && (activeUrl === spokenText || activeUrl === tone.example || (!tone.audio.endsWith('/assets/audio/silence.wav') && activeUrl === tone.audio));

          return (
            <button
              key={tone.name}
              type="button"
              onClick={() => onPlayTone(tone.audio, spokenText)}
              aria-label={`Nghe dấu thanh ${tone.name}, từ ví dụ ${tone.example}`}
              className={`min-h-[240px] sm:min-h-[270px] rounded-card border-2 p-3.5 sm:p-4 flex flex-col items-center justify-between gap-3 text-center cursor-pointer transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isCurrentPlaying
                  ? 'border-primary bg-primary-fixed'
                  : 'border-outline-variant bg-surface-container-lowest hover:border-primary hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:shadow-ui-hover'
              }`}
            >
              {/* Ký hiệu dấu thanh */}
              <div
                className="w-14 h-14 rounded-card bg-surface-container-low flex items-center justify-center text-primary"
                aria-hidden="true"
              >
                <VietnameseToneGlyph tone={tone.name} className="w-9 h-8" />
              </div>

              {/* Tên dấu thanh */}
              <div>
                <span className="block text-sm font-label font-strong text-on-surface-variant">
                  Thanh
                </span>
                <h3 className="text-xl font-label font-strong text-primary capitalize leading-snug">
                  {tone.name}
                </h3>
              </div>

              {/* Từ ví dụ */}
              <div className="w-full py-2 px-2.5 rounded-card bg-surface-container-low flex flex-col items-center">
                <span className="text-sm font-label text-on-surface-variant">Ví dụ:</span>
                <span className={`text-3xl font-bold text-on-surface leading-snug ${LESSON_FONT_CLASS}`}>
                  {tone.example}
                </span>
              </div>

              {/* Nút nghe */}
              <div className="flex items-center gap-1.5 font-label text-base font-strong text-primary">
                <span
                  className="material-symbols-outlined text-[24px]"
                  style={isCurrentPlaying ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {isCurrentPlaying ? 'graphic_eq' : 'volume_up'}
                </span>
                <span>{isCurrentPlaying ? 'Đang phát...' : 'Nghe âm'}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
