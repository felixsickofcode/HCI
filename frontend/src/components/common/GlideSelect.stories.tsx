import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { GlideSelect } from './GlideSelect';

const meta: Meta<typeof GlideSelect> = {
  title: 'Common/GlideSelect',
  component: GlideSelect,
  args: { value: '', ariaLabel: 'Chủ đề', placement: 'auto', onChange: fn() },
  render: function Controlled(args) {
    const [value, setValue] = useState(args.value);
    return <div className="min-h-[560px] w-full max-w-md bg-background p-6 text-on-surface">
      <GlideSelect {...args} value={value} onChange={next => { setValue(next); args.onChange(next); }} />
    </div>;
  },
};

export default meta;
type Story = StoryObj<typeof GlideSelect>;

export const Plain: Story = {
  args: { options: [{ value: '', label: 'Tất cả' }, { value: 'reading', label: 'Bài đọc' }, { value: 'audio', label: 'Âm thanh' }] },
};

export const Illustrated: Story = {
  args: { options: [
    { value: '', label: 'Tất cả chủ đề', icon: 'grid_view', description: 'Mọi bài đọc', meta: '8 bài' },
    { value: 'animals', label: 'Động vật', icon: 'pets', image: '/assets/reading/cat-window.png', description: 'Muông thú, thú cưng', meta: '1 bài' },
    { value: 'nature', label: 'Thiên nhiên', icon: 'eco', image: '/assets/reading/morning-garden.png', description: 'Cây cối, khu vườn', meta: '2 bài' },
    { value: 'study', label: 'Học tập', icon: 'menu_book', image: '/assets/reading/library-corner.webp', description: 'Sách vở, lớp học', meta: '3 bài' },
  ] },
};
