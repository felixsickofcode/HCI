import React from 'react';
import { StrokeGuide, ToneCardsDisplay } from '../../../components/phonics';
import { SPEC_FONT_LABELS, type GlyphFontStyle } from '../../../data/phonics/glyphData';
import type { Bai01Lesson } from '../../../types/phonics';
import { LESSON_FONT_CLASS } from '../../../types/phonics';

export interface Step1MultisensorySectionProps {
  sounds: Bai01Lesson['step1']['sounds'];
  tones: Bai01Lesson['step1']['tones'];
  step1Screen: number;
  strokeFontStyle: GlyphFontStyle;
  onChangeFontStyle: (style: GlyphFontStyle) => void;
  isPlaying: boolean;
  activeUrl: string | null;
  onPlayAudio: (url: string, text?: string) => void;
}

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

/**
 * Bước 1 (Học đa giác quan): hiển thị hướng dẫn viết/đọc âm hoặc thẻ 4 dấu thanh.
 */
export const Step1MultisensorySection: React.FC<Step1MultisensorySectionProps> = ({
  sounds,
  tones,
  step1Screen,
  strokeFontStyle,
  onChangeFontStyle,
  isPlaying,
  activeUrl,
  onPlayAudio,
}) => {
  if (step1Screen >= sounds.length) {
    return (
      <div className="xl:h-full bg-surface-container-lowest rounded-card border border-outline-variant xl:overflow-y-auto animate-ui-fade">
        <ToneCardsDisplay
          tones={tones}
          onPlayTone={onPlayAudio}
          isPlaying={isPlaying}
          activeUrl={activeUrl}
        />
      </div>
    );
  }

  const sound = sounds[step1Screen];
  const fontOptions: Array<{ style: 'script' | 'sans' | 'mono'; label: string; selected: boolean }> = [
    { style: 'script', label: SPEC_FONT_LABELS.script, selected: strokeFontStyle === 'script' || strokeFontStyle === 'lexend' },
    { style: 'sans', label: SPEC_FONT_LABELS.sans, selected: strokeFontStyle === 'sans' || strokeFontStyle === 'arial' },
    { style: 'mono', label: SPEC_FONT_LABELS.mono, selected: strokeFontStyle === 'mono' || strokeFontStyle === 'verdana' },
  ];

  return (
    <div className="xl:h-full flex flex-col xl:flex-row gap-5 items-stretch min-h-0">
      {/* Cột trái 2/3: khung nét vẽ động và nút Phát lại */}
      <div key={sound.symbol} className="w-full xl:w-2/3 xl:h-full animate-ui-fade">
        <StrokeGuide
          symbol={sound.symbol}
          soundType={sound.type}
          fontStyle={strokeFontStyle}
          onPlaySound={() => onPlayAudio(sound.audio.normal, sound.readAs)}
        />
      </div>

      {/* Cột phải 1/3: hướng dẫn đa giác quan và chọn kiểu hiển thị chữ mẫu */}
      <div className="w-full xl:w-1/3 xl:h-full min-h-0 flex flex-col md:flex-row xl:flex-col gap-3 justify-between xl:overflow-y-auto">
        <div className="bg-surface-container-lowest p-4 rounded-card border border-outline-variant shrink-0 md:flex-1 xl:flex-none space-y-2">
          <p className="font-label text-base font-strong text-on-surface leading-relaxed">
            Bạn hãy vừa viết theo bằng tay, vừa đọc to âm{' '}
            <span
              key={sound.readAs}
              className={`rounded px-1 bg-tertiary-fixed text-on-tertiary-fixed font-bold text-lg animate-ui-fade ${LESSON_FONT_CLASS}`}
            >
              “{sound.readAs}”
            </span>{' '}
            nhé.
          </p>
          <p className="font-label text-sm text-on-surface-variant leading-relaxed">
            Ghi nhớ vận động cơ tay kết hợp phản xạ thanh quản
          </p>
        </div>

        <div className="flex-1 bg-surface-container-lowest p-5 rounded-card border border-outline-variant flex flex-col justify-between gap-4 animate-ui-fade">
          <div>
            <h2 className="font-label font-strong text-xl text-on-surface leading-snug mb-3">
              Kiểu hiển thị chữ mẫu
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-2" role="radiogroup" aria-label="Kiểu hiển thị chữ mẫu">
              {fontOptions.map((option) => (
                <button
                  key={option.style}
                  type="button"
                  role="radio"
                  aria-checked={option.selected}
                  onClick={() => onChangeFontStyle(option.style)}
                  className={`min-h-[44px] px-3 py-2 rounded-card flex items-center justify-between gap-2 font-label text-base text-left leading-snug transition-ui active:scale-press ${FOCUS_RING} ${
                    option.selected
                      ? 'bg-primary-fixed text-on-primary-fixed font-strong ring-2 ring-primary'
                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container dark:hover:bg-white/[0.08] hover:text-on-surface'
                  }`}
                >
                  <span>{option.label}</span>
                  {option.selected && (
                    <span className="material-symbols-outlined text-[20px] text-primary shrink-0" aria-hidden="true">check</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
