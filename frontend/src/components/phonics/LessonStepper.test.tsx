import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LessonStepper } from './LessonStepper';

const TITLES = ['Học đa giác quan', 'Xem và nghe cách ghép', 'Nghe và tự ghép', 'Nghe và chọn từ', 'Luyện đọc từ'];

describe('LessonStepper', () => {
  it('marks only the steps listed in completedSteps, regardless of the current step', () => {
    render(<LessonStepper currentStep={4} completedSteps={[1, 3]} totalSteps={5} stepTitles={TITLES} onStepClick={() => {}} />);

    expect(screen.getByRole('button', { name: /Học đa giác quan/ })).toHaveTextContent('đã xong');
    expect(screen.getByRole('button', { name: /Xem và nghe cách ghép/ })).not.toHaveTextContent('đã xong');
    expect(screen.getByRole('button', { name: /Nghe và tự ghép/ })).toHaveTextContent('đã xong');
    expect(screen.getByRole('button', { name: /Luyện đọc từ/ })).not.toHaveTextContent('đã xong');
  });

  it('keeps the current step highlighted and shows ✓ when it is also done', () => {
    render(<LessonStepper currentStep={2} completedSteps={[2]} totalSteps={5} stepTitles={TITLES} onStepClick={() => {}} />);

    const current = screen.getByRole('button', { name: /Xem và nghe cách ghép/ });
    expect(current).toHaveAttribute('aria-current', 'step');
    expect(current).toHaveTextContent('đã xong');
    expect(screen.getByRole('button', { name: /Học đa giác quan/ })).not.toHaveTextContent('đã xong');
  });

  it('calls onStepClick with the step number', () => {
    const onStepClick = vi.fn();
    render(<LessonStepper currentStep={1} completedSteps={[]} totalSteps={5} stepTitles={TITLES} onStepClick={onStepClick} />);

    fireEvent.click(screen.getByRole('button', { name: /Nghe và chọn từ/ }));
    expect(onStepClick).toHaveBeenCalledWith(4);
  });
});
