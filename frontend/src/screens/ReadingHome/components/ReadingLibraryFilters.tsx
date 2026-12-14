import React from 'react';
import { Button, GlideSelect, Input, type GlideSelectOption } from '../../../components/common';
import { READING_LEVELS, filterReadingLessons, readingTopics, type ReadingLibraryFilters as LibraryFilters } from '../../../lib/reading-library';
import type { ReadingLesson } from '../../../lib/reading-lessons';

const TOPIC_DETAILS: Record<string, { icon: string; description: string }> = {
  'Động vật': { icon: 'pets', description: 'Muông thú, thú cưng' },
  'Đời sống': { icon: 'home', description: 'Sinh hoạt hằng ngày' },
  'Học tập': { icon: 'menu_book', description: 'Sách vở, lớp học' },
  'Thiên nhiên': { icon: 'eco', description: 'Cây cối, khu vườn' },
  'Tình bạn': { icon: 'handshake', description: 'Chia sẻ, giúp đỡ' },
};

export interface ReadingLibraryFiltersProps {
  filters: LibraryFilters;
  lessons: ReadingLesson[];
  onChange: (filters: LibraryFilters) => void;
}

export const ReadingLibraryFilters: React.FC<ReadingLibraryFiltersProps> = ({ filters, lessons, onChange }) => {
  const topics = readingTopics(lessons);
  const available = filterReadingLessons(lessons, { ...filters, topic: '' });
  if (filters.topic && !topics.includes(filters.topic)) topics.push(filters.topic);
  const options: GlideSelectOption[] = [
    { value: '', label: 'Tất cả chủ đề', icon: 'grid_view', description: 'Mọi bài đọc', meta: `${available.length} bài` },
    ...topics.map(topic => ({
      value: topic, label: topic,
      icon: TOPIC_DETAILS[topic]?.icon ?? 'bookmark',
      description: TOPIC_DETAILS[topic]?.description,
      image: lessons.find(lesson => lesson.topic === topic && lesson.coverImage)?.coverImage,
      meta: `${available.filter(lesson => lesson.topic === topic).length} bài`,
    })),
  ];
  return <div className="mt-5 space-y-4">
    <div>
      <label htmlFor="reading-library-search" className="mb-2 block text-base font-emphasis">Tìm bài đọc</label>
      <Input id="reading-library-search" type="search" icon="search" maxLength={250} autoComplete="off"
        value={filters.query} placeholder="Nhập tên bài hoặc từ khóa…"
        onChange={event => onChange({ ...filters, query: event.target.value })} />
    </div>
    <div className="flex flex-wrap items-end gap-4">
      <div className="min-w-0 flex-1 basis-80">
        <span id="reading-level-label" className="mb-2 block text-sm text-on-surface-variant">Độ khó</span>
        <div role="group" aria-labelledby="reading-level-label" className="flex flex-wrap gap-2">
          {(['', ...READING_LEVELS] as const).map(level => <Button key={level || 'all'} type="button" size="sm"
            variant={filters.level === level ? 'primary-solid' : 'secondary'} aria-pressed={filters.level === level}
            onClick={() => onChange({ ...filters, level })}>{level || 'Tất cả'}</Button>)}
        </div>
      </div>
      <div className="min-w-0 flex-1 basis-48">
        <label htmlFor="reading-library-topic" className="mb-2 block text-sm text-on-surface-variant">Chủ đề</label>
        <GlideSelect id="reading-library-topic" value={filters.topic} options={options} ariaLabel="Chủ đề" placement="auto"
          onChange={topic => onChange({ ...filters, topic })} />
      </div>
    </div>
  </div>;
};
