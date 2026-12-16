import { afterEach, expect, it, vi } from 'vitest';
import { gazeFlags } from './gaze-flags';

afterEach(() => { vi.unstubAllEnvs(); window.history.replaceState({}, '', '/'); });
it('enables the calibrated resume hint by default and keeps debug opt-in', () => {
  window.history.replaceState({}, '', '/');
  expect(gazeFlags()).toEqual({ debug: false, resume: true });
  window.history.replaceState({}, '', '/?eyeDebug=1');
  expect(gazeFlags()).toEqual({ debug: true, resume: true });
});
it('does not expose diagnostics or development feature queries in production', () => {
  vi.stubEnv('DEV', false);
  window.history.replaceState({}, '', '/?eyeDebug=1&gazeAssign=1&gazeSegments=1');
  expect(gazeFlags()).toEqual({ debug: false, resume: true });
});

it('can explicitly disable the calibrated resume hint', () => {
  window.history.replaceState({}, '', '/?gazeResume=0');
  expect(gazeFlags()).toEqual({ debug: false, resume: false });
  vi.stubEnv('VITE_GAZE_RESUME', '0');
  window.history.replaceState({}, '', '/');
  expect(gazeFlags()).toMatchObject({ resume: false });
});
