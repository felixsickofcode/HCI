import React, { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { GlideSelect, type GlideSelectOption } from './GlideSelect';

const options: GlideSelectOption[] = [
  { value: '', label: 'Tất cả chủ đề', icon: 'grid_view', description: 'Mọi bài đọc', meta: '8 bài' },
  { value: 'animals', label: 'Động vật', icon: 'pets', image: '/assets/reading/cat-window.png', description: 'Muông thú, thú cưng', meta: '1 bài' },
  { value: 'nature', label: 'Thiên nhiên', icon: 'eco', image: '/assets/reading/morning-garden.png', description: 'Cây cối, khu vườn', meta: '2 bài' },
];

const Picker: React.FC<{ onSelect?: (value: string) => void }> = ({ onSelect }) => {
  const [value, setValue] = useState('');
  return <GlideSelect value={value} options={options} ariaLabel="Chủ đề" placement="auto"
    onChange={next => { setValue(next); onSelect?.(next); }} />;
};

it('selects an illustrated option with the keyboard and announces its label and metadata', async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<Picker onSelect={onSelect} />);
  const trigger = screen.getByRole('combobox', { name: 'Chủ đề' });
  await user.tab();
  expect(trigger).toHaveFocus();
  await user.keyboard('{ArrowDown}{End}{Enter}');
  expect(onSelect).toHaveBeenCalledWith('nature');
  expect(trigger).toHaveTextContent('Thiên nhiên');
  expect(trigger).toHaveAccessibleDescription('Thiên nhiên, 2 bài');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
  await user.click(trigger);
  expect(screen.getByRole('option', { name: 'Thiên nhiên', selected: true })).toHaveAccessibleDescription('Cây cối, khu vườn 2 bài');
  await user.keyboard('{Escape}');
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});

it('chooses by pointer and closes on outside interaction without changing the chosen value', async () => {
  const user = userEvent.setup();
  render(<><Picker /><button type="button">Phần khác</button></>);
  const trigger = screen.getByRole('combobox', { name: 'Chủ đề' });
  await user.click(trigger);
  await user.click(screen.getByRole('option', { name: 'Động vật' }));
  expect(trigger).toHaveTextContent('Động vật');
  expect(trigger.querySelector('img')).toHaveAttribute('src', '/assets/reading/cat-window.png');
  await user.click(trigger);
  await user.click(screen.getByRole('button', { name: 'Phần khác' }));
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(trigger).toHaveTextContent('Động vật');
});

it('keeps the option readable and selectable when its image cannot load', async () => {
  const user = userEvent.setup();
  render(<Picker />);
  await user.click(screen.getByRole('combobox', { name: 'Chủ đề' }));
  const animal = screen.getByRole('option', { name: 'Động vật' });
  fireEvent.error(animal.querySelector('img')!);
  expect(animal.querySelector('img')).toBeNull();
  expect(animal).toHaveAccessibleDescription('Muông thú, thú cưng 1 bài');
  await user.click(animal);
  expect(screen.getByRole('combobox', { name: 'Chủ đề' })).toHaveTextContent('Động vật');
});

it('continues to support compact text-only choices', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<GlideSelect value="slow" options={[{ value: 'slow', label: 'Chậm' }, { value: 'fast', label: 'Nhanh' }]}
    ariaLabel="Tốc độ đọc" size="compact" placement="top" onChange={onChange} />);
  const trigger = screen.getByRole('combobox', { name: 'Tốc độ đọc' });
  expect(trigger).toHaveTextContent('Chậm');
  expect(trigger.querySelector('img')).toBeNull();
  await user.click(trigger);
  await user.keyboard('{End}{Enter}');
  expect(onChange).toHaveBeenCalledWith('fast');
});
