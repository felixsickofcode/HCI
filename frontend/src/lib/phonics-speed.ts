/**
 * Tốc độ chung cho phần Học đa giác quan (/phonics):
 * đồng bộ cả tốc độ vẽ nét (StrokeGuide) lẫn tốc độ đọc mẫu (usePhonicsAudio).
 */

export const PHONICS_SPEED_MIN = 0.5;
export const PHONICS_SPEED_MAX = 1.5;
export const PHONICS_SPEED_STEP = 0.1;
export const DEFAULT_PHONICS_SPEED = 1.0;
// Âm thanh Phonics chậm hơn 20% ở mọi mức chip (0.6× -> 0.48, 0.8× -> 0.64, 1.0× -> 0.8, 1.2× -> 0.96).
export const PHONICS_AUDIO_BASE_RATE = 0.8;

export const PHONICS_SPEED_STORAGE_KEY = 'lexiease:phonics:speed';
export const PHONICS_SPEED_CHANGE_EVENT = 'lexiease:phonics-speed:change';

// Tốc độ vẽ nét gốc ở mức 1.0x (~1.8s ở 60fps, khớp thời lượng đọc mẫu ~1.8s của file âm thanh).
const BASE_STROKE_SPEED = 0.85;

export function clampPhonicsSpeed(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_PHONICS_SPEED;
  const clamped = Math.min(PHONICS_SPEED_MAX, Math.max(PHONICS_SPEED_MIN, value));
  return Math.round(clamped * 10) / 10;
}

export function getPhonicsSpeed(): number {
  try {
    const raw = localStorage.getItem(PHONICS_SPEED_STORAGE_KEY);
    if (raw !== null) {
      const parsed = Number(raw);
      if (Number.isFinite(parsed)) return clampPhonicsSpeed(parsed);
    }
  } catch {
    // Bỏ qua khi không truy cập được localStorage.
  }
  return DEFAULT_PHONICS_SPEED;
}

export function setPhonicsSpeed(speed: number): number {
  const next = clampPhonicsSpeed(speed);
  try {
    localStorage.setItem(PHONICS_SPEED_STORAGE_KEY, String(next));
  } catch {
    // Bỏ qua khi không truy cập được localStorage.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PHONICS_SPEED_CHANGE_EVENT, { detail: next }));
  }
  return next;
}

/** Đổi tốc độ chung (0.5x–1.5x) sang tốc độ vẽ nét của StrokeGuide. */
export function toStrokeGuideSpeed(unifiedSpeed: number): number {
  return Number((BASE_STROKE_SPEED * clampPhonicsSpeed(unifiedSpeed)).toFixed(3));
}

/** Đổi tốc độ chung (0.5x–1.5x) sang playbackRate của audio đọc mẫu (chậm hơn 20% qua PHONICS_AUDIO_BASE_RATE). */
export function toAudioPlaybackRate(unifiedSpeed: number, slow = false): number {
  const factor = slow ? 0.72 : 1;
  const raw = clampPhonicsSpeed(unifiedSpeed) * PHONICS_AUDIO_BASE_RATE * factor;
  return Math.min(2, Math.max(0.4, Number(raw.toFixed(2))));
}
