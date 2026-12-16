/** Pilot features are opt-in. Debug queries never enable production diagnostics. */
export function gazeFlags() {
  const query = new URLSearchParams(window.location.search);
  return {
    debug: import.meta.env.DEV && query.get('eyeDebug') === '1',
    // Camera + 17-point calibration are the user's opt-in for the resume hint.
    resume: import.meta.env.VITE_GAZE_RESUME !== '0' && query.get('gazeResume') !== '0',
  };
}
