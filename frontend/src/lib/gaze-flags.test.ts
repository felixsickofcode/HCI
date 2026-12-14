import { afterEach, expect, it, vi } from 'vitest';
import { gazeFlags } from './gaze-flags';

afterEach(() => { vi.unstubAllEnvs(); window.history.replaceState({}, '', '/'); });
it('keeps experimental measurements off by default and separates assignment logging from segment behavior', () => {
  window.history.replaceState({}, '', '/');
  vi.stubEnv('VITE_GAZE_SEGMENTS', '');
  expect(gazeFlags()).toEqual({ debug: false, assignment: false, segments: false, resume: true });
  window.history.replaceState({}, '', '/?gazeAssign=1');
  expect(gazeFlags()).toMatchObject({ assignment: true, segments: false, resume: true });
});
it('does not expose diagnostics or development feature queries in production', () => {
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', '/?eyeDebug=1&gazeAssign=1&gazeSegments=1');
  expect(gazeFlags()).toEqual({ debug: false, assignment: false, segments: false, resume: true });
  vi.stubEnv('VITE_GAZE_SEGMENTS', '1');
  expect(gazeFlags()).toEqual({ debug: false, assignment: false, segments: true, resume: true });
});

it('can explicitly disable calibrated resume without enabling experimental measurements', () => {
  window.history.replaceState({}, '', '/?gazeResume=0');
  expect(gazeFlags()).toMatchObject({ resume: false, segments: false, assignment: false });
});
