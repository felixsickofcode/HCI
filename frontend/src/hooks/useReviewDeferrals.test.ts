import { act, renderHook } from '@testing-library/react';
import { expect, it } from 'vitest';
import { useReviewDeferrals } from './useReviewDeferrals';
import type { LearningReviewReason } from '../lib/learning-review';

it('retains a deferred reason in this session and isolates learners, versions and new evidence', () => {
  sessionStorage.clear();
  const reason: LearningReviewReason = { code: 'speech', text: 'Chưa khớp', evidenceId: 'speech:one' };
  const first = renderHook(() => useReviewDeferrals('guest:chapter-1:v1'));
  act(() => first.result.current.defer('bai-01/step5:cà', reason));
  first.unmount();
  const next = renderHook(({ scope }) => useReviewDeferrals(scope), { initialProps: { scope: 'guest:chapter-1:v1' } });
  expect(next.result.current.isDeferred('bai-01/step5:cà', reason)).toBe(true);
  expect(next.result.current.isDeferred('bai-01/step5:cà', { ...reason, evidenceId: 'speech:two' })).toBe(false);
  next.rerender({ scope: '7:chapter-1:v1' });
  expect(next.result.current.isDeferred('bai-01/step5:cà', reason)).toBe(false);
  next.rerender({ scope: 'guest:chapter-1:v2' });
  expect(next.result.current.isDeferred('bai-01/step5:cà', reason)).toBe(false);
});
