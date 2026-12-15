import React from 'react';
import { phonicsCurriculum } from '../../../data/lessons/phonicsCurriculum';
import {
  PHONICS_WORLDS,
  getChapterStarSummary,
  isChapterCompleted,
  type LessonStars,
  type PhonicsWorld,
  type WorldTerrain,
} from '../../../data/lessons/phonicsWorlds';
import type { AuthUser } from '../../../lib/api';
import { initialsOf } from '../../../components/settings/initials';

const TERRAIN_ICON: Record<WorldTerrain, string> = {
  valley: 'park',
  forest: 'forest',
  hills: 'landscape',
  bay: 'waves',
  village: 'holiday_village',
  plateau: 'cloud',
  summit: 'auto_awesome',
};

export interface WorldLandIllustrationProps {
  terrain: WorldTerrain;
  icon?: string;
  state?: 'completed' | 'current' | 'upcoming';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

/**
 * Huy hiệu vùng đất tối giản theo hệ thiết kế LexiEase (đồng bộ với ToneCardsDisplay / PillarCard).
 */
export const WorldLandIllustration: React.FC<WorldLandIllustrationProps> = ({
  terrain,
  icon,
  state = 'upcoming',
  size = 'md',
}) => {
  const symbol = icon ?? TERRAIN_ICON[terrain];
  const boxClass =
    size === 'xl'
      ? 'h-20 w-20 rounded-panel'
      : size === 'lg'
        ? 'h-16 w-16 rounded-panel'
        : size === 'sm'
          ? 'h-11 w-11 rounded-card'
          : 'h-14 w-14 rounded-card';
  const iconSizeClass =
    size === 'xl'
      ? 'text-[40px]'
      : size === 'lg'
        ? 'text-[34px]'
        : size === 'sm'
          ? 'text-[22px]'
          : 'text-[28px]';
  const toneClass =
    state === 'current'
      ? 'bg-primary-fixed text-primary ring-2 ring-primary/30'
      : state === 'completed'
        ? 'bg-success-container text-success ring-1 ring-success/25'
        : 'bg-surface-container-low text-on-surface-variant ring-1 ring-outline-variant';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center ${boxClass} ${toneClass}`}
      aria-hidden="true"
    >
      <span
        className={`material-symbols-outlined ${iconSizeClass}`}
        style={state !== 'upcoming' ? { fontVariationSettings: "'FILL' 1" } : undefined}
      >
        {symbol}
      </span>
    </span>
  );
};

export interface ExplorerAvatarProps {
  user: AuthUser | null;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

/**
 * Avatar người học hiển thị trên bản đồ vùng đất và trong clip chuyển chương.
 */
export const ExplorerAvatar: React.FC<ExplorerAvatarProps> = ({ user, size = 'md', label }) => {
  const initials = initialsOf(user?.fullName || user?.email || 'Bạn');
  const dimClass =
    size === 'lg' ? 'h-14 w-14 text-lg' : size === 'sm' ? 'h-9 w-9 text-sm' : 'h-11 w-11 text-base';

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      {label && (
        <span className="whitespace-nowrap rounded-full bg-surface-container-lowest px-3 py-1 font-label text-sm font-strong text-primary shadow-ui-float">
          {label}
        </span>
      )}
      <span
        className={`flex items-center justify-center rounded-full bg-primary font-label font-strong text-on-primary shadow-ui-float ring-4 ring-surface-container-lowest ${dimClass}`}
        aria-hidden="true"
      >
        {initials}
      </span>
    </div>
  );
};

export interface PhonicsWorldMapProps {
  completedLessonIds: string[];
  lessonStars: Record<string, LessonStars>;
  currentChapterIndex: number;
  selectedChapterId?: string;
  user: AuthUser | null;
  onSelectChapter?: (chapterId: string) => void;
}

function buildTrailSegments(worlds: PhonicsWorld[]) {
  const segments: Array<{ d: string; key: string }> = [];
  for (let i = 0; i < worlds.length - 1; i += 1) {
    const a = worlds[i].mapPos;
    const b = worlds[i + 1].mapPos;
    if (i === 3) {
      // Khúc cua chuyển từ hàng trên (Chương 4) xuống hàng dưới (Chương 5)
      segments.push({
        key: `${worlds[i].chapterId}-${worlds[i + 1].chapterId}`,
        d: `M ${a.x} ${a.y} C ${a.x + 84} ${a.y + 40}, ${b.x + 92} ${b.y - 36}, ${b.x} ${b.y}`,
      });
    } else {
      const cx = Math.round((a.x + b.x) / 2);
      const cy = i < 3 ? a.y - 28 : a.y + 28;
      segments.push({
        key: `${worlds[i].chapterId}-${worlds[i + 1].chapterId}`,
        d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`,
      });
    }
  }
  return segments;
}

const TRAIL_SEGMENTS = buildTrailSegments(PHONICS_WORLDS);

/**
 * Bản đồ tĩnh 7 vùng đất tương ứng 7 chương học đa giác quan,
 * đồng bộ phong cách thẻ nổi không viền của LexiEase.
 */
