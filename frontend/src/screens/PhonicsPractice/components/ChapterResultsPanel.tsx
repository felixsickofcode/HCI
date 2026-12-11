import React, { useState } from 'react';
import { Button, FeedbackBanner } from '../../../components/common';
import type { AuthUser } from '../../../lib/api';
import { useChapterSummary } from '../useChapterSummary';
import { ChapterResults, type ReviewTarget } from './ChapterResults';
import { PhonicsSelectedReview } from './PhonicsSelectedReview';

export const ChapterResultsPanel: React.FC<{ chapterId: string; user: AuthUser | null; onContinue: () => void; onClose: () => void; onChanged?: () => void }> = props => {
  const [refresh, setRefresh] = useState(0);
  const [review, setReview] = useState<ReviewTarget[] | null>(null);
  const { summary, error, retry } = useChapterSummary(props.chapterId, props.user?.id ?? null, refresh);
  return <div className="space-y-4">
    {review ? <PhonicsSelectedReview items={review} user={props.user} onDone={() => { setReview(null); setRefresh(value => value + 1); props.onChanged?.(); }} />
      : error ? <div role="alert" className="space-y-3"><FeedbackBanner type="info" message={error} /><Button variant="secondary" onClick={retry}>Tải lại kết quả chương</Button></div>
        : summary ? <ChapterResults key={refresh} summary={summary} onReview={setReview} onContinue={props.onContinue} /> : <p role="status">Đang tổng hợp kết quả chương…</p>}
    {!review && <Button variant="ghost" onClick={props.onClose}>Trở lại bài đang học</Button>}
  </div>;
};
