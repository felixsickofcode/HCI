import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, FeedbackBanner } from '../../../components/common';
import { AudioButton } from '../../../components/phonics';
import { usePhonicsAudio } from '../../../hooks/usePhonicsAudio';
import { getWordPracticeCatalog } from '../../../lib/word-reading';
import { LESSON_FONT_CLASS } from '../../../types/phonics';
import type { WordPracticeCatalog } from '../../../types/word-reading';
import { useWordReadingPractice, wordReadingFeedback, type WordReadingPracticeOptions } from '../useWordReadingPractice';

export interface Step5WordReadingSectionProps extends Omit<WordReadingPracticeOptions, 'catalog' | 'beforeRecording' | 'prepareRecording'> {
  lessonId: string;
  catalog?: WordPracticeCatalog;
  finalActionLabel?: string;
}

const WordReadingContent: React.FC<Omit<Step5WordReadingSectionProps, 'catalog'> & { catalog: WordPracticeCatalog }> = (props) => {
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const { isPlaying, activeUrl, playAudio, stop, lastNotification, clearNotification } = usePhonicsAudio();
  const beforeRecording = useCallback(() => {
    stop();
    audioElementRef.current?.pause();
    clearNotification();
  }, [clearNotification, stop]);
  const practice = useWordReadingPractice({ ...props, beforeRecording, prepareRecording: true });
  const { item, itemIndex, result, recording, processing, advancing, error } = practice;
  const recordingBusy = ['recording', 'requesting', 'preparing'].includes(recording.status);
  const canRecord = props.authenticated && Boolean(props.sessionId);
  const hasResult = Boolean(result?.outcome);
  const lastItem = itemIndex === props.catalog.items.length - 1;

  useEffect(() => () => { stop(); }, [stop]);

  if (!item) {
    return <FeedbackBanner type="info" message="Bài này chưa có từ luyện đọc. Bạn hãy mở lại bài sau nhé." />;
  }

  const playSample = () => {
    audioElementRef.current?.pause();
    clearNotification();
    void practice.recordListen();
    playAudio('', { text: item.word });
  };

  return (
    <section className="w-full max-w-3xl mx-auto px-1 py-4 sm:px-4" aria-labelledby="word-reading-title">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 id="word-reading-title" className="text-2xl font-label font-strong text-on-surface">Luyện đọc từ</h2>
        <p className="text-sm font-label text-on-surface-variant" aria-live="polite">Từ {itemIndex + 1} / {props.catalog.items.length}</p>
      </div>
      <p className="max-w-prose text-base font-label text-on-surface-variant leading-relaxed mb-4">Bạn đọc rõ một từ ở nơi yên tĩnh. Chờ một nhịp rồi bấm Dừng thu.</p>
      <Card hoverable={false} className="text-center motion-reduce:transition-none">
        <p className={`min-h-[120px] flex items-center justify-center break-words text-6xl sm:text-7xl font-bold leading-relaxed text-on-surface ${LESSON_FONT_CLASS}`} aria-label={`Từ cần đọc: ${item.word}`}>
          {item.word}
        </p>
        <div className="min-h-[52px] flex items-center justify-center mt-4" role="status" aria-live="polite">
          {recording.status === 'requesting' ? (
            <p className="text-base text-on-surface-variant font-label leading-relaxed">Bạn hãy cho phép trình duyệt dùng micro.</p>
          ) : recording.status === 'preparing' ? (
            <p className="text-base text-on-surface-variant font-label leading-relaxed">Đang chuẩn bị micro. Bạn chờ một chút nhé.</p>
          ) : recording.status === 'recording' ? (
            <p className="inline-flex items-center gap-2 text-base text-primary font-label font-strong leading-relaxed">
              <span className="material-symbols-outlined text-[24px]" aria-hidden="true">mic</span>
              Micro đang thu. Bạn đọc từ này nhé.
            </p>
          ) : processing ? (
            <p className="text-base text-on-surface-variant font-label leading-relaxed">Đang nhận dạng bản thu…</p>
          ) : (
            <p className="text-base text-on-surface-variant font-label leading-relaxed">{recording.audioUrl ? 'Bạn có thể nghe lại bản thu bên dưới.' : 'Micro chỉ thu khi bạn bấm Bắt đầu thu.'}</p>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-3 mt-4">
          <AudioButton label="Nghe lại" variant="secondary" size="lg" disabled={recordingBusy || processing || advancing} isPlaying={isPlaying && activeUrl === item.word} onClick={playSample} />
          {recording.status === 'recording' ? (
            <Button type="button" variant="primary-solid" size="lg" icon="stop" iconPosition="left" onClick={recording.stop}>Dừng thu</Button>
          ) : recording.status === 'requesting' || recording.status === 'preparing' ? (
            <Button type="button" variant="secondary" size="lg" onClick={recording.cancel}>Hủy thu</Button>
          ) : (
            <Button type="button" variant={hasResult ? 'secondary' : 'primary-solid'} size="lg" icon="mic" iconPosition="left" disabled={!canRecord || processing || advancing} onClick={() => { void practice.start(); }}>
              {recording.audioUrl || hasResult ? 'Thu lại' : 'Bắt đầu thu'}
            </Button>
          )}
        </div>
      </Card>

      {!props.authenticated && (
        <div className="mt-4 text-base text-on-surface-variant font-label leading-relaxed">
          <p>Đăng nhập để luyện đọc bằng micro. Bạn vẫn có thể nghe mẫu hoặc bỏ qua từ này.</p>
          <Link to="/login" className="inline-flex min-h-[44px] items-center text-primary underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Đăng nhập</Link>
        </div>
      )}
      {props.authenticated && !props.sessionId && <p role="status" className="mt-4 text-base text-on-surface-variant font-label leading-relaxed">Đang chuẩn bị lượt luyện đọc…</p>}

      {recording.audioUrl && !recordingBusy && (
        <div className="mt-4">
          <p className="mb-2 text-sm text-on-surface-variant font-label">Nghe lại bản thu</p>
          <audio ref={audioElementRef} controls src={recording.audioUrl} aria-label="Nghe lại bản thu của bạn" className="w-full min-h-[44px]" onPlay={stop} />
        </div>
      )}

      {result?.outcome && (
        <div className="mt-4">
          {result.transcript && <p className="mb-3 text-base text-on-surface font-label leading-relaxed">Máy nghe được: <span className={LESSON_FONT_CLASS}>{result.transcript}</span></p>}
          <FeedbackBanner type={result.outcome === 'matched' ? 'correct' : result.outcome === 'unclear' ? 'info' : 'tryAgain'} message={wordReadingFeedback({ outcome: result.outcome })} autoDismissMs={0} className="w-full" />
        </div>
      )}
      {(error || recording.error) && (
        <div className="mt-4" role="alert">
          <p className="text-base text-error font-label leading-relaxed">{error || recording.error}</p>
          {practice.canRetryRecognition && <Button type="button" variant="secondary" size="lg" className="mt-3" disabled={processing || advancing} onClick={practice.retryRecognition}>Gửi lại bản thu</Button>}
        </div>
      )}
      {lastNotification && <FeedbackBanner type="hint" message={lastNotification} onDismiss={clearNotification} className="w-full mt-4" />}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="ghost" size="lg" disabled={advancing} onClick={() => { void practice.advance(true); }}>Bỏ qua từ này</Button>
        <Button type="button" variant="primary-solid" size="lg" icon={lastItem ? 'flag' : 'arrow_forward'} disabled={!hasResult || recordingBusy || processing || advancing} onClick={() => { void practice.advance(false); }}>
          {advancing ? 'Đang lưu tiến độ…' : lastItem ? props.finalActionLabel ?? 'Xem kết quả' : 'Tiếp tục'}
        </Button>
      </div>
    </section>
  );
};

export const Step5WordReadingSection: React.FC<Step5WordReadingSectionProps> = ({ catalog: providedCatalog, ...props }) => {
  const [loadedCatalog, setLoadedCatalog] = useState<WordPracticeCatalog | null>(null);
  const [loadError, setLoadError] = useState<{ lessonId: string; message: string } | null>(null);
  const [reload, setReload] = useState(0);
  const catalog = providedCatalog || (loadedCatalog?.lessonId === props.lessonId ? loadedCatalog : null);

  useEffect(() => {
    if (providedCatalog) return;
    const controller = new AbortController();
    getWordPracticeCatalog(props.lessonId, controller.signal)
      .then((response) => { if (!controller.signal.aborted) { setLoadedCatalog(response); setLoadError(null); } })
      .catch(() => { if (!controller.signal.aborted) setLoadError({ lessonId: props.lessonId, message: 'Chưa tải được danh sách từ. Bạn hãy kiểm tra kết nối rồi thử lại.' }); });
    return () => controller.abort();
  }, [props.lessonId, providedCatalog, reload]);

  if (!catalog) {
    return (
      <div className="w-full max-w-3xl mx-auto py-8">
        {loadError?.lessonId === props.lessonId ? (
          <><p role="alert" className="text-base text-error font-label leading-relaxed">{loadError.message}</p><Button type="button" variant="secondary" size="lg" className="mt-4" onClick={() => { setLoadError(null); setReload((value) => value + 1); }}>Thử tải lại</Button></>
        ) : <p role="status" className="text-base text-on-surface-variant font-label leading-relaxed">Đang tải từ luyện đọc…</p>}
      </div>
    );
  }
  return <WordReadingContent key={`${props.lessonId}:${catalog.contentVersion}:${props.sessionId || 'guest'}`} {...props} catalog={catalog} />;
};
