export interface NavLinkItem {
  label: string;
  path: string;
  isActive?: boolean;
}

export const mockHeaderNavLinks: NavLinkItem[] = [
  { label: 'Hỗ trợ đọc', path: '/reading' },
  { label: 'Học đa giác quan', path: '/phonics' },
  { label: 'Từ khó', path: '/vocabulary' },
  { label: 'Thành tựu', path: '/achievement' },
];
