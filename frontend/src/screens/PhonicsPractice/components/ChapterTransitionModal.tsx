import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../../components/common';
import type { PhonicsWorld } from '../../../data/lessons/phonicsWorlds';
import type { AuthUser } from '../../../lib/api';
import { ExplorerAvatar, WorldLandIllustration } from './PhonicsWorldMap';

export interface ChapterTransitionModalProps {
  open: boolean;
  fromWorld: PhonicsWorld;
  toWorld: PhonicsWorld;
  fromChapterTitle: string;
  toChapterTitle: string;
  user: AuthUser | null;
  onComplete: () => void;
}

const HOLD_BEFORE_JUMP_MS = 600;
const JUMP_DURATION_MS = 2100;
const SETTLE_AFTER_LAND_MS = 1400;

const KBD_SECONDARY =
  '-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-surface-container-highest dark:bg-white/[0.12] px-1.5 font-label text-sm font-emphasis leading-none text-on-surface-variant';

/**
 * Clip chuyển cảnh giữa 2 chương: avatar của người học nhảy theo cung đường cong
 * với vệt đường vẽ trực tiếp, bóng mặt đất co giãn theo độ cao (tắt khi bật giảm chuyển động).
 */
export const ChapterTransitionModal: React.FC<ChapterTransitionModalProps> = ({
  open,
  fromWorld,
  toWorld,
  fromChapterTitle,
  toChapterTitle,
  user,
  onComplete,
}) => {
  const [progress, setProgress] = useState(0);
  const [landed, setLanded] = useState(false);
  const onCompleteRef = useRef(onComplete);
  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    if (!open) return;

    let rafId = 0;
    let finishTimer = 0;
    const startTimer = window.setTimeout(() => {
      setProgress(0);
      setLanded(false);
      const startTime = performance.now();
      const tick = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / JUMP_DURATION_MS);
        const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        setProgress(eased);
        if (t < 1) {
          rafId = window.requestAnimationFrame(tick);
        } else {
          setLanded(true);
          finishTimer = window.setTimeout(() => onCompleteRef.current(), SETTLE_AFTER_LAND_MS);
        }
      };
      rafId = window.requestAnimationFrame(tick);
    }, HOLD_BEFORE_JUMP_MS);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCompleteRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearTimeout(startTimer);
      window.clearTimeout(finishTimer);
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!open) return null;

  // Toạ độ trên sân khấu 720x300: từ (168, 176) nhảy vòng cung qua (360, 42) tới (552, 176)
  const t = progress;
  const x = (1 - t) * (1 - t) * 168 + 2 * (1 - t) * t * 360 + t * t * 552;
  const y = (1 - t) * (1 - t) * 176 + 2 * (1 - t) * t * 42 + t * t * 176;
  const lift = Math.sin(Math.PI * t);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chuyển từ ${fromWorld.name} sang ${toWorld.name}`}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-on-surface/40 p-4 backdrop-blur-[2px] dark:bg-background/80 animate-ui-fade"
    >
      <div className="w-full max-w-4xl rounded-panel bg-surface-container-lowest p-6 sm:p-10 text-on-surface shadow-lift animate-ui-enter">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low px-3 py-1 font-label text-sm font-emphasis text-on-surface-variant">
              {fromChapterTitle}
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
              {toChapterTitle}
            </span>
            <h2 className="mt-2.5 font-headline text-2xl sm:text-3xl font-bold tracking-display text-on-surface leading-tight">
              Chúc mừng bạn đã mở khóa vùng đất mới
            </h2>
          </div>
          <Button variant="secondary" size="md" onClick={onComplete}>
            <span>Bỏ qua</span>
            <kbd className={KBD_SECONDARY} aria-hidden="true">Esc</kbd>
          </Button>
        </div>

        <div className="relative mt-6 aspect-[720/300] min-h-[260px] sm:min-h-[340px] w-full overflow-hidden rounded-card bg-surface-container-low">
          <svg viewBox="0 0 720 300" className="h-full w-full" aria-hidden="true">
            <path
              d="M0 248 Q190 218 360 242 T720 236 L720 300 L0 300 Z"
              fill="rgb(var(--c-surface-container))"
            />
            {/* Đường dẫn nét đứt nền */}
            <path
              d="M 168 176 Q 360 42 552 176"
              fill="none"
              stroke="rgb(var(--c-outline-variant))"
              strokeWidth="3"
              strokeDasharray="8 8"
              strokeLinecap="round"
            />
            {/* Đường tiến độ vẽ mượt theo nhịp nhảy */}
            <path
              d="M 168 176 Q 360 42 552 176"
              fill="none"
              stroke="rgb(var(--c-primary))"
              strokeWidth="4"
              strokeLinecap="round"
              pathLength={100}
              strokeDasharray="100"
              strokeDashoffset={100 - progress * 100}
            />
            {/* Bóng mặt đất co giãn theo độ cao của avatar */}
            <ellipse
              cx={x}
              cy={206}
              rx={22 - lift * 9}
              ry={6 - lift * 2.5}
              fill="rgb(var(--c-on-surface))"
              opacity={0.14 - lift * 0.08}
            />
          </svg>

          {/* Vùng đất cũ (bên trái) */}
          <div className="absolute left-[23.33%] top-[58.67%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
            <div className="relative flex w-36 sm:w-44 flex-col items-center rounded-card bg-surface-container-lowest px-3 py-3.5 text-center shadow-ui-float">
              <span
                className="material-symbols-outlined absolute right-2.5 top-2.5 text-[18px] text-success [font-variation-settings:'FILL'_1]"
                aria-hidden="true"
              >
                check_circle
              </span>
              <WorldLandIllustration terrain={fromWorld.terrain} icon={fromWorld.icon} state="completed" size="lg" />
              <span className="mt-2 font-label text-sm sm:text-base font-strong text-on-surface leading-tight">
                {fromWorld.name}
              </span>
            </div>
          </div>

          {/* Vùng đất mới (bên phải) */}
          <div className="absolute left-[76.67%] top-[58.67%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center">
            {landed && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-card bg-primary-fixed/60 animate-phonics-land-pulse"
              />
            )}
            <div
              className={`relative flex w-36 sm:w-44 flex-col items-center rounded-card px-3 py-3.5 text-center transition-all duration-300 ${
                landed
                  ? 'bg-primary-fixed ring-2 ring-primary shadow-lift'
                  : 'bg-surface-container-lowest shadow-ui-float'
              }`}
            >
              <WorldLandIllustration
                terrain={toWorld.terrain}
                icon={toWorld.icon}
                state={landed ? 'current' : 'upcoming'}
                size="lg"
              />
              <span
                className={`mt-2 font-label text-sm sm:text-base font-strong leading-tight ${
                  landed ? 'text-on-primary-fixed' : 'text-on-surface'
                }`}
              >
                {toWorld.name}
              </span>
            </div>
          </div>

          {/* Avatar người dùng nhảy theo cung đường cong */}
          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${(x / 720) * 100}%`,
              top: `${((y - 36) / 300) * 100}%`,
              transform: `translate(-50%, -50%) scale(${1 + 0.14 * lift})`,
            }}
          >
            <ExplorerAvatar user={user} size="lg" />
          </div>
        </div>

        <p className="mt-4 flex items-center justify-center gap-2 font-label text-sm text-on-surface-variant">
          <span>{fromWorld.name}</span>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
          <span className="font-strong text-primary">{toWorld.name}</span>
        </p>
      </div>
    </div>,
    document.body,
  );
};
