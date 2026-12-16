import type { GazeFixation } from './gaze-assignment';

export interface GazeRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function validGazeRect(rect: GazeRect): boolean {
  return [rect.left, rect.top, rect.right, rect.bottom].every(Number.isFinite) &&
    rect.right > rect.left && rect.bottom > rect.top;
}

export interface GazeSegmentGeometry {
  segmentId: string;
  flowId: string;
  lines: GazeRect[];
}

export interface ContentFrame {
  left: number;
  top: number;
  scrollLeft: number;
  scrollTop: number;
}

/** Unknown for unresolvable paragraphs/columns and gaps larger than half a line. */
export function observableGazeGeometry(fixation: GazeFixation, segments: GazeSegmentGeometry[],
  lineHeight: number): GazeSegmentGeometry[] {
  const bounds = (segment: GazeSegmentGeometry) => ({
    left: Math.min(...segment.lines.map((line) => line.left)),
    right: Math.max(...segment.lines.map((line) => line.right)),
    top: Math.min(...segment.lines.map((line) => line.top)),
    bottom: Math.max(...segment.lines.map((line) => line.bottom)),
  });
  return segments.filter((segment) => {
    if (!segment.lines.length) return false;
    const rect = bounds(segment);
    if (rect.bottom - rect.top < 2.5 * fixation.sigmaY) return false;
    if (segments.some((other) => {
      if (other === segment || !other.lines.length) return false;
      const adjacent = bounds(other);
      const gap = Math.max(adjacent.left - rect.right, rect.left - adjacent.right);
      return Math.min(rect.bottom, adjacent.bottom) > Math.max(rect.top, adjacent.top) &&
        gap >= 0 && gap < 2.5 * fixation.sigmaX;
    })) return false;
    return segment.lines.some((line) => fixation.x >= line.left && fixation.x <= line.right &&
      fixation.y >= line.top - lineHeight / 2 && fixation.y <= line.bottom + lineHeight / 2);
  });
}

export function toContentRect(rect: GazeRect, frame: ContentFrame): GazeRect {
  return {
    left: rect.left - frame.left + frame.scrollLeft,
    top: rect.top - frame.top + frame.scrollTop,
    right: rect.right - frame.left + frame.scrollLeft,
    bottom: rect.bottom - frame.top + frame.scrollTop,
  };
}

function verticalOverlap(a: GazeRect, b: GazeRect): number {
  return Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
}

function horizontalGap(a: GazeRect, b: GazeRect): number {
  if (a.right < b.left) return b.left - a.right;
  if (b.right < a.left) return a.left - b.right;
  return 0;
}

export function mergeLineRects(rects: GazeRect[], maxGapCssPx = 12): GazeRect[] {
  if (!(maxGapCssPx >= 0) || !Number.isFinite(maxGapCssPx)) return [];
  const lines: GazeRect[] = [];
  const sorted = rects.filter(validGazeRect).sort((a, b) => a.top - b.top || a.left - b.left);
  for (const rect of sorted) {
    const target = lines.find((line) => {
      const overlap = verticalOverlap(line, rect);
      const shorter = Math.min(line.bottom - line.top, rect.bottom - rect.top);
      return overlap >= shorter * 0.5 && horizontalGap(line, rect) <= maxGapCssPx;
    });
    if (!target) {
      lines.push({ ...rect });
      continue;
    }
    target.left = Math.min(target.left, rect.left);
    target.top = Math.min(target.top, rect.top);
    target.right = Math.max(target.right, rect.right);
    target.bottom = Math.max(target.bottom, rect.bottom);
  }
  return lines.sort((a, b) => a.top - b.top || a.left - b.left);
}

export function lineRectsFromElement(element: HTMLElement, main: HTMLElement, maxGapCssPx = 12): GazeRect[] {
  const range = document.createRange();
  range.selectNodeContents(element);
  const mainRect = main.getBoundingClientRect();
  const frame = {
    left: mainRect.left,
    top: mainRect.top,
    scrollLeft: main.scrollLeft,
    scrollTop: main.scrollTop,
  };
  const rects = Array.from(range.getClientRects()).map((rect) => toContentRect({
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
  }, frame));
  return mergeLineRects(rects, maxGapCssPx);
}

export function segmentGeometryFromElement(element: HTMLElement, segmentId: string, flowId: string,
  main: HTMLElement, maxGapCssPx = 12): GazeSegmentGeometry {
  return { segmentId, flowId, lines: lineRectsFromElement(element, main, maxGapCssPx) };
}
