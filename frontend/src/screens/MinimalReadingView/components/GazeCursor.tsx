import { useEffect, useState, type RefObject } from 'react';
import type { GazeSample } from '../../../lib/gaze-filter';
import { GAZE_PILOT } from '../../../lib/gaze-quality';

/** Reads predictions without rendering the entire reading screen on every camera frame. */
export function GazeCursor({ gazeRef, filteredGazeRef, showCursor, showCoordinates = true }: { gazeRef: RefObject<GazeSample | null>;
  filteredGazeRef: RefObject<GazeSample | null>; showCursor: boolean; showCoordinates?: boolean }) {
  const [point, setPoint] = useState<GazeSample | null>(null);
  const [smoothed, setSmoothed] = useState<GazeSample | null>(null);
  useEffect(() => {
    let frame = 0;
    let previousRaw: GazeSample | null = null;
    let previousFiltered: GazeSample | null = null;
    const tick = () => {
      const sample = gazeRef.current;
      const filtered = filteredGazeRef.current;
      const fresh = sample && performance.now() - sample.timestamp <= GAZE_PILOT.maxGapMs ? sample : null;
      if (fresh !== previousRaw) { previousRaw = fresh; setPoint(fresh); }
      if (filtered !== previousFiltered) { previousFiltered = filtered; setSmoothed(filtered); }
      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [gazeRef, filteredGazeRef]);
  const viewport = window.visualViewport;
  const left = viewport?.offsetLeft ?? 0;
  const top = viewport?.offsetTop ?? 0;
  const inViewport = point && point.x >= left && point.x < left + (viewport?.width ?? window.innerWidth) &&
    point.y >= top && point.y < top + (viewport?.height ?? window.innerHeight);
  return <>
    {showCoordinates && <span data-gaze-coordinates aria-live="off" className="basis-full px-2 text-sm leading-relaxed text-on-surface">
      {point ? `Điểm nhìn dự đoán: x=${Math.round(point.x)}, y=${Math.round(point.y)} CSS px${inViewport ? '' : ' — ngoài màn hình'}.` : 'Chưa có mẫu điểm nhìn mới.'}
    </span>}
    {showCursor && inViewport && smoothed && <div data-eye-overlay data-gaze-cursor
      data-gaze-x={Math.round(smoothed.x)} data-gaze-y={Math.round(smoothed.y)}
      aria-hidden="true" className="pointer-events-none fixed z-[90] h-5 w-5 rounded-full border-2 border-on-primary bg-primary ring-4 ring-primary/25"
      style={{ left: smoothed.x, top: smoothed.y, transform: 'translate(-50%, -50%)' }} />}
  </>;
}
