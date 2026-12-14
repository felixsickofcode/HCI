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

export interface WorldLandIllustrationProps {
  terrain: WorldTerrain;
  state?: 'completed' | 'current' | 'upcoming';
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

/**
 * Minh hoạ vector tối giản cho từng vùng đất theo token màu của theme đang bật.
 */
export const WorldLandIllustration: React.FC<WorldLandIllustrationProps> = ({
  terrain,
  state = 'upcoming',
  size = 'md',
}) => {
  const dim = size === 'xl' ? 148 : size === 'lg' ? 112 : size === 'sm' ? 56 : 76;
  const accentFill =
    state === 'current'
      ? 'rgb(var(--c-primary-fixed))'
      : state === 'completed'
        ? 'rgb(var(--c-success-container))'
        : 'rgb(var(--c-surface-container))';
  const strokeColor =
    state === 'current'
      ? 'rgb(var(--c-primary))'
      : state === 'completed'
        ? 'rgb(var(--c-success))'
        : 'rgb(var(--c-outline))';
  const detailFill =
    state === 'current'
      ? 'rgb(var(--c-primary))'
      : state === 'completed'
        ? 'rgb(var(--c-success))'
        : 'rgb(var(--c-on-surface-variant))';

  return (
    <svg
      width={dim}
      height={Math.round(dim * 0.72)}
      viewBox="0 0 100 72"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Đế đảo */}
      <ellipse cx="50" cy="56" rx="40" ry="11" fill={accentFill} stroke={strokeColor} strokeWidth="2.2" />

      {terrain === 'valley' && (
        <>
          <path d="M18 52 Q36 28 50 44 Q66 26 82 52 Z" fill={accentFill} stroke={strokeColor} strokeWidth="2" />
          <circle cx="34" cy="40" r="6" fill={detailFill} />
          <rect x="33" y="45" width="2" height="7" fill={strokeColor} />
        </>
      )}

      {terrain === 'forest' && (
        <>
          <polygon points="32,50 41,24 50,50" fill={detailFill} />
          <polygon points="48,52 59,18 70,52" fill={strokeColor} />
          <polygon points="64,50 72,30 80,50" fill={detailFill} />
        </>
      )}

      {terrain === 'hills' && (
        <>
          <path d="M16 53 Q38 18 60 53 Z" fill={accentFill} stroke={strokeColor} strokeWidth="2.2" />
          <path d="M44 53 Q66 24 84 53 Z" fill={detailFill} opacity="0.85" />
        </>
      )}

      {terrain === 'bay' && (
        <>
          <path d="M22 46 Q36 38 50 46 Q64 54 78 46" fill="none" stroke={detailFill} strokeWidth="3" strokeLinecap="round" />
          <path d="M28 53 Q42 46 54 53 Q66 59 74 53" fill="none" stroke={strokeColor} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="66" cy="24" r="7" fill="rgb(var(--c-tertiary-container))" />
        </>
      )}

      {terrain === 'village' && (
        <>
          <rect x="28" y="34" width="18" height="18" rx="2" fill={accentFill} stroke={strokeColor} strokeWidth="2" />
          <polygon points="25,35 37,22 49,35" fill={detailFill} />
          <rect x="52" y="38" width="18" height="14" rx="2" fill={accentFill} stroke={strokeColor} strokeWidth="2" />
          <polygon points="49,39 61,27 73,39" fill={strokeColor} />
          <circle cx="49" cy="22" r="4" fill="rgb(var(--c-tertiary-container))" />
        </>
      )}

      {terrain === 'plateau' && (
        <>
          <path d="M20 52 L30 30 L70 30 L80 52 Z" fill={accentFill} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M26 20 Q34 12 42 18 Q50 12 56 20 Z" fill={detailFill} />
        </>
      )}

      {terrain === 'summit' && (
        <>
          <polygon points="22,53 50,14 78,53" fill={accentFill} stroke={strokeColor} strokeWidth="2.2" strokeLinejoin="round" />
          <polygon points="41,26 50,14 59,26 50,23" fill={detailFill} />
          <path
            d="M50 4 L52 9 L57 10 L53 13 L54 18 L50 15 L46 18 L47 13 L43 10 L48 9 Z"
            fill="rgb(var(--c-tertiary-container))"
          />
        </>
      )}
    </svg>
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
    <div className="inline-flex flex-col items-center gap-1">
      <span
        className={`flex items-center justify-center rounded-full border-2 border-surface-container-lowest bg-primary font-label font-strong text-on-primary shadow-ui-float ring-2 ring-primary ${dimClass}`}
        aria-hidden="true"
      >
        {initials}
      </span>
      {label && (
        <span className="whitespace-nowrap rounded-full border border-outline-variant bg-surface-container-lowest px-2.5 py-0.5 font-label text-sm font-strong text-primary shadow-card-subtle">
          {label}
        </span>
      )}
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
  const segments: Array<{ d: string; completed: boolean; key: string }> = [];
  for (let i = 0; i < worlds.length - 1; i += 1) {
    const a = worlds[i].mapPos;
    const b = worlds[i + 1].mapPos;
    const cx = Math.round((a.x + b.x) / 2);
    const cy = i % 2 === 0 ? Math.min(a.y, b.y) - 34 : Math.max(a.y, b.y) + 34;
    segments.push({
      key: `${worlds[i].chapterId}-${worlds[i + 1].chapterId}`,
      d: `M ${a.x} ${a.y} Q ${cx} ${cy} ${b.x} ${b.y}`,
      completed: false,
    });
  }
  return segments;
}

const TRAIL_SEGMENTS = buildTrailSegments(PHONICS_WORLDS);

/**
 * Bản đồ tĩnh 7 vùng đất tương ứng 7 chương học đa giác quan,
 * hiển thị avatar của người học đang đứng tại vùng đất hiện tại.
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
    <div className="w-full rounded-panel border border-outline-variant bg-surface-container-low p-4 sm:p-6 shadow-card-subtle">
      {/* Bố cục bản đồ đường cong cho màn hình vừa và lớn (≥ 768px) */}
      <div className="relative hidden md:block w-full aspect-[840/380] min-h-[320px] rounded-card border border-outline-variant bg-surface-container-lowest overflow-hidden">
        <svg
          viewBox="0 0 840 380"
          className="h-full w-full"
          aria-hidden="true"
          preserveAspectRatio="none"
        >
          {/* Đồi nền tối giản theo theme */}
          <path
            d="M0 320 Q180 260 360 310 T720 295 L840 315 L840 380 L0 380 Z"
            fill="rgb(var(--c-surface-container-low))"
          />
          <path
            d="M0 348 Q240 312 460 344 T840 336 L840 380 L0 380 Z"
            fill="rgb(var(--c-surface-container))"
          />

          {/* Đường nối giữa 7 vùng đất */}
          {TRAIL_SEGMENTS.map((segment, index) => {
            const passed = index < currentChapterIndex;
            return (
              <path
                key={segment.key}
                d={segment.d}
                fill="none"
                stroke={passed ? 'rgb(var(--c-primary))' : 'rgb(var(--c-outline-variant))'}
                strokeWidth={passed ? 5 : 4}
                strokeDasharray={passed ? undefined : '8 8'}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {/* 7 điểm vùng đất tương tác đặt theo toạ độ bản đồ */}
        {worldMeta.map(({ world, chapter, doneCount, chapterDone, isCurrent, state, stars }) => {
          const isSelected = selectedChapterId === world.chapterId;
          const leftPct = (world.mapPos.x / 840) * 100;
          const topPct = (world.mapPos.y / 380) * 100;

          return (
            <div
              key={world.chapterId}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${leftPct}%`, top: `${topPct}%` }}
            >
              {isCurrent && (
                <div className="pointer-events-none absolute -top-16 left-1/2 z-20 -translate-x-1/2">
                  <ExplorerAvatar user={user} size="sm" label="Bạn đang ở đây" />
                </div>
              )}

              <button
                type="button"
                onClick={() => onSelectChapter?.(world.chapterId)}
                aria-pressed={isSelected}
                aria-label={`${chapter.shortTitle}: ${world.name}, ${doneCount} trên ${chapter.lessons.length} bài, ${stars.earned} trên ${stars.max} sao${isCurrent ? ', vị trí hiện tại' : ''}`}
                className={`group relative flex min-h-[44px] min-w-[116px] flex-col items-center rounded-card border-2 px-2.5 py-2 text-center transition-ui focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? 'z-10 border-primary bg-primary-fixed shadow-ui-float'
                    : isCurrent
                      ? 'z-10 border-primary bg-surface-container-lowest shadow-card-hover'
                      : chapterDone
                        ? 'border-success bg-success-container/70 hover:shadow-ui-hover'
                        : 'border-outline-variant bg-surface-container-lowest hover:border-primary hover:shadow-ui-hover'
                }`}
              >
                <WorldLandIllustration terrain={world.terrain} state={state} size="sm" />
                <span className="mt-1 font-label text-sm font-strong text-on-surface leading-tight">
                  {chapter.shortTitle}
                </span>
                <span className="max-w-[112px] truncate font-label text-sm text-on-surface-variant">
                  {world.name}
                </span>
                <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2 py-0.5 font-label text-sm font-emphasis text-on-surface">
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
                className={`flex w-full min-h-[44px] items-center gap-3 rounded-card border-2 p-3 text-left transition-ui focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                  isSelected
                    ? 'border-primary bg-primary-fixed'
                    : isCurrent
                      ? 'border-primary bg-surface-container-lowest shadow-card-subtle'
                      : chapterDone
                        ? 'border-success bg-success-container/60'
                        : 'border-outline-variant bg-surface-container-lowest'
                }`}
              >
                <WorldLandIllustration terrain={world.terrain} state={state} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-label text-sm font-strong text-primary">{chapter.shortTitle}</span>
                    {isCurrent && (
                      <span className="rounded-full bg-primary px-2.5 py-0.5 font-label text-sm font-strong text-on-primary">
                        Đang ở đây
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
