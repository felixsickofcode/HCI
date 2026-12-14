import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Button, GlideSelect } from '../common';
import { DEFAULTS, useDisplaySettings } from '../../context/DisplaySettingsProvider';
import {
  getSpeechVoices, hasVietnameseVoice, isSpeechSupported, pickPreferredVoice, SPEECH_SPEEDS, SpeechController,
} from '../../lib/speech';
import { ReaderSlider } from '../reading/ReaderSlider';
import { SettingsGroup, SettingsHeading, SettingsRow } from './SettingsSection';

const SAMPLE = 'Xin chào, đây là giọng đọc bạn đã chọn.';

/**
 * Âm thanh của cả app, lưu theo tài khoản:
 * - Âm lượng chung cho giọng đọc (trang đọc, popup giải nghĩa, Từ khó) và âm mẫu bài phonics.
 * - Giọng và tốc độ đọc mặc định; nút tốc độ trên thanh phát âm của trang đọc ghi vào cùng cài đặt này.
 */
export const SoundTab: React.FC = () => {
  const { settings, update } = useDisplaySettings();
  const supported = isSpeechSupported();
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() => getSpeechVoices());
  const [playing, setPlaying] = useState(false);
  const controllerRef = useRef<SpeechController | null>(null);

  useEffect(() => {
    if (!supported) return;
    const controller = new SpeechController();
    controllerRef.current = controller;
    controller.attachCallbacks({
      onVoicesChange: setVoices,
      onStatusChange: (status) => setPlaying(status === 'speaking'),
    });
    return () => {
      controller.detachCallbacks();
      controller.destroy();
      controllerRef.current = null;
    };
  }, [supported]);

  const { voiceUri, rate, volume } = settings.speech;
  const percent = Math.round(volume * 100);
  const savedVoice = voices.find((voice) => voice.voiceURI === voiceUri);
  const activeVoice = savedVoice ?? pickPreferredVoice(voices);
  const voiceOptions = useMemo(
    () => [
      {
        value: '',
        label: `Tự chọn${activeVoice && !savedVoice ? ` (${activeVoice.name})` : ''}`,
      },
      ...voices.map((voice) => ({
        value: voice.voiceURI,
        label: `${voice.name} · ${voice.lang}`,
      })),
    ],
    [activeVoice, savedVoice, voices],
  );

  const preview = () => {
    const controller = controllerRef.current;
    if (!controller) return;
    if (playing) {
      controller.stop();
      return;
    }
    controller.speak({ segments: [{ id: 'settings-preview', text: SAMPLE, kind: 'paragraph' }], rate, voice: activeVoice });
  };

  const volumeGroup = (
    <SettingsGroup title="Âm lượng">
      <div className="py-4">
        <ReaderSlider
          label="Âm lượng của app"
          value={percent}
          display={percent === 0 ? 'Tắt tiếng' : `${percent}%`}
          min={0}
          max={100}
          step={5}
          ariaLabel="Âm lượng"
          ariaValueText={percent === 0 ? 'Tắt tiếng' : `${percent} phần trăm`}
          onChange={(value) => update({ speech: { volume: value / 100 } })}
        />
        <p className="mt-2 text-sm text-on-surface-variant">
          Dùng cho giọng đọc và âm mẫu trong bài Học đa giác quan, không đổi âm lượng của máy.
        </p>
      </div>
    </SettingsGroup>
  );

  if (!supported) {
    return (
      <>
        <SettingsHeading title="Âm thanh" />
        {volumeGroup}
        <p role="status" className="mt-6 text-base text-on-surface-variant">
          Trình duyệt này chưa hỗ trợ giọng đọc. Bạn thử Chrome hoặc Edge bản mới.
        </p>
      </>
    );
  }

  return (
    <>
      <SettingsHeading title="Âm thanh" />

      {volumeGroup}

      <SettingsGroup title="Giọng đọc">
        <SettingsRow
          label="Giọng"
          description={
            voices.length > 0 && !hasVietnameseVoice(voices)
              ? 'Máy này chưa có giọng tiếng Việt; chữ có thể đọc sai dấu.'
              : 'Danh sách giọng lấy từ trình duyệt của máy này.'
          }
          htmlFor="settings-voice"
        >
          <GlideSelect
            id="settings-voice"
            value={savedVoice ? voiceUri : ''}
            options={voiceOptions}
            ariaLabel="Giọng đọc"
            onChange={(nextVoiceUri) => update({ speech: { voiceUri: nextVoiceUri } })}
            className="w-full max-w-xs sm:w-72"
          />
        </SettingsRow>

        <SettingsRow label="Tốc độ" description="Có thể đổi nhanh bằng nút tốc độ trên thanh phát âm.">
          <div role="group" aria-label="Tốc độ đọc" className="flex flex-wrap gap-2">
            {SPEECH_SPEEDS.map((speed) => {
              const active = rate === speed;
              return (
                <button
                  key={speed}
                  type="button"
                  aria-pressed={active}
                  onClick={() => update({ speech: { rate: speed } })}
                  className={`min-h-[44px] min-w-[56px] whitespace-nowrap rounded-full px-3 font-label text-sm font-emphasis tabular-nums transition-colors active:scale-press motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                    active
                      ? 'bg-on-surface text-surface'
                      : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
                  }`}
                >
                  {speed.toFixed(1)}×
                </button>
              );
            })}
          </div>
        </SettingsRow>

        <SettingsRow label="Nghe thử" description={`“${SAMPLE}”`}>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" icon={playing ? 'stop' : 'volume_up'} iconPosition="left" onClick={preview}>
              {playing ? 'Dừng' : 'Nghe thử'}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={
                voiceUri === DEFAULTS.speech.voiceUri && rate === DEFAULTS.speech.rate && volume === DEFAULTS.speech.volume
              }
              onClick={() => update({ speech: DEFAULTS.speech })}
            >
              Đặt lại
            </Button>
          </div>
        </SettingsRow>
      </SettingsGroup>
    </>
  );
};
