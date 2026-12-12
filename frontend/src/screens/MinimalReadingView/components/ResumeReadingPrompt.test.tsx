import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ResumeReadingPrompt } from './ResumeReadingPrompt';

it('offers explicit resume and dismissal with accessible buttons', () => {
  const onAccept = vi.fn();
  const onDismiss = vi.fn();
  render(
    <ResumeReadingPrompt
      segmentNumber={2}
      quote="Lan đọc sách ở vườn trường."
      onAccept={onAccept}
      onDismiss={onDismiss}
    />,
  );
  expect(screen.getByRole('status')).toHaveTextContent('Bạn đang đọc đến đoạn 2');
  expect(screen.getByText(/Lan đọc sách ở vườn trường\./)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục đoạn 2' }));
  expect(onAccept).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Không phải đoạn này' }));
  expect(onDismiss).toHaveBeenCalledOnce();
  expect(screen.getAllByRole('button')).toHaveLength(2);
});

it('also offers a return prompt without a gaze or paragraph checkpoint', () => {
  const onAccept = vi.fn();
  const onDismiss = vi.fn();
  render(<ResumeReadingPrompt segmentNumber={null} onAccept={onAccept} onDismiss={onDismiss} />);
  expect(screen.getByRole('status')).toHaveTextContent('Bạn vừa quay lại bài đọc');
  expect(screen.queryByText(/“/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Đóng gợi ý' }));
  expect(onDismiss).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục đọc' }));
  expect(onAccept).toHaveBeenCalledOnce();
});
