export const ACHIEVEMENT_TOAST_ENABLED_KEY = 'lexiease:achievement:toast-enabled';

export function isAchievementNotificationsEnabled(): boolean {
  try {
    return window.localStorage.getItem(ACHIEVEMENT_TOAST_ENABLED_KEY) !== 'false';
  } catch {
    return true;
  }
}

export interface RankTier {
  minLevel: number;
  maxLevel: number;
  title: string;
  icon: string;
}

export const RANK_TIERS: RankTier[] = [
  { minLevel: 0, maxLevel: 1, title: 'Người mới bắt đầu', icon: 'eco' },
  { minLevel: 2, maxLevel: 3, title: 'Mầm non đọc chữ', icon: 'potted_plant' },
  { minLevel: 4, maxLevel: 5, title: 'Người bạn của chữ', icon: 'menu_book' },
  { minLevel: 6, maxLevel: 8, title: 'Độc giả chăm chỉ', icon: 'auto_stories' },
  { minLevel: 9, maxLevel: 11, title: 'Người khám phá ngôn từ', icon: 'explore' },
  { minLevel: 12, maxLevel: 14, title: 'Chiến binh đọc hiểu', icon: 'shield' },
  { minLevel: 15, maxLevel: 17, title: 'Học giả kiên trì', icon: 'school' },
  { minLevel: 18, maxLevel: 19, title: 'Bậc thầy ngôn ngữ', icon: 'psychology' },
  { minLevel: 20, maxLevel: 20, title: 'Huyền thoại LexiEase', icon: 'workspace_premium' },
];

export interface BadgeInfo {
  title: string;
  description: string;
  icon: string;
  difficulty: 1 | 2 | 3;
  accentClass: string;
  xpReward?: number;
}

const TONE_PRIMARY = 'bg-primary-fixed text-on-primary-fixed border-primary/35';
const TONE_TERTIARY = 'bg-tertiary-fixed text-on-tertiary-fixed border-tertiary/35';
const TONE_SUCCESS = 'bg-success-container text-on-success-container border-success/35';
const TONE_ERROR = 'bg-error-container text-on-error-container border-error/35';

