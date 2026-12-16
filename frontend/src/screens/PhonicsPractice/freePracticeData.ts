export type PracticeMode = 'all' | 'listen_pick' | 'blend_word' | 'pick_tone';
export type QuestionKind = 'listen_pick' | 'blend_word' | 'pick_tone';
export type PracticeToneValue = 'ngang' | 'huyền' | 'sắc' | 'hỏi' | 'nặng';

export interface PracticeWord {
  id: string;
  word: string;
  parts: [string, string];
  baseWithoutTone: string;
  tone: PracticeToneValue;
  options: string[];
  chips: string[];
}

export const PRACTICE_WORDS: PracticeWord[] = [
  { id: 'ca-sac', word: 'cá', parts: ['c', 'a'], baseWithoutTone: 'ca', tone: 'sắc', options: ['cà', 'cá', 'cả'], chips: ['c', 'a', 'o', 'ô'] },
  { id: 'co-hoi', word: 'cỏ', parts: ['c', 'o'], baseWithoutTone: 'co', tone: 'hỏi', options: ['co', 'cỏ', 'cọ'], chips: ['o', 'c', 'a', 'đ'] },
  { id: 'co-huyen', word: 'cò', parts: ['c', 'o'], baseWithoutTone: 'co', tone: 'huyền', options: ['cò', 'có', 'cô'], chips: ['c', 'o', 'ơ', 'l'] },
  { id: 'co-mu-hoi', word: 'cổ', parts: ['c', 'ô'], baseWithoutTone: 'cô', tone: 'hỏi', options: ['cô', 'cổ', 'cộ'], chips: ['ô', 'c', 'o', 'a'] },
  { id: 'de-ngang', word: 'dê', parts: ['d', 'ê'], baseWithoutTone: 'dê', tone: 'ngang', options: ['dê', 'đê', 'le'], chips: ['d', 'ê', 'đ', 'e'] },
  { id: 'do-hoi', word: 'đỏ', parts: ['đ', 'o'], baseWithoutTone: 'đo', tone: 'hỏi', options: ['đò', 'đỏ', 'đó'], chips: ['đ', 'o', 'd', 'ơ'] },
  { id: 'la-sac', word: 'lá', parts: ['l', 'a'], baseWithoutTone: 'la', tone: 'sắc', options: ['là', 'lá', 'lạ'], chips: ['l', 'a', 'e', 'ê'] },
  { id: 'co-huyen-o', word: 'cờ', parts: ['c', 'ơ'], baseWithoutTone: 'cơ', tone: 'huyền', options: ['cơ', 'cờ', 'cớ'], chips: ['c', 'ơ', 'o', 'l'] },
  { id: 'le-nang', word: 'lệ', parts: ['l', 'ê'], baseWithoutTone: 'lê', tone: 'nặng', options: ['lê', 'lề', 'lệ'], chips: ['l', 'ê', 'e', 'đ'] },
  { id: 'ba-huyen', word: 'bà', parts: ['b', 'a'], baseWithoutTone: 'ba', tone: 'huyền', options: ['ba', 'bà', 'bá'], chips: ['b', 'a', 'i', 'h'] },
  { id: 'ga-huyen', word: 'gà', parts: ['g', 'a'], baseWithoutTone: 'ga', tone: 'huyền', options: ['ga', 'gà', 'gả'], chips: ['g', 'a', 'b', 'o'] },
  { id: 'ho-hoi', word: 'hổ', parts: ['h', 'ô'], baseWithoutTone: 'hô', tone: 'hỏi', options: ['hồ', 'hổ', 'hộ'], chips: ['h', 'ô', 'g', 'i'] },
  { id: 'bia-ngang', word: 'bia', parts: ['b', 'ia'], baseWithoutTone: 'bia', tone: 'ngang', options: ['bi', 'bia', 'bìa'], chips: ['b', 'ia', 'i', 'a'] },
  { id: 'me-nang', word: 'mẹ', parts: ['m', 'e'], baseWithoutTone: 'me', tone: 'nặng', options: ['me', 'mè', 'mẹ'], chips: ['m', 'e', 'ê', 'b'] },
  { id: 'bo-sac', word: 'bố', parts: ['b', 'ô'], baseWithoutTone: 'bô', tone: 'sắc', options: ['bồ', 'bố', 'bộ'], chips: ['b', 'ô', 'o', 'm'] },
  { id: 'nha-huyen', word: 'nhà', parts: ['nh', 'a'], baseWithoutTone: 'nha', tone: 'huyền', options: ['nha', 'nhà', 'nhả'], chips: ['nh', 'a', 'n', 'h'] },
  { id: 'hoa-ngang', word: 'hoa', parts: ['h', 'oa'], baseWithoutTone: 'hoa', tone: 'ngang', options: ['hoa', 'hòa', 'họa'], chips: ['h', 'oa', 'o', 'a'] },
  { id: 'mua-ngang', word: 'mưa', parts: ['m', 'ưa'], baseWithoutTone: 'mưa', tone: 'ngang', options: ['mưa', 'mửa', 'mựa'], chips: ['m', 'ưa', 'u', 'a'] },
];

export const PRACTICE_TONE_OPTIONS: Array<{ value: PracticeToneValue; label: string }> = [
  { value: 'ngang', label: 'Không dấu' },
  { value: 'huyền', label: 'Huyền' },
  { value: 'sắc', label: 'Sắc' },
  { value: 'hỏi', label: 'Hỏi' },
  { value: 'nặng', label: 'Nặng' },
];

export const PRACTICE_MODE_LABELS: Record<PracticeMode, string> = {
  all: 'Tất cả dạng bài',
  listen_pick: 'Nghe chọn từ',
  blend_word: 'Ghép âm',
  pick_tone: 'Chọn dấu thanh',
};
