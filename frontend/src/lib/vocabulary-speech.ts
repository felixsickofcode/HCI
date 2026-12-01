import { getSpeechVoices, isSpeechSupported, pickPreferredVoice, SpeechController } from './speech';

export type SpeakMode = 'normal' | 'slow' | 'sentence';

export interface ActiveSpeechTarget {
  entryId: string | number;
  mode: SpeakMode;
}

/**
 * Bộ điều khiển phát âm từ khóa (1.0x / 0.75x) và câu ngữ cảnh trên trang Từ khó.
 */
export class VocabularyPronouncer {
  private readonly controller = new SpeechController();
  private current: ActiveSpeechTarget | null = null;
  private readonly onChange: (active: ActiveSpeechTarget | null) => void;

  constructor(onChange: (active: ActiveSpeechTarget | null) => void) {
    this.onChange = onChange;
    this.controller.attachCallbacks({
      onStatusChange: (status) => {
        if (status === 'ended' || status === 'stopped' || status === 'error' || status === 'idle') {
          this.current = null;
          this.onChange(null);
        }
      },
    });
  }

  get isSupported(): boolean {
    return isSpeechSupported();
  }

  speak(entryId: string | number, text: string, mode: SpeakMode): void {
    const clean = text.trim();
    if (!clean || !this.isSupported) return;

    if (this.current && this.current.entryId === entryId && this.current.mode === mode) {
      this.stop();
      return;
    }

    const voices = getSpeechVoices();
    const preferredVoice = pickPreferredVoice(voices);
    const rate = mode === 'slow' ? 0.75 : 1.0;

    this.current = { entryId, mode };
    this.onChange(this.current);
    this.controller.speak({
      segments: [{ id: `vocab-${entryId}-${mode}`, text: clean, kind: 'paragraph' }],
      rate,
      voice: preferredVoice,
    });
  }

  stop(): void {
    this.current = null;
    this.onChange(null);
    this.controller.stop();
  }

  destroy(): void {
    this.current = null;
    this.controller.detachCallbacks();
    this.controller.destroy();
  }
}
