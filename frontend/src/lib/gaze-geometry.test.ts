import { describe, expect, it } from 'vitest';
import { mergeLineRects, observableGazeGeometry, toContentRect } from './gaze-geometry';

describe('gaze line geometry', () => {
  it('keeps paragraph assignment unknown for thin blocks, large gaps and unresolved columns', () => {
    const fixation = { x: 100, y: 110, sigmaX: 25, sigmaY: 25, timestamp: 0, sampleCount: 3 };
    const a = { segmentId: 'a', flowId: 'main', lines: [
      { left: 50, right: 200, top: 100, bottom: 120 },
      { left: 50, right: 200, top: 160, bottom: 180 },
    ] };
    expect(observableGazeGeometry(fixation, [a], 24)).toEqual([a]);
    expect(observableGazeGeometry(fixation, [{ ...a, lines: [a.lines[0]] }], 24)).toEqual([]);
    expect(observableGazeGeometry({ ...fixation, y: 140 }, [a], 24)).toEqual([]);
    expect(observableGazeGeometry({ ...fixation, x: 30 }, [a], 24)).toEqual([]);
    const b = { ...a, segmentId: 'b', flowId: 'other', lines: a.lines.map((line) => ({ ...line, left: 230, right: 380 })) };
    expect(observableGazeGeometry(fixation, [a, b], 24)).toEqual([]);
  });
  it('converts viewport rects into scroll-independent content coordinates', () => {
    expect(toContentRect({ left: 100, top: 50, right: 200, bottom: 80 },
      { left: 10, top: 20, scrollLeft: 5, scrollTop: 15 })).toEqual({
      left: 95, top: 45, right: 195, bottom: 75,
    });
  });

  it('merges word fragments on the same visual line', () => {
    expect(mergeLineRects([
      { left: 10, top: 10, right: 40, bottom: 26 },
      { left: 45, top: 11, right: 90, bottom: 25 },
    ])).toEqual([{ left: 10, top: 10, right: 90, bottom: 26 }]);
  });

  it('keeps separate lines and separate columns apart', () => {
    const separateLines = mergeLineRects([
      { left: 10, top: 10, right: 90, bottom: 26 },
      { left: 10, top: 30, right: 90, bottom: 46 },
    ]);
    expect(separateLines).toHaveLength(2);
    const columns = mergeLineRects([
      { left: 10, top: 10, right: 90, bottom: 26 },
      { left: 300, top: 10, right: 380, bottom: 26 },
    ]);
    expect(columns).toHaveLength(2);
  });

  it('drops invalid geometry and invalid merge gaps', () => {
    expect(mergeLineRects([
      { left: 10, top: 10, right: 40, bottom: 20 },
      { left: 10, top: 30, right: 40, bottom: 30 },
    ])).toEqual([{ left: 10, top: 10, right: 40, bottom: 20 }]);
    expect(mergeLineRects([{ left: 10, top: 10, right: 40, bottom: 20 }], -1)).toEqual([]);
  });
});
