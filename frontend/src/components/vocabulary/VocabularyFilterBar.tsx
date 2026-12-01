import { useState } from 'react';
import type { ThemePalette } from '../../context/DisplaySettingsProvider';
import { WORD_TYPES } from '../../lib/vocabulary-constants';
import type { VocabularySortMode, VocabularyStatusFilter, VocabularySummaryCounts, WordType, VocabularyViewFilters } from '../../types/vocabulary';
import { DEFAULT_VOCABULARY_THEME } from './vocabulary-theme';

export interface VocabularyFilterBarProps {
  counts: VocabularySummaryCounts;
  filters: VocabularyViewFilters;
  theme?: ThemePalette;
  onFiltersChange: (patch: Partial<VocabularyViewFilters>) => void;
  onResetFilters: () => void;
}

const SORT_OPTIONS: { value: VocabularySortMode; label: string }[] = [
  { value: 'review-first', label: 'Sắp xếp: Cần ôn trước' },
  { value: 'newest', label: 'Sắp xếp: Mới lưu gần đây' },
  { value: 'oldest', label: 'Sắp xếp: Lưu lâu nhất' },
  { value: 'alphabetical', label: 'Sắp xếp: Bảng chữ cái (A → Y)' },
];

export function VocabularyFilterBar({
  counts,
  filters,
  theme = DEFAULT_VOCABULARY_THEME,
  onFiltersChange,
  onResetFilters,
}: VocabularyFilterBarProps) {
  const { search, status: statusFilter, sort: sortMode, wordType: wordTypeFilter, from: fromDate, to: toDate } = filters;
  const [dateOpen, setDateOpen] = useState(false);
  const showDateRow = dateOpen || Boolean(fromDate || toDate);
  const hasActiveFilter = Boolean(
    search.trim() || statusFilter !== 'all' || wordTypeFilter !== 'all' || fromDate || toDate,
  );

  const pills: {
    key: VocabularyStatusFilter;
    label: string;
    count: number;
    dotColor?: string;
    icon?: string;
    iconColor?: string;
  }[] = [
    { key: 'all', label: 'Tất cả', count: counts.all },
    { key: 'pinned', label: 'Đã ghim', count: counts.pinned, icon: 'star', iconColor: '#D97706' },
    { key: 'new', label: 'Mới lưu', count: counts.new, dotColor: '#D97706' },
    { key: 'practicing', label: 'Đang ôn', count: counts.practicing, dotColor: theme.accent },
    { key: 'mastered', label: 'Đã nhớ', count: counts.mastered, icon: 'check', iconColor: '#16A34A' },
  ];

  return (
    <section aria-label="Tìm, lọc và sắp xếp từ khó" className="mt-6 space-y-3 font-label">
      {/* Hàng 1: Pills trạng thái nhớ & Dropdown Sắp xếp */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo trạng thái nhớ">
          {pills.map((pill) => {
            const active = statusFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                aria-pressed={active}
                onClick={() => onFiltersChange({ status: pill.key })}
                className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors"
                style={
                  active
                    ? {
                        backgroundColor: theme.accent,
                        color: theme.accentFg,
                        border: `1px solid ${theme.accent}`,
                      }
                    : {
                        backgroundColor: theme.panelBg,
                        color: theme.fg,
                        border: `1px solid ${theme.border}`,
                      }
                }
              >
                {pill.icon && (
                  <span
                    className="material-symbols-outlined text-[14px]"
                    style={{
                      color: active ? theme.accentFg : pill.iconColor,
                      fontVariationSettings: pill.icon === 'star' ? "'FILL' 1" : undefined,
                    }}
                    aria-hidden="true"
                  >
                    {pill.icon}
                  </span>
                )}
                {pill.dotColor && (
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: active ? theme.accentFg : pill.dotColor }}
                  />
                )}
                <span>{pill.label} ({pill.count})</span>
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center">
          <span className="sr-only">Chế độ sắp xếp</span>
          <select
            aria-label="Chế độ sắp xếp"
            value={sortMode}
            onChange={(event) => onFiltersChange({ sort: event.target.value as VocabularySortMode })}
            className="cursor-pointer rounded-full px-4 py-1.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              backgroundColor: theme.panelBg,
              border: `1px solid ${theme.border}`,
              color: theme.fg,
            }}
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Hàng 2: Thanh tìm kiếm + Loại từ + Lọc ngày + Bỏ lọc */}
      <div
        className="rounded-2xl p-3 sm:p-3.5"
        style={{
          backgroundColor: theme.panelBg,
          border: `1px solid ${theme.border}`,
          boxShadow: theme.isDark
            ? '0 6px 20px rgba(0, 0, 0, 0.2)'
            : '0 8px 24px -16px rgba(27, 28, 29, 0.05)',
        }}
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="relative min-w-[220px] flex-1">
            <span
              aria-hidden="true"
              className="material-symbols-outlined pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[19px]"
              style={{ color: theme.secondaryText }}
            >
              search
            </span>
            <span className="sr-only">Tìm từ, nghĩa, câu ngữ cảnh hoặc ghi chú</span>
            <input
              type="search"
              aria-label="Tìm từ/cụm từ"
              value={search}
              maxLength={120}
              onChange={(event) => onFiltersChange({ search: event.target.value })}
              placeholder="Tìm từ, nghĩa, câu ngữ cảnh hoặc ghi chú..."
              className="w-full rounded-xl py-2.5 pl-10 pr-3.5 font-body text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                backgroundColor: theme.surfaceBg,
                border: `1px solid ${theme.border}`,
                color: theme.fg,
              }}
            />
          </label>

          <label className="inline-flex items-center">
            <span className="sr-only">Lọc theo loại từ</span>
            <select
              aria-label="Lọc theo loại từ"
              value={wordTypeFilter}
              onChange={(event) => onFiltersChange({ wordType: event.target.value as 'all' | WordType })}
              className="cursor-pointer rounded-xl px-3.5 py-2.5 text-xs font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
              style={{
                backgroundColor: theme.surfaceBg,
                border: `1px solid ${theme.border}`,
                color: theme.fg,
              }}
            >
              <option value="all">Loại từ: Tất cả</option>
              {WORD_TYPES.map((wt) => (
                <option key={wt} value={wt}>
                  Loại từ: {wt}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            aria-expanded={showDateRow}
            onClick={() => setDateOpen((open) => !open)}
            className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: fromDate || toDate ? theme.accentSoft : theme.surfaceBg,
              border: `1px solid ${fromDate || toDate ? theme.accent : theme.border}`,
              color: fromDate || toDate ? theme.activeFg : theme.fg,
            }}
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">calendar_today</span>
            <span>Lọc ngày</span>
          </button>

          <button
            type="button"
            disabled={!hasActiveFilter}
            onClick={onResetFilters}
            className="px-2 py-1.5 text-xs font-semibold underline underline-offset-4 transition-opacity disabled:opacity-40"
            style={{ color: theme.activeFg }}
          >
            Bỏ lọc
          </button>
        </div>

        {showDateRow && (
          <div
            className="mt-3 grid grid-cols-1 gap-3 pt-3 sm:grid-cols-2"
            style={{ borderTop: `1px solid ${theme.border}` }}
          >
            <label className="block text-xs font-medium" style={{ color: theme.secondaryText }}>
              Lưu từ ngày
              <input
                type="date"
                value={fromDate}
                onChange={(event) => onFiltersChange({ from: event.target.value })}
                className="mt-1.5 block w-full rounded-xl px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  backgroundColor: theme.surfaceBg,
                  border: `1px solid ${theme.border}`,
                  color: theme.fg,
                }}
              />
            </label>
            <label className="block text-xs font-medium" style={{ color: theme.secondaryText }}>
              Đến hết ngày
              <input
                type="date"
                value={toDate}
                onChange={(event) => onFiltersChange({ to: event.target.value })}
                className="mt-1.5 block w-full rounded-xl px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  backgroundColor: theme.surfaceBg,
                  border: `1px solid ${theme.border}`,
                  color: theme.fg,
                }}
              />
            </label>
          </div>
        )}
      </div>
    </section>
  );
}
