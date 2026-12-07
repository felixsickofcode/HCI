import { DEFAULT_STROKE_COLOR } from '../../types/phonics';
import React, { useCallback, useEffect, useRef } from 'react';
import Vivus from 'vivus';
import { GLYPHS, type GlyphFontStyle } from '../../data/phonics/glyphData';
import { Button } from '../common';

export interface StrokeGuideProps {
  symbol: string;
  fontStyle?: GlyphFontStyle;
  strokeColor?: string;
  strokeWidth?: number;
  speed?: number; // 0.5, 1.0, 2.0
  soundType?: 'consonant' | 'vowel';
  strokeDescription?: string;
  onPlaySound?: () => void;
  className?: string;
}

const DEFAULT_STROKE_DESCRIPTIONS: Record<string, string> = {
  c: 'Nét cong hở phải (1 nét liền)',
  a: 'Nét cong kín và nét móc ngược (2 nét)',
  o: 'Nét cong kín (1 nét liền)',
  ô: 'Nét cong kín và dấu mũ (3 nét)',
};

export const StrokeGuide: React.FC<StrokeGuideProps> = ({
  symbol,
  fontStyle = 'sans',
  strokeColor = DEFAULT_STROKE_COLOR,
  strokeWidth = 14,
  speed = 1.0,
  strokeDescription,
  onPlaySound,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const vivusRef = useRef<Vivus | null>(null);

  // Tính số frames dựa trên speed: 1.0x -> 90 frames; 0.5x -> 180 frames; 2.0x -> 45 frames
  const frames = Math.round(90 / speed);

  const character = symbol.toLowerCase().trim() || 'c';
  const glyph = (GLYPHS[fontStyle] && GLYPHS[fontStyle][character]) || GLYPHS.sans[character];
  const missingGlyph = !glyph;
  const desc = strokeDescription || DEFAULT_STROKE_DESCRIPTIONS[character] || 'Nét vẽ hướng dẫn';

  // Lấy toạ độ điểm bắt đầu của nét 1 để đánh dấu ①
  const firstStroke = glyph?.strokes[0];
  let startX = 0;
  let startY = 0;
  if (firstStroke) {
    const match = firstStroke.d.match(/^M\s*([-\d.]+)[,\s]+([-\d.]+)/i);
    if (match) {
      startX = parseFloat(match[1]);
      startY = parseFloat(match[2]);
    }
  }

  // Tính toán bounding box / viewBox
  const padding = strokeWidth + 14;
  const totalWidth = glyph ? glyph.advance + padding * 2 : 120;
  const totalHeight = 100 + padding * 1.5;
  const viewBoxStr = `${-padding} ${-padding / 2} ${totalWidth} ${totalHeight}`;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !glyph) return;

    vivusRef.current?.destroy();
    vivusRef.current = null;
    svg.replaceChildren();

    // Dựng các đường nét hoạt hình chính vào SVG
    glyph.strokes.forEach((stroke, idx) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', stroke.d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', strokeColor);
      path.setAttribute('stroke-width', String(strokeWidth));
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('data-stroke-index', String(idx + 1));
      svg.appendChild(path);
    });

    if (typeof svg.querySelector('path')?.getTotalLength !== 'function') return;

    vivusRef.current = new Vivus(svg as unknown as HTMLElement, {
      type: 'oneByOne',
      duration: frames,
      animTimingFunction: Vivus.LINEAR,
      pathTimingFunction: Vivus.LINEAR,
      start: 'autostart',
    });
  }, [glyph, strokeColor, strokeWidth, frames]);

  useEffect(() => {
    return () => {
      vivusRef.current?.destroy();
    };
  }, []);

  // Hành động "Phát lại": phát âm thanh và chạy lại hoạt hình Vivus từ đầu
  const handleReplay = useCallback(() => {
    onPlaySound?.();
    vivusRef.current?.stop().reset().play();
  }, [onPlaySound]);

  // Keyboard shortcut: Space để phát lại
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInteractive =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.tagName === 'BUTTON';

      if (e.code === 'Space' && !isInteractive) {
        e.preventDefault();
        handleReplay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleReplay]);

  return (
    <div
      className={`w-full h-full min-h-[360px] bg-surface-container-lowest rounded-card p-5 flex flex-col items-center justify-between border border-outline-variant relative overflow-hidden select-none ${className}`}
    >
      {/* 1. Header trên: Loại nét & Điểm bắt đầu */}
      <div className="w-full flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="inline-flex items-center gap-2 px-3 py-2 rounded-card bg-surface-container-low text-on-surface font-label text-base font-strong">
          <span className="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">draw</span>
          <span>{desc}</span>
        </div>
        <div className="inline-flex items-center gap-2 font-label text-sm text-on-surface-variant">
          <span className="w-3 h-3 rounded-full bg-tertiary" aria-hidden="true" />
          <span>Điểm bắt đầu nét 1</span>
        </div>
      </div>

      {/* 2. Khung vẽ chính: Chữ lớn ở giữa màn hình */}
      <div className="relative flex-1 flex items-center justify-center w-full min-h-0 my-1">
        <div className="relative flex items-center justify-center w-full max-w-[680px] h-full min-h-[240px] max-h-[480px]">
          {/* Đường kẻ dóng ngang dọc (trang trí) */}
          <svg
            className="absolute inset-0 w-full h-full text-outline-variant pointer-events-none"
            viewBox="0 0 680 480"
            aria-hidden="true"
          >
            <line stroke="currentColor" strokeDasharray="5 5" strokeWidth="1.5" x1="40" x2="640" y1="240" y2="240" />
            <line stroke="currentColor" strokeDasharray="5 5" strokeWidth="1.5" x1="340" x2="340" y1="30" y2="450" />
          </svg>

          {/* SVG 1: Nét mờ định hướng (Ghost guide background) luôn hiển thị tĩnh làm khuôn chữ */}
          {glyph && (
            <svg
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
              viewBox={viewBoxStr}
              aria-hidden="true"
            >
              {glyph.strokes.map((stroke, idx) => (
                <path
                  key={`bg-${idx}`}
                  d={stroke.d}
                  fill="none"
                  stroke={strokeColor}
                  strokeOpacity="0.12"
                  strokeWidth={strokeWidth + 4}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}

              {/* Điểm bắt đầu nét 1 trên khuôn chữ */}
              {firstStroke && (
                <g className="pointer-events-none" transform={`translate(${startX}, ${startY})`}>
                  <circle r="5" className="fill-tertiary stroke-surface-container-lowest" strokeWidth="1.5" />
                  <text
                    textAnchor="middle"
                    dy="2"
                    className="fill-on-tertiary font-label"
                    fontSize="5.5"
                    fontWeight="bold"
                  >
                    1
                  </text>
                </g>
              )}
            </svg>
          )}

          {/* SVG 2: Nét vẽ hoạt hình chính do Vivus điều khiển */}
          <svg
            ref={svgRef}
            role="img"
            aria-label={`Hoạt hình hướng dẫn vẽ nét chữ ${character}`}
            viewBox={viewBoxStr}
            className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
          />

          {missingGlyph && (
            <p role="status" className="absolute bottom-4 font-label text-sm text-on-tertiary-fixed bg-tertiary-fixed px-3 py-2 rounded-card">
              Chưa có nét cho chữ này
            </p>
          )}
        </div>
      </div>

      {/* 3. Nút "Phát lại" */}
      <div className="flex justify-center shrink-0 pt-1">
        <Button
          variant="primary-solid"
          size="lg"
          icon="replay"
          iconPosition="left"
          onClick={handleReplay}
          aria-label="Phát lại"
          title="Phát lại âm thanh và nét vẽ (phím Space)"
          className="px-6"
        >
          <span>Phát lại</span>
          <kbd className="rounded-control bg-primary-container px-2 py-0.5 font-label text-sm font-emphasis text-on-primary">
            Space
          </kbd>
        </Button>
      </div>
    </div>
  );
};
