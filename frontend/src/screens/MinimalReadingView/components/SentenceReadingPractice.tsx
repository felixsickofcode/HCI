import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, FeedbackBanner } from '../../../components/common';
import { checkReadingSentence, type ReadingLesson } from '../../../lib/reading-lessons';
import type { LearningActionType, LearningItemResult } from '../../../lib/learning-results';
import type { WordReadingInitialResult } from '../../../types/word-reading';
import { useWordReadingPractice } from '../../PhonicsPractice/useWordReadingPractice';
import { SPEECH_START_EVENT } from '../../../lib/speech';
import { FONT_STACKS, useDisplaySettings } from '../../../context/DisplaySettingsProvider';
import { compareSentenceWords, type SentenceComparisonPart, type SentenceDifference } from '../../../lib/sentence-comparison';

function differenceLabel(difference: SentenceDifference): string {
  if (difference.kind === 'changed') return `Cần đọc “${difference.expected}”, máy nghe “${difference.heard}”.`;
  if (difference.kind === 'missing') return `Chưa nghe thấy từ “${difference.expected}”.`;
  return `Máy nghe thêm từ “${difference.heard}”.`;
}

const ComparedSentenceText: React.FC<{ parts: SentenceComparisonPart[] }> = ({ parts }) => <>
  {parts.map((part, index) => part.difference
    ? <mark key={index} aria-label={differenceLabel(part.difference)} className="box-decoration-clone rounded-sm bg-reading-mismatch px-0.5 text-on-reading-mismatch">{part.text}</mark>
    : <React.Fragment key={index}>{part.text}</React.Fragment>)}
</>;

interface SentenceReadingPracticeProps {
  lesson: ReadingLesson;
  sessionId: string;
  items: LearningItemResult[];
  authenticated: boolean;
  busy: boolean;
  initialItemId?: string;
  itemIds?: string[];
  finalActionLabel?: string;
  onAction: (id: string, type: LearningActionType, payload?: Record<string, unknown>) => Promise<unknown>;
  onRefresh: () => Promise<unknown>;
  onComplete: () => void | Promise<void>;
  onListen: (index: number, text: string) => void;
  stopSpeech: () => void;
  registerStop: (stop: (() => void) | null) => void;
}

