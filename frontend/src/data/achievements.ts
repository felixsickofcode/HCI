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
  accentGradient: string;
  xpReward?: number;
}

export const BADGE_INFO: Record<string, BadgeInfo> = {
  pdf_upload_1: { title: 'Tài liệu đầu tiên', description: 'Tải lên PDF đầu tiên', icon: 'upload_file', difficulty: 1, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(195 88% 46%), hsl(225 85% 56%))', xpReward: 25 },
  three_lessons: { title: 'Khởi đầu vững vàng', description: 'Hoàn thành 3 bài học', icon: 'school', difficulty: 1, accentClass: 'text-on-primary border-success', accentGradient: 'linear-gradient(135deg, hsl(150 75% 40%), hsl(172 80% 38%))', xpReward: 50 },
  five_lessons: { title: 'Chăm chỉ mỗi ngày', description: 'Hoàn thành 5 bài học', icon: 'auto_awesome', difficulty: 2, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(38 95% 50%), hsl(18 90% 52%))', xpReward: 100 },
  ten_lessons: { title: 'Hành trình 10 bài', description: 'Hoàn thành 10 bài học', icon: 'workspace_premium', difficulty: 3, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(265 80% 56%), hsl(310 78% 54%))', xpReward: 200 },
  three_day_streak: { title: 'Ba ngày liên tiếp', description: 'Đăng nhập 3 ngày liên tiếp', icon: 'local_fire_department', difficulty: 1, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(24 95% 53%), hsl(350 85% 55%))' },
  seven_day_streak: { title: 'Một tuần bền bỉ', description: 'Đăng nhập 7 ngày liên tiếp', icon: 'whatshot', difficulty: 2, accentClass: 'text-on-primary border-error', accentGradient: 'linear-gradient(135deg, hsl(345 85% 52%), hsl(290 75% 50%))' },
  streak_14: { title: 'Hai tuần kiên trì', description: 'Đăng nhập 14 ngày liên tiếp', icon: 'military_tech', difficulty: 3, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(45 95% 48%), hsl(25 92% 50%))', xpReward: 200 },
  first_lesson: { title: 'Bước đầu tiên', description: 'Hoàn thành bài học đầu tiên', icon: 'flag', difficulty: 1, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(210 90% 52%), hsl(190 85% 45%))', xpReward: 25 },
  pdf_upload_5: { title: 'Người khám phá', description: 'Tải lên 5 tài liệu PDF', icon: 'travel_explore', difficulty: 1, accentClass: 'text-on-primary border-success', accentGradient: 'linear-gradient(135deg, hsl(165 80% 38%), hsl(135 70% 42%))', xpReward: 50 },
  pdf_upload_20: { title: 'Độc giả bền bỉ', description: 'Tải lên 20 tài liệu PDF', icon: 'auto_stories', difficulty: 2, accentClass: 'text-on-primary border-primary-container', accentGradient: 'linear-gradient(135deg, hsl(240 78% 58%), hsl(205 88% 50%))', xpReward: 100 },
  pdf_upload_100: { title: 'Nhà sưu tầm tri thức', description: 'Tải lên 100 tài liệu PDF', icon: 'library_books', difficulty: 3, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(280 75% 54%), hsl(235 80% 58%))', xpReward: 250 },
  pdf_upload_500: { title: 'Bậc thầy khám phá', description: 'Tải lên 500 tài liệu PDF', icon: 'workspace_premium', difficulty: 3, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(42 96% 50%), hsl(335 85% 52%))', xpReward: 500 },
  study_30m: { title: '30 phút bền bỉ', description: 'Học đa giác quan đủ 30 phút', icon: 'timer', difficulty: 1, accentClass: 'text-on-primary border-success', accentGradient: 'linear-gradient(135deg, hsl(178 78% 38%), hsl(200 85% 46%))', xpReward: 75 },
  study_60m: { title: 'Một giờ tập trung', description: 'Học đa giác quan đủ 60 phút', icon: 'hourglass_top', difficulty: 2, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(218 85% 52%), hsl(260 78% 56%))', xpReward: 150 },
  vocab_5: { title: 'Người sưu tầm từ', description: 'Lưu 5 từ khó vào sổ tay', icon: 'bookmark_added', difficulty: 1, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(325 80% 54%), hsl(12 88% 55%))', xpReward: 50 },
  vocab_20: { title: 'Từ điển sống', description: 'Lưu 20 từ khó vào sổ tay', icon: 'menu_book', difficulty: 2, accentClass: 'text-on-primary border-primary-container', accentGradient: 'linear-gradient(135deg, hsl(255 75% 56%), hsl(190 85% 46%))', xpReward: 100 },
  correct_25: { title: 'Tai thính mắt tinh', description: 'Trả lời đúng 25 câu luyện âm', icon: 'verified', difficulty: 2, accentClass: 'text-on-primary border-success', accentGradient: 'linear-gradient(135deg, hsl(142 76% 40%), hsl(88 72% 44%))', xpReward: 100 },
  theme_custom: { title: 'Khoác áo mới', description: 'Đổi theme hiển thị lần đầu', icon: 'palette', difficulty: 1, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(295 78% 55%), hsl(220 85% 56%))', xpReward: 25 },
  font_custom: { title: 'Chữ viết vừa mắt', description: 'Đổi phông chữ hỗ trợ đọc', icon: 'text_fields', difficulty: 1, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(200 88% 48%), hsl(160 76% 42%))', xpReward: 25 },
  ruler_used: { title: 'Thước đọc tập trung', description: 'Bật thước đọc khi luyện đọc', icon: 'straighten', difficulty: 1, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(48 94% 48%), hsl(28 92% 52%))', xpReward: 25 },
  tts_first: { title: 'Nghe đọc lần đầu', description: 'Sử dụng tính năng đọc to', icon: 'volume_up', difficulty: 1, accentClass: 'text-on-primary border-success', accentGradient: 'linear-gradient(135deg, hsl(185 82% 42%), hsl(215 86% 54%))', xpReward: 25 },
  tts_10: { title: 'Người bạn đồng hành', description: 'Nghe đọc to 10 lần', icon: 'graphic_eq', difficulty: 2, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(230 82% 56%), hsl(275 78% 56%))', xpReward: 75 },
  explain_first: { title: 'Hiểu sâu từng chữ', description: 'Tra nghĩa từ khó bằng AI', icon: 'psychology', difficulty: 1, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(315 80% 54%), hsl(265 78% 56%))', xpReward: 25 },
  explain_15: { title: 'Nhà ngôn ngữ nhí', description: 'Tra nghĩa 15 từ khó', icon: 'lightbulb', difficulty: 2, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(38 95% 52%), hsl(350 85% 54%))', xpReward: 100 },
  summary_first: { title: 'Nắm bắt ý chính', description: 'Tóm tắt văn bản lần đầu', icon: 'summarize', difficulty: 1, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(170 78% 40%), hsl(205 88% 48%))', xpReward: 25 },
  summary_10: { title: 'Đọc nhanh hiểu gọn', description: 'Tóm tắt 10 văn bản', icon: 'auto_fix_high', difficulty: 2, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(250 80% 58%), hsl(195 88% 48%))', xpReward: 100 },
  highlight_first: { title: 'Bút dạ quang', description: 'Đánh dấu cụm từ khi đọc', icon: 'border_color', difficulty: 1, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(52 95% 48%), hsl(145 72% 42%))', xpReward: 25 },
  library_visit: { title: 'Thủ thư cần mẫn', description: 'Mở bài đọc mẫu trong thư viện', icon: 'local_library', difficulty: 1, accentClass: 'text-on-primary border-success', accentGradient: 'linear-gradient(135deg, hsl(155 75% 40%), hsl(195 85% 46%))', xpReward: 25 },
  feedback_sent: { title: 'Người đóng góp', description: 'Gửi góp ý cải thiện ứng dụng', icon: 'rate_review', difficulty: 2, accentClass: 'text-on-primary border-error', accentGradient: 'linear-gradient(135deg, hsl(340 85% 54%), hsl(15 90% 54%))', xpReward: 50 },
  all_rounder: { title: 'Khám phá toàn diện', description: 'Đạt ít nhất 10 huy hiệu', icon: 'emoji_events', difficulty: 3, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(45 98% 50%), hsl(320 85% 54%))', xpReward: 250 },
  practice_first: { title: 'Bước khởi động tự do', description: 'Hoàn thành lượt luyện tập tự do đầu tiên', icon: 'fitness_center', difficulty: 1, accentClass: 'text-on-primary border-primary', accentGradient: 'linear-gradient(135deg, hsl(195 86% 48%), hsl(235 82% 58%))', xpReward: 30 },
  practice_10: { title: 'Chăm chỉ luyện tập', description: 'Hoàn thành 10 lượt luyện tập tự do', icon: 'bolt', difficulty: 2, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(35 95% 52%), hsl(12 90% 54%))', xpReward: 75 },
  practice_25: { title: 'Kiên trì mỗi ngày', description: 'Hoàn thành 25 lượt luyện tập tự do', icon: 'military_tech', difficulty: 3, accentClass: 'text-on-primary border-success', accentGradient: 'linear-gradient(135deg, hsl(145 78% 42%), hsl(185 84% 46%))', xpReward: 150 },
  study_3h: { title: 'Ba giờ bền bỉ', description: 'Tích lũy đủ 3 giờ học và luyện tập', icon: 'hourglass_bottom', difficulty: 3, accentClass: 'text-on-primary border-tertiary', accentGradient: 'linear-gradient(135deg, hsl(270 78% 56%), hsl(320 82% 56%))', xpReward: 300 },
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
