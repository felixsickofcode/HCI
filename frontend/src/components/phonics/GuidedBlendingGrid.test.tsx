import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GuidedBlendingGrid } from './GuidedBlendingGrid';

describe('GuidedBlendingGrid', () => {
  it('renders tone mark symbol from TONE_MARK_BY_NAME with accessible label instead of tone word', () => {
    const onPlayExample = vi.fn();
    const { container } = render(
      <GuidedBlendingGrid
        examples={[
          { parts: ['h', 'ô'], result: 'hồ', audio: '' },
          { base: 'ca', tone: 'sắc', result: 'cá', audio: '' },
        ]}
        activeExample={null}
        activeUrl={null}
        onPlayExample={onPlayExample}
      />,
    );

    const huyenMark = screen.getByLabelText('dấu huyền');
    expect(huyenMark).toHaveTextContent('ˋ');
    expect(container.textContent).not.toContain('huyền');

    const sacMark = screen.getByLabelText('dấu sắc');
    expect(sacMark).toHaveTextContent('ˊ');
    expect(container.textContent).not.toContain('sắc');

    fireEvent.click(screen.getByRole('button', { name: 'Nghe cách ghép hồ' }));
    expect(onPlayExample).toHaveBeenCalledWith(0);
  });
});
