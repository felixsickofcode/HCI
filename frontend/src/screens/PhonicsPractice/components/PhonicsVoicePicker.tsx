import React, { useEffect, useId, useState } from 'react';
import { GlideSelect } from '../../../components/common';
import { stopAllPhonicsAudio } from '../../../hooks/usePhonicsAudio';
import {
  getPhonicsVoice,
  PHONICS_VOICE_CHANGE_EVENT,
  PHONICS_VOICES,
  setPhonicsVoice,
} from '../../../lib/phonics-voice';

export interface PhonicsVoicePickerProps {
  layout?: 'inline' | 'stacked';
}

const VOICE_OPTIONS = PHONICS_VOICES.map((option) => ({
  value: option.id,
  label: option.label,
}));

/**
 * Chọn giọng đọc mẫu cho Phonics (Bắc/Nam, nam/nữ) với GlideSelect. Lưu trong máy, áp dụng cho mọi bài.
 */
export const PhonicsVoicePicker: React.FC<PhonicsVoicePickerProps> = ({ layout = 'inline' }) => {
  const id = useId();
  const [voice, setVoice] = useState(getPhonicsVoice);

  useEffect(() => {
    const sync = () => setVoice(getPhonicsVoice());
    window.addEventListener(PHONICS_VOICE_CHANGE_EVENT, sync);
    return () => window.removeEventListener(PHONICS_VOICE_CHANGE_EVENT, sync);
  }, []);

  const stacked = layout === 'stacked';

  return (
    <div className={stacked ? 'flex flex-col gap-2' : 'flex items-center gap-2'}>
      <label
        htmlFor={id}
        className={
          stacked
            ? 'font-label text-sm text-on-surface-variant'
            : 'whitespace-nowrap font-label text-sm text-on-surface-variant'
        }
      >
        Giọng đọc
      </label>
      <GlideSelect
        id={id}
        value={voice}
        options={VOICE_OPTIONS}
        ariaLabel="Giọng đọc"
        className={stacked ? 'w-full' : 'w-40'}
        onChange={(nextVoice) => {
          stopAllPhonicsAudio();
          setPhonicsVoice(nextVoice);
          setVoice(nextVoice);
        }}
      />
    </div>
  );
};
