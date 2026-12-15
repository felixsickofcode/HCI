import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { nearestSpeechSpeed } from '../../lib/speech';
import { SpeedChips } from './SpeedChips';

describe('SpeedChips', () => {
  it('renders all speech speed chips and calls onChange with the chosen speed', () => {
    const onChange = vi.fn();
    render(<SpeedChips value={1.0} onChange={onChange} ariaLabel="Tốc độ viết và đọc" />);

    expect(screen.getByRole('group', { name: 'Tốc độ viết và đọc' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '0.6×' })).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByRole('button', { name: '1.0×' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: '1.5×' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '1.2×' }));
    expect(onChange).toHaveBeenCalledWith(1.2);
  });

  it('snaps legacy off-grid values like 0.75 or 1.5 to the nearest chip', () => {
    expect(nearestSpeechSpeed(0.5)).toBe(0.6);
    expect(nearestSpeechSpeed(0.75)).toBe(0.8);
    expect(nearestSpeechSpeed(1.5)).toBe(1.2);

    render(<SpeedChips value={1.5} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: '1.2×' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '1.0×' })).toHaveAttribute('aria-pressed', 'false');
  });
});
