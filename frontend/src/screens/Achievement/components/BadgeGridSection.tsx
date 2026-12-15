import React from 'react';
import type { BadgeInfo } from '../../../data/achievements';
import { BadgeShowcaseCarousel } from './BadgeShowcaseCarousel';

export type BadgeFilterValue = 'all' | 'unlocked' | 'locked';

export interface BadgeGridSectionProps {
  badgeFilter: BadgeFilterValue;
  onChangeFilter: (next: BadgeFilterValue) => void;
  filteredBadges: Array<[string, BadgeInfo]>;
  pagedBadges: Array<[string, BadgeInfo]>;
  activeIndex: number;
  unlockedSet: Set<string>;
  unlockedCount: number;
  toastEnabled: boolean;
  onToggleToast: () => void;
  onSelectBadge: (key: string) => void;
  onStepBadge: (delta: number) => void;
  safeBadgePage: number;
  totalBadgePages: number;
  onChangePage: (updater: (prev: number) => number) => void;
}

export const BadgeGridSection: React.FC<BadgeGridSectionProps> = ({
  badgeFilter,
  onChangeFilter,
  filteredBadges,
  pagedBadges,
  activeIndex,
  unlockedSet,
  unlockedCount,
  toastEnabled,
  onToggleToast,
  onSelectBadge,
  onStepBadge,
  safeBadgePage,
  totalBadgePages,
  onChangePage,
}) => (
  <section className="mt-8">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-sm font-strong text-tertiary">Bộ sưu tập</p>
        <h2 className="mt-1 font-headline text-2xl font-strong">Huy hiệu thành tựu</h2>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          role="switch"
          aria-checked={toastEnabled}
          onClick={onToggleToast}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 text-sm font-emphasis transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            toastEnabled
              ? 'border-primary bg-primary-fixed text-on-primary-fixed'
              : 'border-outline-variant bg-surface-container-low text-on-surface-variant'
          }`}
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            {toastEnabled ? 'notifications_active' : 'notifications_off'}
          </span>
          <span>{toastEnabled ? 'Thông báo: Bật' : 'Thông báo: Tắt'}</span>
        </button>
        <span className="text-sm text-on-surface-variant">{unlockedCount} đã mở khóa</span>
      </div>
    </div>

    <div className="relative mb-6 inline-grid grid-cols-3 rounded-full bg-surface-container-low p-1" role="group" aria-label="Lọc huy hiệu">
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-1 left-1 w-[calc(33.333%-0.25rem)] rounded-full bg-on-surface transition-transform duration-300 ease-out motion-reduce:transition-none ${
          badgeFilter === 'all' ? 'translate-x-0' : badgeFilter === 'unlocked' ? 'translate-x-full' : 'translate-x-[200%]'
        }`}
      />
      {([['all', 'Tất cả'], ['unlocked', 'Đã đạt'], ['locked', 'Chưa đạt']] as const).map(([value, label]) => (
        <button
          key={value}
          type="button"
          aria-pressed={badgeFilter === value}
          onClick={() => onChangeFilter(value)}
          className={`relative z-10 min-h-[44px] rounded-full px-5 text-sm font-emphasis transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            badgeFilter === value ? 'text-surface' : 'text-on-surface'
          }`}
        >
          {label}
        </button>
      ))}
    </div>

    <BadgeShowcaseCarousel
      filteredBadges={filteredBadges}
      activeIndex={activeIndex}
      unlockedSet={unlockedSet}
      onSelectBadge={onSelectBadge}
      onStepBadge={onStepBadge}
    />

    {filteredBadges.length === 0 ? (
      <div className="rounded-card border border-outline-variant bg-surface-container-low p-6 text-center text-base text-on-surface-variant">
        Không có huy hiệu nào trong mục này.
      </div>
    ) : (
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {pagedBadges.map(([key, badge], index) => {
          const unlocked = unlockedSet.has(key);
          const isSelected = filteredBadges[activeIndex]?.[0] === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectBadge(key)}
              aria-pressed={isSelected}
              aria-label={`${badge.title} (${unlocked ? 'Đã đạt' : 'Chưa mở'})`}
              className={`group flex min-h-[44px] flex-col items-center gap-2 rounded-card border p-2.5 text-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                isSelected ? 'ring-2 ring-primary ring-offset-2' : ''
              } ${
                unlocked
                  ? 'border-tertiary-fixed-dim bg-tertiary-fixed/25 hover:bg-tertiary-fixed/40'
                  : 'border-dashed border-outline-variant bg-surface-container-high/50 hover:bg-surface-container-high'
              }`}
            >
              <span
                className={`relative grid h-16 w-16 place-items-center rounded-full border-2 transition-transform group-hover:scale-105 motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
                  unlocked
                    ? `${badge.accentClass} ring-2 ring-tertiary/60`
                    : 'border-outline-variant bg-surface-container text-outline'
                }`}
                style={unlocked ? { background: badge.accentGradient } : undefined}
              >
                {unlocked && (
                  <>
                    <span
                      className="pointer-events-none absolute -inset-1.5 animate-pulse rounded-full bg-tertiary-fixed/70 motion-reduce:animate-none"
                      style={{ animationDelay: `${(index % 5) * 350}ms`, animationDuration: `${1800 + (index % 4) * 400}ms` }}
                      aria-hidden="true"
                    />
                    <span className="pointer-events-none absolute inset-1 rounded-full border border-white/40" aria-hidden="true" />
                  </>
                )}
                <span className="relative material-symbols-outlined text-3xl [font-variation-settings:'FILL'_1]" aria-hidden="true">
                  {badge.icon}
                </span>
                {unlocked && (
                  <span
                    className="absolute -bottom-1 -right-1 grid h-6 w-6 place-items-center rounded-full bg-tertiary text-on-primary ring-2 ring-surface-container-lowest"
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined text-[14px]">check</span>
                  </span>
                )}
              </span>
              <span className="line-clamp-2 text-sm font-emphasis leading-snug text-on-surface">{badge.title}</span>
            </button>
          );
        })}
      </div>
    )}

    {totalBadgePages > 1 && (
      <div className="mt-5 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => onChangePage((page) => Math.max(0, page - 1))}
          disabled={safeBadgePage === 0}
          aria-label="Trang huy hiệu trước"
          className="grid h-11 w-11 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:text-outline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined" aria-hidden="true">chevron_left</span>
        </button>
        <span className="text-sm font-emphasis text-on-surface-variant">
          Trang {safeBadgePage + 1} / {totalBadgePages}
        </span>
        <button
          type="button"
          onClick={() => onChangePage((page) => Math.min(totalBadgePages - 1, page + 1))}
          disabled={safeBadgePage >= totalBadgePages - 1}
          aria-label="Trang huy hiệu sau"
          className="grid h-11 w-11 place-items-center rounded-full border border-outline-variant bg-surface-container-lowest text-on-surface transition-colors hover:bg-surface-container disabled:cursor-not-allowed disabled:bg-surface-container-low disabled:text-outline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>
      </div>
    )}
  </section>
);