export const BADGE_INFO: Record<string, BadgeInfo> = {
  pdf_upload_1: { title: 'Tài liệu đầu tiên', description: 'Tải lên PDF đầu tiên', icon: 'upload_file', difficulty: 1, accentClass: TONE_PRIMARY, xpReward: 25 },
  three_lessons: { title: 'Khởi đầu vững vàng', description: 'Hoàn thành 3 bài học', icon: 'school', difficulty: 1, accentClass: TONE_SUCCESS, xpReward: 50 },
  five_lessons: { title: 'Chăm chỉ mỗi ngày', description: 'Hoàn thành 5 bài học', icon: 'auto_awesome', difficulty: 2, accentClass: TONE_TERTIARY, xpReward: 100 },
  ten_lessons: { title: 'Hành trình 10 bài', description: 'Hoàn thành 10 bài học', icon: 'workspace_premium', difficulty: 3, accentClass: TONE_PRIMARY, xpReward: 200 },
  three_day_streak: { title: 'Ba ngày liên tiếp', description: 'Đăng nhập 3 ngày liên tiếp', icon: 'local_fire_department', difficulty: 1, accentClass: TONE_TERTIARY },
  seven_day_streak: { title: 'Một tuần bền bỉ', description: 'Đăng nhập 7 ngày liên tiếp', icon: 'whatshot', difficulty: 2, accentClass: TONE_ERROR },
  streak_14: { title: 'Hai tuần kiên trì', description: 'Đăng nhập 14 ngày liên tiếp', icon: 'military_tech', difficulty: 3, accentClass: TONE_TERTIARY, xpReward: 200 },
  first_lesson: { title: 'Bước đầu tiên', description: 'Hoàn thành bài học đầu tiên', icon: 'flag', difficulty: 1, accentClass: TONE_PRIMARY, xpReward: 25 },
  pdf_upload_5: { title: 'Người khám phá', description: 'Tải lên 5 tài liệu PDF', icon: 'travel_explore', difficulty: 1, accentClass: TONE_SUCCESS, xpReward: 50 },
  pdf_upload_20: { title: 'Độc giả bền bỉ', description: 'Tải lên 20 tài liệu PDF', icon: 'auto_stories', difficulty: 2, accentClass: TONE_PRIMARY, xpReward: 100 },
  pdf_upload_100: { title: 'Nhà sưu tầm tri thức', description: 'Tải lên 100 tài liệu PDF', icon: 'library_books', difficulty: 3, accentClass: TONE_TERTIARY, xpReward: 250 },
  pdf_upload_500: { title: 'Bậc thầy khám phá', description: 'Tải lên 500 tài liệu PDF', icon: 'workspace_premium', difficulty: 3, accentClass: TONE_TERTIARY, xpReward: 500 },
  study_30m: { title: '30 phút bền bỉ', description: 'Học đa giác quan đủ 30 phút', icon: 'timer', difficulty: 1, accentClass: TONE_SUCCESS, xpReward: 75 },
  study_60m: { title: 'Một giờ tập trung', description: 'Học đa giác quan đủ 60 phút', icon: 'hourglass_top', difficulty: 2, accentClass: TONE_PRIMARY, xpReward: 150 },
  vocab_5: { title: 'Người sưu tầm từ', description: 'Lưu 5 từ khó vào sổ tay', icon: 'bookmark_added', difficulty: 1, accentClass: TONE_TERTIARY, xpReward: 50 },
  vocab_20: { title: 'Từ điển sống', description: 'Lưu 20 từ khó vào sổ tay', icon: 'menu_book', difficulty: 2, accentClass: TONE_PRIMARY, xpReward: 100 },
  correct_25: { title: 'Tai thính mắt tinh', description: 'Trả lời đúng 25 câu luyện âm', icon: 'verified', difficulty: 2, accentClass: TONE_SUCCESS, xpReward: 100 },
  theme_custom: { title: 'Khoác áo mới', description: 'Đổi theme hiển thị lần đầu', icon: 'palette', difficulty: 1, accentClass: TONE_PRIMARY, xpReward: 25 },
  font_custom: { title: 'Chữ viết vừa mắt', description: 'Đổi phông chữ hỗ trợ đọc', icon: 'text_fields', difficulty: 1, accentClass: TONE_PRIMARY, xpReward: 25 },
  ruler_used: { title: 'Thước đọc tập trung', description: 'Bật thước đọc khi luyện đọc', icon: 'straighten', difficulty: 1, accentClass: TONE_TERTIARY, xpReward: 25 },
  tts_first: { title: 'Nghe đọc lần đầu', description: 'Sử dụng tính năng đọc to', icon: 'volume_up', difficulty: 1, accentClass: TONE_SUCCESS, xpReward: 25 },
  tts_10: { title: 'Người bạn đồng hành', description: 'Nghe đọc to 10 lần', icon: 'graphic_eq', difficulty: 2, accentClass: TONE_PRIMARY, xpReward: 75 },
  explain_first: { title: 'Hiểu sâu từng chữ', description: 'Tra nghĩa từ khó bằng AI', icon: 'psychology', difficulty: 1, accentClass: TONE_TERTIARY, xpReward: 25 },
  explain_15: { title: 'Nhà ngôn ngữ nhí', description: 'Tra nghĩa 15 từ khó', icon: 'lightbulb', difficulty: 2, accentClass: TONE_TERTIARY, xpReward: 100 },
  summary_first: { title: 'Nắm bắt ý chính', description: 'Tóm tắt văn bản lần đầu', icon: 'summarize', difficulty: 1, accentClass: TONE_PRIMARY, xpReward: 25 },
  summary_10: { title: 'Đọc nhanh hiểu gọn', description: 'Tóm tắt 10 văn bản', icon: 'auto_fix_high', difficulty: 2, accentClass: TONE_PRIMARY, xpReward: 100 },
  highlight_first: { title: 'Bút dạ quang', description: 'Đánh dấu cụm từ khi đọc', icon: 'border_color', difficulty: 1, accentClass: TONE_TERTIARY, xpReward: 25 },
  library_visit: { title: 'Thủ thư cần mẫn', description: 'Mở bài đọc mẫu trong thư viện', icon: 'local_library', difficulty: 1, accentClass: TONE_SUCCESS, xpReward: 25 },
  feedback_sent: { title: 'Người đóng góp', description: 'Gửi góp ý cải thiện ứng dụng', icon: 'rate_review', difficulty: 2, accentClass: TONE_ERROR, xpReward: 50 },
  all_rounder: { title: 'Khám phá toàn diện', description: 'Đạt ít nhất 10 huy hiệu', icon: 'emoji_events', difficulty: 3, accentClass: TONE_TERTIARY, xpReward: 250 },
  practice_first: { title: 'Bước khởi động tự do', description: 'Hoàn thành lượt luyện tập tự do đầu tiên', icon: 'fitness_center', difficulty: 1, accentClass: TONE_PRIMARY, xpReward: 30 },
  practice_10: { title: 'Chăm chỉ luyện tập', description: 'Hoàn thành 10 lượt luyện tập tự do', icon: 'bolt', difficulty: 2, accentClass: TONE_TERTIARY, xpReward: 75 },
  practice_25: { title: 'Kiên trì mỗi ngày', description: 'Hoàn thành 25 lượt luyện tập tự do', icon: 'military_tech', difficulty: 3, accentClass: TONE_SUCCESS, xpReward: 150 },
  study_3h: { title: 'Ba giờ bền bỉ', description: 'Tích lũy đủ 3 giờ học và luyện tập', icon: 'hourglass_bottom', difficulty: 3, accentClass: TONE_TERTIARY, xpReward: 300 },
};

export function getBadgeActionRoute(key: string): string {
  if (
    key.startsWith('pdf_') ||
    key.startsWith('tts_') ||
    key.startsWith('explain_') ||
    key.startsWith('summary_') ||
    key.startsWith('highlight_') ||
    key === 'library_visit' ||
    key === 'ruler_used' ||
    key === 'theme_custom' ||
    key === 'font_custom'
  ) {
    return '/reading';
  }
  if (key.startsWith('vocab_')) return '/vocabulary';
  if (key === 'feedback_sent') return '/gop-y';
  if (key.startsWith('practice_')) return '/phonics/practice';
  return '/phonics';
}
