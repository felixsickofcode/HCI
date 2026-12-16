import React from 'react';
import { phonicsCurriculum } from '../../../data/lessons/phonicsCurriculum';
import {
  PHONICS_WORLDS,
  getChapterStarSummary,
  isChapterCompleted,
  type LessonStars,
  type WorldTerrain,
} from '../../../data/lessons/phonicsWorlds';
import type { AuthUser } from '../../../lib/api';
import { initialsOf } from '../../../components/settings/initials';
import { ArcCardCarousel, type ArcCardSlide } from './ArcCardCarousel';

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

const WORLD_SCENE: Record<WorldTerrain, string> = {
  valley: '/assets/phonics/worlds/valley.webp',
  forest: '/assets/phonics/worlds/forest.webp',
  hills: '/assets/phonics/worlds/hills.webp',
  bay: '/assets/phonics/worlds/bay.webp',
  village: '/assets/phonics/worlds/village.webp',
  plateau: '/assets/phonics/worlds/plateau.webp',
  summit: '/assets/phonics/worlds/summit.webp',
};

/**
 * Bảy vùng đất trình bày theo băng chuyền Coverflow 3D; kéo, bấm thẻ,
 * bấm mũi tên hoặc phím ←/→ để chọn chương và xem chi tiết bài học bên dưới.
 */
export const PhonicsWorldMap: React.FC<PhonicsWorldMapProps> = ({
  completedLessonIds,
  lessonStars,
  currentChapterIndex,
  selectedChapterId,
  onSelectChapter,
}) => {
  const completedSet = new Set(completedLessonIds);

  const slides: ArcCardSlide[] = PHONICS_WORLDS.map((world, index) => {
    const chapter = phonicsCurriculum[index];
    const doneCount = chapter.lessons.filter((lesson) => completedSet.has(lesson.id)).length;
    const chapterDone = isChapterCompleted(world.chapterId, completedSet);
    const isCurrent = index === currentChapterIndex;
    const stars = getChapterStarSummary(world.chapterId, lessonStars);

    return {
      id: world.chapterId,
      src: WORLD_SCENE[world.terrain],
      alt: `${chapter.shortTitle}: ${world.name}`,
      title: chapter.shortTitle,
      subtitle: world.name,
      badge: isCurrent ? 'Bạn đang ở đây' : undefined,
      completed: chapterDone,
      isCurrent,
      stars,
      ariaLabel: `${chapter.shortTitle}: ${world.name}, ${doneCount} trên ${chapter.lessons.length} bài, ${stars.earned} trên ${stars.max} sao${isCurrent ? ', vị trí hiện tại' : ''}${chapterDone ? ', đã hoàn thành' : ''}`,
    };
  });

  const selectedIndex = Math.max(
    0,
    selectedChapterId
      ? PHONICS_WORLDS.findIndex((world) => world.chapterId === selectedChapterId)
      : currentChapterIndex,
  );

  return (
    <ArcCardCarousel
      slides={slides}
      initialIndex={currentChapterIndex}
      selectedIndex={selectedIndex}
      onSelectSlide={(index) => {
        const world = PHONICS_WORLDS[index];
        if (world) onSelectChapter?.(world.chapterId);
      }}
      label="Hành trình 7 vùng đất"
    />
  );
};
