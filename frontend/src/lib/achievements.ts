// Tên, mô tả, icon của từng huy hiệu (khoá trùng `achievements` do GET /me/achievements trả về).
// Dùng chung cho trang Thành tựu và tab Thành tựu trong cửa sổ Cài đặt.
export interface BadgeInfo {
  title: string;
  description: string;
  icon: string;
  xpReward?: number;
}

export const BADGE_INFO: Record<string, BadgeInfo> = {
  first_lesson: { title: 'Bước đầu tiên', description: 'Hoàn thành bài học đầu tiên', icon: 'flag', xpReward: 25 },
  three_lessons: { title: 'Khởi đầu vững vàng', description: 'Hoàn thành 3 bài học', icon: 'school', xpReward: 50 },
  five_lessons: { title: 'Chăm chỉ mỗi ngày', description: 'Hoàn thành 5 bài học', icon: 'auto_awesome', xpReward: 100 },
  ten_lessons: { title: 'Hành trình 10 bài', description: 'Hoàn thành 10 bài học', icon: 'workspace_premium', xpReward: 200 },
  three_day_streak: { title: 'Ba ngày liên tiếp', description: 'Đăng nhập 3 ngày liên tiếp', icon: 'local_fire_department' },
  seven_day_streak: { title: 'Một tuần bền bỉ', description: 'Đăng nhập 7 ngày liên tiếp', icon: 'whatshot' },
  pdf_upload_1: { title: 'Tài liệu đầu tiên', description: 'Tải lên PDF đầu tiên', icon: 'upload_file', xpReward: 25 },
  pdf_upload_5: { title: 'Người khám phá', description: 'Tải lên 5 tài liệu PDF', icon: 'travel_explore', xpReward: 50 },
  pdf_upload_20: { title: 'Đọc giả bền bỉ', description: 'Tải lên 20 tài liệu PDF', icon: 'auto_stories', xpReward: 100 },
  pdf_upload_100: { title: 'Nhà sưu tầm tri thức', description: 'Tải lên 100 tài liệu PDF', icon: 'library_books', xpReward: 250 },
  pdf_upload_500: { title: 'Bậc thầy khám phá', description: 'Tải lên 500 tài liệu PDF', icon: 'workspace_premium', xpReward: 500 },
};
