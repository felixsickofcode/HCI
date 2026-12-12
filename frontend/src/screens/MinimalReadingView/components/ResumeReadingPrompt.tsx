import type React from 'react';
import { useEffect, useState } from 'react';
import { Button } from '../../../components/common';
import { motionAllowed } from '../../../lib/motion-core';
import { RESUME_PROMPT_MS } from '../useResumeReading';

export interface ResumeReadingPromptProps {
  segmentNumber: number | null;
  /** Trích dẫn đầu của đoạn đang đọc, rút từ nội dung đoạn; null khi không có. */
  quote?: string | null;
  onAccept: () => void;
  onDismiss: () => void;
}

// Thẻ gợi ý đọc tiếp khi quay lại bài, nổi ở góc phải trên. Mọi thứ giữ yên lặng:
// viền tóc, nền thẻ, một icon nhỏ; điểm nhấn duy nhất là thanh mảnh dưới đáy
// cạn dần về 0 đúng nhịp thời gian tự đóng (RESUME_PROMPT_MS).
export const ResumeReadingPrompt: React.FC<ResumeReadingPromptProps> = ({ segmentNumber, quote, onAccept, onDismiss }) => {
  const [drained, setDrained] = useState(false);
  useEffect(() => {
    if (!motionAllowed()) return;
    let second = 0;
    const first = requestAnimationFrame(() => {
      second = requestAnimationFrame(() => setDrained(true));
    });
    return () => { cancelAnimationFrame(first); cancelAnimationFrame(second); };
  }, []);

  return (
    <section
      data-resume-prompt
      aria-label="Tiếp tục đọc"
      className="absolute right-4 top-4 z-40 w-[min(21rem,calc(100%-2rem))] overflow-hidden rounded-panel border border-outline-variant bg-surface-container-lowest p-4 shadow-ui-float"
    >
      <div className="flex items-center gap-2.5">
        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-fixed text-on-primary-fixed" aria-hidden="true">
          <span className="material-symbols-outlined text-[18px]">history</span>
        </span>
        <p role="status" className="min-w-0 flex-1 text-base font-strong text-on-surface">
          {segmentNumber ? `Bạn đang đọc đến đoạn ${segmentNumber}` : 'Bạn vừa quay lại bài đọc'}
        </p>
        <button
          type="button"
          aria-label={segmentNumber ? 'Không phải đoạn này' : 'Đóng gợi ý'}
          onClick={onDismiss}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-outline transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:text-on-surface motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
        </button>
      </div>
      {quote ? (
        <p className="mt-3 truncate rounded-control bg-surface-container-low px-3 py-2 text-sm leading-relaxed text-on-surface-variant">
          {`“${quote}”`}
        </p>
      ) : null}
      <Button type="button" className="mt-3 w-full" onClick={onAccept}>
        {segmentNumber ? `Tiếp tục đoạn ${segmentNumber}` : 'Tiếp tục đọc'}
      </Button>
      <span
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-primary transition-transform ease-linear motion-reduce:transition-none"
        style={{ transform: drained ? 'scaleX(0)' : 'scaleX(1)', transitionDuration: `${RESUME_PROMPT_MS}ms` }}
      />
    </section>
  );
};
