import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { ReadingResumeEvent, ReadingResumeSource } from '../../lib/reading-events';

export const RESUME_DEPARTURE_STORAGE_KEY = 'lexiease:reading:resume-departure';
/** Thẻ gợi ý đọc tiếp tự đóng sau bao lâu (ms), đồng bộ với thanh đếm trong ResumeReadingPrompt. */
export const RESUME_PROMPT_MS = 5000;
export type ResumeCounter = 'resume_shown' | 'resume_accepted' | 'resume_dismissed';
interface ReaderDeparture { scope: string; id: string | null; source: ReadingResumeSource }
let readerDeparture: ReaderDeparture | null = null;

function saveDeparture(value: ReaderDeparture) {
  readerDeparture = value;
  try { sessionStorage.setItem(RESUME_DEPARTURE_STORAGE_KEY, JSON.stringify(value)); } catch { /* memory fallback */ }
}
function loadDeparture(scope: string): ReaderDeparture | null {
  if (!scope) return null;
  if (readerDeparture?.scope === scope) return readerDeparture;
  try {
    const value = JSON.parse(sessionStorage.getItem(RESUME_DEPARTURE_STORAGE_KEY) ?? 'null');
    if (value?.scope === scope && (value.id === null || typeof value.id === 'string') &&
      ['calibrated', 'validated', 'reader_position', 'document_start', 'none'].includes(value.source)) {
      return { scope, id: value.id, source: value.source };
    }
  } catch { /* corrupt storage is ignored */ }
  return null;
}
function clearDeparture(scope: string) {
  if (readerDeparture?.scope === scope) readerDeparture = null;
  try {
    if (JSON.parse(sessionStorage.getItem(RESUME_DEPARTURE_STORAGE_KEY) ?? 'null')?.scope === scope) {
      sessionStorage.removeItem(RESUME_DEPARTURE_STORAGE_KEY);
    }
  } catch { /* memory fallback */ }
}

export interface UseResumeReadingParams {
  enabled: boolean;
  scopeKey: string;
  segmentId: string | null;
  source: ReadingResumeSource;
  mainRef: RefObject<HTMLElement | null>;
  onCounter: (counter: ResumeCounter) => void;
  onAccept: (segmentId: string | null) => void;
  onVisibilityChange?: (visible: boolean) => void;
  onEvent?: (event: ReadingResumeEvent, segmentId: string | null, source: ReadingResumeSource, reason?: 'disabled') => void;
}

