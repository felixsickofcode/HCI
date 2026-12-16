import type { GazeRect } from './gaze-regions';
import type { GazeSegmentGeometry } from './gaze-geometry';

export interface GazeFixation {
  x: number;
  y: number;
  sigmaX: number;
  sigmaY: number;
  timestamp: number;
  sampleCount: number;
}

export interface GazeAssignmentConfig {
  backgroundLogLikelihood: number;
  selfTransition: number;
  nextTransition: number;
  previousTransition: number;
  otherTransition: number;
  unknownTransition: number;
  confidenceToOutput: number;
  marginToOutput: number;
  confidenceToSwitch: number;
  marginToSwitch: number;
  confidenceToRelease: number;
  switchHoldMs: number;
  dwellMs: number;
  releaseHoldMs: number;
  maxGapMs: number;
}

export const GAZE_ASSIGNMENT_PILOT: GazeAssignmentConfig = {
  backgroundLogLikelihood: Math.log(1e-6),
  selfTransition: 0.82,
  nextTransition: 0.1,
  previousTransition: 0.04,
  otherTransition: 0.02,
  unknownTransition: 0.02,
  confidenceToOutput: 0.7,
  marginToOutput: 0.15,
  confidenceToSwitch: 0.8,
  marginToSwitch: 0.2,
  confidenceToRelease: 0.35,
  switchHoldMs: 300,
  dwellMs: 600,
  releaseHoldMs: 800,
  maxGapMs: 1500,
};

export interface GazePosterior {
  timestamp: number;
  probabilities: Record<string, number>;
  unknown: number;
  confidence: number;
  margin: number;
}

export type GazeDecisionState = 'confirmed' | 'candidate' | 'unknown';

export interface GazeDecision {
  segmentId: string | null;
  state: GazeDecisionState;
  confidence: number;
  margin: number;
}

export function normalCdf(value: number): number {
  if (!Number.isFinite(value)) return value > 0 ? 1 : 0;
  const z = Math.abs(value);
  const t = 1 / (1 + 0.2316419 * z);
  const density = 0.3989423 * Math.exp(-z * z / 2);
  const tail = density * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 +
    t * (-1.821256 + t * 1.330274))));
  return value > 0 ? 1 - tail : tail;
}

function validFixation(fixation: GazeFixation): boolean {
  return [fixation.x, fixation.y, fixation.sigmaX, fixation.sigmaY, fixation.timestamp]
    .every(Number.isFinite) && fixation.sigmaX > 0 && fixation.sigmaY > 0 && fixation.sampleCount > 0;
}

function lineProbability(fixation: GazeFixation, line: GazeRect): number {
  const horizontal = normalCdf((line.right - fixation.x) / fixation.sigmaX) -
    normalCdf((line.left - fixation.x) / fixation.sigmaX);
  const vertical = normalCdf((line.bottom - fixation.y) / fixation.sigmaY) -
    normalCdf((line.top - fixation.y) / fixation.sigmaY);
  return Math.max(0, horizontal) * Math.max(0, vertical);
}

export function segmentLogLikelihood(fixation: GazeFixation, segment: GazeSegmentGeometry): number {
  if (!validFixation(fixation) || !segment.lines.length) return Number.NEGATIVE_INFINITY;
  let best = 0;
  for (const line of segment.lines) best = Math.max(best, lineProbability(fixation, line));
  return best > 0 ? Math.log(best) : Number.NEGATIVE_INFINITY;
}

function logSumExp(values: number[]): number {
  const max = Math.max(...values);
  if (!Number.isFinite(max)) return max;
  return max + Math.log(values.reduce((sum, value) => sum + Math.exp(value - max), 0));
}

