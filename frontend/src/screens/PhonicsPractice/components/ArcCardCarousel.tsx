import * as React from 'react';
import { motionAllowed } from '../../../lib/motion-core';

const useIsoLayoutEffect =
  typeof window !== 'undefined' ? React.useLayoutEffect : React.useEffect;

export interface ArcCardSlide {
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

export interface ArcCardCarouselProps {
  slides: ArcCardSlide[];
  initialIndex?: number;
  selectedIndex?: number;
  onSelectSlide?: (index: number) => void;
  cardWidth?: string;
  label?: string;
  className?: string;
}

/**
 * Băng chuyền thẻ xếp theo đường cong (ArcCardCarousel): không kéo thả,
 * điều hướng bằng bấm trực tiếp vào thẻ, nút mũi tên trái/phải, chấm trang hoặc phím ←/→.
 */
export const ArcCardCarousel: React.FC<ArcCardCarouselProps> = ({
  slides,
  initialIndex = 0,
  selectedIndex,
  onSelectSlide,
  cardWidth = 'clamp(216px, 26.5vw, 272px)',
  label = 'Hành trình các vùng đất',
  className = '',
}) => {
  const count = slides.length;
  const safeInitial = Math.max(0, Math.min(count - 1, initialIndex));

  const frameRef = React.useRef<HTMLDivElement>(null);
  const cardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const posRef = React.useRef(safeInitial);
  const targetRef = React.useRef(safeInitial);
  const widthRef = React.useRef(0);
  const rafRef = React.useRef<number | null>(null);

  const [internalSelected, setInternalSelected] = React.useState(safeInitial);
  const selected = typeof selectedIndex === 'number' ? selectedIndex : internalSelected;

  const paint = React.useCallback(() => {
    const width = widthRef.current;
    if (!width) return;

    // Giữ khoảng cách thoáng giữa các thẻ; thẻ ở xa hai bên mờ dần và ẩn hẳn gần viền để không rối mắt.
    const pitch = width * 0.96;
    const pos = posRef.current;

    cardRefs.current.forEach((card, index) => {
      if (!card) return;
      const offset = index - pos;
      const distance = Math.abs(offset);

      const x = offset * pitch;
      const y = distance * distance * 14;
      const tiltDeg = Math.max(-24, Math.min(24, offset * 7.5));
      const scale = Math.max(0.76, 1 - distance * 0.08);
      const opacity = distance >= 2.4 ? 0 : Math.max(0, 1 - distance * 0.38);

      card.style.transform =
        `translateX(calc(-50% + ${x}px)) translateY(${y}px) rotate(${tiltDeg}deg) scale(${scale})`;
      card.style.opacity = String(opacity);
      card.style.pointerEvents = distance >= 2.1 ? 'none' : 'auto';
      card.style.zIndex = String(100 - Math.round(distance * 10));
    });
  }, []);

  const animateTo = React.useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(count - 1, target));
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      targetRef.current = clamped;

      if (!motionAllowed()) {
        posRef.current = clamped;
        paint();
        rafRef.current = null;
        return;
      }

      const step = () => {
        const remaining = clamped - posRef.current;
        if (Math.abs(remaining) < 0.001) {
          posRef.current = clamped;
          paint();
          rafRef.current = null;
          return;
        }
        posRef.current += remaining * 0.18;
        paint();
        rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [count, paint],
  );

  const settle = React.useCallback(
    (target: number) => {
      const clamped = Math.max(0, Math.min(count - 1, target));
      setInternalSelected(clamped);
      onSelectSlide?.(clamped);
      animateTo(clamped);
    },
    [animateTo, count, onSelectSlide],
  );

  React.useEffect(() => {
    if (typeof selectedIndex === 'number' && Math.round(targetRef.current) !== selectedIndex) {
      animateTo(selectedIndex);
    }
  }, [animateTo, selectedIndex]);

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
      style={{ ['--arc-card' as string]: cardWidth }}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
    >
      <div className="relative">
        <div
          ref={frameRef}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') {
              event.preventDefault();
              settle(targetRef.current - 1);
            } else if (event.key === 'ArrowRight') {
              event.preventDefault();
              settle(targetRef.current + 1);
            }
          }}
          className="relative z-20 overflow-x-clip overflow-y-visible pt-5 pb-20 outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-card"
        >
          <div
            className="relative select-none"
            style={{ height: 'calc(var(--arc-card) * 1.18)' }}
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
                  className={`absolute left-1/2 top-0 h-full overflow-hidden rounded-panel bg-surface-container-lowest will-change-transform origin-bottom transition-shadow ${
                    isCenter ? 'shadow-lift' : 'shadow-ui-float'
                  }`}
                  style={{ width: 'var(--arc-card)' }}
                >
                  <button
                    type="button"
                    onClick={() => settle(index)}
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
      </div>

      <div className="relative z-30 flex items-center justify-center gap-3 pb-1">
        <button
          type="button"
          aria-label="Vùng đất trước"
          disabled={selected === 0}
          onClick={() => settle(targetRef.current - 1)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface border border-transparent transition hover:bg-surface-container-high active:scale-[0.98] dark:bg-surface-container-high dark:border-white/[0.10] dark:hover:bg-white/[0.12] disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">chevron_left</span>
        </button>

        <div className="flex items-center justify-center gap-2">
          {slides.map((slide, index) => (
            <button
              key={slide.id ?? index}
              type="button"
              aria-label={`Chọn ${slide.title ?? `vùng đất ${index + 1}`}`}
              aria-current={index === selected}
              onClick={() => settle(index)}
              className={`h-2.5 rounded-full transition-all focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                index === selected
                  ? 'w-6 bg-primary'
                  : 'w-2.5 bg-outline-variant hover:bg-outline'
              }`}
            />
          ))}
        </div>

        <button
          type="button"
          aria-label="Vùng đất tiếp theo"
          disabled={selected === count - 1}
          onClick={() => settle(targetRef.current + 1)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-container text-on-surface border border-transparent transition hover:bg-surface-container-high active:scale-[0.98] dark:bg-surface-container-high dark:border-white/[0.10] dark:hover:bg-white/[0.12] disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">chevron_right</span>
        </button>
      </div>
    </div>
  );
};
