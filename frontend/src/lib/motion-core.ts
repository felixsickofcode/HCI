/**
 * Phần lõi của hệ thống chuyển động, không phụ thuộc GSAP (dùng được ở context/provider và trong test).
 * src/lib/motion.ts dùng lại các giá trị này cho GSAP và re-export chúng.
 */

/**
 * Nhịp chuyển động dùng chung cho trang chủ.
 * Giới hạn cho người khó đọc: mỗi hiệu ứng ngắn (< 0.8s), chạy một lần, chỉ di chuyển cả khối
 * (không tách chữ, không làm mờ chữ, không đổi số), không có gì chuyển động liên tục.
 */
export const MOTION = {
  ease: 'power2.out',
  duration: 0.5,
  /** Vị trí kích hoạt khi cuộn: mép trên của khối chạm 85% chiều cao màn hình. */
  start: 'top 85%',
  /** Đổi theme: hình tròn lan từ chỗ bấm ra phủ cả trang (giây). */
  themeReveal: 0.6,
  /** Trang mới trượt êm và thu phóng nhẹ (giây). */
  pageEnter: 0.38,
} as const;

export const ALLOW_MOTION = '(prefers-reduced-motion: no-preference)';

/** Lớp trên <html> khi người dùng chọn "Luôn giảm chuyển động" trong Cài đặt. */
export const REDUCE_MOTION_CLASS = 'reduce-motion';

/** Được chạy hiệu ứng không: thiết bị không bật giảm chuyển động VÀ người dùng không bật trong Cài đặt. */
export function motionAllowed(): boolean {
  if (typeof document !== 'undefined' && document.documentElement.classList.contains(REDUCE_MOTION_CLASS)) return false;
  return typeof window.matchMedia === 'function' && window.matchMedia(ALLOW_MOTION).matches;
}

/** Hiện trang mới một lần; hàm trả về dừng hiệu ứng khi đổi trang hoặc giảm chuyển động. */
export function revealPage(element: HTMLElement): (() => void) | undefined {
  if (!motionAllowed() || typeof element.animate !== 'function') return;

  const animation = element.animate(
    {
      opacity: [0, 1],
      transform: ['translateY(18px) scale(0.985)', 'translateY(0px) scale(1)'],
    },
    { duration: MOTION.pageEnter * 1000, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
  );
  const media = window.matchMedia(ALLOW_MOTION);
  const stopWhenReduced = () => {
    if (!media.matches) animation.cancel();
  };
  media.addEventListener('change', stopWhenReduced);

  return () => {
    animation.cancel();
    media.removeEventListener('change', stopWhenReduced);
  };
}

export type RevealOrigin = { x: number; y: number } | null;

/**
 * Đổi theme bằng một hình tròn lan từ `origin` (chỗ bấm) ra phủ cả trang, chạy một lần.
 * `commit` phải cập nhật DOM đồng bộ (flushSync + gắn data-theme) để trình duyệt chụp được ảnh "sau".
 * Bật giảm chuyển động hoặc trình duyệt chưa có View Transitions: đổi ngay, không hiệu ứng.
 */
export function revealThemeChange(origin: RevealOrigin, commit: () => void) {
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
  };
  if (!doc.startViewTransition || !motionAllowed()) {
    commit();
    return;
  }

  const x = origin?.x ?? window.innerWidth / 2;
  const y = origin?.y ?? window.innerHeight / 2;
  // Bán kính tới góc xa nhất để hình tròn phủ kín màn hình.
  const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const root = document.documentElement;
  // Tắt transition màu trong lúc chuyển để ảnh "sau" là màu cuối, không phải màu đang chuyển dở.
  root.classList.add('theme-switching');
  const transition = doc.startViewTransition(commit);
  transition.ready
    .then(() => {
      const timing = {
        duration: MOTION.themeReveal * 1000,
        easing: 'cubic-bezier(0.5, 1, 0.89, 1)', // tương đương power2.out
      };
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { ...timing, pseudoElement: '::view-transition-new(root)' },
      );
      // Trang cũ tối đi một chút trong lúc hình tròn lan ra, để mép hình tròn vẫn thấy rõ
      // khi hai theme có màu nền gần nhau (Trắng ↔ Xanh êm).
      root.animate(
        { filter: ['brightness(1)', 'brightness(0.86)'] },
        { ...timing, pseudoElement: '::view-transition-old(root)' },
      );
    })
    .catch(() => {});
  transition.finished.finally(() => root.classList.remove('theme-switching'));
}
