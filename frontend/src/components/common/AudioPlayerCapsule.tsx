import React from 'react';
import type { BoundaryReliability, SpeechStatus } from '../../lib/speech';

export interface AudioPlayerCapsuleProps {
  status: SpeechStatus;
  reliability: BoundaryReliability;
  voices: SpeechSynthesisVoice[];
  selectedVoiceURI: string;
  hasVietnameseVoice: boolean;
  voicesLoading?: boolean;
  rate: number;
  errorMessage?: string;
  /** Nhãn tiến độ khi đang đọc, ví dụ "3/12 đoạn". */
  progressLabel?: string;
  /** Tiến độ 0–1 để vẽ thanh trong pill (nếu có). */
  progress?: number;
  /** Nhãn tổng quan khi chưa đọc, ví dụ "12 đoạn". */
  totalLabel?: string;
  title?: string;
  className?: string;
  onPlay: () => void;
  onPause: () => void;
  onResume: () => void;
  onRateCycle: () => void;
  onVoiceChange: (voiceURI: string) => void;
}

const STATUS_LABEL: Record<SpeechStatus, string> = {
  idle: 'Sẵn sàng đọc',
  speaking: 'Đang đọc',
  paused: 'Tạm dừng',
  stopped: 'Đã dừng',
  ended: 'Đã đọc xong',
  unsupported: 'Không hỗ trợ giọng đọc',
  error: 'Lỗi giọng đọc',
};

