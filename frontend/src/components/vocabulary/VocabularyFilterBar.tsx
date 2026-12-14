import { useState } from 'react';
import { Button, GlideSelect, Input, type GlideSelectOption } from '../common';
import { WORD_TYPES } from '../../lib/vocabulary-constants';
import type {
  VocabularySortMode,
  VocabularyStatusFilter,
  VocabularySummaryCounts,
  WordType,
  VocabularyViewFilters,
} from '../../types/vocabulary';

export interface VocabularyFilterBarProps {
  counts: VocabularySummaryCounts;
  filters: VocabularyViewFilters;
  onFiltersChange: (patch: Partial<VocabularyViewFilters>) => void;
  onResetFilters: () => void;
}

const WORD_TYPE_OPTIONS: GlideSelectOption[] = [
  { value: 'all', label: 'Tất cả loại từ' },
  ...WORD_TYPES.map((wt) => ({ value: wt, label: wt })),
];

const SORT_OPTIONS: GlideSelectOption[] = [
  { value: 'review-first', label: 'Cần ôn trước' },
  { value: 'newest', label: 'Mới nhất' },
  { value: 'oldest', label: 'Cũ nhất' },
  { value: 'alphabetical', label: 'A → Y' },
];

const FOCUS_RING =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary';

export const VocabularyFilterBar: React.FC<VocabularyFilterBarProps> = ({
  counts,
  filters,
  onFiltersChange,
  onResetFilters,
}) => {
  const { search, status: statusFilter, sort: sortMode, wordType: wordTypeFilter, from: fromDate, to: toDate } = filters;
  const [dateOpen, setDateOpen] = useState(false);
  const showDateRow = dateOpen || Boolean(fromDate || toDate);
  const hasDateFilter = Boolean(fromDate || toDate);
  const hasActiveFilter = Boolean(
    search.trim() || statusFilter !== 'all' || wordTypeFilter !== 'all' || hasDateFilter,
  );

  const pills: { key: VocabularyStatusFilter; label: string; count: number; icon?: string }[] = [
    { key: 'all', label: 'Tất cả', count: counts.all },
    { key: 'pinned', label: 'Đã ghim', count: counts.pinned, icon: 'star' },
    { key: 'new', label: 'Mới lưu', count: counts.new },
    { key: 'practicing', label: 'Đang ôn', count: counts.practicing },
    { key: 'mastered', label: 'Đã nhớ', count: counts.mastered },
  ];

  return (
    <section aria-label="Tìm, lọc và sắp xếp từ khó" className="mt-6 space-y-3 font-label">
      {/* Hàng 1: Tìm kiếm + Loại từ + Sắp xếp + Lọc ngày */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="min-w-[220px] flex-1">
          <Input
            variant="filled"
            type="search"
            icon="search"
            aria-label="Tìm từ/cụm từ"
            value={search}
            maxLength={120}
            onChange={(event) => onFiltersChange({ search: event.target.value })}
            placeholder="Tìm từ, nghĩa hoặc ghi chú…"
          />
        </div>

        <GlideSelect
          ariaLabel="Lọc theo loại từ"
          value={wordTypeFilter}
          options={WORD_TYPE_OPTIONS}
          placement="bottom"
          className="w-44"
          onChange={(next) => onFiltersChange({ wordType: next as 'all' | WordType })}
        />

        <GlideSelect
          ariaLabel="Chế độ sắp xếp"
          value={sortMode}
          options={SORT_OPTIONS}
          placement="bottom"
          className="w-44"
          onChange={(next) => onFiltersChange({ sort: next as VocabularySortMode })}
        />

        <Button
          type="button"
          variant={hasDateFilter ? 'primary-solid' : 'secondary'}
          size="sm"
          icon="calendar_today"
          iconPosition="left"
          aria-expanded={showDateRow}
          onClick={() => setDateOpen((open) => !open)}
        >
          Lọc ngày
        </Button>

        {hasActiveFilter && (
          <Button type="button" variant="ghost" size="sm" onClick={onResetFilters}>
            Bỏ lọc
          </Button>
        )}
      </div>

      {/* Hàng lọc ngày (chỉ mở khi cần) */}
      {showDateRow && (
        <div className="grid grid-cols-1 gap-3 rounded-card border border-outline-variant bg-surface-container-low p-3.5 sm:grid-cols-2">
          <label className="block text-sm font-emphasis text-on-surface-variant">
            Từ ngày
            <input
              type="date"
              value={fromDate}
              onChange={(event) => onFiltersChange({ from: event.target.value })}
              className={`mt-1.5 block min-h-[44px] w-full rounded-control border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface ${FOCUS_RING}`}
            />
          </label>
          <label className="block text-sm font-emphasis text-on-surface-variant">
            Đến ngày
            <input
              type="date"
              value={toDate}
              onChange={(event) => onFiltersChange({ to: event.target.value })}
              className={`mt-1.5 block min-h-[44px] w-full rounded-control border border-outline-variant bg-surface-container-lowest px-3 py-2 text-sm text-on-surface ${FOCUS_RING}`}
            />
          </label>
        </div>
      )}

      {/* Hàng 2: Lọc trạng thái ôn tập */}
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo trạng thái nhớ">
        {pills.map((pill) => {
          const active = statusFilter === pill.key;
          return (
            <button
              key={pill.key}
              type="button"
              aria-pressed={active}
              onClick={() => onFiltersChange({ status: pill.key })}
              className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-sm font-emphasis transition-colors active:scale-press motion-reduce:transition-none ${FOCUS_RING} ${
                active
                  ? 'bg-on-surface text-surface'
                  : 'bg-surface-container-low text-on-surface hover:bg-surface-container dark:hover:bg-white/[0.08]'
              }`}
            >
              {pill.icon && (
                <span
                  className="material-symbols-outlined text-[16px]"
                  style={pill.icon === 'star' ? { fontVariationSettings: "'FILL' 1" } : undefined}
                  aria-hidden="true"
                >
                  {pill.icon}
                </span>
              )}
              <span>{pill.label} ({pill.count})</span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
