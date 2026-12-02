import { expect, it } from 'vitest';
import { buildPastedDocument } from './document';
import { isRangeHighlighted, toggleDocumentHighlight } from './document-highlights';
import type { WordSelection } from './assist';

const text = '🌱 Em học sinh học và sinh học.';
const document = buildPastedDocument(text);
const select = (start: number, end: number): WordSelection => ({
  segmentId: document.blocks[0].id, contextText: text, selectedText: text.slice(start, end),
  start, end, rect: { left: 0, top: 0, bottom: 0 },
});

it('marks only the selected repeated occurrence after an emoji, then removes it', () => {
  const start = text.lastIndexOf('sinh học');
  const selection = select(start, start + 8);
  const marked = toggleDocumentHighlight(document, selection);
  expect(isRangeHighlighted(marked.highlights!, selection)).toBe(true);
  expect(isRangeHighlighted(marked.highlights!, select(text.indexOf('sinh học'), text.indexOf('sinh học') + 8))).toBe(false);
  expect(marked.blocks).toBe(document.blocks);
  expect(toggleDocumentHighlight(marked, selection).highlights).toEqual([]);
});

it('merges overlapping highlights and removes only the selected part of a phrase', () => {
  const marked = toggleDocumentHighlight(toggleDocumentHighlight(document, select(3, 15)), select(12, 20));
  expect(marked.highlights).toEqual([{ segmentId: select(0, 1).segmentId, start: 3, end: 20 }]);
  expect(toggleDocumentHighlight(marked, select(8, 12)).highlights).toEqual([
    { segmentId: select(0, 1).segmentId, start: 3, end: 8 },
    { segmentId: select(0, 1).segmentId, start: 12, end: 20 },
  ]);
});

it('rejects a stale selection from another text without changing the document', () => {
  expect(toggleDocumentHighlight(document, { ...select(3, 5), contextText: 'Tài liệu khác' })).toBe(document);
});
