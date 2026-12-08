import React from 'react';
import { LESSON_FONT_CLASS } from '../../types/phonics';

export interface Step1SubNavProps {
  sounds: Array<{ symbol: string; type: 'consonant' | 'vowel' }>;
  activeIndex: number; // 0..sounds.length-1 for sounds, sounds.length for "Dấu thanh"
  viewedTabs: number[]; // indices that have been viewed
  lessonNumber?: number;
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
  lessonNumber = 1,
  onSelectTab,
  className = '',
}) => {
  const totalTabs = sounds.length + 1;
  const lessonCode = String(lessonNumber).padStart(2, '0');

  const handleTabKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIndex = event.key === 'ArrowRight'
      ? (index + 1) % totalTabs
      : (index - 1 + totalTabs) % totalTabs;
    onSelectTab(nextIndex);
  };

  return (
    <div className={`flex items-center shrink-0 mb-3 select-none ${className}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 bg-surface-container-low px-4 py-2 rounded-panel">
        <span className="text-sm font-label font-strong text-on-surface-variant">
          Các âm bài {lessonCode}:
        </span>
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={`Danh sách âm và dấu thanh Bài ${lessonCode}`}>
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
                onKeyDown={(event) => handleTabKeyDown(event, index)}
                className={`${TAB_BASE} px-3 text-xl font-bold ${LESSON_FONT_CLASS} ${
                  isCurrent
                    ? 'bg-primary text-on-primary'
                    : isViewed
                    ? 'bg-surface-container-lowest text-on-surface hover:bg-surface-container-high dark:hover:bg-white/[0.08]'
                    : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest dark:hover:bg-white/[0.08] hover:text-on-surface'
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
                onKeyDown={(event) => handleTabKeyDown(event, sounds.length)}
                className={`${TAB_BASE} px-4 font-label text-base font-strong ${
                  isCurrent
                    ? 'bg-primary text-on-primary'
                    : isViewed
                    ? 'bg-surface-container-lowest text-on-surface hover:bg-surface-container-high dark:hover:bg-white/[0.08]'
                    : 'bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest dark:hover:bg-white/[0.08] hover:text-on-surface'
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
