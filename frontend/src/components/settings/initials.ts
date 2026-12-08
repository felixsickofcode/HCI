// Chữ tắt từ họ tên (2 chữ cuối), dùng cho avatar.
export const initialsOf = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (parts.slice(-2).map((part) => part[0]).join('') || 'K').toUpperCase();
};
