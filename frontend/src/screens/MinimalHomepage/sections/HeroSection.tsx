import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DropZoneInput } from '../../../components/common';
import { useDocument } from '../../../context';
import { gsap, MOTION, CLEAR, useReveal } from '../../../lib/motion';
import { sampleTexts } from '../../../mocks';

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { submitPastedText, submitFile } = useDocument();
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleStartReading = () => {
    try {
      submitPastedText(inputValue);
      navigate('/reading/document');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
    }
  };

  const handleFileSelect = async (file: File) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setFileName(file.name);
    setIsLoading(true);
    try {
      await submitFile(file, controller.signal);
      navigate('/reading/document');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
    } finally {
      abortRef.current = null;
      setIsLoading(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  // Khi tải trang (chạy một lần, mỗi chuyển động ≤ 0.7s):
  // 1. hai dòng tiêu đề hiện lần lượt (cả dòng, không tách chữ);
  // 2. mô tả, ô nhập, chip mẫu, hàng định dạng hiện dần.
  const sectionRef = useReveal<HTMLElement>((root) => {
    const tl = gsap.timeline({
      defaults: { ease: MOTION.ease, clearProps: CLEAR },
    });
    tl.from(root.querySelectorAll('[data-reveal-line]'), {
      opacity: 0,
      y: 16,
      duration: MOTION.duration,
      stagger: 0.12,
    });
    tl.from(root.querySelectorAll('[data-reveal]'), { opacity: 0, y: 10, duration: MOTION.duration, stagger: 0.06 }, 0.2);
  });

  return (
    // Hero chiếm trọn màn hình đầu (trừ header), nội dung căn giữa theo chiều dọc.
    <section
      ref={sectionRef}
      className="relative w-full overflow-hidden px-6 lg:px-12 py-16 lg:py-24 min-h-[calc(100svh-5rem)] flex flex-col"
    >

      <div className="w-full max-w-6xl mx-auto flex flex-1 flex-col items-center justify-center text-center">
        {/* Tiêu đề chính: Inter đậm vừa, giãn chữ âm nhẹ kiểu Linear (chỉ cho chữ lớn) */}
        <h1 className="font-headline text-[44px] sm:text-6xl lg:text-7xl xl:text-[88px] text-on-surface tracking-display leading-[1.04] font-bold max-w-5xl">
          <span data-reveal-line className="block">
            Trải nghiệm đọc êm dịu
          </span>
          {' '}
          <span data-reveal-line className="block">
            <span className="text-primary">
              không rào cản
            </span>
          </span>
        </h1>

        <p
          data-reveal
          className="mt-6 text-base sm:text-lg text-on-surface-variant font-body max-w-xl leading-relaxed"
        >
          Dán văn bản hoặc tải tệp lên, LexiEase trình bày lại để bạn đọc dễ hơn và bớt mỏi mắt.
        </p>

        {/* Ô nhập tài liệu: kích thước cố định */}
        <div data-reveal className="mt-10 w-full flex justify-center">
          <DropZoneInput
            className="max-w-3xl"
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              setError(null);
            }}
            onSubmit={handleStartReading}
            onFileSelect={handleFileSelect}
            onCancel={handleCancel}
            isLoading={isLoading}
            error={error}
            fileName={fileName}
          />
        </div>

        {/* Văn bản mẫu: bấm là điền sẵn vào ô nhập để đọc thử (kiểu ToggleGroup của shadcn) */}
        <div
          data-reveal
          role="group"
          aria-label="Thử với văn bản mẫu"
          className="flex flex-wrap items-center justify-center gap-2"
        >
          <span className="mr-1 text-sm font-label text-on-surface-variant">Thử với</span>
          {sampleTexts.map((sample) => {
            const active = inputValue === sample.text;
            return (
              <button
                key={sample.id}
                type="button"
                aria-pressed={active}
                disabled={isLoading}
                onClick={() => {
                  setInputValue(sample.text);
                  setError(null);
                }}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 text-sm font-label font-emphasis transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  active ? 'bg-on-surface text-surface' : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
                }`}
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {sample.icon}
                </span>
                {sample.label}
              </button>
            );
          })}
        </div>

        {/* Định dạng hỗ trợ + bảo mật: icon kèm nhãn ngắn thay cho câu dài */}
        <ul
          data-reveal
          aria-label="Định dạng hỗ trợ"
          className="mt-4 flex w-full max-w-3xl flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-label text-on-surface-variant select-none"
        >
          {[
            { icon: 'description', label: 'Word' },
            { icon: 'picture_as_pdf', label: 'PDF' },
            { icon: 'image', label: 'Ảnh' },
            { icon: 'content_paste', label: 'Văn bản dán' },
          ].map(({ icon, label }) => (
            <li key={label} className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
                {icon}
              </span>
              {label}
            </li>
          ))}
          <li
            className="flex items-center gap-1.5 sm:border-l sm:border-outline-variant sm:pl-5"
            title="Tệp chỉ dùng để trích xuất chữ, không được lưu lại"
          >
            <span className="material-symbols-outlined text-[18px] text-outline" aria-hidden="true">
              lock
            </span>
            Không lưu tệp
          </li>
        </ul>
      </div>
    </section>
  );
};