export const SentenceReadingPractice: React.FC<SentenceReadingPracticeProps> = props => {
  const { stopSpeech, onAction: recordAction } = props;
  const { settings } = useDisplaySettings();
  const audioRef = useRef<HTMLAudioElement>(null);
  const catalog = useMemo(() => ({ lessonId: props.lesson.id, chapterId: 'reading-library', contentVersion: props.lesson.contentVersion,
    items: props.lesson.sentences.filter(item => !props.itemIds || props.itemIds.includes(item.id)).map(item => ({ id: item.id, word: item.text })) }), [props.lesson, props.itemIds]);
  const initialResults = useMemo(() => Object.fromEntries(props.items.filter(item => item.step === 5).map(item => [item.itemId, {
    outcome: item.latestResult?.outcome, transcript: item.latestResult?.transcript, skipped: item.status === 'skipped',
  }])) as Record<string, WordReadingInitialResult>, [props.items]);
  const beforeRecording = useCallback(() => { stopSpeech(); audioRef.current?.pause(); }, [stopSpeech]);
  const onAction = useCallback(async (id: string, type: 'listened' | 'skipped' | 'review_requested') => { await recordAction(id, type); }, [recordAction]);
  const practice = useWordReadingPractice({ catalog, sessionId: props.sessionId, authenticated: props.authenticated,
    initialItemId: props.initialItemId, initialResults, onAction, onComplete: props.onComplete,
    onResult: async () => { await props.onRefresh(); },
    onCursorChange: async id => { await recordAction(id, 'checkpoint'); }, beforeRecording, checkSpeech: checkReadingSentence });
  const { recording, item, itemIndex, result } = practice;
  const comparison = useMemo(() => {
    const transcript = result?.transcript;
    if (result?.outcome !== 'not_matched' || !transcript || !/[\p{L}\p{N}]/u.test(transcript)) return null;
    return compareSentenceWords(item.word, transcript);
  }, [item.word, result?.outcome, result?.transcript]);
  const cancel = recording.cancel;
  const registerStop = props.registerStop;
  useEffect(() => {
    const stopRecording = () => { cancel(); audioRef.current?.pause(); };
    registerStop(stopRecording);
    window.addEventListener(SPEECH_START_EVENT, stopRecording);
    return () => { window.removeEventListener(SPEECH_START_EVENT, stopRecording); registerStop(null); stopSpeech(); };
  }, [cancel, registerStop, stopSpeech]);
  const recordingBusy = recording.status === 'requesting' || recording.status === 'recording';
  const disabled = props.busy || practice.processing || practice.advancing;
  const feedback = result?.outcome === 'matched' ? 'Nội dung máy nghe được khớp với câu mẫu.'
    : result?.outcome === 'not_matched' ? 'Nội dung máy nghe được còn khác câu mẫu. Bạn có thể nghe mẫu rồi đọc lại.'
      : 'Máy chưa nghe rõ lần này. Bạn có thể thu lại hoặc bỏ qua câu này.';

  return <section aria-labelledby="sentence-practice-title" className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 id="sentence-practice-title" className="text-2xl font-strong">Luyện đọc thành tiếng</h2>
      <p role="status" className="text-sm text-on-surface-variant">Câu {itemIndex + 1} / {catalog.items.length}</p>
    </div>
    <p className="text-base leading-relaxed text-on-surface-variant">Bạn đọc từng câu. Mỗi lần thu tối đa 15 giây.</p>
    <Card hoverable={false} className="!p-5 sm:!p-6 motion-reduce:transition-none">
      <p className="mb-2 text-sm text-on-surface-variant">Câu mẫu</p>
      <p aria-label="Câu mẫu" className="break-words font-emphasis text-on-surface" style={{ fontFamily: FONT_STACKS[settings.fontFamily], fontSize: settings.fontSize, lineHeight: settings.lineHeight }}>
        {comparison ? <ComparedSentenceText parts={comparison.expected} /> : item.word}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button type="button" variant="secondary" icon="volume_up" iconPosition="left" disabled={disabled || recordingBusy}
          onClick={() => { audioRef.current?.pause(); void practice.recordListen(); props.onListen(props.lesson.sentences.findIndex(sentence => sentence.id === item.id), item.word); }}>Nghe mẫu</Button>
        {recording.status === 'recording' ? <Button type="button" icon="stop" iconPosition="left" onClick={recording.stop}>Dừng thu</Button>
          : recording.status === 'requesting' ? <Button type="button" variant="secondary" onClick={recording.cancel}>Hủy thu</Button>
            : <Button type="button" icon="mic" iconPosition="left" disabled={!props.authenticated || disabled} onClick={() => void practice.start()}>{recording.audioUrl || result?.outcome ? 'Thu lại' : 'Bấm để đọc'}</Button>}
      </div>
      <p role="status" className="mt-3 min-h-6 text-sm text-on-surface-variant">
        {recording.status === 'requesting' ? 'Đang chờ quyền dùng micro…' : recording.status === 'recording' ? 'Micro đang thu. Bấm Dừng thu khi đọc xong.' : practice.processing ? 'Đang nhận dạng câu bạn vừa đọc…' : ''}
      </p>
      {recording.audioUrl && !recordingBusy && <audio ref={audioRef} controls src={recording.audioUrl} aria-label="Nghe lại bản thu của bạn" onPlay={props.stopSpeech} className="mt-3 min-h-[44px] w-full" />}
      {result?.outcome && <div className="mt-5 space-y-3">
        <div role="status" aria-live="polite" aria-atomic="true" className="space-y-3">
          {result.transcript && <p className="break-words text-base leading-relaxed">Máy nghe được: {comparison ? <ComparedSentenceText parts={comparison.heard} /> : result.transcript}</p>}
          {comparison && comparison.differences.length > 0 && <p className="text-base leading-relaxed text-on-surface-variant">Phần tô hồng là chỗ máy nghe khác câu mẫu.</p>}
        </div>
        <FeedbackBanner type={result.outcome === 'matched' ? 'correct' : result.outcome === 'unclear' ? 'info' : 'tryAgain'} message={feedback} autoDismissMs={0} />
      </div>}
      {(practice.error || recording.error) && <div className="mt-4" role="alert">
        <p className="text-base leading-relaxed text-error">{(practice.error || recording.error)?.replaceAll('từ này', 'câu này')}</p>
        {practice.canRetryRecognition && <Button type="button" variant="secondary" disabled={disabled} className="mt-3" onClick={practice.retryRecognition}>Gửi lại bản thu</Button>}
      </div>}
    </Card>
    {!props.authenticated && <p className="text-base leading-relaxed text-on-surface-variant"><Link className="inline-flex min-h-[44px] items-center text-primary underline underline-offset-4" to="/login" state={{ from: '/reading/document' }}>Đăng nhập để dùng micro</Link>. Bạn vẫn có thể nghe mẫu, bỏ qua và làm câu hỏi.</p>}
    <div className="flex flex-wrap justify-between gap-3">
      <Button type="button" variant="ghost" disabled={practice.advancing || props.busy} onClick={() => { stopSpeech(); void practice.advance(true); }}>Bỏ qua câu này</Button>
      <Button type="button" disabled={disabled || recordingBusy || !result?.outcome} onClick={() => { stopSpeech(); void practice.advance(false); }}>
        {itemIndex === catalog.items.length - 1 ? props.finalActionLabel ?? 'Trả lời câu hỏi' : 'Câu tiếp theo'}
      </Button>
    </div>
  </section>;
};
