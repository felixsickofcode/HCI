import React from 'react';
import { LESSON_FONT_CLASS } from '../../types/phonics';

export interface Step1SubNavProps {
  sounds: Array<{ symbol: string; type: 'consonant' | 'vowel' }>;
  activeIndex: number; // 0..3 for sounds, 4 for "Dấu thanh"
  viewedTabs: number[]; // indices that have been viewed
  onSelectTab: (index: number) => void;
  className?: string;
}

const TAB_BASE =
  'relative min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center gap-1.5 transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

// Dấu "đã xem": icon nhỏ, không chỉ báo bằng màu (docs/design/DESIGN.md). Viền 1px thay cho bóng.
const ViewedMark: React.FC = () => (
  <span
    className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-surface-container-lowest text-primary flex items-center justify-center ring-1 ring-outline-variant"
    aria-hidden="true"
  >
    <span className="material-symbols-outlined text-[16px] leading-none">check</span>
  </span>
);

export const Step1SubNav: React.FC<Step1SubNavProps> = ({
  sounds,
  activeIndex,
  viewedTabs,
  onSelectTab,
  className = '',
}) => {
  return (
    <div className={`flex items-center shrink-0 mb-3 select-none ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-surface-container-low px-4 py-2 rounded-panel">
        <span className="text-sm font-label font-strong text-on-surface-variant">
          Các âm bài 01:
        </span>
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Danh sách âm và dấu thanh Bài 01">
          {sounds.map((sound, index) => {
            const isCurrent = activeIndex === index;
            const isViewed = viewedTabs.includes(index) && !isCurrent;

            return (
              <button
                key={sound.symbol}
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Âm ${sound.symbol} (${sound.type === 'vowel' ? 'Nguyên âm' : 'Phụ âm'})${isViewed ? ', đã xem' : ''}`}
                type="button"
                onClick={() => onSelectTab(index)}
                className={`${TAB_BASE} px-3 text-xl font-bold ${LESSON_FONT_CLASS} ${
                  isCurrent
                    ? 'bg-primary text-on-primary'
                    : isViewed
                    ? 'bg-surface-container-lowest text-on-surface hover:bg-surface-container-high'
                    : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface'
                }`}
              >
                <span className="leading-none">{sound.symbol}</span>
                {isViewed && <ViewedMark />}
              </button>
            );
          })}

          {/* Tab 5: Dấu thanh */}
          {(() => {
            const isCurrent = activeIndex === sounds.length;
            const isViewed = viewedTabs.includes(sounds.length) && !isCurrent;

            return (
              <button
                role="tab"
                aria-selected={isCurrent}
                aria-label={`Dấu thanh tiếng Việt${isViewed ? ', đã xem' : ''}`}
                type="button"
                onClick={() => onSelectTab(sounds.length)}
                className={`${TAB_BASE} px-4 font-label text-base font-strong ${
                  isCurrent
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest hover:text-on-surface'
                }`}
              >
                <span>Dấu thanh</span>
                {isViewed && <ViewedMark />}
              </button>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
