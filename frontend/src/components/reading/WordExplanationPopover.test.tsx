import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { WordExplanationPopover } from './WordExplanationPopover';
import type { WordSelection } from '../../lib/assist';

const selection: WordSelection = {
  segmentId: 'segment-1', contextText: 'Một câu có sinh học.', selectedText: 'sinh học',
  start: 11, end: 19, rect: { left: 40, top: 50, bottom: 70 },
};
const props = {
  selection, result: null, loading: false, error: '', signedIn: true, needsLogin: false,
  saveStatus: 'idle' as const, saveError: '', onExplain: vi.fn(), onSave: vi.fn(), onClose: vi.fn(),
  onRead: vi.fn(), speechSupported: true,
  onToggleHighlight: vi.fn(),
};
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('closes on pointer outside but keeps clicks inside the popup', () => {
  render(<MemoryRouter><WordExplanationPopover {...props} /></MemoryRouter>);
  fireEvent.pointerDown(screen.getByRole('dialog'));
  expect(props.onClose).not.toHaveBeenCalled();
  fireEvent.pointerDown(document.body);
  expect(props.onClose).toHaveBeenCalledWith('outside');
});

it('offers both actions for a selected phrase and restores focus on Escape', () => {
  render(<MemoryRouter><WordExplanationPopover {...props} /></MemoryRouter>);
  expect(screen.getByRole('button', { name: 'Giải nghĩa' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Lưu vào Từ khó' })).toBeTruthy();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(props.onClose).toHaveBeenCalledWith('restore-focus');
});

it('lets a guest read selected text without explaining or saving it', () => {
  render(<MemoryRouter><WordExplanationPopover {...props} signedIn={false} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Đọc phần đã chọn' }));
  expect(props.onRead).toHaveBeenCalledOnce();
  expect(props.onExplain).not.toHaveBeenCalled();
  expect(props.onSave).not.toHaveBeenCalled();
});

it('allows guests to highlight and offers removal for an already highlighted selection', () => {
  const view = render(<MemoryRouter><WordExplanationPopover {...props} signedIn={false} /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Đánh dấu' }));
  expect(props.onToggleHighlight).toHaveBeenCalledOnce();
  expect(props.onExplain).not.toHaveBeenCalled();
  view.rerender(<MemoryRouter><WordExplanationPopover {...props} highlighted /></MemoryRouter>);
  expect(screen.getByRole('button', { name: 'Bỏ đánh dấu' })).toHaveAttribute('aria-pressed', 'true');
});

it('does not steal focus when an explanation arrives or its save status changes', () => {
  const view = render(<MemoryRouter><WordExplanationPopover {...props} /></MemoryRouter>);
  screen.getByRole('button', { name: 'Đánh dấu' }).focus();
  view.rerender(<MemoryRouter><WordExplanationPopover {...props} result={{
    documentId: 'd1', contentVersion: 'version', segmentId: selection.segmentId,
    start: selection.start, end: selection.end, term: selection.selectedText,
    meaning: 'Nghĩa dài', example: 'Ví dụ.', cached: false,
  }} saveStatus="saved" /></MemoryRouter>);
  expect(screen.getByRole('button', { name: 'Đánh dấu' })).toHaveFocus();
});

it('shows the original sentence with the exact selected occurrence and keeps context collapsed initially', () => {
  const contextText = 'Câu trước. Em học sinh học. Câu sau.';
  const start = contextText.indexOf('sinh học');
  const { container } = render(<MemoryRouter><WordExplanationPopover {...props} selection={{
    ...selection, contextText, start, end: start + 8,
  }} /></MemoryRouter>);
  const details = container.ownerDocument.querySelector('details')!;
  expect(details).not.toHaveAttribute('open');
  fireEvent.click(screen.getByText('Xem câu gốc'));
  expect(details.querySelector('p')?.textContent).toBe('“Em học sinh học.”');
  expect(details.querySelector('mark')?.textContent).toBe('sinh học');
});