function normalizedTransition(previousId: string | null, nextId: string | null, segmentIds: string[],
  config: GazeAssignmentConfig): number {
  const n = segmentIds.length;
  if (n === 0) return nextId === null ? 1 : 0;
  if (previousId === null) return 1 / (n + 1);
  if (previousId === 'unknown') {
    return nextId === null ? config.unknownTransition : (1 - config.unknownTransition) / n;
  }
  const previousIndex = segmentIds.indexOf(previousId);
  if (previousIndex < 0) return 1 / (n + 1);
  const nextIndex = nextId === null ? -1 : segmentIds.indexOf(nextId);
  const hasNext = previousIndex < n - 1;
  const hasPrevious = previousIndex > 0;
  let weight = config.otherTransition;
  if (nextIndex === previousIndex) weight = config.selfTransition;
  else if (nextIndex === previousIndex + 1) weight = config.nextTransition;
  else if (nextIndex === previousIndex - 1) weight = config.previousTransition;
  else if (nextIndex < 0) weight = config.unknownTransition;
  const otherCount = Math.max(0, n - 1 - (hasNext ? 1 : 0) - (hasPrevious ? 1 : 0));
  const row = config.selfTransition + config.unknownTransition +
    (hasNext ? config.nextTransition : 0) + (hasPrevious ? config.previousTransition : 0) +
    otherCount * config.otherTransition;
  return row > 0 ? weight / row : 0;
}

export class GazeAssignmentFilter {
  private previous: Map<string, number> | null = null;
  private lastTimestamp: number | null = null;
  private stateKey = '';

  reset(): void {
    this.previous = null;
    this.lastTimestamp = null;
    this.stateKey = '';
  }

  update(fixation: GazeFixation, segments: GazeSegmentGeometry[],
    config: GazeAssignmentConfig = GAZE_ASSIGNMENT_PILOT, allowedIds?: Set<string>): GazePosterior | null {
    if (!validFixation(fixation)) return null;
    if (this.lastTimestamp !== null && fixation.timestamp <= this.lastTimestamp) return null;
    const validSegments = segments.filter((segment) => segment.segmentId && segment.lines.length);
    const segmentIds = validSegments.map((segment) => segment.segmentId);
    if (new Set(segmentIds).size !== segmentIds.length) return null;
    const stateKey = segmentIds.join('\u0000');
    if (stateKey !== this.stateKey ||
      (this.lastTimestamp !== null && fixation.timestamp - this.lastTimestamp > config.maxGapMs)) this.reset();
    const previous = this.previous;
    const logLikelihood = validSegments.map((segment) => !allowedIds || allowedIds.has(segment.segmentId)
      ? segmentLogLikelihood(fixation, segment) : Number.NEGATIVE_INFINITY);
    const logUnknown = config.backgroundLogLikelihood;
    const logPosterior = new Map<string, number>();
    for (let index = 0; index < validSegments.length; index++) {
      const nextId = validSegments[index].segmentId;
      let prior: number;
      if (!previous) prior = Math.log(1 / (validSegments.length + 1));
      else {
        const terms = segmentIds.map((previousId) => {
          const probability = previous.get(previousId) ?? 0;
          const transition = normalizedTransition(previousId, nextId, segmentIds, config);
          return probability > 0 && transition > 0 ? Math.log(probability) + Math.log(transition) :
            Number.NEGATIVE_INFINITY;
        });
        const unknownProbability = previous.get('unknown') ?? 0;
        const unknownTransition = normalizedTransition('unknown', nextId, segmentIds, config);
        if (unknownProbability > 0 && unknownTransition > 0) {
          terms.push(Math.log(unknownProbability) + Math.log(unknownTransition));
        }
        prior = logSumExp(terms);
      }
      logPosterior.set(nextId, logLikelihood[index] + prior);
    }
    let unknownLog: number;
    if (!previous) unknownLog = logUnknown + Math.log(1 / (validSegments.length + 1));
    else {
      const terms = segmentIds.map((previousId) => {
        const probability = previous.get(previousId) ?? 0;
        const transition = normalizedTransition(previousId, null, segmentIds, config);
        return probability > 0 && transition > 0 ? Math.log(probability) + Math.log(transition) :
          Number.NEGATIVE_INFINITY;
      });
      const unknownProbability = previous.get('unknown') ?? 0;
      const unknownTransition = normalizedTransition('unknown', null, segmentIds, config);
      if (unknownProbability > 0 && unknownTransition > 0) {
        terms.push(Math.log(unknownProbability) + Math.log(unknownTransition));
      }
      unknownLog = logUnknown + logSumExp(terms);
    }
    const logTotal = logSumExp([...logPosterior.values(), unknownLog]);
    if (!Number.isFinite(logTotal)) return null;
    const probabilities: Record<string, number> = {};
    for (const [segmentId, value] of logPosterior) probabilities[segmentId] = Math.exp(value - logTotal);
    const unknown = Math.exp(unknownLog - logTotal);
    const ranked = Object.entries(probabilities).sort((a, b) => b[1] - a[1]);
    const confidence = ranked[0]?.[1] ?? 0;
    const second = ranked[1]?.[1] ?? 0;
    const margin = confidence - Math.max(second, unknown);
    this.previous = new Map([...Object.entries(probabilities), ['unknown', unknown]]);
    this.lastTimestamp = fixation.timestamp;
    this.stateKey = stateKey;
    return { timestamp: fixation.timestamp, probabilities, unknown, confidence, margin };
  }
}

