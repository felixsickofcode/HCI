import React from 'react';

export interface LearningResultStatsProps {
  rows: Array<{ label: string; value: string | number }>;
}

export const LearningResultStats: React.FC<LearningResultStatsProps> = ({ rows }) => (
  <dl className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-4 text-sm leading-relaxed">
    {rows.map(row => <React.Fragment key={row.label}>
      <dt className="text-on-surface-variant">{row.label}</dt>
      <dd className="text-right font-strong tabular-nums text-on-surface">{row.value}</dd>
    </React.Fragment>)}
  </dl>
);
