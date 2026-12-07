import React, { useCallback, useEffect, useRef } from 'react';
import { ALLOW_MOTION } from '../../lib/motion-core';

/**
 * Chuyển từ React Bits "Click Spark" (https://reactbits.dev/animations/click-spark), viết lại cho Tailwind 3:
 * bấm vào phần tử con thì vài tia sáng ngắn bắn ra quanh chỗ bấm rồi tắt.
 *
 * Giới hạn cho người khó đọc: chạy 0.4s một lần mỗi lần bấm, không lặp, không đụng tới chữ.
 * Bật giảm chuyển động thì không vẽ gì. Màu mặc định là màu nhấn của theme hiện tại.
 */
export interface ClickSparkProps {
  children: React.ReactNode;
  /** Màu tia; mặc định lấy `--c-primary` của theme lúc bấm. */
  color?: string;
  sparkCount?: number;
  /** Quãng tia bay ra (px). */
  radius?: number;
  /** Độ dài mỗi tia (px). */
  size?: number;
  /** Thời gian (ms), giữ dưới 800ms. */
  duration?: number;
  className?: string;
}

type Spark = { x: number; y: number; angle: number; start: number };

// Vùng vẽ rộng hơn phần tử con để tia không bị cắt ở mép.
const PAD = 32;

export const ClickSpark: React.FC<ClickSparkProps> = ({
  children,
  color,
  sparkCount = 8,
  radius = 18,
  size = 9,
  duration = 400,
  className = '',
}) => {
  const wrapRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const sparks = useRef<Spark[]>([]);
  const frame = useRef<number | null>(null);

  useEffect(() => () => {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
  }, []);

  const draw = useCallback(
    (strokeStyle: string) => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!canvas || !ctx) return;
      const tick = (now: number) => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        sparks.current = sparks.current.filter((spark) => {
          const t = (now - spark.start) / duration;
          if (t >= 1) return false;
          const eased = t * (2 - t); // giảm tốc dần (ease-out)
          const distance = eased * radius;
          const length = size * (1 - eased);
          const x1 = spark.x + distance * Math.cos(spark.angle);
          const y1 = spark.y + distance * Math.sin(spark.angle);
          ctx.strokeStyle = strokeStyle;
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x1 + length * Math.cos(spark.angle), y1 + length * Math.sin(spark.angle));
          ctx.stroke();
          return true;
        });
        frame.current = sparks.current.length ? requestAnimationFrame(tick) : null;
      };
      if (frame.current === null) frame.current = requestAnimationFrame(tick);
    },
    [duration, radius, size],
  );

  const handleClick = (event: React.MouseEvent) => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas || typeof window.matchMedia !== 'function' || !window.matchMedia(ALLOW_MOTION).matches) return;
    const rect = wrap.getBoundingClientRect();
    canvas.width = rect.width + PAD * 2;
    canvas.height = rect.height + PAD * 2;
    // Bấm bằng bàn phím (không có toạ độ chuột): bắn từ giữa phần tử.
    const fromKeyboard = event.detail === 0;
    const x = (fromKeyboard ? rect.width / 2 : event.clientX - rect.left) + PAD;
    const y = (fromKeyboard ? rect.height / 2 : event.clientY - rect.top) + PAD;
    const now = performance.now();
    sparks.current.push(
      ...Array.from({ length: sparkCount }, (_, i) => ({ x, y, angle: (2 * Math.PI * i) / sparkCount, start: now })),
    );
    const themeColor = getComputedStyle(document.documentElement).getPropertyValue('--c-primary').trim();
    draw(color ?? (themeColor ? `rgb(${themeColor})` : 'currentColor'));
  };

  return (
    <span ref={wrapRef} className={`relative inline-flex ${className}`} onClickCapture={handleClick}>
      {children}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute"
        style={{ top: -PAD, left: -PAD, width: `calc(100% + ${PAD * 2}px)`, height: `calc(100% + ${PAD * 2}px)` }}
      />
    </span>
  );
};
