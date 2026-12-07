// Âm lượng chung của app (0–1), lấy từ Cài đặt → Âm thanh (settings.speech.volume).
// DisplaySettingsProvider cập nhật giá trị này; nơi phát âm (giọng đọc, âm mẫu phonics) đọc lúc bắt đầu phát.
let appVolume = 1;

export const getAppVolume = (): number => appVolume;

export function setAppVolume(volume: number): void {
  appVolume = Number.isFinite(volume) ? Math.min(1, Math.max(0, volume)) : 1;
}
