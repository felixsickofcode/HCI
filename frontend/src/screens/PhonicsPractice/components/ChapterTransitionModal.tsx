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

const HOLD_BEFORE_JUMP_MS = 350;
const JUMP_DURATION_MS = 1100;
const SETTLE_AFTER_LAND_MS = 850;

/**
 * Clip chuyển cảnh giữa 2 chương: avatar của người học nhảy qua cung đường cong
 * từ vùng đất cũ sang vùng đất mới (tự tắt khi bật giảm chuyển động).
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
        // easeInOutCubic mượt mà cho chuyển động nhảy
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

  // Toạ độ trên sân khấu 600x240: từ (128, 138) nhảy vòng cung lên (300, 38) tới (472, 138)
  const t = progress;
  const x = (1 - t) * (1 - t) * 128 + 2 * (1 - t) * t * 300 + t * t * 472;
  const y = (1 - t) * (1 - t) * 138 + 2 * (1 - t) * t * 38 + t * t * 138;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Chuyển từ ${fromWorld.name} sang ${toWorld.name}`}
      className="fixed inset-0 z-[110] flex items-center justify-center bg-on-surface/50 p-4 dark:bg-background/85 animate-ui-fade"
    >
      <div className="w-full max-w-2xl rounded-panel border border-outline-variant bg-surface-container-lowest p-6 sm:p-8 text-on-surface shadow-ui-float">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="font-label text-sm font-strong text-primary">
              {landed ? `Chào mừng tới ${toChapterTitle}` : `Hoàn thành ${fromChapterTitle}`}
            </p>
            <h2 className="mt-0.5 font-headline text-xl sm:text-2xl font-strong text-on-surface">
              {landed ? `Đã đến ${toWorld.name}!` : `Đang di chuyển sang ${toWorld.name}…`}
            </h2>
          </div>
          <Button variant="secondary" size="sm" onClick={onComplete}>
            Bỏ qua
          </Button>
        </div>

        <div className="relative mt-5 aspect-[600/240] w-full overflow-hidden rounded-card border border-outline-variant bg-surface-container-low">
          <svg viewBox="0 0 600 240" className="h-full w-full" aria-hidden="true">
            <path
              d="M0 198 Q180 174 340 194 T600 190 L600 240 L0 240 Z"
              fill="rgb(var(--c-surface-container))"
            />
            <path
              d="M128 148 Q300 44 472 148"
              fill="none"
              stroke="rgb(var(--c-primary))"
              strokeWidth="4"
              strokeDasharray="8 8"
              strokeLinecap="round"
            />
          </svg>

          {/* Vùng đất cũ (bên trái) */}
          <div className="absolute left-[11%] top-[44%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center sm:left-[21%]">
            <WorldLandIllustration terrain={fromWorld.terrain} state="completed" size="lg" />
            <span className="mt-1 rounded-full bg-success-container px-2.5 py-0.5 font-label text-sm font-strong text-on-success-container">
              {fromWorld.name}
            </span>
          </div>

          {/* Vùng đất mới (bên phải) */}
          <div className="absolute left-[89%] top-[44%] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center sm:left-[79%]">
            {landed && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary animate-phonics-land-pulse"
              />
            )}
            <WorldLandIllustration terrain={toWorld.terrain} state="current" size="lg" />
            <span className="mt-1 rounded-full bg-primary-fixed px-2.5 py-0.5 font-label text-sm font-strong text-on-primary-fixed">
              {toWorld.name}
            </span>
          </div>

          {/* Avatar người dùng nhảy theo cung đường cong */}
          <div
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${(x / 600) * 100}%`,
              top: `${(y / 240) * 100}%`,
            }}
          >
            <ExplorerAvatar user={user} size="md" />
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
