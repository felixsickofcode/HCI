export type SoundType = 'consonant' | 'vowel';

// Màu loại âm: cố định ý nghĩa (phụ âm xanh, nguyên âm cam) ở mọi theme, nhưng có bộ sáng và bộ tối.
// Giá trị nằm ở biến CSS --sound-* trong src/index.css (bộ tối dưới lớp `dark`).
export const SOUND_COLORS: Record<SoundType, { text: string; bg: string; border: string; glow: string }> = {
  consonant: {
    text: 'rgb(var(--sound-consonant))',
    bg: 'var(--sound-consonant-bg)',
    border: 'rgb(var(--sound-consonant))',
    glow: 'rgb(var(--sound-consonant) / 0.25)',
  },
  vowel: {
    text: 'rgb(var(--sound-vowel))',
    bg: 'var(--sound-vowel-bg)',
    border: 'rgb(var(--sound-vowel))',
    glow: 'rgb(var(--sound-vowel) / 0.25)',
  },
};

// Chữ bài học phonics (âm, tiếng ví dụ, ô ghép) cố định Lexend: đủ dấu tiếng Việt, hình chữ ổn định.
// Lexend 400 và 700 nạp trong main.tsx.
export const LESSON_FONT_CLASS = "font-['Lexend',sans-serif]";

// Màu nét viết người học chọn trong bảng Tuỳ chỉnh nét (5 sắc xanh). Phần tử đầu là mặc định.
export const STROKE_COLORS = [
  { id: 'sapphire', hex: '#094cb2', label: 'Sapphire đậm' },
  { id: 'azure', hex: '#0284c7', label: 'Xanh da trời' },
  { id: 'deep_ocean', hex: '#0f2e5c', label: 'Xanh biển sâu' },
  { id: 'soft_blue', hex: '#3b82f6', label: 'Xanh lam tươi' },
  { id: 'teal', hex: '#0d9488', label: 'Xanh ngọc bích' },
] as const;

export const DEFAULT_STROKE_COLOR: string = STROKE_COLORS[0].hex;

export interface StrokePath {
  order: number;
  d: string;
  label?: string;
  arrow?: { x: number; y: number; angle: number };
  startPoint?: { x: number; y: number };
}

export interface StrokeData {
  viewBox: string;
  verified: boolean;
  paths: StrokePath[];
}

export interface SoundData {
  symbol: string;
  upper: string;
  type: SoundType;
  readAs: string;
  audio: {
    normal: string;
    slow: string;
  };
  tip: string;
  strokes: StrokeData;
}

export interface KeywordData {
  word: string;
  image: string;
  audio: string;
  leadSymbol?: string;
}

export interface ListenAndChooseItem {
  target: string;
  options: string[];
}

export interface BlendingPart {
  symbol: string;
  type: SoundType;
  audio: string;
}

export interface BlendingItem {
  word: string;
  parts: BlendingPart[];
  audio: string;
}

export interface PhonicsLesson {
  id: string;
  title: string;
  sound: SoundData;
  keyword: KeywordData;
  listenAndChoose: ListenAndChooseItem[];
  blending: BlendingItem[];
}

export interface Bai01Lesson {
  id: string;
  number: number;
  title: string;
  estimatedMinutes: number;
  source: {
    book: string;
    lessons: number[];
  };
  step1: {
    minutes: number;
    sounds: Array<{
      symbol: string;
      type: SoundType;
      readAs: string;
      audio: { normal: string; slow: string };
      mouth: { image: string; note: string };
    }>;
    tones: Array<{
      name: string;
      example: string;
      audio: string;
    }>;
  };
  step2: {
    minutes: number;
    examples: Array<{
      parts?: string[];
      base?: string;
      tone?: string;
      result: string;
      audio: string;
    }>;
  };
  step3: {
    minutes: number;
    items: Array<{
      word: string;
      audio: string;
      consonant: string;
      vowel: string;
      tone: string | null;
      chips: string[];
    }>;
  };
  step4: {
    minutes: number;
    items: Array<{
      heard: string;
      tone: string | null;
      audio: string;
      options: string[];
      answer: string;
    }>;
  };
}

export interface SyllabusLesson {
  id: string;
  title: string;
  progress?: number;
  status?: 'completed' | 'in_progress' | 'not_started';
  badge?: string;
  category?: string;
}

export interface MultisensoryOption {
  id: string;
  key: string;
  text: string;
  isCorrect?: boolean;
}

export interface VisualLetterDetail {
  title: string;
  symbol: string;
  badgeText: string;
  badgeIcon: string;
  badgePosition: 'left' | 'right';
  badgeColorClass: string;
  description: string;
  audioText: string;
}

export interface MultisensoryExercise {
  id: string;
  subject: string;
  stepIndicator: string;
  title: string;
  description: string;
  progressPercent: number;
  letters: [VisualLetterDetail, VisualLetterDetail];
  audioPrompt: {
    title: string;
    subtitle: string;
    normalAudio?: string;
    slowAudio?: string;
  };
  options: MultisensoryOption[];
  correctOptionId: string;
}

export interface DailyGoalStatus {
  timeSpentMinutes: number;
  timeTargetMinutes: number;
  streakDays: number;
  percentAchieved: number;
}

