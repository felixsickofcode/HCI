export type ToneName = 'huyền' | 'sắc' | 'hỏi' | 'ngã' | 'nặng';

export type SpellingRole = 'onset' | 'rime' | 'base' | 'tone' | 'result';

export interface SpellingSegment {
  text: string;
  display: string;
  role: SpellingRole;
}

export interface SpellingResult {
  segments: SpellingSegment[];
  phrase: string;
}

/**
 * Tên đọc các âm đầu tiếng Việt theo cách đánh vần lớp 1 (Cánh Diều).
 */
export const ONSET_NAMES: Record<string, string> = {
  b: 'bờ',
  c: 'cờ',
  ch: 'chờ',
  d: 'dờ',
  đ: 'đờ',
  g: 'gờ',
  gh: 'gờ',
  gi: 'di',
  h: 'hờ',
  k: 'ca',
  kh: 'khờ',
  l: 'lờ',
  m: 'mờ',
  n: 'nờ',
  ng: 'ngờ',
  ngh: 'ngờ',
  nh: 'nhờ',
  p: 'pờ',
  ph: 'phờ',
  qu: 'quờ',
  r: 'rờ',
  s: 'sờ',
  t: 'tờ',
  th: 'thờ',
  tr: 'trờ',
  v: 'vờ',
  x: 'xờ',
};

/**
 * Ghi đè cách viết gửi tới TTS khi cần chỉnh phát âm từng đoạn mà không đổi chữ hiển thị.
 */
export const PRONUNCIATION_OVERRIDES: Record<string, string> = {};

const TONE_MARKS: Record<string, ToneName> = {
  '\u0300': 'huyền',
  '\u0301': 'sắc',
  '\u0309': 'hỏi',
  '\u0303': 'ngã',
  '\u0323': 'nặng',
};

function applyOverride(text: string): string {
  return PRONUNCIATION_OVERRIDES[text] ?? text;
}

/**
 * Tách thanh điệu khỏi một tiếng tiếng Việt: bỏ đúng 5 dấu thanh (U+0300, U+0301,
 * U+0309, U+0303, U+0323), giữ nguyên dấu mũ/móc (â, ă, ê, ô, ơ, ư, đ).
 */
export function splitTone(result: string): { base: string; tone: ToneName | null } {
  let tone: ToneName | null = null;
  let stripped = '';
  for (const ch of result.normalize('NFD')) {
    const matched = TONE_MARKS[ch];
    if (matched) {
      tone = matched;
    } else {
      stripped += ch;
    }
  }
  return {
    base: stripped.normalize('NFC'),
    tone,
  };
}

/**
 * Tạo chuỗi đánh vần theo mẫu: âm đầu – vần – (tiếng không dấu – tên thanh –) tiếng có dấu.
 * Ném lỗi nếu âm đầu không nằm trong ONSET_NAMES hoặc không khớp tiếng kết quả.
 */
export function buildSpelling(onset: string, result: string): SpellingResult {
  const normalizedOnset = onset.trim().normalize('NFC');
  const normalizedResult = result.trim().normalize('NFC');
  const onsetName = ONSET_NAMES[normalizedOnset];
  if (!onsetName) {
    throw new Error(`Không tìm thấy âm đầu hợp lệ trong ONSET_NAMES: "${onset}"`);
  }

  const { base, tone } = splitTone(normalizedResult);
  if (!base.startsWith(normalizedOnset)) {
    throw new Error(`Tiếng "${result}" không bắt đầu bằng âm đầu "${onset}"`);
  }

  let rime = base.slice(normalizedOnset.length);
  if (!rime && normalizedOnset === 'gi') {
    rime = 'i';
  }
  if (!rime) {
    throw new Error(`Không tách được vần từ tiếng "${result}" với âm đầu "${onset}"`);
  }

  const segments: SpellingSegment[] = [
    { role: 'onset', display: normalizedOnset, text: applyOverride(onsetName) },
    { role: 'rime', display: rime, text: applyOverride(rime) },
  ];

  if (tone) {
    segments.push(
      { role: 'base', display: base, text: applyOverride(base) },
      { role: 'tone', display: tone, text: applyOverride(tone) },
      { role: 'result', display: normalizedResult, text: applyOverride(normalizedResult) },
    );
  } else {
    segments.push({ role: 'result', display: normalizedResult, text: applyOverride(normalizedResult) });
  }

  return {
    segments,
    phrase: `${segments.map((segment) => segment.text).join(', ')}.`,
  };
}

/**
 * Tạo chuỗi đánh vần cho nhánh ghép thanh vào tiếng không dấu (ví dụ: "ca, huyền, cà.").
 */
export function buildToneSpelling(base: string, tone: string, result: string): SpellingResult {
  const normalizedBase = base.trim().normalize('NFC');
  const normalizedTone = tone.trim().normalize('NFC');
  const normalizedResult = result.trim().normalize('NFC');

  const segments: SpellingSegment[] = [
    { role: 'base', display: normalizedBase, text: applyOverride(normalizedBase) },
    { role: 'tone', display: normalizedTone, text: applyOverride(normalizedTone) },
    { role: 'result', display: normalizedResult, text: applyOverride(normalizedResult) },
  ];

  return {
    segments,
    phrase: `${segments.map((segment) => segment.text).join(', ')}.`,
  };
}

/**
 * Tính mốc bắt đầu tương đối [0..1) của từng đoạn đọc theo độ dài văn bản và nhịp nghỉ dấu phẩy.
 */
export function computeSegmentOffsets(segments: SpellingSegment[]): {
  ratios: number[];
  weights: number[];
  totalWeight: number;
} {
  const weights = segments.map((segment) => Math.max(2, Array.from(segment.text).length) + 3);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const ratios: number[] = [];
  let acc = 0;
  for (const weight of weights) {
    ratios.push(acc / totalWeight);
    acc += weight;
  }
  return { ratios, weights, totalWeight };
}