/** Every return gets a fresh prompt. Only IDs/source are retained, never absence timestamps or gaze samples. */
export function useResumeReading(params: UseResumeReadingParams) {
  const latest = useRef(params);
  useLayoutEffect(() => { latest.current = params; });
  const generation = useRef(0);
  const [prompt, setPrompt] = useState<ReaderDeparture | null>(null);
  const hide = useCallback(() => { setPrompt(null); latest.current.onVisibilityChange?.(false); }, []);

  useEffect(() => {
    const currentGeneration = ++generation.current;
    const capture = (): ReaderDeparture => ({ scope: latest.current.scopeKey,
      id: latest.current.segmentId, source: latest.current.source });
    const emit = (event: ReadingResumeEvent, value: ReaderDeparture, reason?: 'disabled') =>
      latest.current.onEvent?.(event, value.id, value.source, reason);
    const previous = loadDeparture(params.scopeKey);
    let away = previous ?? (document.hidden ? capture() : null);
    let blurred = false;
    let unloading = false;
    const leave = () => {
      if (!away) {
        away = capture();
        if (away.scope) saveDeparture(away);
        emit('resume_departed', away);
      }
      hide();
    };
    const enter = () => {
      if (unloading || document.hidden || blurred || !away) return;
      const value = away;
      away = null;
      clearDeparture(value.scope);
      emit('resume_returned', value);
      if (!latest.current.enabled) { emit('resume_unavailable', value, 'disabled'); return; }
      // A source may disappear after a reload. Offer a generic return prompt then.
      const exists = value.id === null || [...(latest.current.mainRef.current?.querySelectorAll<HTMLElement>('[data-segment-id]') ?? [])]
        .some((element) => element.dataset.segmentId === value.id);
      const next = exists ? value : { scope: value.scope, id: latest.current.segmentId, source: latest.current.source };
      setPrompt(next);
      latest.current.onVisibilityChange?.(true);
      latest.current.onCounter('resume_shown');
      emit('resume_shown', next);
    };
    const visibility = () => { if (document.hidden) leave(); else enter(); };
    const blur = () => { blurred = true; leave(); };
    const focus = () => { blurred = false; enter(); };
    const pageHide = () => { unloading = true; leave(); };
    const pageShow = () => { unloading = false; blurred = false; enter(); };
    const interaction = (event: Event) => {
      if (!(event.target instanceof Element) || !event.target.closest('[data-resume-prompt]')) hide();
    };
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('blur', blur);
    window.addEventListener('focus', focus);
    window.addEventListener('pagehide', pageHide);
    window.addEventListener('beforeunload', pageHide);
    window.addEventListener('pageshow', pageShow);
    const returnTimer = previous ? window.setTimeout(enter, 1) : 0;
    const main = params.mainRef.current;
    const interactionRoot = main?.closest('.reader-shell') ?? main;
    for (const name of ['pointerdown', 'keydown', 'wheel', 'touchstart']) interactionRoot?.addEventListener(name, interaction);
    return () => {
      window.clearTimeout(returnTimer);
      // React StrictMode replays effects synchronously. Only a real unmount
      // survives this microtask and counts as leaving the reader screen.
      const value = away ?? capture();
      const alreadyAway = away !== null;
      void Promise.resolve().then(() => {
        // eslint-disable-next-line react-hooks/exhaustive-deps -- Lifecycle counter, intentionally read after cleanup to cancel StrictMode replay; this is not a DOM ref.
        if (generation.current !== currentGeneration || !value.scope) return;
        saveDeparture(value);
        if (!alreadyAway) emit('resume_departed', value);
      });
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('blur', blur);
      window.removeEventListener('focus', focus);
      window.removeEventListener('pagehide', pageHide);
      window.removeEventListener('beforeunload', pageHide);
      window.removeEventListener('pageshow', pageShow);
      for (const name of ['pointerdown', 'keydown', 'wheel', 'touchstart']) interactionRoot?.removeEventListener(name, interaction);
    };
  }, [params.scopeKey, params.mainRef, hide]);

  useEffect(() => {
    if (!prompt || (params.enabled && prompt.scope === params.scopeKey)) return;
    const timer = window.setTimeout(hide, 0);
    return () => window.clearTimeout(timer);
  }, [params.scopeKey, params.enabled, prompt, hide]);

  const visible = params.enabled && prompt?.scope === params.scopeKey;

  // Hết giờ mà người dùng chưa chọn: chỉ ẩn thẻ, không tính là "bỏ qua" vì không có thao tác nào.
  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(hide, RESUME_PROMPT_MS);
    return () => window.clearTimeout(timer);
  }, [visible, hide]);

  const accept = useCallback(() => {
    if (!visible || !prompt) return;
    latest.current.onCounter('resume_accepted');
    latest.current.onEvent?.('resume_accepted', prompt.id, prompt.source);
    latest.current.onAccept(prompt.id);
    hide();
  }, [visible, prompt, hide]);
  const dismiss = useCallback(() => {
    if (visible && prompt) {
      latest.current.onCounter('resume_dismissed');
      latest.current.onEvent?.('resume_dismissed', prompt.id, prompt.source);
    }
    hide();
  }, [visible, prompt, hide]);
  return { visible, segmentId: visible ? prompt!.id : null, accept, dismiss, hide };
}
