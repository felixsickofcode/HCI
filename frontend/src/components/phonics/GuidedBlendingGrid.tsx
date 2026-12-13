import React from 'react';
import { LESSON_FONT_CLASS, SOUND_COLORS } from '../../types/phonics';

interface BlendingExample {
  parts?: string[];
  base?: string;
  tone?: string;
  result: string;
  audio: string;
}

export interface GuidedBlendingGridProps {
  examples: BlendingExample[];
  activeExample: number | null;
  activePhase: number;
  activeUrl: string | null;
  onPlayExample: (index: number) => void;
}

// Màu âm vị lấy từ SOUND_COLORS (docs/design/DESIGN.md); dấu thanh dùng token tertiary.
const consonantStyle = { color: SOUND_COLORS.consonant.text };
const vowelStyle = { color: SOUND_COLORS.vowel.text };

function ResultText({ result, consonantLen }: { result: string; consonantLen: number }) {
  if (result === 'cô') {
    return (
      <span className={`inline-flex flex-col items-center font-bold text-6xl leading-none ${LESSON_FONT_CLASS}`} aria-label={result}>
        <span className="text-2xl h-7 text-tertiary">^</span>
        <span>
          <span style={consonantStyle}>c</span>
          <span style={vowelStyle}>ô</span>
        </span>
      </span>
    );
  }

  const letters = result === 'cà' ? ['c', 'à'] : result.split('');
  const sizeClass = letters.length >= 5 ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl';
  return (
    <span className={`inline-flex font-bold ${sizeClass} leading-none ${LESSON_FONT_CLASS}`} aria-label={result}>
      {letters.map((letter, index) => (
        <span key={`${letter}-${index}`} style={index < consonantLen ? consonantStyle : vowelStyle}>
          {letter}
        </span>
      ))}
    </span>
  );
}

/**
 * Lưới thẻ phát âm ở Bước 2 (Xem và nghe cách ghép), đồng bộ thiết kế với thẻ dấu thanh ở Bước 1.
 * Bấm vào cả thẻ để nghe ghép âm.
 */
export const GuidedBlendingGrid: React.FC<GuidedBlendingGridProps> = ({
  examples,
  activeExample,
  activePhase,
  activeUrl,
  onPlayExample,
}) => {
  return (
    <div className="h-full min-h-0 flex flex-col items-center justify-center animate-ui-fade select-none">
      <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mb-4 font-label text-sm font-emphasis text-on-surface-variant" aria-label="Chú giải màu">
        <li className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: SOUND_COLORS.consonant.text }} aria-hidden="true" />
          Phụ âm
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-full" style={{ backgroundColor: SOUND_COLORS.vowel.text }} aria-hidden="true" />
          Nguyên âm
        </li>
        <li className="inline-flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-tertiary" aria-hidden="true" />
          Dấu thanh
        </li>
      </ul>

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-4 w-full max-w-5xl items-stretch">
        {examples.map((example, index) => {
          const isActive = activeExample === index;
          const isCardPlaying = Boolean(activeUrl) && isActive;
          return (
            <button
              key={`${example.result}-${index}`}
              type="button"
              onClick={() => onPlayExample(index)}
              aria-label={`Nghe cách ghép ${example.result}`}
              className={`min-h-[240px] sm:min-h-[280px] lg:min-h-[300px] rounded-card border-2 p-4 sm:p-5 flex flex-col items-center justify-between gap-3 text-center cursor-pointer transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isActive
                  ? 'border-primary bg-primary-fixed'
                  : 'border-outline-variant bg-surface-container-lowest hover:border-primary hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:shadow-ui-hover'
              }`}
            >
              <div className={`w-full py-2 px-3 rounded-card bg-surface-container-low min-h-12 flex items-center justify-center text-2xl font-strong ${LESSON_FONT_CLASS}`}>
                {example.parts ? (
                  <>
                    <span style={consonantStyle}>{example.parts[0]}</span>
                    <span className="mx-2 text-on-surface-variant" aria-hidden="true">+</span>
                    <span style={vowelStyle}>{example.parts[1]}</span>
                  </>
                ) : (
                  <>
                    <span style={vowelStyle}>{example.base}</span>
                    <span className="mx-2 text-on-surface-variant" aria-hidden="true">+</span>
                    <span className="text-tertiary font-label text-lg">dấu {example.tone}</span>
                  </>
                )}
              </div>

              <div className="min-h-[104px] flex items-center justify-center">
                {/* key theo pha: chữ đổi giữa "âm" và "tiếng" bằng fade, không nhảy giật. */}
                {isActive && activePhase === 1 && example.parts ? (
                  <span key="part" className={`text-6xl font-bold leading-none animate-ui-fade ${LESSON_FONT_CLASS}`} style={vowelStyle}>
                    {example.parts[1]}
                  </span>
                ) : (
                  <span key="result" className="animate-ui-fade">
                    <ResultText result={example.result} consonantLen={example.parts?.[0]?.length ?? 1} />
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 font-label text-base font-strong text-primary">
                <span
                  className="material-symbols-outlined text-[24px]"
                  style={isCardPlaying ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {isCardPlaying ? 'graphic_eq' : 'volume_up'}
                </span>
                <span>{isCardPlaying ? 'Đang phát...' : 'Nghe âm'}</span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
