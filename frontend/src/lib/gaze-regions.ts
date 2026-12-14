export interface GazeRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface GazeRegionConfig {
  minWidthCssPx: number;
  minHeightCssPx: number;
  uncertaintyXCssPx: number;
  uncertaintyYCssPx: number;
  /** Largest inter-paragraph gap allowed in the measured reading layout. */
  maxGapCssPx: number;
}

export interface GazeSegmentRect {
  segmentId: string;
  /** Changes at columns, tables, images or other breaks in the reading flow. */
  flowId: string;
  rect: GazeRect;
}

export interface GazeRegion {
  regionId: string;
  layoutVersion: string;
  segmentIds: string[];
  parts: GazeRect[];
}

export function validGazeRect(rect: GazeRect): boolean {
  return [rect.left, rect.top, rect.right, rect.bottom].every(Number.isFinite) &&
    rect.right > rect.left && rect.bottom > rect.top;
}

export function validGazeConfig(config: GazeRegionConfig): boolean {
  return Object.values(config).every((value) => Number.isFinite(value) && value >= 0) &&
    config.minWidthCssPx > 2 * config.uncertaintyXCssPx &&
    config.minHeightCssPx > 2 * config.uncertaintyYCssPx;
}

function bounds(parts: GazeRect[]): GazeRect {
  return {
    left: Math.min(...parts.map((part) => part.left)),
    top: Math.min(...parts.map((part) => part.top)),
    right: Math.max(...parts.map((part) => part.right)),
    bottom: Math.max(...parts.map((part) => part.bottom)),
  };
}

function largeEnough(parts: GazeRect[], config: GazeRegionConfig): boolean {
  if (!parts.length) return false;
  // Use the common column width, so sideways offsets cannot manufacture width.
  const width = Math.min(...parts.map((part) => part.right)) -
    Math.max(...parts.map((part) => part.left));
  const rect = bounds(parts);
  return width >= config.minWidthCssPx && rect.bottom - rect.top >= config.minHeightCssPx;
}

function connectedParts(parts: GazeRect[], maxGap: number): GazeRect[] {
  const connected = [...parts];
  for (let i = 1; i < parts.length; i++) {
    const previous = parts[i - 1];
    const next = parts[i];
    if (next.top > previous.bottom && next.top - previous.bottom <= maxGap) {
      connected.push({ left: Math.max(previous.left, next.left), right: Math.min(previous.right, next.right),
        top: previous.bottom, bottom: next.top });
    }
  }
  return connected;
}

/** Input is in source order, in reading-content coordinates (independent of scrolling). */
export function groupGazeRegions(
  segments: GazeSegmentRect[], config: GazeRegionConfig, layoutVersion: string,
): GazeRegion[] {
  if (!validGazeConfig(config) || !layoutVersion) return [];
  const regions: GazeRegion[] = [];
  let pending: GazeSegmentRect[] = [];
  let previous: GazeSegmentRect | undefined;
  let flowStart = 0;
  const flush = () => {
    if (!pending.length) return;
    const parts = pending.map((segment) => ({ ...segment.rect }));
    const last = regions.at(-1);
    if (largeEnough(parts, config)) {
      regions.push({ regionId: `${layoutVersion}:${regions.length}`, layoutVersion,
        segmentIds: pending.map((segment) => segment.segmentId), parts });
    } else if (last && regions.length > flowStart) {
      last.segmentIds.push(...pending.map((segment) => segment.segmentId));
      last.parts.push(...parts);
    }
    pending = [];
  };
  const seen = new Set<string>();
  for (const segment of segments) {
    const valid = validGazeRect(segment.rect) && !!segment.segmentId && !seen.has(segment.segmentId);
    const gap = previous ? segment.rect.top - previous.rect.bottom : 0;
    const sameColumn = !previous || Math.min(previous.rect.right, segment.rect.right) -
      Math.max(previous.rect.left, segment.rect.left) >= config.minWidthCssPx;
    if (!valid || (previous && (segment.flowId !== previous.flowId || gap < 0 ||
      gap > config.maxGapCssPx || !sameColumn))) {
      flush();
      flowStart = regions.length;
      previous = undefined;
    }
    if (!valid) continue;
    seen.add(segment.segmentId);
    pending.push(segment);
    previous = segment;
    if (largeEnough(pending.map((item) => item.rect), config)) flush();
  }
  flush();
  return regions;
}

