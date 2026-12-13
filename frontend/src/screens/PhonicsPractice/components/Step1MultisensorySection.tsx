import React from 'react';
import { StrokeGuide, ToneCardsDisplay } from '../../../components/phonics';
import type { GlyphFontStyle } from '../../../data/phonics/glyphData';
import type { Bai01Lesson } from '../../../types/phonics';

export interface Step1MultisensorySectionProps {
  sounds: Bai01Lesson['step1']['sounds'];
  tones: Bai01Lesson['step1']['tones'];
  step1Screen: number;
  strokeFontStyle: GlyphFontStyle;
  onChangeFontStyle: (style: GlyphFontStyle) => void;
  writingSpeed?: number;
  compactRightSpace?: boolean;
  isPlaying: boolean;
  activeUrl: string | null;
  onPlayAudio: (url: string, text?: string) => void;
}

/**
 * Bước 1 (Học đa giác quan): hiển thị hướng dẫn viết/đọc âm hoặc thẻ 4 dấu thanh.
 */
export const Step1MultisensorySection: React.FC<Step1MultisensorySectionProps> = ({
  sounds,
  tones,
  step1Screen,
  strokeFontStyle,
  writingSpeed,
  compactRightSpace = false,
  isPlaying,
  activeUrl,
  onPlayAudio,
}) => {
  if (step1Screen >= sounds.length) {
    return (
      <div className="xl:h-full flex flex-col justify-center animate-ui-fade">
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

  return (
    <div className="h-full flex items-center justify-center min-h-0">
      {/* Khung nét vẽ động lớn đặt giữa màn hình */}
      <div key={sound.symbol} className="w-full h-full min-h-0 animate-ui-fade">
        <StrokeGuide
          symbol={sound.symbol}
          soundType={sound.type}
          fontStyle={strokeFontStyle}
          speed={writingSpeed}
          compactRightSpace={compactRightSpace}
          onPlaySound={() => onPlayAudio(sound.audio.normal, sound.readAs)}
        />
      </div>
    </div>
  );
};
