import { useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useGSAP } from '@gsap/react';
import { ALLOW_MOTION, MOTION, motionAllowed } from './motion-core';

gsap.registerPlugin(ScrollTrigger, useGSAP);

/** Xoá style GSAP để lại sau khi chạy, để hover của Tailwind dùng lại được `transform`. */
export const CLEAR = 'opacity,transform,clipPath';

/**
 * Chạy `build` một lần cho khối gắn `ref`, chỉ khi người dùng không bật giảm chuyển động.
 * Trạng thái ẩn ban đầu do `build` đặt, nên khi bật reduced-motion hoặc môi trường không có
 * `matchMedia` (jsdom) thì nội dung hiện sẵn, không có gì chạy.
 *
 * Dùng `opacity` thay vì `autoAlpha` để phần tử chưa hiện vẫn nhận được Tab từ bàn phím.
 */
export function useReveal<T extends HTMLElement>(
  build: (root: T) => void,
  dependencies: unknown[] = [],
) {
  const ref = useRef<T>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root || typeof window.matchMedia !== 'function') return;
      const mm = gsap.matchMedia();
      // Cài đặt "Luôn giảm chuyển động" (lớp reduce-motion trên <html>): nội dung hiện sẵn, không chạy.
      mm.add(ALLOW_MOTION, () => {
        if (!motionAllowed()) return;
        build(root);
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies },
  );

  return ref;
}

export { gsap, MOTION };
export { revealThemeChange, type RevealOrigin } from './motion-core';
