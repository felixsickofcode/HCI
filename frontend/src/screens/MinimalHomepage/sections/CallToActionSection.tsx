import React from 'react';
import { useNavigate } from 'react-router-dom';
import { gsap, MOTION, CLEAR, useReveal } from '../../../lib/motion';

export const CallToActionSection: React.FC = () => {
  const navigate = useNavigate();

  // Khi cuộn tới: dải màu mở ra từ một vòng tròn ở giữa, rồi tiêu đề và nút mới hiện dần.
  // Chữ không bao giờ hiện trong lúc nền phía sau còn chuyển động.
  const sectionRef = useReveal<HTMLElement>((root) => {
    const panel = root.querySelector('[data-panel]');
    if (!panel) return;
    // Ẩn khung ngay từ đầu: nếu để timeline tự đặt, khung hiện đầy đủ rồi mới bị cắt về 0 lúc
    // cuộn tới, tạo một cái chớp.
    gsap.set(panel, { clipPath: 'circle(0% at 50% 50%)' });
    const tl = gsap.timeline({
      defaults: { clearProps: CLEAR },
      scrollTrigger: { trigger: panel, start: MOTION.start, once: true },
    });
    // 75%: đủ phủ cả bốn góc khung (góc cách tâm ~71%).
    tl.to(panel, { clipPath: 'circle(75% at 50% 50%)', duration: 0.6, ease: 'power2.inOut' });
    tl.from(root.querySelectorAll('[data-reveal]'), { opacity: 0, y: 8, duration: 0.35, stagger: 0.05, ease: MOTION.ease }, 0.6);
  });

  return (
    // Kiểu dải "Bắt đầu ngay hôm nay" của notion.com: nền xám ấm rất nhạt trải hết chiều ngang,
    // tiêu đề đậm một dòng (màn rộng), một nút màu nhấn bo tròn như mọi nút khác của trang.
    <section ref={sectionRef} className="w-full text-center">
      <div data-panel className="bg-surface-container-low px-6 py-24 lg:px-12 lg:py-40">
        <div className="mx-auto flex flex-col items-center">
          <h2 data-reveal className="font-headline text-3xl font-bold leading-tight tracking-display text-on-surface sm:text-4xl lg:whitespace-nowrap lg:text-[42px] lg:leading-[48px]">
            Hãy để đôi mắt được nghỉ ngơi chiều nay
          </h2>
          <div data-reveal className="mt-8">
            <button
              type="button"
              onClick={() => navigate('/reading')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-6 text-base font-label font-emphasis text-on-primary transition-colors hover:bg-primary-container active:scale-[0.98]"
            >
              Đọc ngay
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