// Pill giọng đọc AI theo mẫu "LexiEase Trang đọc": nút tròn 44px, ô chọn giọng đọc
// (thay chữ "Sẵn sàng đọc"), thanh tiến độ mảnh, nhãn tiến độ và tốc độ.
export const AudioPlayerCapsule: React.FC<AudioPlayerCapsuleProps> = ({
  status,
  reliability,
  voices,
  selectedVoiceURI,
  hasVietnameseVoice,
  voicesLoading = false,
  rate,
  errorMessage,
  progressLabel,
  progress,
  totalLabel,
  title = 'Giọng đọc AI',
  className = '',
  onPlay,
  onPause,
  onResume,
  onRateCycle,
  onVoiceChange,
}) => {
  const isSpeaking = status === 'speaking';
  const isPaused = status === 'paused';
  const disabledControls = status === 'unsupported';
  const showVoiceWarning = !disabledControls && voices.length > 0 && !hasVietnameseVoice;
  const showBoundaryWarning = reliability === 'unreliable';
  const speechActive = isSpeaking || isPaused;
  const fill = status === 'ended' ? 1 : progress ?? 0;
  const rightLabel = speechActive ? progressLabel : totalLabel;

  return (
    <div className={`flex flex-col items-center gap-1.5 select-none font-label ${className}`}>
      <div
        className="flex w-full items-center gap-2.5 rounded-full px-2 py-2 transition-colors duration-200"
        style={{
          backgroundColor: 'var(--reader-card, #FFFFFF)',
          border: '1px solid var(--reader-hair, rgba(27, 28, 29, 0.08))',
          boxShadow: '0 20px 40px -15px rgba(27, 28, 29, 0.22)',
          color: 'var(--reader-fg, #1B1C1D)',
        }}
      >
        <button
          type="button"
          aria-label={isSpeaking ? 'Tạm dừng đọc' : isPaused ? 'Tiếp tục đọc' : 'Nghe đọc bài viết'}
          title={title}
          onClick={isSpeaking ? onPause : isPaused ? onResume : onPlay}
          disabled={disabledControls}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--reader-accent, #094CB2)',
            color: 'var(--reader-accent-fg, #FFFFFF)',
          }}
        >
          <span className="material-symbols-outlined text-[22px]">
            {isSpeaking ? 'pause' : 'play_arrow'}
          </span>
        </button>

        <span className="sr-only" aria-live="polite">
          {STATUS_LABEL[status]}
          {progressLabel ? ` · ${progressLabel}` : ''}
        </span>

        {isSpeaking && (
          <span
            className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full"
            style={{ backgroundColor: 'var(--reader-accent, #094CB2)' }}
            aria-hidden="true"
          />
        )}

        <label htmlFor="speech-voice" className="sr-only">
          Giọng đọc
        </label>
        <select
          id="speech-voice"
          value={selectedVoiceURI}
          onChange={(event) => onVoiceChange(event.target.value)}
          disabled={disabledControls || voices.length === 0}
          title="Chọn giọng đọc (đổi tốc độ hoặc giọng sẽ đọc lại từ vị trí hiện tại)"
          className="min-w-0 flex-1 truncate rounded-lg px-2 py-1.5 text-[11.5px] font-medium transition-colors sm:max-w-[168px] disabled:opacity-50 disabled:cursor-not-allowed"
          style={{
            backgroundColor: 'var(--reader-surface-bg, #F5F3F4)',
            border: '1px solid var(--reader-border, #C3C6D5)',
            color: 'var(--reader-fg, #1B1C1D)',
          }}
        >
          {voices.length === 0 ? (
            <option value="">
              {voicesLoading ? 'Đang tải giọng đọc...' : 'Không có giọng đọc'}
            </option>
          ) : (
            voices.map((voice) => (
              <option
                key={voice.voiceURI}
                value={voice.voiceURI}
                style={{
                  backgroundColor: 'var(--reader-panel-bg, #FFFFFF)',
                  color: 'var(--reader-fg, #1B1C1D)',
                }}
              >
                {voice.lang.toLowerCase().startsWith('vi')
                  ? `${voice.name} (${voice.lang})`
                  : voice.name}
              </option>
            ))
          )}
        </select>

        <div
          className="hidden h-[3px] min-w-[60px] flex-1 rounded-full sm:block"
          style={{ backgroundColor: 'var(--reader-border, #C3C6D5)' }}
          aria-hidden="true"
        >
          <div
            className="h-[3px] rounded-full transition-[width] duration-300"
            style={{
              width: `${Math.round(Math.min(1, Math.max(0, fill)) * 100)}%`,
              backgroundColor: 'var(--reader-accent, #094CB2)',
            }}
          />
        </div>

        {rightLabel && (
          <span
            className="hidden shrink-0 text-[12px] sm:block"
            style={{ color: 'var(--reader-secondary-text, #434653)' }}
          >
            {rightLabel}
          </span>
        )}

        <button
          type="button"
          onClick={onRateCycle}
          disabled={disabledControls}
          aria-label={`Đổi tốc độ đọc, hiện tại ${rate.toFixed(2)} lần`}
          title="Bấm để đổi tốc độ đọc (đọc lại từ vị trí hiện tại)"
          className="min-h-9 shrink-0 rounded-full px-2 text-[13px] font-bold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ color: 'var(--reader-fg, #1B1C1D)' }}
        >
          {rate}x
        </button>
      </div>

      {showVoiceWarning && (
        <span
          role="status"
          title="Không tìm thấy giọng tiếng Việt (vi-VN) — đang dùng giọng mặc định của trình duyệt."
          className="rounded-lg px-2 py-1 text-center font-label text-[11px] font-semibold"
          style={{
            backgroundColor: 'var(--reader-warning-bg, #F3EBC4)',
            color: 'var(--reader-warning-fg, #4A3F00)',
            border: '1px solid var(--reader-warning-border, #BFAB49)',
          }}
        >
          ! Thiếu giọng tiếng Việt (vi-VN)
        </span>
      )}

      {showBoundaryWarning && (
        <p
          role="status"
          className="rounded-lg px-2.5 py-1.5 text-center font-label text-[11.5px]"
          style={{
            backgroundColor: 'var(--reader-error-bg, #FFDAD6)',
            color: 'var(--reader-error-fg, #93000A)',
          }}
        >
          Trình duyệt không hỗ trợ tô sáng theo từng từ (word boundary) đáng tin cậy — chỉ phát giọng đọc, không tô sáng theo đoạn.
        </p>
      )}

      {status === 'unsupported' && (
        <p
          role="alert"
          className="rounded-lg px-2.5 py-1.5 text-center font-label text-[11.5px]"
          style={{
            backgroundColor: 'var(--reader-error-bg, #FFDAD6)',
            color: 'var(--reader-error-fg, #93000A)',
          }}
        >
          Trình duyệt không hỗ trợ đọc thành tiếng (Web Speech API). Không thể phát giọng đọc và tô sáng theo từ.
        </p>
      )}

      {status === 'error' && errorMessage && (
        <p
          role="alert"
          className="rounded-lg px-2.5 py-1.5 text-center font-label text-[11.5px]"
          style={{
            backgroundColor: 'var(--reader-error-bg, #FFDAD6)',
            color: 'var(--reader-error-fg, #93000A)',
          }}
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
};
