/**
 * Giọng đọc tạo sẵn cho Phonics (edge-tts), sinh bởi `scripts/generate_phonics_audio.py`.
 * File nằm ở `public/assets/audio/phonics/<voice>/<hash>.mp3`, tra qua `manifest.json`.
 */

export interface PhonicsVoiceOption {
  id: string;
  label: string;
}

export const PHONICS_VOICES: PhonicsVoiceOption[] = [
  { id: 'hoaimy', label: 'Giọng nữ' },
  { id: 'namminh', label: 'Giọng nam' },
];

export const DEFAULT_PHONICS_VOICE = PHONICS_VOICES[0].id;
export const PHONICS_VOICE_CHANGE_EVENT = 'lexiease:phonics-voice:change';

const STORAGE_KEY = 'lexiease.phonicsVoice';
const AUDIO_BASE = '/assets/audio/phonics';

interface PhonicsAudioManifest {
  texts: Record<string, string>;
  available: Record<string, string[]>;
}

interface ResolvedManifest {
  texts: Record<string, string>;
  available: Record<string, Set<string>>;
}

let manifestPromise: Promise<ResolvedManifest | null> | null = null;

/** Phải khớp với `normalize` trong scripts/generate_phonics_audio.py. */
export function normalizePhonicsText(text: string): string {
  return text.trim().normalize('NFC');
}

export function getPhonicsVoice(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && PHONICS_VOICES.some((voice) => voice.id === saved)) return saved;
  } catch {
    // Bỏ qua khi không truy cập được localStorage.
  }
  return DEFAULT_PHONICS_VOICE;
}

export function setPhonicsVoice(voiceId: string): void {
  try {
    localStorage.setItem(STORAGE_KEY, voiceId);
  } catch {
    // Bỏ qua khi không truy cập được localStorage.
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PHONICS_VOICE_CHANGE_EVENT, { detail: voiceId }));
  }
}

export function loadPhonicsManifest(): Promise<ResolvedManifest | null> {
  if (typeof fetch !== 'function') return Promise.resolve(null);
  if (!manifestPromise) {
    manifestPromise = fetch(`${AUDIO_BASE}/manifest.json`)
      .then((response) => (response.ok ? (response.json() as Promise<PhonicsAudioManifest>) : null))
      .then((data) => {
        if (!data?.texts || !data.available) return null;
        const available: Record<string, Set<string>> = {};
        for (const [voice, hashes] of Object.entries(data.available)) {
          available[voice] = new Set(hashes);
        }
        return { texts: data.texts, available };
      })
      .catch(() => null);
  }
  return manifestPromise;
}

/** Trả về URL file MP3 tạo sẵn cho chữ này và giọng này, hoặc null nếu chưa có. */
export async function resolvePhonicsAudioUrl(text: string, voiceId = getPhonicsVoice()): Promise<string | null> {
  const manifest = await loadPhonicsManifest();
  if (!manifest) return null;
  const hash = manifest.texts[normalizePhonicsText(text)];
  if (!hash || !manifest.available[voiceId]?.has(hash)) return null;
  return `${AUDIO_BASE}/${voiceId}/${hash}.mp3`;
}

/** Chỉ dùng trong test. */
export function resetPhonicsManifestCache(): void {
  manifestPromise = null;
}
