import { useCallback, useEffect, useRef, useState } from 'react';
import { isSpeechSupported } from '../lib/speech';
import { VocabularyPronouncer, type ActiveSpeechTarget, type SpeakMode } from '../lib/vocabulary-speech';
import type { VocabularyId } from '../types/vocabulary';

export function useVocabularySpeech(scope: string) {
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

  const speak = useCallback((entryId: VocabularyId, text: string, mode: SpeakMode) => {
    pronouncer.current?.speak(entryId, text, mode);
  }, []);
  const stop = useCallback(() => pronouncer.current?.stop(), []);

  return { supported: isSpeechSupported(), active: speech?.scope === scope ? speech.target : null, speak, stop };
}
