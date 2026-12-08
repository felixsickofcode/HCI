export interface PhonicsToneOption {
  name: 'huyền' | 'sắc' | 'hỏi' | 'ngã' | 'nặng';
  label: string;
  mark: string;
}

/**
 * Ký hiệu dấu thanh dùng chung cho cả Học đa giác quan và Luyện tập tự do (không dùng vòng tròn chấm ◌).
 */
export const TONE_MARK_BY_NAME: Record<string, string> = {
  ngang: '—',
  huyền: 'ˋ',
  sắc: 'ˊ',
  hỏi: '?',
  ngã: '~',
  nặng: '•',
};

export const PHONICS_TONE_OPTIONS: PhonicsToneOption[] = [
  { name: 'huyền', label: 'huyền', mark: TONE_MARK_BY_NAME.huyền },
  { name: 'sắc', label: 'sắc', mark: TONE_MARK_BY_NAME.sắc },
  { name: 'hỏi', label: 'hỏi', mark: TONE_MARK_BY_NAME.hỏi },
  { name: 'ngã', label: 'ngã', mark: TONE_MARK_BY_NAME.ngã },
  { name: 'nặng', label: 'nặng', mark: TONE_MARK_BY_NAME.nặng },
];
