import React from 'react';

const READING_STEPS = [
  { label: 'Chọn bài', icon: 'menu_book' },
  { label: 'Luyện đọc', icon: 'mic' },
  { label: 'Câu hỏi', icon: 'help' },
  { label: 'Kết quả', icon: 'bar_chart' },
];

export const ReadingLibraryHero: React.FC = () => (
  <section aria-labelledby="reading-home-title" className="rounded-panel bg-primary-fixed p-5 text-on-primary-fixed sm:p-7">
    <div className="grid items-center gap-x-4 gap-y-2 sm:grid-cols-[48px_minmax(0,1fr)]">
      <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-card bg-primary-fixed-dim text-on-primary-fixed-variant sm:flex" aria-hidden="true">
        <span className="material-symbols-outlined text-[26px]">menu_book</span>
      </span>
      <h1 id="reading-home-title" className="min-w-0 text-3xl font-bold leading-tight tracking-display sm:text-4xl">Thư viện bài đọc</h1>
      <p className="max-w-prose text-base leading-relaxed sm:col-start-2">Chọn một bài ngắn để đọc và luyện theo nhịp của bạn.</p>
    </div>
    <ol aria-label="Các bước luyện bài đọc" className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-0">
      {READING_STEPS.map((step, index) => <li key={step.label} aria-current={index === 0 ? 'step' : undefined}
        className="relative flex min-w-0 flex-col items-center gap-2 text-center">
        {index < READING_STEPS.length - 1 && <span aria-hidden="true" className="absolute left-[calc(50%+28px)] right-[calc(-50%+28px)] top-[22px] hidden h-px bg-outline-variant sm:block" />}
        <span aria-hidden="true" className={`flex h-11 w-11 items-center justify-center rounded-full border ${index === 0 ? 'border-primary bg-primary text-on-primary' : 'border-outline-variant bg-surface-container-lowest text-on-surface-variant'}`}>
          <span className="material-symbols-outlined text-[22px]">{step.icon}</span>
        </span>
        <span className={`text-sm leading-relaxed sm:text-base ${index === 0 ? 'font-strong' : ''}`}>{step.label}</span>
      </li>)}
    </ol>
  </section>
);
