import React from 'react';
import { Card } from '../../../components/common';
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

const WORLD_SCENE: Record<WorldTerrain, string> = {
  valley: '/assets/phonics/worlds/valley.webp',
  forest: '/assets/phonics/worlds/forest.webp',
  hills: '/assets/phonics/worlds/hills.webp',
  bay: '/assets/phonics/worlds/bay.webp',
  village: '/assets/phonics/worlds/village.webp',
  plateau: '/assets/phonics/worlds/plateau.webp',
  summit: '/assets/phonics/worlds/summit.webp',
};

// Đổi bố cục theo chiều rộng bản đồ, kể cả khi thanh bên đang mở.
const WORLD_PLACEMENT = [
  '[@container(min-width:52rem)]:col-start-1',
  '[@container(min-width:52rem)]:col-start-3',
  '[@container(min-width:52rem)]:col-start-5',
  '[@container(min-width:52rem)]:col-start-7',
  '[@container(min-width:52rem)]:col-start-6 [@container(min-width:52rem)]:row-start-2',
  '[@container(min-width:52rem)]:col-start-4 [@container(min-width:52rem)]:row-start-2',
  '[@container(min-width:52rem)]:col-start-2 [@container(min-width:52rem)]:row-start-2',
];

/**
 * Bảy tiểu cảnh nối thành hành trình chữ S. Cùng một danh sách chuyển sang
 * bố cục dọc khi không đủ chỗ, giữ nguyên thứ tự đọc và điều hướng bàn phím.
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
    const stars = getChapterStarSummary(world.chapterId, lessonStars);
    return { world, chapter, doneCount, chapterDone, isCurrent, stars };
  });

  return (
    <Card className="w-full !rounded-panel !p-3 sm:!p-6 [container-type:inline-size]">
      <div className="relative rounded-card bg-surface-container-low">
        <svg
          viewBox="0 0 900 380"
          className="pointer-events-none absolute inset-0 hidden h-full w-full [@container(min-width:52rem)]:block"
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
                className={passed ? 'stroke-primary' : 'stroke-primary/25'}
                strokeWidth={passed ? 3 : 2.5}
                strokeDasharray={passed ? undefined : '8 8'}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        <ol
          className="relative grid grid-cols-1 gap-5 p-3 sm:p-5 [@container(min-width:52rem)]:grid-cols-8 [@container(min-width:52rem)]:gap-x-0 [@container(min-width:52rem)]:gap-y-20 [@container(min-width:52rem)]:px-2 [@container(min-width:52rem)]:pb-6 [@container(min-width:52rem)]:pt-20"
          aria-label="Hành trình 7 vùng đất"
        >
          {worldMeta.map(({ world, chapter, doneCount, chapterDone, isCurrent, stars }, index) => {
            const isSelected = selectedChapterId === world.chapterId;
            return (
            <li
              key={world.chapterId}
              className={`relative min-w-0 [@container(min-width:52rem)]:col-span-2 ${WORLD_PLACEMENT[index]}`}
            >
              {index < worldMeta.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`absolute -bottom-5 left-12 h-5 border-l-2 border-dashed sm:left-16 [@container(min-width:52rem)]:hidden ${index < currentChapterIndex ? 'border-primary' : 'border-primary/25'}`}
                />
              )}
              {isCurrent && (
                <div className="pointer-events-none absolute -top-[72px] left-1/2 z-20 hidden -translate-x-1/2 [@container(min-width:52rem)]:block">
                  <ExplorerAvatar user={user} size="sm" label="Bạn đang ở đây" />
                </div>
              )}
              <button
                type="button"
                onClick={() => onSelectChapter?.(world.chapterId)}
                aria-pressed={isSelected}
                aria-current={isCurrent ? 'step' : undefined}
                aria-label={`${chapter.shortTitle}: ${world.name}, ${doneCount} trên ${chapter.lessons.length} bài, ${stars.earned} trên ${stars.max} sao${isCurrent ? ', vị trí hiện tại' : ''}${chapterDone ? ', đã hoàn thành' : ''}`}
                className={`group relative flex min-h-[44px] w-full min-w-0 items-center gap-3 rounded-card p-3 text-left shadow-soft transition-ui active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [@container(min-width:52rem)]:flex-col [@container(min-width:52rem)]:gap-0 [@container(min-width:52rem)]:bg-transparent [@container(min-width:52rem)]:p-0 [@container(min-width:52rem)]:text-center [@container(min-width:52rem)]:shadow-none [@container(min-width:52rem)]:ring-0 ${
                  isSelected
                    ? 'bg-primary-fixed ring-2 ring-primary'
                    : isCurrent
                      ? 'bg-surface-container-lowest ring-2 ring-primary'
                      : 'bg-surface-container-lowest'
                }`}
              >
                <img
                  src={WORLD_SCENE[world.terrain]}
                  alt=""
                  aria-hidden="true"
                  width={640}
                  height={427}
                  draggable={false}
                  decoding="async"
                  className="aspect-[4/3] w-[68px] shrink-0 object-contain sm:w-24 [@container(min-width:52rem)]:aspect-[3/2] [@container(min-width:52rem)]:w-full [@container(min-width:52rem)]:max-w-[192px]"
                />
                <span
                  className={`relative flex min-w-0 flex-1 flex-col items-start gap-1 rounded-card [@container(min-width:52rem)]:-mt-2 [@container(min-width:52rem)]:w-[88%] [@container(min-width:52rem)]:max-w-[200px] [@container(min-width:52rem)]:items-center [@container(min-width:52rem)]:px-3 [@container(min-width:52rem)]:py-3 [@container(min-width:52rem)]:shadow-ui-float ${
                    isSelected
                      ? '[@container(min-width:52rem)]:bg-primary-fixed [@container(min-width:52rem)]:ring-2 [@container(min-width:52rem)]:ring-primary'
                      : isCurrent
                        ? '[@container(min-width:52rem)]:bg-surface-container-lowest [@container(min-width:52rem)]:ring-2 [@container(min-width:52rem)]:ring-primary'
                        : '[@container(min-width:52rem)]:bg-surface-container-lowest [@container(min-width:52rem)]:group-hover:bg-surface-container'
                  }`}
                >
                  <span className="flex flex-wrap items-center gap-2 [@container(min-width:52rem)]:justify-center">
                    <span className="font-label text-sm font-strong text-on-surface">{chapter.shortTitle}</span>
                    {isCurrent && (
                      <span className="rounded-full bg-primary px-2 py-0.5 font-label text-sm font-emphasis text-on-primary [@container(min-width:52rem)]:hidden">
                        Bạn đang ở đây
                      </span>
                    )}
                    {chapterDone && (
                      <span className="material-symbols-outlined text-[18px] text-success [font-variation-settings:'FILL'_1]" aria-hidden="true">
                        check_circle
                      </span>
                    )}
                  </span>
                  <span className="w-full break-words font-body text-base leading-relaxed text-on-surface">
                    {world.name}
                  </span>
                  <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-0.5 font-label text-sm font-emphasis text-on-surface">
                    <span className="material-symbols-outlined text-[16px] text-tertiary [font-variation-settings:'FILL'_1]" aria-hidden="true">star</span>
                    {stars.earned}/{stars.max}
                    <span className="ml-1 font-normal text-on-surface-variant [@container(min-width:52rem)]:hidden">· {doneCount}/{chapter.lessons.length} bài</span>
                  </span>
                </span>
              </button>
            </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
};
