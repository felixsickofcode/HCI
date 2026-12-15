import React from 'react';
import type { BadgeInfo } from '../../../data/achievements';

export interface BadgeShowcaseCarouselProps {
  filteredBadges: Array<[string, BadgeInfo]>;
  activeIndex: number;
  unlockedSet: Set<string>;
  onSelectBadge: (key: string) => void;
  onStepBadge: (delta: number) => void;
}

export const BadgeShowcaseCarousel: React.FC<BadgeShowcaseCarouselProps> = ({
  filteredBadges,
  activeIndex,
  unlockedSet,
  onSelectBadge,
  onStepBadge,
}) => {
  if (filteredBadges.length === 0) return null;

  const len = filteredBadges.length;
  const getIdx = (offset: number) => (activeIndex + offset + len * 2) % len;
  const [centerKey, centerBadge] = filteredBadges[activeIndex];
  const centerUnlocked = unlockedSet.has(centerKey);
  const difficultyLabel = centerBadge.difficulty === 1 ? 'Dễ' : centerBadge.difficulty === 2 ? 'Vừa' : 'Khó';

  const renderSideCard = (offset: number) => {
    const minLen = Math.abs(offset) === 2 ? 5 : 3;
    if (len < minLen) return null;
    const [sideKey, sideBadge] = filteredBadges[getIdx(offset)];
    const sideUnlocked = unlockedSet.has(sideKey);
    const isFar = Math.abs(offset) === 2;

    return (
      <button
        key={`${offset}-${sideKey}`}
        type="button"
        onClick={() => onSelectBadge(sideKey)}
        aria-label={`Chọn huy hiệu ${sideBadge.title}`}
        className={`hidden min-h-[44px] shrink-0 flex-col items-center gap-2 rounded-panel border p-3 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
          isFar ? 'w-32 lg:flex' : 'w-40 sm:flex'
        } ${
          sideUnlocked
            ? 'border-tertiary-fixed-dim bg-tertiary-fixed/30'
            : 'border-outline-variant bg-surface-container-highest/90 grayscale-[60%] saturate-75'
        }`}
      >
        <span
          className={`grid h-12 w-12 place-items-center rounded-full border-2 shadow-card-subtle ${sideBadge.accentClass} ${
            sideUnlocked ? '' : 'opacity-90'
          }`}
          style={{ background: sideBadge.accentGradient }}
        >
          <span className="material-symbols-outlined text-2xl [font-variation-settings:'FILL'_1]" aria-hidden="true">
            {sideBadge.icon}
          </span>
        </span>
        <span className="line-clamp-1 text-sm font-emphasis text-on-surface">{sideBadge.title}</span>
      </button>
    );
  };

  return (
    <div
      role="region"
      aria-roledescription="carousel"
      aria-label="Trình xem huy hiệu, dùng phím mũi tên trái phải để chuyển"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault();
          onStepBadge(-1);
        } else if (event.key === 'ArrowRight') {
          event.preventDefault();
          onStepBadge(1);
        }
      }}
      className="mb-8 rounded-panel border border-outline-variant bg-surface-container-low p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:p-6"
    >
      <div className="flex items-center justify-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => onStepBadge(-1)}
          aria-label="Huy hiệu trước"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface shadow-card-subtle transition-colors hover:bg-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
        </button>

        {renderSideCard(-2)}
        {renderSideCard(-1)}

        <div
          key={centerKey}
          className={`relative w-full max-w-sm animate-[badge-card-enter_0.45s_cubic-bezier(0.22,1,0.36,1)] overflow-hidden rounded-panel p-[4px] motion-reduce:animate-none ${
            centerUnlocked
              ? 'shadow-[0_0_42px_rgb(var(--c-primary)/0.55),0_0_20px_rgb(var(--c-tertiary)/0.45)]'
              : 'border-2 border-outline-variant bg-surface-container-low shadow-card-subtle'
          }`}
        >
          {centerUnlocked && (
            <span
              className="pointer-events-none absolute -inset-[60%] animate-[neon-spin_16s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0deg,rgb(var(--c-primary))_20deg,rgb(var(--c-tertiary))_45deg,transparent_65deg,transparent_180deg,rgb(var(--c-success))_200deg,rgb(var(--c-primary))_225deg,transparent_245deg)] motion-reduce:animate-none"
              aria-hidden="true"
            />
          )}
          <article
            className={`relative flex flex-col items-center gap-3 overflow-hidden rounded-[calc(var(--radius-panel,1.25rem)-4px)] p-5 text-center ${
              centerUnlocked ? 'bg-surface-container-lowest' : 'bg-surface-container-low'
            }`}
          >
            {centerUnlocked && (
              <span
                className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(circle_at_top,rgb(var(--c-primary)/0.16),transparent_70%)]"
                aria-hidden="true"
              />
            )}
            <div className={`relative my-1 ${centerUnlocked ? 'animate-[badge-gentle-bob_2.2s_ease-in-out_infinite] motion-reduce:animate-none' : ''}`}>
              {centerUnlocked && (
                <span
                  className="absolute -inset-3 animate-pulse rounded-full bg-tertiary-fixed/80 blur-[2px] motion-reduce:animate-none"
                  aria-hidden="true"
                />
              )}
              <span
                className={`relative grid h-28 w-28 animate-[badge-coin-flip_0.55s_ease-out_1_forwards] place-items-center rounded-full border-4 border-surface-container-lowest shadow-ui-float ring-4 motion-reduce:animate-none ${
                  centerUnlocked
                    ? 'ring-tertiary shadow-[0_0_24px_rgb(var(--c-tertiary)/0.55)]'
                    : 'ring-outline-variant grayscale-[60%] saturate-75 opacity-90'
                } ${centerBadge.accentClass}`}
                style={{ background: centerBadge.accentGradient }}
              >
                <span className="pointer-events-none absolute inset-1.5 rounded-full border border-white/40" aria-hidden="true" />
                <span className="material-symbols-outlined text-5xl drop-shadow-sm [font-variation-settings:'FILL'_1]" aria-hidden="true">
                  {centerBadge.icon}
                </span>
              </span>
              {centerUnlocked && (
                <>
                  <span className="absolute -right-2 -top-2 animate-[badge-sparkle_1.8s_ease-in-out_infinite] text-xl text-tertiary motion-reduce:animate-none" aria-hidden="true">✦</span>
                  <span className="absolute -bottom-2 -left-2 animate-[badge-sparkle_2.2s_ease-in-out_infinite_0.4s] text-lg text-primary motion-reduce:animate-none" aria-hidden="true">✦</span>
                  <span className="absolute -left-2 -top-1 animate-[badge-sparkle_2s_ease-in-out_infinite_0.8s] text-sm text-success motion-reduce:animate-none" aria-hidden="true">★</span>
                  <span className="absolute -bottom-1 -right-2 animate-[badge-sparkle_2.5s_ease-in-out_infinite_1.1s] text-sm text-tertiary motion-reduce:animate-none" aria-hidden="true">★</span>
                </>
              )}
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <h3 className="font-headline text-lg font-strong text-on-surface">{centerBadge.title}</h3>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-sm font-strong ${
                    centerUnlocked
                      ? 'bg-tertiary text-on-primary'
                      : 'bg-surface-container text-on-surface-variant'
                  }`}
                >
                  {centerUnlocked && <span className="material-symbols-outlined text-[15px]" aria-hidden="true">verified</span>}
                  <span>{centerUnlocked ? 'Đã đạt' : 'Chưa mở'}</span>
                </span>
              </div>
              <p className="mt-1 text-sm leading-relaxed text-on-surface-variant">{centerBadge.description}</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-surface-container px-3 py-1 text-sm text-on-surface-variant"
                aria-label={`Độ khó ${difficultyLabel} (${centerBadge.difficulty} trên 3)`}
              >
                <span>{difficultyLabel}</span>
                <span className="flex items-center gap-0.5" aria-hidden="true">
                  {[1, 2, 3].map((level) => (
                    <span
                      key={level}
                      className={`h-1.5 w-1.5 rounded-full ${level <= centerBadge.difficulty ? 'bg-primary' : 'bg-surface-container-highest'}`}
                    />
                  ))}
                </span>
              </span>
              {centerBadge.xpReward ? (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-primary-fixed px-3 py-1 text-sm font-strong text-on-primary-fixed">
                  +{centerBadge.xpReward} XP
                </span>
              ) : (
                <span className="rounded-full bg-surface-container px-3 py-1 text-sm text-on-surface-variant">Chuỗi ngày</span>
              )}
            </div>
          </article>
        </div>

        {renderSideCard(1)}
        {renderSideCard(2)}

        <button
          type="button"
          onClick={() => onStepBadge(1)}
          aria-label="Huy hiệu tiếp theo"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface shadow-card-subtle transition-colors hover:bg-surface-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>
      </div>
      <p className="mt-3 text-center text-sm text-on-surface-variant">
        {activeIndex + 1} / {filteredBadges.length}
      </p>
    </div>
  );
};
