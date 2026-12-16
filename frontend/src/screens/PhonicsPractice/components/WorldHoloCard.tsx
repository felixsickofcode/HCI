import React, { useCallback, useState } from 'react';
import type { PhonicsWorld } from '../../../data/lessons/phonicsWorlds';
import { motionAllowed } from '../../../lib/motion-core';

export interface WorldHoloCardProps {
  world: PhonicsWorld;
  chapterShortTitle: string;
  lessonCount: number;
  doneCount: number;
  stars: { earned: number; max: number };
  sceneSrc: string;
  isSelected: boolean;
  isCurrent: boolean;
  chapterDone: boolean;
  onSelect?: () => void;
}

interface TiltState {
  rx: number;
  ry: number;
  active: boolean;
}

const INITIAL_TILT: TiltState = { rx: 0, ry: 0, active: false };
const MAX_TILT_DEG = 9;

/**
 * Thẻ vùng đất nghiêng 3D nhẹ theo con trỏ (tôn trọng giảm chuyển động),
 * gộp ảnh minh hoạ và tên chương/vùng đất vào một thẻ thống nhất trên bản đồ tiến trình.
 */
export const WorldHoloCard: React.FC<WorldHoloCardProps> = ({
  world,
  chapterShortTitle,
  lessonCount,
  doneCount,
  stars,
  sceneSrc,
  isSelected,
  isCurrent,
  chapterDone,
  onSelect,
}) => {
  const [tilt, setTilt] = useState<TiltState>(INITIAL_TILT);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLButtonElement>) => {
    if (!motionAllowed() || event.pointerType === 'touch') return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));

    const ry = (px - 0.5) * (MAX_TILT_DEG * 2);
    const rx = (0.5 - py) * (MAX_TILT_DEG * 2);

    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      active: true,
    });
  }, []);

  const handlePointerLeave = useCallback(() => {
    setTilt(INITIAL_TILT);
  }, []);

  const surfaceClass = isSelected
    ? 'bg-primary-fixed ring-2 ring-primary'
    : isCurrent
      ? 'bg-surface-container-lowest ring-2 ring-primary'
      : 'bg-surface-container-lowest hover:bg-surface-container-low dark:hover:bg-white/[0.08]';

  const cardStyle: React.CSSProperties | undefined = motionAllowed()
    ? {
        transform: tilt.active
          ? `perspective(700px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale3d(1.02, 1.02, 1.02)`
          : 'perspective(700px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)',
        transition: tilt.active ? 'transform 80ms ease-out' : 'transform 260ms ease-out',
      }
    : undefined;

  return (
    <button
      type="button"
      onClick={onSelect}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-pressed={isSelected}
      aria-current={isCurrent ? 'step' : undefined}
      aria-label={`${chapterShortTitle}: ${world.name}, ${doneCount} trên ${lessonCount} bài, ${stars.earned} trên ${stars.max} sao${isCurrent ? ', vị trí hiện tại' : ''}${chapterDone ? ', đã hoàn thành' : ''}`}
      style={cardStyle}
      className={`group relative flex min-h-[44px] w-full min-w-0 items-center gap-3 overflow-hidden rounded-panel p-2.5 text-left shadow-ui-float transition-colors active:scale-press focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary [@container(min-width:52rem)]:mx-auto [@container(min-width:52rem)]:max-w-[208px] [@container(min-width:52rem)]:flex-col [@container(min-width:52rem)]:gap-0 [@container(min-width:52rem)]:p-0 [@container(min-width:52rem)]:text-center ${surfaceClass}`}
    >
      <div className="relative aspect-[4/3] w-[76px] shrink-0 overflow-hidden rounded-card bg-surface-container-low sm:w-24 [@container(min-width:52rem)]:aspect-[3/2] [@container(min-width:52rem)]:w-full [@container(min-width:52rem)]:rounded-none">
        <img
          src={sceneSrc}
          alt=""
          aria-hidden="true"
          width={640}
          height={427}
          draggable={false}
          decoding="async"
          className="h-full w-full object-cover"
        />
      </div>

      <span className="relative z-10 flex min-w-0 flex-1 flex-col items-start gap-1 [@container(min-width:52rem)]:w-full [@container(min-width:52rem)]:items-center [@container(min-width:52rem)]:px-3 [@container(min-width:52rem)]:py-2.5">
        <span className="flex flex-wrap items-center gap-1.5 [@container(min-width:52rem)]:justify-center">
          <span className="font-label text-sm font-strong text-on-surface">{chapterShortTitle}</span>
          {isCurrent && (
            <span className="rounded-full bg-primary px-2 py-0.5 font-label text-sm font-emphasis text-on-primary [@container(min-width:52rem)]:hidden">
              Bạn đang ở đây
            </span>
          )}
          {chapterDone && (
            <span
              className="material-symbols-outlined text-[18px] text-success [font-variation-settings:'FILL'_1]"
              aria-hidden="true"
            >
              check_circle
            </span>
          )}
        </span>

        <span className="w-full break-words font-body text-base leading-snug text-on-surface">
          {world.name}
        </span>

        <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-0.5 font-label text-sm font-emphasis text-on-surface">
          <span
            className="material-symbols-outlined text-[16px] text-tertiary [font-variation-settings:'FILL'_1]"
            aria-hidden="true"
          >
            star
          </span>
          {stars.earned}/{stars.max}
          <span className="ml-1 font-normal text-on-surface-variant [@container(min-width:52rem)]:hidden">
            · {doneCount}/{lessonCount} bài
          </span>
        </span>
      </span>
    </button>
  );
};
