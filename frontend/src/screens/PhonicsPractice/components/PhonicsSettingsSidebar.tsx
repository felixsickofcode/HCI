import React, { useEffect, useId, useRef, useSyncExternalStore } from 'react';
import { GlideSelect, ThemeDock } from '../../../components/common';
import { ReaderSlider } from '../../../components/reading/ReaderSlider';
import { DEFAULTS, THEMES, useDisplaySettings } from '../../../context/DisplaySettingsProvider';
import { SPEC_FONT_LABELS, type GlyphFontStyle } from '../../../data/phonics/glyphData';
import { stopAllPhonicsAudio } from '../../../hooks/usePhonicsAudio';
import {
  clampPhonicsSpeed,
  PHONICS_SPEED_MAX,
  PHONICS_SPEED_MIN,
  PHONICS_SPEED_STEP,
} from '../../../lib/phonics-speed';
import { DEFAULT_PHONICS_VOICE, setPhonicsVoice } from '../../../lib/phonics-voice';
import { ReadingPanel } from '../../MinimalReadingView/components/ReadingPanel';
import { ToolRail, type ToolRailItem } from '../../MinimalReadingView/components/ToolRail';
import { PhonicsVoicePicker } from './PhonicsVoicePicker';

const MODAL_QUERY = '(max-width: 1023px)';
const NARROW_QUERY = '(max-width: 767px)';

function matchMediaNow(query: string): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false;
}

function subscribeMedia(query: string, listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const media = window.matchMedia(query);
  media.addEventListener('change', listener);
  return () => media.removeEventListener('change', listener);
}

const subscribeModal = (listener: () => void) => subscribeMedia(MODAL_QUERY, listener);
const subscribeNarrow = (listener: () => void) => subscribeMedia(NARROW_QUERY, listener);
const isModalViewport = () => matchMediaNow(MODAL_QUERY);
const isNarrowViewport = () => matchMediaNow(NARROW_QUERY);

const PHONICS_TOOLS: ToolRailItem[] = [
  { key: 'settings', label: 'Tuỳ chỉnh giao diện và âm thanh', icon: 'tune' },
];

export type StrokeFontOptionValue = 'script' | 'sans' | 'mono';

const STROKE_FONT_OPTIONS: Array<{ value: StrokeFontOptionValue; label: string }> = [
  { value: 'script', label: SPEC_FONT_LABELS.script },
  { value: 'sans', label: SPEC_FONT_LABELS.sans },
  { value: 'mono', label: SPEC_FONT_LABELS.mono },
];

function normalizeStrokeFontStyle(style: GlyphFontStyle): StrokeFontOptionValue {
  if (style === 'sans' || style === 'arial') return 'sans';
  if (style === 'mono' || style === 'verdana') return 'mono';
  return 'script';
}

export interface PhonicsSettingsSidebarProps {
  open: boolean;
  strokeFontStyle?: GlyphFontStyle;
  onChangeStrokeFontStyle?: (style: StrokeFontOptionValue) => void;
  onToggle: () => void;
  onClose: () => void;
}

/**
 * Sidebar tuỳ chỉnh bên phải của /phonics: dùng lại trực tiếp `ReadingPanel` và `ToolRail`
 * của `/reading`, gồm màu nền, kiểu nét vẽ, tốc độ (đồng bộ viết + đọc), âm lượng và giọng đọc.
 */
