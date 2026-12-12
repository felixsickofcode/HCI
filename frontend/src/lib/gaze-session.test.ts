import { describe, expect, it } from 'vitest';
import { gazeLayoutFixture } from '../mocks/gaze';
import { sanitizeGazeLayouts } from './gaze-session';
import { createSession, sanitizeSession } from './reading-session';

const ids = new Set(['p', 'q']);
const sanitize = (raw: unknown) => sanitizeGazeLayouts([raw], ids)[0];
describe('segment gaze history sanitation', () => {
  it('round-trips aggregates and restores legacy region-only layouts', () => {
    const layout = gazeLayoutFixture();
    expect(sanitize(layout)).toEqual(layout);
    delete layout.segments;
    delete layout.lastConfirmedSegmentId;
    expect(sanitize(layout)).toEqual(layout);
  });
  it('drops unknown/duplicate IDs and malformed counters, and strips raw fields', () => {
    const raw = gazeLayoutFixture();
    raw.segments!.push({ segmentId: 'p', observedMs: 10, revisitCount: 0 },
      { segmentId: 'gone', observedMs: 10, revisitCount: 0 },
      { segmentId: 'q', observedMs: -10, revisitCount: 0 });
    const restored = sanitize({ ...raw, x: 123, timestamp: 456,
      segments: [...raw.segments!, { segmentId: 'q', observedMs: NaN, revisitCount: 0 }] });
    expect(restored.segments).toEqual(gazeLayoutFixture().segments);
    expect(restored).not.toHaveProperty('x');
    expect(restored).not.toHaveProperty('timestamp');
    expect(sanitize({ ...raw, lastConfirmedSegmentId: 'gone' }).lastConfirmedSegmentId).toBeUndefined();
  });
  it('rejects impossible summed segment time and failed quality; deduplicates epochs', () => {
    const raw = gazeLayoutFixture();
    raw.segments![0].observedMs = 1001;
    expect(sanitize(raw).segments).toEqual([]);
    expect(sanitize(raw).lastConfirmedSegmentId).toBeUndefined();
    expect(sanitize({ ...raw, quality: { ...raw.quality, correctCount: 0, wrongCount: 5 } })).toBeUndefined();
    expect(sanitizeGazeLayouts([gazeLayoutFixture(), gazeLayoutFixture()], ids)).toHaveLength(1);
  });
  it('restores only document IDs and numeric resume counters without raw gaze', () => {
    const options = { documentId: 'doc', contentVersion: 'v1', segmentIds: [...ids] };
    const session = { ...createSession('doc', 'v1'), gazeLayouts: [gazeLayoutFixture()], lastConfirmedSegmentId: 'p',
      resumeCounters: { resume_shown: 2, resume_accepted: -1, resume_dismissed: 1.5 }, timestamp: 123, x: 20 };
    const restored = sanitizeSession(session, options)!;
    expect(restored.lastConfirmedSegmentId).toBe('p');
    expect(restored.resumeCounters).toEqual({ resume_shown: 2 });
    expect(restored).not.toHaveProperty('timestamp');
    expect(restored).not.toHaveProperty('x');
    expect(sanitizeSession({ ...session, lastConfirmedSegmentId: 'gone' }, options)?.lastConfirmedSegmentId).toBeUndefined();
    expect(sanitizeSession(session, { ...options, documentId: 'other' })).toBeNull();
  });
  it('restores the calibrated checkpoint source without converting it into validated quality', () => {
    const options = { documentId: 'doc', contentVersion: 'v1', segmentIds: [...ids] };
    const session = { ...createSession('doc', 'v1'), lastConfirmedSegmentId: 'p', gazeResumeSource: 'calibrated' };
    const restored = sanitizeSession(session, options)!;
    expect(restored.gazeResumeSource).toBe('calibrated');
    expect(restored.gazeQuality).toBeUndefined();
    expect(restored.gazeLayouts).toBeUndefined();
    expect(sanitizeSession({ ...session, lastConfirmedSegmentId: 'gone' }, options)?.gazeResumeSource).toBeUndefined();
    expect(sanitizeSession({ ...session, gazeResumeSource: 'invented' }, options)?.gazeResumeSource).toBeUndefined();
  });
});
