/** Pilot features are opt-in. Debug queries never enable production diagnostics. */
export function gazeFlags() {
  const query = new URLSearchParams(window.location.search);
  return {
    debug: import.meta.env.DEV && query.get('eyeDebug') === '1',
    assignment: import.meta.env.DEV && query.get('gazeAssign') === '1',
    segments: import.meta.env.VITE_GAZE_SEGMENTS === '1' ||
      (import.meta.env.DEV && query.get('gazeSegments') === '1'),
    // Camera + 17-point calibration are the user's opt-in for the resume hint.
    // Aggregate gaze measurements remain behind the separate experimental flag.
    resume: import.meta.env.VITE_GAZE_RESUME !== '0' && query.get('gazeResume') !== '0',
  };
}
