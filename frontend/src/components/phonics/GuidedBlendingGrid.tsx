import React from 'react';
import {
  buildSpelling,
  buildToneSpelling,
  splitTone,
  type SpellingSegment,
} from '../../lib/phonics-spelling';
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

// Màu âm vị lấy từ SOUND_COLORS (docs/design/pages/phonics.md); dấu thanh dùng token tertiary.
const consonantStyle = { color: SOUND_COLORS.consonant.text };
const vowelStyle = { color: SOUND_COLORS.vowel.text };

function highlightTokenClass(active: boolean): string {
  return active
    ? 'inline-flex items-center rounded-sm bg-surface-container-lowest px-1 ring-2 ring-primary'
    : 'inline-flex items-center px-0.5';
}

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

function PhaseDisplay({
  segment,
  result,
  consonantLen,
}: {
  segment: SpellingSegment | null;
  result: string;
  consonantLen: number;
}) {
  if (!segment || segment.role === 'result') {
    return (
      <span key={`result-${result}`} className="animate-ui-fade">
        <ResultText result={result} consonantLen={consonantLen} />
      </span>
    );
  }

  if (segment.role === 'onset') {
    return (
      <span
        key={`onset-${segment.display}`}
        className={`text-5xl sm:text-6xl font-bold leading-none animate-ui-fade ${LESSON_FONT_CLASS}`}
        style={consonantStyle}
      >
        {segment.display}
      </span>
    );
  }

  if (segment.role === 'rime') {
    const sizeClass = Array.from(segment.display).length >= 4 ? 'text-4xl sm:text-5xl' : 'text-5xl sm:text-6xl';
    return (
      <span
        key={`rime-${segment.display}`}
        className={`${sizeClass} font-bold leading-none animate-ui-fade ${LESSON_FONT_CLASS}`}
        style={vowelStyle}
      >
        {segment.display}
      </span>
    );
  }

  if (segment.role === 'base') {
    return (
      <span key={`base-${segment.display}`} className="animate-ui-fade">
        <ResultText result={segment.display} consonantLen={consonantLen} />
      </span>
    );
  }

  return (
    <span
      key={`tone-${segment.display}`}
      className="font-label text-2xl sm:text-3xl font-bold leading-none text-tertiary animate-ui-fade"
    >
      dấu {segment.display}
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
          const spelling = example.parts
            ? buildSpelling(example.parts[0], example.result)
            : buildToneSpelling(example.base ?? '', example.tone ?? '', example.result);
          const activeSegment = isActive && activePhase >= 0 ? spelling.segments[activePhase] ?? null : null;
          const activeRole = activeSegment?.role ?? null;
          const { base, tone } = splitTone(example.result);

          return (
            <button
              key={`${example.result}-${index}`}
              type="button"
              onClick={() => onPlayExample(index)}
              aria-label={`Nghe cách ghép ${example.result}`}
              className={`min-h-[260px] sm:min-h-[296px] lg:min-h-[312px] rounded-card border-2 p-4 sm:p-5 flex flex-col items-center justify-between gap-3 text-center cursor-pointer transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isActive
                  ? 'border-primary bg-primary-fixed'
                  : 'border-outline-variant bg-surface-container-lowest hover:border-primary hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:shadow-ui-hover'
              }`}
            >
              <div
                className={`w-full py-2 px-3 rounded-card bg-surface-container-low min-h-14 flex flex-col items-center justify-center gap-1.5 text-lg sm:text-xl font-strong ${LESSON_FONT_CLASS}`}
              >
                {example.parts ? (
                  <>
                    <div className="flex flex-wrap items-center justify-center gap-1">
                      <span className={highlightTokenClass(activeRole === 'onset')} style={consonantStyle}>
                        {example.parts[0]}
                      </span>
                      <span className="text-on-surface-variant" aria-hidden="true">+</span>
                      <span className={highlightTokenClass(activeRole === 'rime')} style={vowelStyle}>
                        {example.parts[1]}
                      </span>
                      <span className="text-on-surface-variant" aria-hidden="true">→</span>
                      <span
                        className={highlightTokenClass(
                          tone ? activeRole === 'base' : activeRole === 'result',
                        )}
                      >
                        <SyllableParts text={base} consonantLen={consonantLen} />
                      </span>
                    </div>
                    {tone && (
                      <div className="flex flex-wrap items-center justify-center gap-1 text-base sm:text-lg">
                        <span className={highlightTokenClass(activeRole === 'base')}>
                          <SyllableParts text={base} consonantLen={consonantLen} />
                        </span>
                        <span className="text-on-surface-variant" aria-hidden="true">+</span>
                        <span
                          className={`font-label text-sm sm:text-base text-tertiary ${highlightTokenClass(
                            activeRole === 'tone',
                          )}`}
                        >
                          dấu {tone}
                        </span>
                        <span className="text-on-surface-variant" aria-hidden="true">→</span>
                        <span className={highlightTokenClass(activeRole === 'result')}>
                          <SyllableParts text={example.result} consonantLen={consonantLen} />
                        </span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="flex flex-wrap items-center justify-center gap-1 text-base sm:text-lg">
                    <span className={highlightTokenClass(activeRole === 'base')}>
                      <SyllableParts text={example.base ?? ''} consonantLen={consonantLen} />
                    </span>
                    <span className="text-on-surface-variant" aria-hidden="true">+</span>
                    <span
                      className={`font-label text-sm sm:text-base text-tertiary ${highlightTokenClass(
                        activeRole === 'tone',
                      )}`}
                    >
                      dấu {example.tone}
                    </span>
                    <span className="text-on-surface-variant" aria-hidden="true">→</span>
                    <span className={highlightTokenClass(activeRole === 'result')}>
                      <SyllableParts text={example.result} consonantLen={consonantLen} />
                    </span>
                  </div>
                )}
              </div>

              <div className="min-h-[104px] flex items-center justify-center">
                <PhaseDisplay segment={activeSegment} result={example.result} consonantLen={consonantLen} />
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
