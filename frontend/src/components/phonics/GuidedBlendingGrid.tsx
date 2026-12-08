import React from 'react';
import { AudioButton } from './AudioButton';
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

export const GuidedBlendingGrid: React.FC<GuidedBlendingGridProps> = ({
  examples,
  activeExample,
  activePhase,
  activeUrl,
  onPlayExample,
}) => {
  return (
    <div className="h-full min-h-0 flex flex-col items-center justify-center animate-ui-fade">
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

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 w-full max-w-5xl">
        {examples.map((example, index) => {
          const isActive = activeExample === index;
          return (
            <article
              key={`${example.result}-${index}`}
              className={`min-h-[210px] sm:min-h-[260px] lg:min-h-[300px] rounded-card border bg-surface-container-lowest px-4 py-4 sm:py-5 sm:px-5 flex flex-col items-center justify-between gap-3 transition-ui ${
                isActive ? 'border-primary ring-2 ring-primary' : 'border-outline-variant'
              }`}
            >
              <div className={`min-h-10 flex items-center justify-center text-2xl font-strong ${LESSON_FONT_CLASS}`}>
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

              <div className="min-h-[112px] flex items-center justify-center">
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

              <p className="font-label text-base text-on-surface-variant text-center leading-snug">
                {example.parts
                  ? `${example.parts[0]} - ${example.parts[1]} - ${example.result}`
                  : `${example.base} + ${example.tone} = ${example.result}`}
              </p>

              <AudioButton
                label="Nghe"
                size="md"
                variant="subtle"
                isPlaying={Boolean(activeUrl) && isActive}
                onClick={() => onPlayExample(index)}
              />
            </article>
          );
        })}
      </div>
    </div>
  );
};
