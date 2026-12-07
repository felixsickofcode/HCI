// Thông tin chung của trang, sửa ở một chỗ.

/** Địa chỉ nhận góp ý (trang /gop-y mở ứng dụng email gửi tới đây). Đặt trong frontend/.env: VITE_FEEDBACK_EMAIL=... */
export const FEEDBACK_EMAIL: string = (import.meta.env.VITE_FEEDBACK_EMAIL ?? '').trim();

/** Dòng ghi công ở chân trang. */
export const PROJECT_CREDIT = 'Đồ án môn HCI';

/** Thành viên nhóm (họ tên, mã sinh viên) hiện ở chân trang. */
export const TEAM_MEMBERS: { name: string; studentId: string }[] = [
  { name: 'Nguyễn Khánh Phong', studentId: '24021594' },
  { name: 'Nguyễn Đức Anh', studentId: '24021355' },
  { name: 'Bùi Quang Minh', studentId: '24021562' },
  { name: 'Đỗ Hồng Quân', studentId: '24021602' },
];
