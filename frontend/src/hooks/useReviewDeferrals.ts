import { useState } from 'react';
import type { LearningReviewReason } from '../lib/learning-review';

const STORAGE_PREFIX = 'lexiease:review:deferred:';

function readDeferrals(scope: string): Record<string, string> {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(`${STORAGE_PREFIX}${scope}`) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) : {};
  } catch { return {}; }
}

/** Defers one piece of evidence in this browser session; new evidence is visible. */
export function useReviewDeferrals(scope: string) {
  const [snapshot, setSnapshot] = useState(() => ({ scope, values: readDeferrals(scope) }));
  const values = snapshot.scope === scope ? snapshot.values : readDeferrals(scope);
  const [visibleScope, setVisibleScope] = useState<string | null>(null);
  const save = (next: Record<string, string>) => {
    setSnapshot({ scope, values: next });
    try { sessionStorage.setItem(`${STORAGE_PREFIX}${scope}`, JSON.stringify(next)); }
    catch { /* The in-memory choice still works if browser storage is unavailable. */ }
  };
  return {
    isDeferred: (key: string, reason: LearningReviewReason) => values[key] === reason.evidenceId,
    defer: (key: string, reason: LearningReviewReason) => save({ ...values, [key]: reason.evidenceId }),
    restore: (key: string) => { const next = { ...values }; delete next[key]; save(next); },
    showDeferred: visibleScope === scope,
    toggleDeferred: () => setVisibleScope(current => current === scope ? null : scope),
  };
}