export class GazeSegmentDecider {
  private confirmedId: string | null = null;
  private candidate: { id: string; since: number; count: number } | null = null;
  private releaseSince: number | null = null;
  private lastTimestamp: number | null = null;

  reset(): void {
    this.confirmedId = null;
    this.candidate = null;
    this.releaseSince = null;
    this.lastTimestamp = null;
  }

  private current(confidence = 0, margin = 0): GazeDecision {
    return {
      segmentId: this.confirmedId,
      state: this.confirmedId ? 'confirmed' : 'unknown',
      confidence,
      margin,
    };
  }

  update(posterior: GazePosterior, config: GazeAssignmentConfig = GAZE_ASSIGNMENT_PILOT): GazeDecision {
    if (!Number.isFinite(posterior.timestamp) ||
      (this.lastTimestamp !== null && posterior.timestamp <= this.lastTimestamp)) return this.current();
    if (this.lastTimestamp !== null && posterior.timestamp - this.lastTimestamp > config.maxGapMs) this.reset();
    this.lastTimestamp = posterior.timestamp;
    const ranked = Object.entries(posterior.probabilities).sort((a, b) => b[1] - a[1]);
    const top = ranked[0];
    const acceptable = !!top && top[1] >= config.confidenceToOutput && posterior.margin >= config.marginToOutput;
    if (!acceptable) {
      this.candidate = null;
      if (!this.confirmedId) return this.current();
      if ((posterior.probabilities[this.confirmedId] ?? 0) >= config.confidenceToRelease) {
        this.releaseSince = null;
        return this.current(posterior.confidence, posterior.margin);
      }
      this.releaseSince ??= posterior.timestamp;
      if (posterior.timestamp - this.releaseSince < config.releaseHoldMs) {
        return this.current(posterior.confidence, posterior.margin);
      }
      this.confirmedId = null;
      this.releaseSince = null;
      return this.current();
    }
    this.releaseSince = null;
    if (top[0] === this.confirmedId) {
      this.candidate = null;
      return this.current(posterior.confidence, posterior.margin);
    }
    if (this.confirmedId === null) {
      if (this.candidate?.id !== top[0]) {
        this.candidate = { id: top[0], since: posterior.timestamp, count: 1 };
        return { segmentId: null, state: 'candidate', confidence: posterior.confidence, margin: posterior.margin };
      }
      this.candidate.count++;
      if (this.candidate.count < 2 || posterior.timestamp - this.candidate.since < config.dwellMs) {
        return { segmentId: null, state: 'candidate', confidence: posterior.confidence, margin: posterior.margin };
      }
      this.confirmedId = top[0];
      this.candidate = null;
      return this.current(posterior.confidence, posterior.margin);
    }
    if (posterior.confidence < config.confidenceToSwitch || posterior.margin < config.marginToSwitch) {
      this.candidate = null;
      return this.current(posterior.confidence, posterior.margin);
    }
    if (this.candidate?.id !== top[0]) {
      this.candidate = { id: top[0], since: posterior.timestamp, count: 1 };
      return this.current(posterior.confidence, posterior.margin);
    }
    this.candidate.count++;
    if (this.candidate.count < 2 || posterior.timestamp - this.candidate.since < Math.max(config.dwellMs, config.switchHoldMs)) {
      return this.current(posterior.confidence, posterior.margin);
    }
    this.confirmedId = top[0];
    this.candidate = null;
    return this.current(posterior.confidence, posterior.margin);
  }
}
