import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, tokenStore } from '../lib/api';
import { getAppVolume } from '../lib/audio-volume';
import { getSpeechVoices, pickPreferredVoice } from '../lib/speech';
import { DEFAULT_SERVER_VOICE, fetchSpeech } from '../lib/tts';

let globalAudio: HTMLAudioElement | null = null;
let activeTtsAbort: AbortController | null = null;
let ttsBackoffUntil = 0;

export const stopAllPhonicsAudio = () => {
  activeTtsAbort?.abort();
  activeTtsAbort = null;
  if (globalAudio) {
    globalAudio.pause();
    globalAudio.currentTime = 0;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
};

const SHORT_WORD_TTS_OVERRIDES: Record<string, string> = {
  'cọ': 'tiếng cọ.',
};

function toClearVietnameseTts(text: string): string {
  const trimmed = text.trim();
  return SHORT_WORD_TTS_OVERRIDES[trimmed] ?? trimmed;
}

function applyTtsBackoff(err: unknown): void {
  if (!(err instanceof ApiError)) return;
  if (err.status === 429) {
    ttsBackoffUntil = Date.now() + 60_000;
  } else if (err.status === 502 || err.status === 503 || err.status === 504) {
    ttsBackoffUntil = Date.now() + 15_000;
  }
}

export function preloadPhonicsSpeech(texts: string[], rate = 1.0): void {
  if (!tokenStore.get() || Date.now() < ttsBackoffUntil) return;
  const unique = Array.from(new Set(texts.map((t) => t.trim()).filter(Boolean))).slice(0, 1);
  for (const text of unique) {
    void fetchSpeech(toClearVietnameseTts(text), rate, undefined, DEFAULT_SERVER_VOICE).catch(applyTtsBackoff);
  }
}

export interface PlayAudioOptions {
  slow?: boolean;
  text?: string;
  onEnded?: () => void;
}

export const usePhonicsAudio = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeUrl, setActiveUrl] = useState<string | null>(null);
  const [lastNotification, setLastNotification] = useState<string | null>(null);
  const currentCallbackRef = useRef<(() => void) | undefined>(undefined);

  const clearNotification = useCallback(() => {
    setLastNotification(null);
  }, []);

  const playUrlWithAudioElement = useCallback(
    (audioSrc: string, activeKey: string, playbackRate: number, suppressMissingNotice: boolean, onEnded?: () => void) => {
      setActiveUrl(activeKey);
      setIsPlaying(true);
      currentCallbackRef.current = onEnded;

      if (!globalAudio) {
        globalAudio = new Audio();
      }

      globalAudio.src = audioSrc;
      globalAudio.playbackRate = playbackRate;
      globalAudio.volume = getAppVolume();

      const handleEnded = () => {
        setIsPlaying(false);
        setActiveUrl(null);
        currentCallbackRef.current?.();
        currentCallbackRef.current = undefined;
      };

      const handleError = () => {
        if (!suppressMissingNotice) {
          console.warn(`[Phonics Audio] Chưa có file âm thanh tại '${audioSrc}'.`);
          setLastNotification('Chưa có file âm thanh mẫu');
        }
        setIsPlaying(false);
        setActiveUrl(null);
        currentCallbackRef.current?.();
        currentCallbackRef.current = undefined;
      };

      globalAudio.onended = handleEnded;
      globalAudio.onerror = handleError;

      const playPromise = globalAudio.play();
      if (playPromise !== undefined) {
        playPromise.catch(handleError);
      }
    },
    []
  );

  const speakWithBrowserVietnamese = useCallback((text: string, slow: boolean, activeKey: string, onEnded?: () => void) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onEnded?.();
      return;
    }
    setActiveUrl(activeKey);
    setIsPlaying(true);
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'vi-VN';
    utterance.rate = slow ? 0.72 : 0.95;
    utterance.volume = getAppVolume();
    const preferred = pickPreferredVoice(getSpeechVoices());
    if (preferred && preferred.lang.toLowerCase().startsWith('vi')) {
      utterance.voice = preferred;
    }
    utterance.onend = () => {
      setIsPlaying(false);
      setActiveUrl(null);
      onEnded?.();
    };
    utterance.onerror = () => {
      setIsPlaying(false);
      setActiveUrl(null);
      onEnded?.();
    };
    window.speechSynthesis.speak(utterance);
  }, []);

  const playAudio = useCallback(
    (url: string, options: PlayAudioOptions = {}) => {
      const { slow = false, text, onEnded } = options;

      stopAllPhonicsAudio();

      if ((!url || url.endsWith('/assets/audio/silence.wav')) && text) {
        const activeKey = text;
        const ttsText = toClearVietnameseTts(text);
        if (tokenStore.get() && Date.now() >= ttsBackoffUntil) {
          const controller = new AbortController();
          activeTtsAbort = controller;
          setActiveUrl(activeKey);
          setIsPlaying(true);
          void fetchSpeech(ttsText, 1.0, controller.signal, DEFAULT_SERVER_VOICE)
            .then((speech) => {
              if (controller.signal.aborted) return;
              activeTtsAbort = null;
              playUrlWithAudioElement(speech.url, activeKey, slow ? 0.72 : 1, true, onEnded);
            })
            .catch((err: unknown) => {
              applyTtsBackoff(err);
              if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) return;
              activeTtsAbort = null;
              speakWithBrowserVietnamese(ttsText, slow, activeKey, onEnded);
            });
          return;
        }

        speakWithBrowserVietnamese(ttsText, slow, activeKey, onEnded);
        return;
      }

      if (!url) {
        onEnded?.();
        return;
      }

      playUrlWithAudioElement(url, url, slow ? 0.75 : 1, url.endsWith('/assets/audio/silence.wav'), onEnded);
    },
    [playUrlWithAudioElement, speakWithBrowserVietnamese]
  );

  const stop = useCallback(() => {
    stopAllPhonicsAudio();
    setIsPlaying(false);
    setActiveUrl(null);
  }, []);

  useEffect(() => {
    return () => {
      currentCallbackRef.current = undefined;
    };
  }, []);

  return {
    isPlaying,
    activeUrl,
    lastNotification,
    playAudio,
    stop,
    clearNotification,
  };
};
