import { apiRequest } from './api';

export type ReadingResumeSource = 'calibrated' | 'validated' | 'reader_position' | 'document_start' | 'none';
export type ReadingResumeEvent = 'gaze_checkpoint' | 'resume_departed' | 'resume_returned' |
  'resume_shown' | 'resume_accepted' | 'resume_dismissed' | 'resume_unavailable';

export interface ReadingEventInput {
  event: ReadingResumeEvent;
  sessionId: string | null;
  documentId: string | null;
  segmentId: string | null;
  source: ReadingResumeSource;
  reason?: 'disabled';
}

/** Send a small allowlisted event, including during page unload. Failures never block reading. */
export async function logReadingEvent(input: ReadingEventInput): Promise<boolean> {
  const eventId = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID()
    : `event-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  try {
    await apiRequest('/reading-events', {
      method: 'POST', keepalive: true,
      body: JSON.stringify({ eventId, event: input.event, sessionId: input.sessionId,
        documentId: input.documentId, segmentId: input.segmentId, source: input.source,
        ...(input.reason ? { reason: input.reason } : {}) }),
    });
    return true;
  } catch {
    console.warn('[ReadingResume] Không gửi được nhật ký backend.', { event: input.event, eventId });
    return false;
  }
}