function intersection(a: GazeRect, b: GazeRect): GazeRect | null {
  const result = { left: Math.max(a.left, b.left), top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right), bottom: Math.min(a.bottom, b.bottom) };
  return validGazeRect(result) ? result : null;
}

function subtractRect(part: GazeRect, occlusion: GazeRect): GazeRect[] {
  const overlap = intersection(part, occlusion);
  if (!overlap) return [part];
  return [
    { ...part, bottom: overlap.top }, { ...part, top: overlap.bottom },
    { left: part.left, right: overlap.left, top: overlap.top, bottom: overlap.bottom },
    { left: overlap.right, right: part.right, top: overlap.top, bottom: overlap.bottom },
  ].filter(validGazeRect);
}

function components(parts: GazeRect[]): GazeRect[][] {
  const pending = new Set(parts);
  const result: GazeRect[][] = [];
  while (pending.size) {
    const first = pending.values().next().value!;
    pending.delete(first);
    const group = [first];
    for (let i = 0; i < group.length; i++) {
      for (const part of pending) {
        const a = group[i];
        if (a.left <= part.right && a.right >= part.left && a.top <= part.bottom && a.bottom >= part.top) {
          group.push(part);
          pending.delete(part);
        }
      }
    }
    result.push(group);
  }
  return result;
}

/** Visible parts must already exclude occlusion; large whitespace is never a target. */
export function hitTestGazeRegions(
  point: { x: number; y: number }, regions: GazeRegion[], viewport: GazeRect,
  config: GazeRegionConfig, occlusions: GazeRect[] = [],
): string | null {
  if (!validGazeConfig(config) || !validGazeRect(viewport) ||
    !Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  const uncertainty = { left: point.x - config.uncertaintyXCssPx,
    right: point.x + config.uncertaintyXCssPx,
    top: point.y - config.uncertaintyYCssPx, bottom: point.y + config.uncertaintyYCssPx };
  if (uncertainty.left <= viewport.left || uncertainty.right >= viewport.right ||
    uncertainty.top <= viewport.top || uncertainty.bottom >= viewport.bottom ||
    occlusions.some((rect) => rect.left <= uncertainty.right && rect.right >= uncertainty.left &&
      rect.top <= uncertainty.bottom && rect.bottom >= uncertainty.top)) return null;
  const matches = regions.filter((region) => {
    if (!region.parts.some((part) => point.x > part.left && point.x < part.right &&
      point.y > part.top && point.y < part.bottom)) return false;
    let visible = connectedParts(region.parts, config.maxGapCssPx).map((part) => intersection(part, viewport))
      .filter((part): part is GazeRect => part !== null);
    for (const occlusion of occlusions) visible = visible.flatMap((part) => subtractRect(part, occlusion));
    const component = components(visible).find((parts) => parts.some((part) =>
      point.x >= part.left && point.x <= part.right && point.y >= part.top && point.y <= part.bottom));
    if (!component || !largeEnough(component, config)) return false;
    // Prove every horizontal slice of the uncertainty box is covered by actual parts.
    const edges = [uncertainty.top, uncertainty.bottom, ...component.flatMap((part) =>
      [part.top, part.bottom].filter((y) => y > uncertainty.top && y < uncertainty.bottom))]
      .sort((a, b) => a - b);
    return edges.slice(1).every((edge, index) => {
      const y = (edge + edges[index]) / 2;
      return component.some((part) => part.top <= y && part.bottom >= y &&
        part.left < uncertainty.left && part.right > uncertainty.right);
    });
  });
  return matches.length === 1 ? matches[0].regionId : null;
}
