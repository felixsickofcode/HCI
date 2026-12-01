import { useEffect, useState, type RefObject } from 'react';

interface ReadingProgressBarProps {
  scrollRef: RefObject<HTMLElement | null>;
  accent: string;
  track: string;
}

// Dải tiến độ đọc 3px trên cùng theo mẫu thiết kế; track màu line2, fill màu chủ đạo.
export function ReadingProgressBar({ scrollRef, accent, track }: ReadingProgressBarProps) {
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = el.scrollHeight - el.clientHeight;
      setPercent(max > 8 ? Math.min(100, Math.max(0, Math.round((el.scrollTop / max) * 100))) : 0);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    el.addEventListener('scroll', schedule, { passive: true });
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', schedule);
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [scrollRef]);

  return (
    <div
      role="progressbar"
      aria-label="Tiến độ đọc"
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
      className="absolute inset-x-0 top-0 z-[5] h-[3px]"
      style={{ backgroundColor: track }}
    >
      <div
        className="h-[3px] transition-[width] duration-150 ease-out"
        style={{ width: `${percent}%`, backgroundColor: accent }}
      />
    </div>
  );
}
