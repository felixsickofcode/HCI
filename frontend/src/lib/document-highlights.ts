import type { WordSelection } from './assist';
import type { DocumentHighlight, ReadingDocument } from './document';

export function isRangeHighlighted(highlights: DocumentHighlight[], selection: Pick<WordSelection, 'segmentId' | 'start' | 'end'>): boolean {
  let covered = selection.start;
  for (const range of highlights.filter(h => h.segmentId === selection.segmentId).sort((a, b) => a.start - b.start)) {
    if (range.end <= covered) continue;
    if (range.start > covered) break;
    covered = range.end;
    if (covered >= selection.end) return true;
  }
  return false;
}

export function toggleDocumentHighlight(document: ReadingDocument, selection: WordSelection): ReadingDocument {
  const block = document.blocks.find(b => b.id === selection.segmentId);
  if (!block || block.text !== selection.contextText || !Number.isInteger(selection.start) || !Number.isInteger(selection.end)
    || selection.start < 0 || selection.end <= selection.start || selection.end > block.text.length
    || !selection.selectedText.trim() || block.text.slice(selection.start, selection.end) !== selection.selectedText) return document;

  const highlights = document.highlights ?? [];
  const others = highlights.filter(h => h.segmentId !== selection.segmentId);
  const current = highlights.filter(h => h.segmentId === selection.segmentId);
  let ranges: DocumentHighlight[];
  if (isRangeHighlighted(current, selection)) {
    // Removing a word inside a longer highlight preserves the two remaining sides.
    ranges = current.flatMap(range => {
      if (range.end <= selection.start || range.start >= selection.end) return [range];
      return [
        ...(range.start < selection.start ? [{ ...range, end: selection.start }] : []),
        ...(range.end > selection.end ? [{ ...range, start: selection.end }] : []),
      ];
    });
  } else {
    let start = selection.start;
    let end = selection.end;
    ranges = [];
    for (const range of [...current].sort((a, b) => a.start - b.start)) {
      if (range.end < start || range.start > end) ranges.push(range);
      else { start = Math.min(start, range.start); end = Math.max(end, range.end); }
    }
    ranges.push({ segmentId: selection.segmentId, start, end });
  }
  return { ...document, highlights: [...others, ...ranges.filter(r => block.text.slice(r.start, r.end).trim()).sort((a, b) => a.start - b.start)] };
}
