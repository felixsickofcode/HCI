import React from 'react';
import { TONE_MARK_BY_NAME } from '../../data/phonics/toneMarks';
import { splitTone } from '../../lib/phonics-spelling';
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
  activeUrl: string | null;
  onPlayExample: (index: number) => void;
}

// Màu âm vị lấy từ SOUND_COLORS (docs/design/pages/phonics.md); dấu thanh dùng token tertiary.
const consonantStyle = { color: SOUND_COLORS.consonant.text };
const vowelStyle = { color: SOUND_COLORS.vowel.text };

function SyllableParts({ text, consonantLen }: { text: string; consonantLen: number }) {
  const letters = Array.from(text);
  return (
    <>
      {letters.map((letter, index) => (
        <span key={`${letter}-${index}`} style={index < consonantLen ? consonantStyle : vowelStyle}>
          {letter}
        </span>
      ))}
    </>
  );
}

function ResultText({ result, consonantLen }: { result: string; consonantLen: number }) {
  const letters = Array.from(result);
  const sizeClass = letters.length >= 5 ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl';
  return (
    <span className={`inline-flex font-bold ${sizeClass} leading-none ${LESSON_FONT_CLASS}`} aria-label={result}>
      <SyllableParts text={result} consonantLen={consonantLen} />
    </span>
  );
}

function ToneMarkToken({ tone }: { tone: string }) {
  const mark = TONE_MARK_BY_NAME[tone] ?? tone;
  return (
    <span
      className="inline-flex items-center px-0.5 font-label text-lg sm:text-xl font-bold leading-none text-tertiary"
      aria-label={`dấu ${tone}`}
    >
      {mark}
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
  activeUrl,
  onPlayExample,
}) => {
  return (
    <div className="h-full min-h-0 flex flex-col items-center justify-center px-4 sm:px-6 py-4 animate-ui-fade select-none">
      <ul
        className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 mb-4 font-label text-sm font-emphasis text-on-surface-variant"
        aria-label="Chú giải màu"
      >
        <li className="inline-flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: SOUND_COLORS.consonant.text }}
            aria-hidden="true"
          />
          Phụ âm
        </li>
        <li className="inline-flex items-center gap-2">
          <span
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: SOUND_COLORS.vowel.text }}
            aria-hidden="true"
          />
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
          const consonantLen = example.parts?.[0]?.length ?? 1;
          const { base, tone } = splitTone(example.result);

          return (
            <button
              key={`${example.result}-${index}`}
              type="button"
              onClick={() => onPlayExample(index)}
              aria-label={`Nghe cách ghép ${example.result}`}
              className={`min-h-[260px] sm:min-h-[296px] lg:min-h-[312px] rounded-card p-4 sm:p-5 flex flex-col items-center justify-between gap-3 text-center cursor-pointer shadow-ui-float transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isActive
                  ? 'bg-primary-fixed ring-2 ring-primary'
                  : 'bg-surface-container-lowest hover:bg-surface-container-low dark:hover:bg-white/[0.08]'
              }`}
            >
              <div
                className={`w-full py-2 px-3 rounded-card bg-surface-container-low min-h-14 flex flex-col items-center justify-center gap-1.5 text-lg sm:text-xl font-strong ${LESSON_FONT_CLASS}`}
              >
                {example.parts ? (
                  <>
                    <div className="flex flex-wrap items-center justify-center gap-1">
                      <span className="inline-flex items-center px-0.5" style={consonantStyle}>
                        {example.parts[0]}
                      </span>
                      <span className="text-on-surface-variant" aria-hidden="true">+</span>
                      <span className="inline-flex items-center px-0.5" style={vowelStyle}>
                        {example.parts[1]}
                      </span>
                      <span className="text-on-surface-variant" aria-hidden="true">→</span>
                      <span className="inline-flex items-center px-0.5">
                        <SyllableParts text={base} consonantLen={consonantLen} />
                      </span>
                    </div>
                    {tone && (
                      <div className="flex flex-wrap items-center justify-center gap-1 text-base sm:text-lg">
                        <span className="inline-flex items-center px-0.5">
                          <SyllableParts text={base} consonantLen={consonantLen} />
                        </span>
                        <span className="text-on-surface-variant" aria-hidden="true">+</span>
                        <ToneMarkToken tone={tone} />
                        <span className="text-on-surface-variant" aria-hidden="true">→</span>
                        <span className="inline-flex items-center px-0.5">
                          <SyllableParts text={example.result} consonantLen={consonantLen} />
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-center gap-1 text-base sm:text-lg">
                    <span className="inline-flex items-center px-0.5">
                      <SyllableParts text={example.base ?? ''} consonantLen={consonantLen} />
                    </span>
                    <span className="text-on-surface-variant" aria-hidden="true">+</span>
                    <ToneMarkToken tone={example.tone ?? ''} />
                    <span className="text-on-surface-variant" aria-hidden="true">→</span>
                    <span className="inline-flex items-center px-0.5">
                      <SyllableParts text={example.result} consonantLen={consonantLen} />
                    </span>
                  </div>
                )}
              </div>

              <div className="min-h-[104px] flex items-center justify-center">
                <ResultText result={example.result} consonantLen={consonantLen} />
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
