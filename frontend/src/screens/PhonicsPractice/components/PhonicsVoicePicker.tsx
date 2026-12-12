import React, { useEffect, useId, useState } from 'react';
import { Select } from '../../../components/common';
import { stopAllPhonicsAudio } from '../../../hooks/usePhonicsAudio';
import {
  getPhonicsVoice,
  PHONICS_VOICE_CHANGE_EVENT,
  PHONICS_VOICES,
  setPhonicsVoice,
} from '../../../lib/phonics-voice';

/**
 * Chọn giọng đọc mẫu cho Phonics (Bắc/Nam, nam/nữ). Lưu trong máy, áp dụng cho mọi bài.
 */
export const PhonicsVoicePicker: React.FC = () => {
  const id = useId();
  const [voice, setVoice] = useState(getPhonicsVoice);

  useEffect(() => {
    const sync = () => setVoice(getPhonicsVoice());
    window.addEventListener(PHONICS_VOICE_CHANGE_EVENT, sync);
    return () => window.removeEventListener(PHONICS_VOICE_CHANGE_EVENT, sync);
  }, []);

  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="whitespace-nowrap font-label text-sm text-on-surface-variant">
        Giọng đọc
      </label>
      <Select
        id={id}
        value={voice}
        className="w-auto py-2"
        onChange={(event) => {
          stopAllPhonicsAudio();
          setPhonicsVoice(event.target.value);
          setVoice(event.target.value);
        }}
      >
        {PHONICS_VOICES.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </Select>
    </div>
  );
};