export const PhonicsSettingsSidebar: React.FC<PhonicsSettingsSidebarProps> = ({
  open,
  strokeFontStyle,
  onChangeStrokeFontStyle,
  onToggle,
  onClose,
}) => {
  const { settings, update } = useDisplaySettings();
  const theme = THEMES[settings.theme];
  const strokeFontId = useId();
  const normalizedStrokeFont = strokeFontStyle ? normalizeStrokeFontStyle(strokeFontStyle) : undefined;
  const modal = useSyncExternalStore(subscribeModal, isModalViewport, () => false);
  const narrow = useSyncExternalStore(subscribeNarrow, isNarrowViewport, () => false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const railRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const wasOpenRef = useRef(open);

  const speed = clampPhonicsSpeed(settings.speech.rate);
  const volumePercent = Math.round(settings.speech.volume * 100);

  // Đóng bằng Esc khi mở dạng ngăn kéo (modal) và trả focus về nút mở.
  useEffect(() => {
    if (!open || !modal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, modal, onClose]);

  useEffect(() => {
    if (modal && open && !wasOpenRef.current) {
      closeRef.current?.focus();
    } else if (modal && !open && wasOpenRef.current) {
      railRefs.current.settings?.focus();
    }
    wasOpenRef.current = open;
  }, [modal, open]);

  const handleReset = () => {
    stopAllPhonicsAudio();
    update({
      theme: DEFAULTS.theme,
      speech: {
        rate: DEFAULTS.speech.rate,
        volume: DEFAULTS.speech.volume,
      },
    });
    setPhonicsVoice(DEFAULT_PHONICS_VOICE);
    onChangeStrokeFontStyle?.('script');
  };

  return (
    <>
      {modal && open && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-black/30"
          onClick={onClose}
        />
      )}

      <ReadingPanel
        id="phonics-settings-panel"
        title="Tuỳ chỉnh"
        theme={theme}
        modal={modal}
        open={open}
        onClose={onClose}
        closeRef={closeRef}
        footer={
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[44px] w-full rounded-card font-label text-sm text-on-surface-variant transition-colors hover:bg-surface-container-low dark:hover:bg-white/[0.08] hover:text-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Đặt lại mặc định
          </button>
        }
      >
        <section aria-label="Màu nền" className="flex flex-col gap-2.5">
          <p className="font-label text-sm text-on-surface-variant">Màu nền</p>
          <div className="-mx-2">
            <ThemeDock value={settings.theme} onChange={(nextTheme) => update({ theme: nextTheme })} />
          </div>
        </section>

        {normalizedStrokeFont && onChangeStrokeFontStyle && (
          <section aria-label="Kiểu nét vẽ" className="flex flex-col gap-2">
            <label htmlFor={strokeFontId} className="font-label text-sm text-on-surface-variant">
              Kiểu nét vẽ
            </label>
            <GlideSelect
              id={strokeFontId}
              value={normalizedStrokeFont}
              options={STROKE_FONT_OPTIONS}
              ariaLabel="Kiểu nét vẽ"
              className="w-full"
              onChange={(nextStyle) => onChangeStrokeFontStyle(nextStyle as StrokeFontOptionValue)}
            />
          </section>
        )}

        <section aria-label="Tốc độ">
          <ReaderSlider
            label="Tốc độ"
            value={speed}
            display={`${speed.toFixed(1)}x`}
            min={PHONICS_SPEED_MIN}
            max={PHONICS_SPEED_MAX}
            step={PHONICS_SPEED_STEP}
            ariaLabel="Tốc độ viết và đọc"
            ariaValueText={`${speed.toFixed(1)} lần`}
            onChange={(nextSpeed) => update({ speech: { rate: clampPhonicsSpeed(nextSpeed) } })}
          />
        </section>

        <section aria-label="Âm lượng">
          <ReaderSlider
            label="Âm lượng"
            value={volumePercent}
            display={volumePercent === 0 ? 'Tắt tiếng' : `${volumePercent}%`}
            min={0}
            max={100}
            step={5}
            ariaLabel="Âm lượng"
            ariaValueText={volumePercent === 0 ? 'Tắt tiếng' : `${volumePercent} phần trăm`}
            onChange={(value) => update({ speech: { volume: value / 100 } })}
          />
        </section>

        <section aria-label="Giọng đọc">
          <PhonicsVoicePicker layout="stacked" />
        </section>
      </ReadingPanel>

      {!narrow && (
        <div className="flex h-full shrink-0" inert={modal}>
          <ToolRail
            tools={PHONICS_TOOLS}
            activeKey={open ? 'settings' : null}
            onPick={() => onToggle()}
            buttonRefs={railRefs}
            ariaLabel="Công cụ tuỳ chỉnh"
          />
        </div>
      )}
    </>
  );
};
