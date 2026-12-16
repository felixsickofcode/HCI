import React, { useCallback, useEffect, useRef, useState } from 'react';
import Vivus from 'vivus';
import { GLYPHS, type GlyphFontStyle } from '../../data/phonics/glyphData';
import { motionAllowed } from '../../lib/motion-core';
import { Button } from '../common';

export interface StrokeGuideProps {
  symbol: string;
  fontStyle?: GlyphFontStyle;
  strokeColor?: string;
  strokeWidth?: number;
  speed?: number; // 0.5, 1.0, 2.0
  soundType?: 'consonant' | 'vowel';
  strokeDescription?: string;
  compactRightSpace?: boolean;
  onPlaySound?: () => void;
  className?: string;
}

interface PathBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/** Tính khung bao thực tế của các nét M/L/C để căn chữ đúng tâm hình học. */
function computeStrokesBounds(strokes: Array<{ d: string; offsetX: number }>): PathBounds | null {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const includePoint = (x: number, y: number) => {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  };

  for (const stroke of strokes) {
    const tokens = stroke.d.match(/[MLC]|-?\d+(?:\.\d+)?/gi);
    if (!tokens) continue;

    let i = 0;
    let curX = 0;
    let curY = 0;

    while (i < tokens.length) {
      const cmd = tokens[i].toUpperCase();
      if (cmd === 'M' || cmd === 'L') {
        const x = parseFloat(tokens[i + 1]) + stroke.offsetX;
        const y = parseFloat(tokens[i + 2]);
        if (!Number.isNaN(x) && !Number.isNaN(y)) {
          includePoint(x, y);
          curX = x;
          curY = y;
        }
        i += 3;
      } else if (cmd === 'C') {
        const x1 = parseFloat(tokens[i + 1]) + stroke.offsetX;
        const y1 = parseFloat(tokens[i + 2]);
        const x2 = parseFloat(tokens[i + 3]) + stroke.offsetX;
        const y2 = parseFloat(tokens[i + 4]);
        const x3 = parseFloat(tokens[i + 5]) + stroke.offsetX;
        const y3 = parseFloat(tokens[i + 6]);
        if (![x1, y1, x2, y2, x3, y3].some(Number.isNaN)) {
          for (let step = 1; step <= 12; step += 1) {
            const t = step / 12;
            const mt = 1 - t;
            const px = mt * mt * mt * curX + 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t * x3;
            const py = mt * mt * mt * curY + 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t * y3;
            includePoint(px, py);
          }
          curX = x3;
          curY = y3;
        }
        i += 7;
      } else {
        i += 1;
      }
    }
  }

  return Number.isFinite(minX) ? { minX, maxX, minY, maxY } : null;
}

const SENSORY_ITEMS = [
  {
    id: 'see',
    label: 'Nhìn',
    guide: 'Quan sát nét chữ',
    ariaLabel: 'Nhìn hình dạng chữ cái',
    icon: 'visibility',
    rightArc: { left: '98.89%', top: '39.5%' },
  },
  {
    id: 'listen',
    label: 'Nghe',
    guide: 'Nghe âm mẫu',
    ariaLabel: 'Nghe âm mẫu',
    icon: 'hearing',
    rightArc: { left: '100%', top: '50.5%' },
  },
  {
    id: 'speak',
    label: 'Nói',
    guide: 'Đọc to lại âm',
    ariaLabel: 'Nói to âm mẫu',
    icon: 'record_voice_over',
    rightArc: { left: '98.66%', top: '61.5%' },
  },
  {
    id: 'write',
    label: 'Viết',
    guide: 'Viết theo bằng tay',
    ariaLabel: 'Viết theo nét chữ',
    icon: 'edit',
    rightArc: { left: '94.65%', top: '72.5%' },
  },
] as const;

const HELP_BUTTON_POS = {
  closed: { left: '100%', top: '50%' },
  open: { left: '95.13%', top: '28.5%' },
} as const;

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

function shouldIgnoreSpaceShortcut(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') return true;
  if (target.tagName === 'INPUT') {
    const type = (target as HTMLInputElement).type.toLowerCase();
    if (type !== 'range' && type !== 'button' && type !== 'checkbox' && type !== 'radio') {
      return true;
    }
  }
  if (
    target.closest(
      '[role="listbox"], [role="dialog"], [role="menu"], [role="tree"], [role="combobox"][aria-expanded="true"]',
    )
  ) {
    return true;
  }
  return false;
}

