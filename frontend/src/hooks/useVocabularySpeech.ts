import { useCallback, useEffect, useRef, useState } from 'react';
import { isSpeechSupported } from '../lib/speech';
import { VocabularyPronouncer, type ActiveSpeechTarget, type SpeakMode } from '../lib/vocabulary-speech';
import type { VocabularyId } from '../types/vocabulary';

/** `preference`: giọng và tốc độ mặc định từ Cài đặt → Đọc to (settings.speech). */
export function useVocabularySpeech(scope: string, preference?: { voiceUri?: string; rate?: number }) {
  const pronouncer = useRef<VocabularyPronouncer | null>(null);
  const [speech, setSpeech] = useState<{ scope: string; target: ActiveSpeechTarget | null }>();

  useEffect(() => {
    const controller = new VocabularyPronouncer(target => setSpeech({ scope, target }));
    pronouncer.current = controller;
    return () => {
      controller.stop();
      controller.destroy();
      pronouncer.current = null;
    };
  }, [scope]);

  const preferenceRef = useRef(preference);
  useEffect(() => {
    preferenceRef.current = preference;
  }, [preference]);

  const speak = useCallback((entryId: VocabularyId, text: string, mode: SpeakMode) => {
    pronouncer.current?.speak(entryId, text, mode, preferenceRef.current);
  }, []);
  const stop = useCallback(() => pronouncer.current?.stop(), []);

  return { supported: isSpeechSupported(), active: speech?.scope === scope ? speech.target : null, speak, stop };
}
