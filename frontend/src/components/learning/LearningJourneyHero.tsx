import React from 'react';

export interface LearningJourneyHeroProps {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  headingLevel?: 'h1' | 'h2';
  progress?: { value: number; total: number; label: string; ariaLabel: string };
  children?: React.ReactNode;
}

export const LearningJourneyHero: React.FC<LearningJourneyHeroProps> = ({
  id, eyebrow, title, description, headingLevel: Heading = 'h2', progress, children,
}) => (
  <header className={`grid gap-6 rounded-panel bg-primary-fixed p-5 text-on-primary-fixed sm:p-6 ${progress || children ? 'md:grid-cols-[minmax(0,1fr)_11rem] md:items-center' : ''}`}>
    <div className="min-w-0">
      <p className="text-sm font-strong leading-relaxed">{eyebrow}</p>
      <Heading id={id} className="mt-2 text-2xl font-bold leading-snug tracking-display sm:text-3xl">{title}</Heading>
      <p className="mt-3 max-w-prose text-base leading-relaxed">{description}</p>
    </div>
    {(progress || children) && <div className="min-w-0 border-t border-outline-variant pt-5 md:border-l md:border-t-0 md:pl-6 md:pt-0">
      {progress ? <>
        <p className="text-4xl font-strong leading-tight tabular-nums">{progress.value} / {progress.total}</p>
        <p className="mt-2 text-sm leading-relaxed">{progress.label}</p>
        <div role="progressbar" aria-label={progress.ariaLabel} aria-valuemin={0} aria-valuemax={progress.total || 1}
          aria-valuenow={progress.value} aria-valuetext={`${progress.value} / ${progress.total} ${progress.label}`}
          className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-container-highest">
          <div className="h-full rounded-full bg-primary" style={{ width: `${progress.total ? Math.min(100, progress.value / progress.total * 100) : 0}%` }} />
        </div>
      </> : children}
    </div>}
  </header>
);
