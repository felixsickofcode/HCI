import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ReadingText } from './ReadingText';
import type { ReadingBlock } from '../../lib/document';

const snapshot: ReadingBlock = {
  id: 'audit-table', type: 'snapshot', snapshotKind: 'table', pageNumber: 1,
  text: 'Name Value ALPHA 42',
  rows: [['Name', 'Value'], ['ALPHA', '42']],
  imageSrc: 'data:image/png;base64,AAAA', imageWidth: 800, imageHeight: 200,
};

describe('OCR/PDF reading-assist audit', () => {
  it('control: opens extracted semantic rows for a table snapshot', () => {
    render(<ReadingText blocks={[snapshot]} activeBoundary={null} />);
    const details = screen.getByText('Bảng dữ liệu để đọc và sao chép').closest('details')!;
    fireEvent.click(details.querySelector('summary')!);
    expect(screen.getByRole('cell', { name: 'ALPHA' })).toBeInTheDocument();
  });

  it.fails('AUDIT-09: exposed snapshot table cells need segment/token anchors for the reading ruler', () => {
    const { container } = render(
      <ReadingText blocks={[snapshot]} activeBoundary={null} onWordSelection={vi.fn()} />,
    );
    const details = container.querySelector('details')!;
    details.open = true;
    expect(container.querySelector('[data-segment-id="audit-table"] [data-token-start]')).not.toBeNull();
  });

  it.fails('AUDIT-09: TTS boundary must highlight the spoken word in exposed snapshot table data', () => {
    const { container } = render(
      <ReadingText
        blocks={[snapshot]}
        activeBoundary={{ segmentId: snapshot.id, segmentIndex: 0, charIndex: 11, charLength: 5 }}
        onWordSelection={vi.fn()}
      />,
    );
    container.querySelector('details')!.open = true;
    expect(container.querySelector('[aria-current="true"]')).toHaveTextContent('ALPHA');
  });
});
