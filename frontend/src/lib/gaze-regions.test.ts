import { describe, expect, it } from 'vitest';
import { groupGazeRegions, hitTestGazeRegions, type GazeRegionConfig, type GazeSegmentRect } from './gaze-regions';

const config: GazeRegionConfig = { minWidthCssPx: 200, minHeightCssPx: 120,
  uncertaintyXCssPx: 20, uncertaintyYCssPx: 20, maxGapCssPx: 24 };
const segment = (id: string, top: number, height: number, width = 400, flowId = 'main'): GazeSegmentRect =>
  ({ segmentId: id, flowId, rect: { left: 50, right: 50 + width, top, bottom: top + height } });
const viewport = { left: 0, top: 0, right: 600, bottom: 800 };

describe('adaptive gaze regions', () => {
  it('groups by both measured dimensions and merges the short tail', () => {
    const source = [segment('a', 10, 50), segment('b', 70, 70), segment('c', 150, 150), segment('d', 310, 25)];
    const regions = groupGazeRegions(source, config, 'v1');
    expect(regions.map((r) => r.segmentIds)).toEqual([['a', 'b'], ['c', 'd']]);
    expect(source[0].rect.bottom).toBe(60);
    expect(regions[0].parts).toHaveLength(2);
  });
  it('adapts paragraph membership when font size changes real rects', () => {
    expect(groupGazeRegions([segment('a', 0, 60), segment('b', 60, 60)], config, 'small')[0].segmentIds).toHaveLength(2);
    expect(groupGazeRegions([segment('a', 0, 120), segment('b', 120, 120)], config, 'large')).toHaveLength(2);
  });
  it('rejects narrow columns regardless of their height or area', () => {
    expect(groupGazeRegions([segment('a', 0, 1000, 150)], config, 'v1')).toEqual([]);
  });
  it('never crosses columns, excluded content, large gaps or flow boundaries', () => {
    const source = [segment('a', 0, 70), segment('b', 70, 70, 400, 'after-image'), segment('c', 500, 70)];
    expect(groupGazeRegions(source, config, 'v1')).toEqual([]);
    expect(groupGazeRegions([segment('a', 0, 70), { ...segment('b', 70, 70), rect: { left: 500, right: 900, top: 70, bottom: 140 } }], config, 'v1')).toEqual([]);
  });
  it('rejects invalid geometry and duplicate segment membership', () => {
    expect(groupGazeRegions([segment('a', 0, 200), segment('a', 200, 200)], config, 'v1')).toHaveLength(1);
    expect(groupGazeRegions([segment('a', 0, Infinity)], config, 'v1')).toEqual([]);
    expect(groupGazeRegions([segment('a', 0, 200)], { ...config, minHeightCssPx: 40 }, 'v1')).toEqual([]);
  });
  it('allows the uncertainty box across ordinary paragraph spacing within one region', () => {
    const regions = groupGazeRegions([segment('a', 20, 60), segment('b', 90, 80)], config, 'v1');
    expect(hitTestGazeRegions({ x: 250, y: 75 }, regions, viewport, config)).toBe(regions[0].regionId);
    expect(hitTestGazeRegions({ x: 250, y: 85 }, regions, viewport, config)).toBeNull();
  });
  it('leaves boundary points, whitespace and occlusions unidentified', () => {
    const regions = groupGazeRegions([segment('a', 20, 200), segment('b', 230, 200)], config, 'v1');
    expect(hitTestGazeRegions({ x: 250, y: 100 }, regions, viewport, config)).toBe(regions[0].regionId);
    for (const point of [{ x: 250, y: 215 }, { x: 250, y: 225 }, { x: -1, y: 100 }, { x: 60, y: 100 }])
      expect(hitTestGazeRegions(point, regions, viewport, config)).toBeNull();
    expect(hitTestGazeRegions({ x: 250, y: 100 }, regions, viewport, config,
      [{ left: 260, right: 280, top: 90, bottom: 110 }])).toBeNull();
    expect(hitTestGazeRegions({ x: 250, y: 100 }, [regions[0], regions[0]], viewport, config)).toBeNull();
  });
  it('checks visible dimensions of tall or partially hidden regions', () => {
    const regions = groupGazeRegions([segment('a', 0, 2000)], config, 'v1');
    expect(hitTestGazeRegions({ x: 250, y: 300 }, regions, viewport, config)).toBe(regions[0].regionId);
    expect(hitTestGazeRegions({ x: 250, y: 300 }, regions,
      { left: 0, right: 600, top: 250, bottom: 350 }, config)).toBeNull();
    const short = groupGazeRegions([segment('b', 0, 300)], config, 'v2');
    expect(hitTestGazeRegions({ x: 250, y: 50 }, short, viewport, config,
      [{ left: 0, right: 600, top: 100, bottom: 200 }])).toBeNull();
  });
  it('keeps scroll identities but creates new identities after reflow', () => {
    const source = [segment('a', 0, 300)];
    const first = groupGazeRegions(source, config, 'v1');
    const scrolled = first.map((r) => ({ ...r, parts: r.parts.map((p) => ({ ...p, top: p.top - 100, bottom: p.bottom - 100 })) }));
    expect(scrolled[0].regionId).toBe(first[0].regionId);
    expect(groupGazeRegions(source, config, 'v2')[0].regionId).not.toBe(first[0].regionId);
  });
});
