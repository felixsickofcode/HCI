import React, { useState } from 'react';
import { Button, FeedbackBanner } from '../../../components/common';
import type { AuthUser } from '../../../lib/api';
import { useChapterSummary } from '../useChapterSummary';
import { ChapterResults, type ReviewTarget } from './ChapterResults';
import { PhonicsSelectedReview } from './PhonicsSelectedReview';

export const ChapterResultsPanel: React.FC<{ chapterId: string; user: AuthUser | null; onContinue: () => void; onResume: (target: ReviewTarget) => void; onClose: () => void; onChanged?: () => void }> = props => {
  const [refresh, setRefresh] = useState(0);
  const [review, setReview] = useState<ReviewTarget[] | null>(null);
  const [expanded, setExpanded] = useState<{ owner: string; lessonId: string | null } | null>(null);
  const owner = `${props.user?.id ?? 'guest'}:${props.chapterId}`;
  const { summary, error, retry } = useChapterSummary(props.chapterId, props.user?.id ?? null, refresh);
  return <div className="mx-auto w-full max-w-5xl space-y-4 pb-5">
    {!review && (error || !summary) && <h1 className="pt-5 text-2xl font-strong text-on-surface">Kết quả chương</h1>}
    {review ? <PhonicsSelectedReview items={review} user={props.user} onDone={() => { setReview(null); setRefresh(value => value + 1); props.onChanged?.(); }} />
      : error ? <div role="alert" className="space-y-3"><FeedbackBanner type="info" message={error} /><Button variant="secondary" onClick={retry}>Tải lại kết quả chương</Button></div>
        : summary ? <ChapterResults key={`${props.user?.id ?? 'guest'}:${props.chapterId}:${refresh}`} summary={summary} learnerId={props.user?.id ?? null}
          initialExpandedLessonId={expanded?.owner === owner ? expanded.lessonId : null}
          onExpandedLessonChange={lessonId => setExpanded({ owner, lessonId })}
          onReview={setReview} onContinue={props.onContinue} onResume={props.onResume} /> : <p role="status">Đang tổng hợp kết quả chương…</p>}
    {!review && <Button variant="ghost" icon="arrow_back" iconPosition="left" onClick={props.onClose}>Trở lại bài đang học</Button>}
  </div>;
};