export const StrokeGuide: React.FC<StrokeGuideProps> = ({
  symbol,
  fontStyle = 'sans',
  strokeColor = 'currentColor',
  strokeWidth = 10,
  speed = 0.85,
  compactRightSpace = false,
  onPlaySound,
  className = '',
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const vivusRef = useRef<Vivus | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);

  // Tính số frames dựa trên speed: 1.0x -> 90 frames; 0.5x -> 180 frames; 2.0x -> 45 frames
  const frames = Math.round(90 / speed);

  const character = symbol.toLowerCase().trim() || 'c';
  const fontTable = GLYPHS[fontStyle] || GLYPHS.sans;
  const directGlyph = fontTable[character] || GLYPHS.sans[character];

  const composedStrokes: Array<{ d: string; offsetX: number }> = [];
  let totalAdvance = 0;

  if (directGlyph) {
    for (const stroke of directGlyph.strokes) {
      composedStrokes.push({ d: stroke.d, offsetX: 0 });
    }
    totalAdvance = directGlyph.advance;
  } else {
    for (const ch of [...character]) {
      const charGlyph = fontTable[ch] || GLYPHS.sans[ch];
      if (charGlyph) {
        for (const stroke of charGlyph.strokes) {
          composedStrokes.push({ d: stroke.d, offsetX: totalAdvance });
        }
        totalAdvance += charGlyph.advance;
      }
    }
  }

  const missingGlyph = composedStrokes.length === 0;

  // Căn viewBox đúng theo tâm hình học thực tế của chữ để chữ không bị lệch
  const padding = strokeWidth + 14;
  const bounds = !missingGlyph ? computeStrokesBounds(composedStrokes) : null;
  const boxWidth = bounds ? Math.max(bounds.maxX - bounds.minX, 72) + padding * 2 : totalAdvance + padding * 2 || 120;
  const boxHeight = bounds ? Math.max(bounds.maxY - bounds.minY, 72) + padding * 2 : 100 + padding * 1.5;
  const viewBoxX = bounds ? (bounds.minX + bounds.maxX) / 2 - boxWidth / 2 : -padding;
  const viewBoxY = bounds ? (bounds.minY + bounds.maxY) / 2 - boxHeight / 2 : -padding / 2;
  const viewBoxStr = `${viewBoxX} ${viewBoxY} ${boxWidth} ${boxHeight}`;

  const strokeKey = `${character}:${fontStyle}:${strokeColor}:${strokeWidth}:${frames}`;

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || missingGlyph) return;

    vivusRef.current?.destroy();
    vivusRef.current = null;
    svg.replaceChildren();

    // Dựng các đường nét hoạt hình chính vào SVG
    composedStrokes.forEach((stroke, idx) => {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', stroke.d);
      if (stroke.offsetX !== 0) {
        path.setAttribute('transform', `translate(${stroke.offsetX}, 0)`);
      }
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', strokeColor);
      path.setAttribute('stroke-width', String(strokeWidth));
      path.setAttribute('stroke-linecap', 'round');
      path.setAttribute('stroke-linejoin', 'round');
      path.setAttribute('data-stroke-index', String(idx + 1));
      svg.appendChild(path);
    });

    if (typeof svg.querySelector('path')?.getTotalLength !== 'function') return;

    const allowMotion = motionAllowed();
    if (!allowMotion) return;

    // Không tự chạy khi vào trang hay khi đổi tốc độ: hiển thị sẵn chữ hoàn chỉnh,
    // chỉ chạy đồng thời cùng giọng đọc khi người học bấm Phát lại hoặc nhấn Space.
    vivusRef.current = new Vivus(svg as unknown as HTMLElement, {
      type: 'oneByOne',
      duration: frames,
      animTimingFunction: Vivus.LINEAR,
      pathTimingFunction: Vivus.LINEAR,
      start: 'manual',
    });
    vivusRef.current.finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strokeKey, missingGlyph]);

  useEffect(() => {
    return () => {
      vivusRef.current?.destroy();
    };
  }, []);

  // Hành động "Phát lại": luôn chạy đồng thời cả âm thanh và nét vẽ Vivus từ đầu
  const handleReplay = useCallback(() => {
    onPlaySound?.();
    if (motionAllowed()) {
      vivusRef.current?.stop().reset().play();
    }
  }, [onPlaySound]);

  // Keyboard shortcut: Space để phát lại (viết + đọc cùng lúc), Escape để đóng hướng dẫn
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHelpOpen(false);
        return;
      }

      if (e.code !== 'Space' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
      if (shouldIgnoreSpaceShortcut(e.target)) return;

      e.preventDefault();
      e.stopPropagation();
      handleReplay();
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', handleKeyDown, { capture: true });
  }, [handleReplay]);

  return (
    <div
      className={`w-full h-full min-h-[300px] xl:min-h-0 flex items-center justify-center relative overflow-hidden select-none [container-type:size] ${className}`}
    >
      {/* Toàn bộ sân khấu hình tròn dịch nhẹ sang trái khi mở hướng dẫn để khối mô tả bên phải không bị cắt */}
      <div
        className={`relative w-full h-full px-6 py-12 flex items-center justify-center transition-transform duration-300 ease-out motion-reduce:transition-none ${
          helpOpen && !compactRightSpace ? 'xl:-translate-x-[8.5rem]' : ''
        }`}
      >
        {/* Đường tròn lớn cắt gọn theo mép trên/dưới (không có viền ngang trên dưới), nhỏ hơn ~10% và giới hạn theo chiều rộng để popup bên phải không bị che */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(156cqh,74cqw)] aspect-square rounded-full bg-surface-container-lowest border border-outline-variant shadow-card-subtle"
        />

        {/* Cung phải: bấm nút ? để trượt lên đầu cung thành dấu × và mở 4 giác quan phía dưới */}
        <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[min(156cqh,74cqw)] aspect-square z-20">
          {/* Nút ? / × và khối nhắc "Hãy thực hiện đồng thời" */}
          <div
            style={helpOpen ? HELP_BUTTON_POS.open : HELP_BUTTON_POS.closed}
            className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 z-30 transition-all duration-300 ease-out motion-reduce:transition-none"
          >
            <div className="relative flex items-center">
              <button
                type="button"
                onClick={() => setHelpOpen((prev) => !prev)}
                aria-label={helpOpen ? 'Đóng hướng dẫn học đa giác quan' : 'Mở hướng dẫn học đa giác quan'}
                aria-expanded={helpOpen}
                className={`w-11 h-11 rounded-full flex items-center justify-center border shadow-card-hover hover:shadow-soft transition-all active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none ${FOCUS_RING} ${
                  helpOpen
                    ? 'bg-primary border-primary text-on-primary hover:bg-primary-container hover:border-primary-container'
                    : 'bg-surface-container-low border-outline-variant text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
                }`}
              >
                <span
                  className={`material-symbols-outlined text-[22px] transition-transform duration-300 motion-reduce:transition-none ${
                    helpOpen ? 'rotate-90' : 'rotate-0'
                  }`}
                  aria-hidden="true"
                >
                  {helpOpen ? 'close' : 'question_mark'}
                </span>
              </button>

              <div
                aria-hidden={!helpOpen}
                className={`pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-card bg-primary-fixed px-3.5 py-2 shadow-soft whitespace-nowrap transition-all duration-300 ease-out motion-reduce:transition-none ${
                  compactRightSpace
                    ? 'right-full mr-3'
                    : 'right-full mr-3 xl:left-full xl:right-auto xl:ml-3 xl:mr-0'
                } ${
                  helpOpen
                    ? 'opacity-100 translate-x-0'
                    : 'opacity-0 -translate-x-2'
                }`}
              >
                <span className="font-label text-sm font-strong text-on-primary-fixed leading-snug">
                  Hãy thực hiện đồng thời
                </span>
              </div>
            </div>
          </div>

          {/* 4 icon hướng dẫn trượt ra dọc cung phải phía dưới nút × */}
          {SENSORY_ITEMS.map((item, idx) => {
            const isClickable = item.id === 'listen' || item.id === 'write';

            return (
              <div
                key={`guide-${item.id}`}
                style={{
                  left: helpOpen ? item.rightArc.left : HELP_BUTTON_POS.closed.left,
                  top: helpOpen ? item.rightArc.top : HELP_BUTTON_POS.closed.top,
                  transitionDelay: helpOpen ? `${(idx + 1) * 40}ms` : '0ms',
                }}
                aria-hidden={!helpOpen}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 transition-all duration-300 ease-out motion-reduce:transition-none ${
                  helpOpen
                    ? 'pointer-events-auto opacity-100 scale-100'
                    : 'pointer-events-none opacity-0 scale-75'
                }`}
              >
                <div className="relative flex items-center">
                  {isClickable ? (
                    <button
                      type="button"
                      tabIndex={helpOpen ? 0 : -1}
                      onClick={handleReplay}
                      aria-label={item.ariaLabel}
                      className={`w-11 h-11 rounded-full flex items-center justify-center border border-outline-variant bg-surface-container-low text-on-surface shadow-card-hover transition-all hover:bg-surface-container hover:shadow-soft dark:hover:bg-white/[0.08] active:scale-[0.98] motion-reduce:transition-none motion-reduce:transform-none ${FOCUS_RING}`}
                    >
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {item.icon}
                      </span>
                    </button>
                  ) : (
                    <div className="w-11 h-11 rounded-full flex items-center justify-center border border-outline-variant bg-surface-container-low text-on-surface shadow-card-hover">
                      <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                        {item.icon}
                      </span>
                    </div>
                  )}

                  <div
                    className={`absolute top-1/2 -translate-y-1/2 w-44 rounded-card bg-surface-container-lowest px-3.5 py-2 shadow-soft text-left ${
                      compactRightSpace
                        ? 'right-full mr-3'
                        : 'right-full mr-3 xl:left-full xl:right-auto xl:ml-3 xl:mr-0'
                    }`}
                  >
                    <p className="font-label text-sm font-strong text-on-surface leading-tight">
                      {item.label}
                    </p>
                    <p className="font-label text-sm text-on-surface-variant leading-snug">
                      {item.guide}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Khung vẽ chính: Chữ lớn căn đúng tâm hình học (nhỏ hơn ~10%) */}
        <div className="relative z-10 flex items-center justify-center w-full h-full min-h-0">
          <div className="relative flex items-center justify-center w-[90%] max-w-[612px] h-[90%] min-h-0">
            {/* Đường kẻ dóng ngang dọc (trang trí nhẹ) */}
            <svg
              className="absolute inset-0 w-full h-full text-outline-variant pointer-events-none"
              viewBox="0 0 680 480"
              aria-hidden="true"
            >
              <line stroke="currentColor" strokeDasharray="4 6" strokeOpacity="0.65" strokeWidth="1" x1="40" x2="640" y1="240" y2="240" />
              <line stroke="currentColor" strokeDasharray="4 6" strokeOpacity="0.65" strokeWidth="1" x1="340" x2="340" y1="30" y2="450" />
            </svg>

            {/* Nét vẽ hoạt hình chính do Vivus điều khiển */}
            <svg
              ref={svgRef}
              role="img"
              aria-label={`Hoạt hình hướng dẫn vẽ nét chữ ${character}`}
              viewBox={viewBoxStr}
              className="absolute inset-0 w-full h-full overflow-visible pointer-events-none text-on-surface"
            />

            {missingGlyph && (
              <p role="status" className="absolute bottom-4 font-label text-sm text-on-tertiary-fixed bg-tertiary-fixed px-3 py-2 rounded-card">
                Chưa có nét cho chữ này
              </p>
            )}
          </div>
        </div>

        {/* Nút "Phát lại" neo ở cạnh dưới để không làm lệch tâm chữ */}
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex justify-center">
          <Button
            variant="primary"
            size="lg"
            onClick={handleReplay}
            aria-label="Phát lại"
            title="Phát lại âm thanh và nét vẽ (phím Space)"
            className="px-6"
          >
            <span>Phát lại</span>
            <kbd
              className="-me-1 inline-flex h-6 min-w-[24px] items-center justify-center rounded-control bg-primary-container px-2 font-label text-sm font-emphasis leading-none text-on-primary"
              aria-hidden="true"
            >
              Space
            </kbd>
          </Button>
        </div>
      </div>
    </div>
  );
};