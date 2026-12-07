export const ACHIEVEMENT_TOAST_ENABLED_KEY = 'lexiease:achievement:toast-enabled';

export interface BadgeInfo {
  title: string;
  description: string;
  icon: string;
  difficulty: 1 | 2 | 3;
  xpReward?: number;
}

export const BADGE_INFO: Record<string, BadgeInfo> = {
  first_lesson: { title: 'Bước đầu tiên', description: 'Hoàn thành bài học đầu tiên', icon: 'flag', difficulty: 1, xpReward: 25 },
  three_lessons: { title: 'Khởi đầu vững vàng', description: 'Hoàn thành 3 bài học', icon: 'school', difficulty: 1, xpReward: 50 },
  five_lessons: { title: 'Chăm chỉ mỗi ngày', description: 'Hoàn thành 5 bài học', icon: 'auto_awesome', difficulty: 2, xpReward: 100 },
  ten_lessons: { title: 'Hành trình 10 bài', description: 'Hoàn thành 10 bài học', icon: 'workspace_premium', difficulty: 3, xpReward: 200 },
  three_day_streak: { title: 'Ba ngày liên tiếp', description: 'Đăng nhập 3 ngày liên tiếp', icon: 'local_fire_department', difficulty: 1 },
  seven_day_streak: { title: 'Một tuần bền bỉ', description: 'Đăng nhập 7 ngày liên tiếp', icon: 'whatshot', difficulty: 2 },
  streak_14: { title: 'Hai tuần kiên trì', description: 'Đăng nhập 14 ngày liên tiếp', icon: 'military_tech', difficulty: 3, xpReward: 200 },
  pdf_upload_1: { title: 'Tài liệu đầu tiên', description: 'Tải lên PDF đầu tiên', icon: 'upload_file', difficulty: 1, xpReward: 25 },
  pdf_upload_5: { title: 'Người khám phá', description: 'Tải lên 5 tài liệu PDF', icon: 'travel_explore', difficulty: 1, xpReward: 50 },
  pdf_upload_20: { title: 'Độc giả bền bỉ', description: 'Tải lên 20 tài liệu PDF', icon: 'auto_stories', difficulty: 2, xpReward: 100 },
  pdf_upload_100: { title: 'Nhà sưu tầm tri thức', description: 'Tải lên 100 tài liệu PDF', icon: 'library_books', difficulty: 3, xpReward: 250 },
  pdf_upload_500: { title: 'Bậc thầy khám phá', description: 'Tải lên 500 tài liệu PDF', icon: 'workspace_premium', difficulty: 3, xpReward: 500 },
  study_30m: { title: '30 phút bền bỉ', description: 'Học đa giác quan đủ 30 phút', icon: 'timer', difficulty: 1, xpReward: 75 },
  study_60m: { title: 'Một giờ tập trung', description: 'Học đa giác quan đủ 60 phút', icon: 'hourglass_top', difficulty: 2, xpReward: 150 },
  vocab_5: { title: 'Người sưu tầm từ', description: 'Lưu 5 từ khó vào sổ tay', icon: 'bookmark_added', difficulty: 1, xpReward: 50 },
  vocab_20: { title: 'Từ điển sống', description: 'Lưu 20 từ khó vào sổ tay', icon: 'menu_book', difficulty: 2, xpReward: 100 },
  correct_25: { title: 'Tai thính mắt tinh', description: 'Trả lời đúng 25 câu luyện âm', icon: 'verified', difficulty: 2, xpReward: 100 },
};
