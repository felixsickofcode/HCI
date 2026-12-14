import React from 'react';

const READING_STEPS = [
  { label: 'Chọn bài', icon: 'menu_book' },
  { label: 'Luyện đọc', icon: 'mic' },
  { label: 'Câu hỏi', icon: 'help' },
  { label: 'Kết quả', icon: 'bar_chart' },
];

export const ReadingLibraryHero: React.FC = () => (
  <section aria-labelledby="reading-home-title" className="text-on-surface">
    <div className="space-y-2">
      <h1 id="reading-home-title" className="min-w-0 text-3xl font-bold leading-tight tracking-display sm:text-4xl">Thư viện bài đọc</h1>
      <p className="max-w-prose text-base leading-relaxed text-on-surface-variant">Chọn một bài để đọc và luyện theo nhịp của bạn.</p>
    </div>
    <ol aria-label="Các bước luyện bài đọc" className="mt-3 flex flex-wrap gap-x-5 gap-y-2">
      {READING_STEPS.map((step, index) => <li key={step.label} aria-current={index === 0 ? 'step' : undefined}
        className={`flex min-w-0 items-center gap-2 text-sm leading-relaxed ${index === 0 ? 'font-strong text-primary' : 'text-on-surface-variant'}`}>
        <span aria-hidden="true">
          <span className="material-symbols-outlined text-[20px]">{step.icon}</span>
        </span>
        <span>{step.label}</span>
      </li>)}
    </ol>
  </section>
);
