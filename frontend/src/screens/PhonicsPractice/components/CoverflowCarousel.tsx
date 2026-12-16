import * as React from 'react';
import { motionAllowed } from '../../../lib/motion-core';

const useIsoLayoutEffect =
  typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

export interface CoverflowSlide {
  id?: string;
  src: string;
  alt: string;
  title?: string;
  subtitle?: string;
  badge?: string;
  completed?: boolean;
  isCurrent?: boolean;
  stars?: { earned: number; max: number };
  ariaLabel?: string;
}

export interface CoverflowCarouselProps {
  slides: CoverflowSlide[];
  initialIndex?: number;
  selectedIndex?: number;
  onSelectSlide?: (index: number) => void;
  /** Degrees the first neighbour tilts. */
  rotate?: number;
  /** How far the first neighbour recedes, as a fraction of card width. */
  depth?: number;
  /** Viewer distance as a multiple of card width — smaller is a wider lens. */
  perspective?: number;
  /** Exponent on distance. Below 1 the rake eases off as cards travel out. */
  falloff?: number;
  /** Opacity lost per step from the centre. */
  fade?: number;
  /** Any CSS length. Everything else is derived from it, so the rake scales. */
  cardWidth?: string;
  /** Space between cards, as a fraction of card width. */
  gap?: number;
  loop?: boolean;
  showPagination?: boolean;
  showNavigation?: boolean;
  /** Names the carousel for assistive tech. */
  label?: string;
  className?: string;
  cardClassName?: string;
}

