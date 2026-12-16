import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { DocumentFormats, DropZoneInput } from '../../../components/common';
import { DocumentReplacementDialog } from '../../../components/reading/DocumentReplacementDialog';
import { useDocument } from '../../../context';
import { useDocumentReplacement } from '../../../hooks/useDocumentReplacement';
import { validateFile, validatePastedText } from '../../../lib/document';
import { gsap, MOTION, CLEAR, useReveal } from '../../../lib/motion';

export const HeroSection: React.FC = () => {
  const navigate = useNavigate();
  const { submitPastedText, submitFile } = useDocument();
  const { pendingReplacement, requestReplacement, cancelReplacement, confirmReplacement } = useDocumentReplacement();
  const [inputValue, setInputValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const handleStartReading = () => {
    const validationError = validatePastedText(inputValue);
    if (validationError) { setError(validationError); return; }
    setError(null);
    requestReplacement({ nextTitle: 'Văn bản vừa dán', previewText: inputValue, onConfirm: () => {
      try {
        submitPastedText(inputValue);
        navigate('/reading/document');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
      }
    } });
  };

  const handleFileSelect = (file: File) => {
    if (abortRef.current) return;
    const validationError = validateFile(file);
    if (validationError) { setError(validationError); return; }
    setError(null);
    requestReplacement({ nextTitle: file.name, onConfirm: () => { void extractFile(file); } });
  };

  const extractFile = async (file: File) => {
    if (abortRef.current) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setFileName(file.name);
    setIsLoading(true);
    try {
      await submitFile(file, controller.signal);
      if (!controller.signal.aborted) navigate('/reading/document');
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Đã xảy ra lỗi. Vui lòng thử lại.');
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setIsLoading(false);
        setFileName(null);
      }
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  // Khi tải trang (chạy một lần, mỗi chuyển động ≤ 0.7s):
  // 1. hai dòng tiêu đề hiện lần lượt (cả dòng, không tách chữ);
  // 2. mô tả, ô nhập và hàng định dạng hiện dần.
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

        {/* Định dạng hỗ trợ + bảo mật: icon kèm nhãn ngắn thay cho câu dài */}
        <DocumentFormats data-reveal />
      </div>
      <DocumentReplacementDialog replacement={pendingReplacement} onCancel={cancelReplacement} onConfirm={confirmReplacement} />
    </section>
  );
};
