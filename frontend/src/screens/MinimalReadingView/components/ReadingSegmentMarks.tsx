import React from 'react';
import { Button } from '../../../components/common';

export type SegmentMarkKind = 'hardToRead' | 'hardToUnderstand';

export interface ReadingSegmentMarksProps {
  /** Nhãn đoạn đang đánh giá, ví dụ "Đoạn 3". */
  segmentLabel: string | null;
  hardToRead: boolean;
  hardToUnderstand: boolean;
  speechSupported: boolean;
  onMark: (kind: SegmentMarkKind, value: boolean) => void;
  /** Nghe nguyên đoạn: hỗ trợ tiếp cận chữ cho dấu Khó đọc. */
  onListenSegment: () => void;
}

function MarkToggle({
  pressed,
  label,
  icon,
  onToggle,
}: {
  pressed: boolean;
  label: string;
  icon: string;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onToggle}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-control px-3.5 font-label text-sm font-emphasis transition-colors ${
        pressed
          ? 'bg-primary text-on-primary'
          : 'bg-surface-container-lowest text-on-surface border border-outline-variant hover:bg-surface-container-low'
      }`}
    >
      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
        {icon}
      </span>
      {label}
    </button>
  );
}

/**
 * Thanh tự đánh giá đoạn đang đọc: dấu "Khó đọc" dẫn tới hỗ trợ tiếp cận chữ,
 * dấu "Khó hiểu" ưu tiên câu kiểm tra đọc hiểu tại đoạn đó khi ôn lại bài.
 */
export const ReadingSegmentMarks: React.FC<ReadingSegmentMarksProps> = ({
  segmentLabel,
  hardToRead,
  hardToUnderstand,
  speechSupported,
  onMark,
  onListenSegment,
}) => (
  <div className="flex w-full flex-col gap-2 rounded-card border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <span className="font-label text-sm text-on-surface-variant">
        {segmentLabel ?? 'Đoạn đang đọc'}
      </span>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Tự đánh giá đoạn đang đọc">
        <MarkToggle
          pressed={hardToRead}
          label="Khó đọc"
          icon="text_fields"
          onToggle={() => onMark('hardToRead', !hardToRead)}
        />
        <MarkToggle
          pressed={hardToUnderstand}
          label="Khó hiểu"
          icon="psychology"
          onToggle={() => onMark('hardToUnderstand', !hardToUnderstand)}
        />
      </div>
    </div>
    {hardToRead && (
      <div role="status" className="flex flex-wrap items-center gap-2">
        <p className="font-label text-sm text-on-surface-variant">
          Gợi ý cho đoạn khó đọc: nghe nguyên đoạn hoặc bật thước đọc trong Hỗ trợ đọc.
        </p>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          icon="volume_up"
          iconPosition="left"
          disabled={!speechSupported}
          onClick={onListenSegment}
        >
          Nghe đoạn này
        </Button>
      </div>
    )}
  </div>
);