export const CoverflowCarousel: React.FC<CoverflowCarouselProps> = ({
  slides,
  initialIndex = 0,
  selectedIndex,
  onSelectSlide,
  rotate = 44,
  depth = 0.6,
  perspective = 3,
  falloff = 0.56,
  fade = 0.1,
  cardWidth = 'clamp(190px, 24vw, 260px)',
  gap = 0.08,
  loop = false,
  showPagination = true,
  showNavigation = true,
  label = 'Hành trình các vùng đất',
  className = '',
  cardClassName = '',
}) => {
  const count = slides.length;
  const safeInitial = Math.max(0, Math.min(count - 1, initialIndex));

  const frameRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const posRef = React.useRef(safeInitial);
  const targetRef = React.useRef(safeInitial);
  const widthRef = React.useRef(0);
  const rafRef = React.useRef<number | null>(null);
  const dragRef = React.useRef<{
    id: number;
    x: number;
    pos: number;
    v: number;
    t: number;
    moved: boolean;
  } | null>(null);

  const [selected, setSelected] = React.useState(safeInitial);

  const indexAt = React.useCallback(
    (pos: number) => ((Math.round(pos) % count) + count) % count,
    [count],
  );

  const paint = React.useCallback(() => {
    const width = widthRef.current;
    if (!width) return;
    const pitch = width * (1 + gap);
    const pos = posRef.current;

    cardRefs.current.forEach((card, index) => {
      if (!card) return;

      let offset = index - pos;
      if (loop) {
        offset = ((offset % count) + count) % count;
        if (offset > count / 2) offset -= count;
      }

      const distance = Math.abs(offset);
      const ramp = Math.pow(distance, falloff);
      const tilt = Math.min(rotate * ramp, 82) * Math.sign(offset);

      card.style.transform =
        `translateX(calc(-50% + ${offset * pitch}px)) ` +
        `translateZ(${-depth * width * ramp}px) rotateY(${-tilt}deg)`;

      const edge = loop ? Math.min(1, Math.max(0, count / 2 - distance)) : 1;
      card.style.opacity = String(Math.max(0, 1 - fade * distance) * edge);
      card.style.zIndex = String(100 - Math.round(distance));
    });
  }, [count, depth, fade, falloff, gap, loop, rotate]);

  const settle = React.useCallback(
    (target: number, notify = true) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      targetRef.current = target;
      const nextIndex = indexAt(target);
      setSelected(nextIndex);
      if (notify) onSelectSlide?.(nextIndex);

      if (!motionAllowed()) {
        posRef.current = target;
        paint();
        rafRef.current = null;
        return;
      }

      const step = () => {
        const remaining = target - posRef.current;
        if (Math.abs(remaining) < 0.0004) {
          posRef.current = target;
          paint();
          rafRef.current = null;
          return;
        }
        posRef.current += remaining * 0.16;
        paint();
        rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [indexAt, onSelectSlide, paint],
  );

  const clamp = React.useCallback(
    (pos: number) => (loop ? pos : Math.max(0, Math.min(count - 1, pos))),
    [count, loop],
  );

  const goTo = React.useCallback(
    (index: number, notify = true) => {
      const target = loop
        ? index + Math.round((targetRef.current - index) / count) * count
        : index;
      settle(clamp(target), notify);
    },
    [clamp, count, loop, settle],
  );

  const nudge = React.useCallback(
    (by: number) => settle(clamp(Math.round(targetRef.current) + by)),
    [clamp, settle],
  );

  React.useEffect(() => {
    if (typeof selectedIndex === 'number' && selectedIndex !== selected) {
      goTo(selectedIndex, false);
    }
  }, [goTo, selected, selectedIndex]);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    event.currentTarget.setPointerCapture?.(event.pointerId);
    targetRef.current = posRef.current;
    dragRef.current = {
      id: event.pointerId,
      x: event.clientX,
      pos: posRef.current,
      v: 0,
      t: performance.now(),
      moved: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;

    const pitch = widthRef.current * (1 + gap);
    if (!pitch) return;

    if (Math.abs(event.clientX - drag.x) > 4) {
      drag.moved = true;
    }

    const now = performance.now();
    const previous = posRef.current;
    posRef.current = clamp(drag.pos - (event.clientX - drag.x) / pitch);
    drag.v = ((posRef.current - previous) / Math.max(now - drag.t, 1)) * 1000;
    drag.t = now;

    const index = indexAt(posRef.current);
    if (index !== selected) setSelected(index);
    paint();
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.id !== event.pointerId) return;
    dragRef.current = null;
    if (!drag.moved) return;
    const carried = Math.max(-2, Math.min(2, drag.v * 0.18));
    settle(clamp(Math.round(posRef.current + carried)));
  };

  useIsoLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const measure = () => {
      const card = cardRefs.current[0];
      if (!card) return;
      widthRef.current = card.offsetWidth;
      paint();
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    return () => observer.disconnect();
  }, [paint]);

  React.useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    },
    [],
  );

  return (
    <div
      className={`w-full ${className}`}
      style={{ ['--cf-card' as string]: cardWidth }}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
    >
      <div className="relative">
        <div
          ref={frameRef}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') {
              event.preventDefault();
              nudge(-1);
            } else if (event.key === 'ArrowRight') {
              event.preventDefault();
              nudge(1);
            }
          }}
          className="cursor-grab overflow-hidden py-8 outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing"
          style={{
            perspective: `calc(var(--cf-card) * ${perspective})`,
            touchAction: 'pan-y',
          }}
        >
          <div
            className="relative select-none"
            style={{
              height: 'calc(var(--cf-card) * 1.15)',
              transformStyle: 'preserve-3d',
            }}
          >
            {slides.map((slide, index) => {
              const isCenter = index === selected;
              return (
                <div
                  key={slide.id ?? index}
                  ref={(node) => {
                    cardRefs.current[index] = node;
                  }}
                  role="group"
                  aria-roledescription="slide"
                  aria-label={`${index + 1} trên ${count}`}
                  className={`absolute left-1/2 top-0 h-full overflow-hidden rounded-panel shadow-ui-float will-change-transform ${
                    isCenter
                      ? 'bg-primary-fixed ring-2 ring-primary'
                      : slide.isCurrent
                        ? 'bg-surface-container-lowest ring-2 ring-primary'
                        : 'bg-surface-container-lowest'
                  } ${cardClassName}`}
                  style={{ width: 'var(--cf-card)' }}
                >
                  <button
                    type="button"
                    onClick={() => goTo(index)}
                    aria-pressed={isCenter}
                    aria-current={slide.isCurrent ? 'step' : undefined}
                    aria-label={slide.ariaLabel ?? `${slide.title ?? ''} ${slide.subtitle ?? ''}`.trim()}
                    className="flex h-full w-full flex-col text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <div className="relative w-full flex-1 min-h-0 overflow-hidden bg-surface-container-low">
                      <img
                        src={slide.src}
                        alt={slide.alt}
                        draggable={false}
                        className="h-full w-full select-none object-cover"
                      />
                      {slide.badge && (
                        <span className="absolute left-2.5 top-2.5 rounded-full bg-primary px-2.5 py-0.5 font-label text-sm font-emphasis text-on-primary shadow-card-subtle">
                          {slide.badge}
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-col items-center gap-1 px-3 py-3 text-center">
                      <span className="inline-flex items-center gap-1.5 font-label text-sm font-strong text-on-surface">
                        {slide.title}
                        {slide.completed && (
                          <span
                            className="material-symbols-outlined text-[18px] text-success [font-variation-settings:'FILL'_1]"
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                        )}
                      </span>
                      {slide.subtitle && (
                        <span className="line-clamp-2 font-body text-base leading-snug text-on-surface">
                          {slide.subtitle}
                        </span>
                      )}
                      {slide.stars && (
                        <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-surface-container-low px-2.5 py-0.5 font-label text-sm font-emphasis text-on-surface">
                          <span
                            className="material-symbols-outlined text-[16px] text-tertiary [font-variation-settings:'FILL'_1]"
                            aria-hidden="true"
                          >
                            star
                          </span>
                          {slide.stars.earned}/{slide.stars.max}
                        </span>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {showNavigation && (
          <>
            <button
              type="button"
              aria-label="Vùng đất trước"
              disabled={!loop && selected === 0}
              onClick={() => nudge(-1)}
              className="absolute left-2 sm:left-4 top-1/2 z-[200] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-container-lowest/90 text-on-surface shadow-ui-float backdrop-blur transition hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">chevron_left</span>
            </button>
            <button
              type="button"
              aria-label="Vùng đất tiếp theo"
              disabled={!loop && selected === count - 1}
              onClick={() => nudge(1)}
              className="absolute right-2 sm:right-4 top-1/2 z-[200] flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-surface-container-lowest/90 text-on-surface shadow-ui-float backdrop-blur transition hover:bg-surface-container disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">chevron_right</span>
            </button>
          </>
        )}
      </div>

      {showPagination && (
        <div className="mt-1 flex items-center justify-center gap-2">
          {slides.map((slide, index) => (
            <button
              key={slide.id ?? index}
              type="button"
              aria-label={`Chọn ${slide.title ?? `vùng đất ${index + 1}`}`}
              aria-current={index === selected}
              onClick={() => goTo(index)}
              className={`h-2.5 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                index === selected
                  ? 'w-6 bg-primary'
                  : 'w-2.5 bg-outline-variant hover:bg-outline'
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
};
