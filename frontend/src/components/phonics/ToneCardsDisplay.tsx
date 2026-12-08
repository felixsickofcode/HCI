import React from 'react';
import { TONE_MARK_BY_NAME } from '../../data/phonics/toneMarks';
import { LESSON_FONT_CLASS } from '../../types/phonics';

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

const TONE_SYMBOLS = TONE_MARK_BY_NAME;

export const ToneCardsDisplay: React.FC<ToneCardsDisplayProps> = ({
  tones,
  onPlayTone,
  isPlaying = false,
  activeUrl = null,
  className = '',
}) => {
  return (
    <div className={`h-full w-full flex flex-col justify-between gap-4 p-5 sm:p-6 select-none ${className}`}>
      <div>
        <h2 className="text-2xl font-label font-strong text-on-surface leading-snug">
          Làm quen 4 dấu thanh tiếng Việt
        </h2>
        <p className="mt-1 max-w-prose text-base font-label text-on-surface-variant leading-relaxed">
          Bấm vào từng thẻ để lắng nghe thanh điệu và cách phát âm của từ ví dụ.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 flex-1 items-stretch">
        {tones.map((tone) => {
          const spokenText = `dấu ${tone.name}, ${tone.example}.`;
          const isCurrentPlaying = isPlaying && (activeUrl === spokenText || activeUrl === tone.example || (!tone.audio.endsWith('/assets/audio/silence.wav') && activeUrl === tone.audio));
          const mark = TONE_SYMBOLS[tone.name] || '';

          return (
            <button
              key={tone.name}
              type="button"
              onClick={() => onPlayTone(tone.audio, spokenText)}
              aria-label={`Nghe dấu thanh ${tone.name}, từ ví dụ ${tone.example}`}
              className={`rounded-card border-2 p-4 sm:p-5 flex flex-col items-center justify-between gap-3 text-center cursor-pointer transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isCurrentPlaying
                  ? 'border-primary bg-primary-fixed'
                  : 'border-outline-variant bg-surface-container-lowest hover:border-primary hover:bg-surface-container-low hover:shadow-ui-hover'
              }`}
            >
              {/* Ký hiệu dấu thanh */}
              <div
                className={`w-16 h-16 rounded-card bg-surface-container-low flex items-center justify-center text-primary text-4xl ${LESSON_FONT_CLASS}`}
                aria-hidden="true"
              >
                <span>{mark}</span>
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
              <div className="w-full py-2 px-3 rounded-card bg-surface-container-low flex flex-col items-center">
                <span className="text-sm font-label text-on-surface-variant">Ví dụ:</span>
                <span className={`text-3xl font-bold text-on-surface leading-snug ${LESSON_FONT_CLASS}`}>
                  {tone.example}
                </span>
              </div>

              {/* Nút nghe */}
              <div className="flex items-center gap-2 font-label text-base font-strong text-primary">
                <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                  {isCurrentPlaying ? 'volume_up' : 'play_circle'}
                </span>
                <span>{isCurrentPlaying ? 'Đang phát...' : 'Nghe âm'}</span>
              </div>
            </button>
          );
        })}
      </div>

      <p className="flex items-start gap-2 max-w-prose font-label text-sm text-on-surface-variant leading-relaxed">
        <span className="material-symbols-outlined text-[20px] text-tertiary shrink-0" aria-hidden="true">lightbulb</span>
        <span>Mẹo: Dấu thanh làm thay đổi cao độ của âm tiết mà không tạo ra âm vị mới.</span>
      </p>
    </div>
  );
};
