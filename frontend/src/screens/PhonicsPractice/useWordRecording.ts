import { useCallback, useEffect, useRef, useState } from 'react';

export type WordRecordingStatus = 'idle' | 'requesting' | 'preparing' | 'recording' | 'recorded' | 'error';
export const WORD_RECORDING_LIMIT_MS = 15_000;

interface RecordingOptions {
  onRecorded?: (audio: Blob) => void;
  prepareForWord?: boolean;
}

function microphoneMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'Bạn hãy cho phép dùng micro trong trình duyệt rồi thử lại.';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'Chưa tìm thấy micro. Bạn hãy kết nối micro rồi thử lại.';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Chưa mở được micro. Bạn hãy đóng ứng dụng đang dùng micro rồi thử lại.';
  }
  return 'Chưa thu được âm thanh. Bạn hãy kiểm tra micro rồi thử lại.';
}

function preferredRecordingType(): string | undefined {
  if (typeof MediaRecorder.isTypeSupported !== 'function') return undefined;
  return ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']
    .find((type) => MediaRecorder.isTypeSupported(type));
}

export function useWordRecording({ onRecorded, prepareForWord = false }: RecordingOptions = {}) {
  const [status, setStatus] = useState<WordRecordingStatus>('idle');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const urlRef = useRef<string | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const preparationRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const generationRef = useRef(0);
  const permissionPendingRef = useRef(false);
  const onRecordedRef = useRef(onRecorded);

  useEffect(() => { onRecordedRef.current = onRecorded; }, [onRecorded]);

  const stopTracks = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const clearTimers = useCallback(() => {
    if (timeoutRef.current !== null) clearTimeout(timeoutRef.current);
    if (preparationRef.current !== null) clearTimeout(preparationRef.current);
    timeoutRef.current = null;
    preparationRef.current = null;
  }, []);

  // Invalidate callbacks before stopping: a cancelled clip must never be submitted.
  const disposeRecording = useCallback(() => {
    generationRef.current += 1;
    permissionPendingRef.current = false;
    clearTimers();
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== 'inactive') {
        try { recorder.stop(); } catch { /* Tracks are still released below. */ }
      }
    }
    stopTracks();
  }, [clearTimers, stopTracks]);

  const clearAudio = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
  }, []);

  const cancel = useCallback(() => {
    disposeRecording();
    clearAudio();
    setAudioUrl(null);
    setError(null);
    setStatus('idle');
  }, [clearAudio, disposeRecording]);

  const stop = useCallback(() => {
    if (preparationRef.current !== null) {
      cancel();
      return;
    }
    clearTimers();
    const recorder = recorderRef.current;
    if (recorder?.state === 'recording') {
      try {
        recorder.stop();
        return;
      } catch {
        setError('Chưa dừng được bản thu. Bạn hãy thử thu lại.');
        setStatus('error');
      }
    }
    stopTracks();
  }, [cancel, clearTimers, stopTracks]);

  const start = useCallback(async () => {
    disposeRecording();
    clearAudio();
    setAudioUrl(null);
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('Trình duyệt chưa hỗ trợ thu âm. Bạn hãy dùng trình duyệt mới hơn hoặc bỏ qua từ này.');
      setStatus('error');
      return;
    }
    if (window.isSecureContext === false) {
      setError('Micro cần kết nối HTTPS hoặc localhost. Bạn hãy mở lại ứng dụng bằng địa chỉ phù hợp.');
      setStatus('error');
      return;
    }
    const generation = generationRef.current;
    permissionPendingRef.current = true;
    setStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: prepareForWord ? {
        channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true,
      } : true });
      if (generation !== generationRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      permissionPendingRef.current = false;
      streamRef.current = stream;
      const mimeType = preferredRecordingType();
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => {
        if (generation === generationRef.current && event.data.size > 0) chunks.push(event.data);
      };
      recorder.onerror = () => {
        if (generation !== generationRef.current) return;
        disposeRecording();
        setError('Bản thu bị gián đoạn. Bạn hãy kiểm tra micro rồi thu lại.');
        setStatus('error');
      };
      recorder.onstop = () => {
        if (generation !== generationRef.current) return;
        clearTimers();
        stopTracks();
        recorderRef.current = null;
        const audio = new Blob(chunks, { type: recorder.mimeType || chunks[0]?.type || 'audio/webm' });
        if (audio.size === 0) {
          setError('Bản thu chưa có âm thanh. Bạn hãy bấm thu và đọc lại từ này.');
          setStatus('error');
          return;
        }
        const url = URL.createObjectURL(audio);
        urlRef.current = url;
        setAudioUrl(url);
        setStatus('recorded');
        onRecordedRef.current?.(audio);
      };
      const beginRecording = () => {
        if (generation !== generationRef.current) return;
        preparationRef.current = null;
        try {
          recorder.start();
          setStatus('recording');
          timeoutRef.current = setTimeout(() => {
            if (generation === generationRef.current) stop();
          }, WORD_RECORDING_LIMIT_MS);
        } catch (recordingError) {
          disposeRecording();
          setError(microphoneMessage(recordingError));
          setStatus('error');
        }
      };
      if (prepareForWord) {
        setStatus('preparing');
        preparationRef.current = setTimeout(beginRecording, 700);
      } else {
        beginRecording();
      }
    } catch (recordingError) {
      if (generation !== generationRef.current) return;
      disposeRecording();
      setError(microphoneMessage(recordingError));
      setStatus('error');
    }
  }, [clearAudio, clearTimers, disposeRecording, prepareForWord, stop, stopTracks]);

  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState !== 'hidden' || !permissionPendingRef.current && !streamRef.current && !recorderRef.current) return;
      cancel();
      setError('Đã dừng thu khi bạn rời trang. Bạn có thể thu lại từ này.');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      disposeRecording();
      clearAudio();
    };
  }, [cancel, clearAudio, disposeRecording]);

  return { status, audioUrl, error, start, stop, cancel };
}
