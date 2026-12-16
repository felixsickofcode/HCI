import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, tokenStore } from '../lib/api';
import { getAppVolume } from '../lib/audio-volume';
import { getSpeechVoices, pickPreferredVoice } from '../lib/speech';
import { DEFAULT_SERVER_VOICE, fetchSpeech } from '../lib/tts';
import { resolvePhonicsAudioUrl } from '../lib/phonics-voice';
import {
  getPhonicsSpeed,
  PHONICS_SPEED_CHANGE_EVENT,
  toAudioPlaybackRate,
} from '../lib/phonics-speed';

let globalAudio: HTMLAudioElement | null = null;
let activeTtsAbort: AbortController | null = null;
let sequenceTimer: ReturnType<typeof setTimeout> | null = null;
let sequenceGeneration = 0;
let ttsBackoffUntil = 0;
let activeOwner: symbol | null = null;
const stopListeners = new Set<() => void>();

export const stopAllPhonicsAudio = () => {
  sequenceGeneration += 1;
  activeOwner = null;
  if (sequenceTimer !== null) {
    clearTimeout(sequenceTimer);
    sequenceTimer = null;
  }
  activeTtsAbort?.abort();
  activeTtsAbort = null;
  if (globalAudio) {
    globalAudio.ontimeupdate = null;
    globalAudio.onended = null;
    globalAudio.onerror = null;
    globalAudio.pause();
    globalAudio.currentTime = 0;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  for (const listener of stopListeners) {
    listener();
  }
};

function toClearVietnameseTts(text: string): string {
  return text.trim();
}

function applyTtsBackoff(err: unknown): void {
  if (!(err instanceof ApiError)) return;
  if (err.status === 429) {
    ttsBackoffUntil = Date.now() + 60_000;
  } else if (err.status === 502 || err.status === 503 || err.status === 504) {
    ttsBackoffUntil = Date.now() + 15_000;
  }
}

export function preloadPhonicsSpeech(texts: string[], rate = 0): void {
  if (!tokenStore.get() || Date.now() < ttsBackoffUntil) return;
  const unique = Array.from(new Set(texts.map((t) => t.trim()).filter(Boolean))).slice(0, 1);
  for (const text of unique) {
    // Chữ đã có MP3 tạo sẵn thì không gọi máy chủ, đỡ tốn lượt TTS.
    void resolvePhonicsAudioUrl(text).then((prebuilt) => {
      if (prebuilt) return;
      void fetchSpeech(toClearVietnameseTts(text), rate, undefined, DEFAULT_SERVER_VOICE).catch(applyTtsBackoff);
    });
  }
}

export interface PlayAudioOptions {
  slow?: boolean;
  text?: string;
  onEnded?: () => void;
  onProgress?: (currentTime: number, duration: number) => void;
}

export interface PlaySequenceOptions {
  gapMs?: number;
  slow?: boolean;
  activeKey?: string;
  onEnded?: () => void;
}

export const usePhonicsAudio = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeUrl, setActiveUrl] = useState<string | null>(null);
  const [lastNotification, setLastNotification] = useState<string | null>(null);
  const instanceIdRef = useRef<symbol>(Symbol('phonics-audio'));
  const currentCallbackRef = useRef<(() => void) | undefined>(undefined);
  const currentProgressRef = useRef<((currentTime: number, duration: number) => void) | undefined>(undefined);

  const clearNotification = useCallback(() => {
    setLastNotification(null);
  }, []);

  const playUrlWithAudioElement = useCallback(
    (
      audioSrc: string,
      activeKey: string,
      playbackRate: number,
      suppressMissingNotice: boolean,
      onEnded?: () => void,
      onProgress?: (currentTime: number, duration: number) => void,
      keepPlayingOnEnd = false,
    ) => {
      setActiveUrl(activeKey);
      setIsPlaying(true);
      currentCallbackRef.current = onEnded;
      currentProgressRef.current = onProgress;

      if (!globalAudio) {
        globalAudio = new Audio();
      }

      globalAudio.src = audioSrc;
      // Đặt cả defaultPlaybackRate lẫn playbackRate (và gắn lại sau khi load) vì trình duyệt
      // đặt lại playbackRate về defaultPlaybackRate khi đổi src mới.
      globalAudio.defaultPlaybackRate = playbackRate;
      globalAudio.playbackRate = playbackRate;
      globalAudio.volume = getAppVolume();

      const applyPlaybackRate = () => {
        if (globalAudio) {
          globalAudio.defaultPlaybackRate = playbackRate;
          globalAudio.playbackRate = playbackRate;
        }
      };

      const handleTimeUpdate = () => {
        if (globalAudio && Number.isFinite(globalAudio.duration) && globalAudio.duration > 0) {
          currentProgressRef.current?.(globalAudio.currentTime, globalAudio.duration);
        }
      };

      const handleEnded = () => {
        if (!keepPlayingOnEnd) {
          setIsPlaying(false);
          setActiveUrl(null);
        }
        currentProgressRef.current = undefined;
        const cb = currentCallbackRef.current;
        currentCallbackRef.current = undefined;
        cb?.();
      };

      let errorHandled = false;
      const handleError = () => {
        if (errorHandled) return;
        errorHandled = true;
        if (!suppressMissingNotice) {
          console.warn(`[Phonics Audio] Chưa có file âm thanh tại '${audioSrc}'.`);
          setLastNotification('Chưa có file âm thanh mẫu');
        }
        if (!keepPlayingOnEnd) {
          setIsPlaying(false);
          setActiveUrl(null);
        }
        currentProgressRef.current = undefined;
        const cb = currentCallbackRef.current;
        currentCallbackRef.current = undefined;
        cb?.();
      };

      globalAudio.onloadedmetadata = applyPlaybackRate;
      globalAudio.ontimeupdate = handleTimeUpdate;
      globalAudio.onended = handleEnded;
      globalAudio.onerror = handleError;

      const playPromise = globalAudio.play();
      if (playPromise !== undefined) {
        playPromise.then(applyPlaybackRate).catch(handleError);
      }
    },
    []
  );

  const speakWithBrowserVietnamese = useCallback(
    (text: string, slow: boolean, activeKey: string, onEnded?: () => void, keepPlayingOnEnd = false) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onEnded?.();
        return;
      }
      setActiveUrl(activeKey);
      setIsPlaying(true);
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = 'vi-VN';
      utterance.rate = toAudioPlaybackRate(getPhonicsSpeed(), slow);
      utterance.volume = getAppVolume();
      const preferred = pickPreferredVoice(getSpeechVoices());
      if (preferred && preferred.lang.toLowerCase().startsWith('vi')) {
        utterance.voice = preferred;
      }
      utterance.onend = () => {
        if (!keepPlayingOnEnd) {
          setIsPlaying(false);
          setActiveUrl(null);
        }
        onEnded?.();
      };
      utterance.onerror = () => {
        if (!keepPlayingOnEnd) {
          setIsPlaying(false);
          setActiveUrl(null);
        }
        onEnded?.();
      };
      window.speechSynthesis.speak(utterance);
    },
    [],
  );

  const playAudio = useCallback(
    (url: string, options: PlayAudioOptions = {}) => {
      const { slow = false, text, onEnded, onProgress } = options;

      stopAllPhonicsAudio();
      activeOwner = instanceIdRef.current;

      if ((!url || url.endsWith('/assets/audio/silence.wav')) && text) {
        const activeKey = text;
        const ttsText = toClearVietnameseTts(text);
        const controller = new AbortController();
        activeTtsAbort = controller;
        setActiveUrl(activeKey);
        setIsPlaying(true);

        // Ưu tiên MP3 tạo sẵn theo giọng người dùng chọn; chưa có thì mới tổng hợp lúc chạy.
        void resolvePhonicsAudioUrl(ttsText).then((prebuilt) => {
          if (controller.signal.aborted) return;
          if (prebuilt) {
            activeTtsAbort = null;
            playUrlWithAudioElement(prebuilt, activeKey, toAudioPlaybackRate(getPhonicsSpeed(), slow), true, onEnded, onProgress);
            return;
          }

          if (tokenStore.get() && Date.now() >= ttsBackoffUntil) {
            void fetchSpeech(ttsText, 0, controller.signal, DEFAULT_SERVER_VOICE)
              .then((speech) => {
                if (controller.signal.aborted) return;
                activeTtsAbort = null;
                playUrlWithAudioElement(speech.url, activeKey, toAudioPlaybackRate(getPhonicsSpeed(), slow), true, onEnded, onProgress);
              })
              .catch((err: unknown) => {
                applyTtsBackoff(err);
                if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) return;
                activeTtsAbort = null;
                speakWithBrowserVietnamese(ttsText, slow, activeKey, onEnded);
              });
            return;
          }

          activeTtsAbort = null;
          speakWithBrowserVietnamese(ttsText, slow, activeKey, onEnded);
        });
        return;
      }

      if (!url) {
        onEnded?.();
        return;
      }

      playUrlWithAudioElement(
        url,
        url,
        toAudioPlaybackRate(getPhonicsSpeed(), slow),
        url.endsWith('/assets/audio/silence.wav'),
        onEnded,
        onProgress
      );
    },
    [playUrlWithAudioElement, speakWithBrowserVietnamese]
  );

  const playSequence = useCallback(
    (texts: string[], options: PlaySequenceOptions = {}) => {
      const { gapMs = 250, slow = false, activeKey, onEnded } = options;

      stopAllPhonicsAudio();
      activeOwner = instanceIdRef.current;

      const items = texts.map(toClearVietnameseTts).filter(Boolean);
      if (items.length === 0) {
        setIsPlaying(false);
        setActiveUrl(null);
        onEnded?.();
        return;
      }

      const runId = sequenceGeneration;
      const key = activeKey ?? items.join(', ');
      setActiveUrl(key);
      setIsPlaying(true);

      const playNext = (index: number) => {
        if (runId !== sequenceGeneration) return;
        const ttsText = items[index];
        const isLast = index >= items.length - 1;

        const finishSegment = () => {
          if (runId !== sequenceGeneration) return;
          if (isLast) {
            setIsPlaying(false);
            setActiveUrl(null);
            onEnded?.();
            return;
          }
          const rate = toAudioPlaybackRate(getPhonicsSpeed(), slow);
          const delay = Math.max(0, Math.round(gapMs / rate));
          sequenceTimer = setTimeout(() => {
            sequenceTimer = null;
            playNext(index + 1);
          }, delay);
        };

        const controller = new AbortController();
        activeTtsAbort = controller;

        void resolvePhonicsAudioUrl(ttsText).then((prebuilt) => {
          if (controller.signal.aborted || runId !== sequenceGeneration) return;
          const rate = toAudioPlaybackRate(getPhonicsSpeed(), slow);
          if (prebuilt) {
            activeTtsAbort = null;
            playUrlWithAudioElement(prebuilt, key, rate, true, finishSegment, undefined, true);
            return;
          }

          if (tokenStore.get() && Date.now() >= ttsBackoffUntil) {
            void fetchSpeech(ttsText, 0, controller.signal, DEFAULT_SERVER_VOICE)
              .then((speech) => {
                if (controller.signal.aborted || runId !== sequenceGeneration) return;
                activeTtsAbort = null;
                playUrlWithAudioElement(
                  speech.url,
                  key,
                  toAudioPlaybackRate(getPhonicsSpeed(), slow),
                  true,
                  finishSegment,
                  undefined,
                  true,
                );
              })
              .catch((err: unknown) => {
                applyTtsBackoff(err);
                if (
                  controller.signal.aborted ||
                  runId !== sequenceGeneration ||
                  (err instanceof Error && err.name === 'AbortError')
                ) {
                  return;
                }
                activeTtsAbort = null;
                speakWithBrowserVietnamese(ttsText, slow, key, finishSegment, true);
              });
            return;
          }

          activeTtsAbort = null;
          speakWithBrowserVietnamese(ttsText, slow, key, finishSegment, true);
        });
      };

      playNext(0);
    },
    [playUrlWithAudioElement, speakWithBrowserVietnamese],
  );

  const stop = useCallback(() => {
    stopAllPhonicsAudio();
    currentProgressRef.current = undefined;
    setIsPlaying(false);
    setActiveUrl(null);
  }, []);

  useEffect(() => {
    const instanceId = instanceIdRef.current;
    const onStopAll = () => {
      setIsPlaying(false);
      setActiveUrl(null);
      currentCallbackRef.current = undefined;
      currentProgressRef.current = undefined;
    };
    stopListeners.add(onStopAll);
    const onSpeedChange = () => {
      if (globalAudio && !globalAudio.paused) {
        const nextRate = toAudioPlaybackRate(getPhonicsSpeed());
        globalAudio.defaultPlaybackRate = nextRate;
        globalAudio.playbackRate = nextRate;
      }
    };
    window.addEventListener(PHONICS_SPEED_CHANGE_EVENT, onSpeedChange);
    return () => {
      stopListeners.delete(onStopAll);
      window.removeEventListener(PHONICS_SPEED_CHANGE_EVENT, onSpeedChange);
      currentCallbackRef.current = undefined;
      currentProgressRef.current = undefined;
      if (activeOwner === instanceId) {
        stopAllPhonicsAudio();
      }
    };
  }, []);

  return {
    isPlaying,
    activeUrl,
    lastNotification,
    playAudio,
    playSequence,
    stop,
    clearNotification,
  };
};