export const PhonicsWorldMap: React.FC<PhonicsWorldMapProps> = ({
  completedLessonIds,
  lessonStars,
  currentChapterIndex,
  selectedChapterId,
  user,
  onSelectChapter,
}) => {
  const completedSet = new Set(completedLessonIds);

  const worldMeta = PHONICS_WORLDS.map((world, index) => {
    const chapter = phonicsCurriculum[index];
    const doneCount = chapter.lessons.filter((lesson) => completedSet.has(lesson.id)).length;
    const chapterDone = isChapterCompleted(world.chapterId, completedSet);
    const isCurrent = index === currentChapterIndex;
    const state: 'completed' | 'current' | 'upcoming' = chapterDone
      ? 'completed'
      : isCurrent
        ? 'current'
        : 'upcoming';
    const stars = getChapterStarSummary(world.chapterId, lessonStars);
    return { world, chapter, doneCount, chapterDone, isCurrent, state, stars };
  });

  return (
    <div className="w-full rounded-panel bg-surface-container-lowest p-5 sm:p-7 shadow-ui-float">
      {/* Bố cục bản đồ S-curve cho màn hình vừa và lớn (≥ 768px) */}
      <div className="relative hidden md:block w-full aspect-[900/380] min-h-[340px] rounded-card bg-surface-container-low">
        <svg
          viewBox="0 0 900 380"
          className="h-full w-full"
          aria-hidden="true"
          preserveAspectRatio="none"
        >
          {/* Đường nối giữa 7 vùng đất */}
          {TRAIL_SEGMENTS.map((segment, index) => {
            const passed = index < currentChapterIndex;
            return (
              <path
                key={segment.key}
                d={segment.d}
                fill="none"
                stroke={passed ? 'rgb(var(--c-primary))' : 'rgb(var(--c-outline-variant))'}
                strokeWidth={passed ? 4 : 3}
                strokeDasharray={passed ? undefined : '8 8'}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* 7 thẻ vùng đất đặt theo toạ độ bản đồ (không overflow-hidden để badge avatar luôn rõ nét) */}
        {worldMeta.map(({ world, chapter, doneCount, chapterDone, isCurrent, state, stars }) => {
          const isSelected = selectedChapterId === world.chapterId;
          const leftPct = (world.mapPos.x / 900) * 100;
          const topPct = (world.mapPos.y / 380) * 100;

          return (
            <div
              key={world.chapterId}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
            >
              {isCurrent && (
                <div className="pointer-events-none absolute -top-20 left-1/2 z-20 -translate-x-1/2">
                  <ExplorerAvatar user={user} size="sm" label="Bạn đang ở đây" />
                </div>
              )}

              <button
                type="button"
                onClick={() => onSelectChapter?.(world.chapterId)}
                aria-pressed={isSelected}
                aria-label={`${chapter.shortTitle}: ${world.name}, ${doneCount} trên ${chapter.lessons.length} bài, ${stars.earned} trên ${stars.max} sao${isCurrent ? ', vị trí hiện tại' : ''}`}
                className={`group relative flex min-h-[44px] w-[144px] flex-col items-center rounded-card px-3 py-3 text-center shadow-ui-float transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? 'z-10 bg-primary-fixed ring-2 ring-primary'
                    : isCurrent
                      ? 'z-10 bg-surface-container-lowest ring-2 ring-primary hover:bg-surface-container-low dark:hover:bg-white/[0.08]'
                      : 'bg-surface-container-lowest hover:bg-surface-container-low dark:hover:bg-white/[0.08]'
                }`}
              >
                {chapterDone && (
                  <span
                    className="material-symbols-outlined absolute right-2 top-2 text-[18px] text-success [font-variation-settings:'FILL'_1]"
                    aria-hidden="true"
                  >
                    check_circle
                  </span>
                )}
                <WorldLandIllustration terrain={world.terrain} icon={world.icon} state={state} size="sm" />
                <span className="mt-2 font-label text-sm font-strong text-on-surface leading-tight">
                  {chapter.shortTitle}
                </span>
                <span className="w-full truncate font-label text-sm text-on-surface-variant">
                  {world.name}
                </span>
                <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-0.5 font-label text-sm font-emphasis text-on-surface">
                  <span className="material-symbols-outlined text-[16px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">
                    star
                  </span>
                  {stars.earned}/{stars.max}
                </span>
              </button>
            </div>
          );
        })}
      </div>

      {/* Bố cục đường đi dọc cho màn hình nhỏ (< 768px, đảm bảo không cuộn ngang ở 360px) */}
      <ol className="flex flex-col gap-3 md:hidden" aria-label="Hành trình 7 vùng đất">
        {worldMeta.map(({ world, chapter, doneCount, chapterDone, isCurrent, state, stars }) => {
          const isSelected = selectedChapterId === world.chapterId;
          return (
            <li key={world.chapterId}>
              <button
                type="button"
                onClick={() => onSelectChapter?.(world.chapterId)}
                aria-pressed={isSelected}
                className={`flex w-full min-h-[44px] items-center gap-3.5 rounded-card p-3.5 text-left shadow-ui-float transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? 'bg-primary-fixed ring-2 ring-primary'
                    : isCurrent
                      ? 'bg-surface-container-lowest ring-2 ring-primary'
                      : 'bg-surface-container-lowest hover:bg-surface-container-low dark:hover:bg-white/[0.08]'
                }`}
              >
                <WorldLandIllustration terrain={world.terrain} icon={world.icon} state={state} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-label text-sm font-strong text-primary">{chapter.shortTitle}</span>
                    {isCurrent && (
                      <span className="rounded-full bg-primary px-2.5 py-0.5 font-label text-sm font-strong text-on-primary">
                        Bạn đang ở đây
                      </span>
                    )}
                    {chapterDone && !isCurrent && (
                      <span className="material-symbols-outlined text-[18px] text-success [font-variation-settings:'FILL'_1]" aria-hidden="true">
                        check_circle
                      </span>
                    )}
                  </div>
                  <p className="truncate font-label text-base font-strong text-on-surface">{world.name}</p>
                  <p className="font-label text-sm text-on-surface-variant">
                    {doneCount}/{chapter.lessons.length} bài · {stars.earned}/{stars.max} sao
                  </p>
                </div>
                {isCurrent && <ExplorerAvatar user={user} size="sm" />}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
};
