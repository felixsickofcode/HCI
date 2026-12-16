import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../../components/common';
import { gsap, MOTION, CLEAR, useReveal } from '../../../lib/motion';

// Ảnh chụp màn Học đa giác quan thật (theme Trắng). Chụp lại khi màn học đổi giao diện.
const SCREENSHOT = {
  src: '/assets/images/home/phonics-bai01-clean.png',
  width: 1024,
  height: 483,
};

/**
 * Giới thiệu màn Học đa giác quan trên trang chủ, theo cách notion.com giới thiệu sản phẩm:
 * tiêu đề + một câu, bên dưới là ảnh chụp màn thật trong khối nền nhạt, mép dưới chìm vào khối.
 */
export const PhonicsPreviewSection: React.FC = () => {
  const navigate = useNavigate();

  const sectionRef = useReveal<HTMLElement>((root) => {
    root.querySelectorAll('[data-reveal]').forEach((el, index) => {
      gsap.from(el, {
        opacity: 0,
        y: 12,
        duration: MOTION.duration,
        delay: index * 0.08,
        ease: MOTION.ease,
        clearProps: CLEAR,
        scrollTrigger: { trigger: el, start: MOTION.start, once: true },
      });
    });
  });

  return (
    <section ref={sectionRef} aria-labelledby="phonics-preview-title" className="max-w-7xl mx-auto px-6 lg:px-12 py-16 lg:py-24 w-full">
      <div data-reveal className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <h2
            id="phonics-preview-title"
            className="font-headline text-4xl sm:text-5xl font-bold leading-[1.08] tracking-display text-on-surface"
          >
            Học âm bằng cả mắt, tai và tay.
          </h2>
          <p className="mt-4 max-w-prose text-base leading-relaxed text-on-surface-variant sm:text-lg">
            Xem chữ hiện từng nét, nghe âm mẫu, viết theo rồi đọc to.
          </p>
        </div>
        <div className="shrink-0">
          <Button type="button" variant="secondary" icon="arrow_forward" onClick={() => navigate('/phonics')}>
            Học thử
          </Button>
        </div>
      </div>

      {/* Khối nền nhạt chứa ảnh chụp; ảnh chìm vào mép dưới như ảnh sản phẩm của Notion. */}
      <div data-reveal className="mt-10 overflow-hidden rounded-panel bg-surface-container-low px-4 pt-6 sm:px-10 sm:pt-10 lg:px-16 lg:pt-14">
        <img
          src={SCREENSHOT.src}
          width={SCREENSHOT.width}
          height={SCREENSHOT.height}
          loading="lazy"
          decoding="async"
          alt="Màn Học đa giác quan Bài 01 – Âm và chữ: chữ a viết to ở giữa, phía trên là các âm a, c, o, ô và 5 bước học, phía dưới là nút Quay lại, Phát lại và Tiếp tục."
          // Không phóng ảnh quá cỡ gốc để chữ trong ảnh không bị mờ.
          style={{ maxWidth: SCREENSHOT.width }}
          className="mx-auto block h-auto w-full rounded-t-card shadow-lift"
        />
      </div>
    </section>
  );
};
