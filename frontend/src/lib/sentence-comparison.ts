export type SentenceDifference =
  | { kind: 'changed'; expected: string; heard: string }
  | { kind: 'missing'; expected: string }
  | { kind: 'extra'; heard: string };

export interface SentenceComparisonPart {
  text: string;
  difference?: SentenceDifference;
}

interface Word {
  text: string;
  normalized: string;
  start: number;
  end: number;
}

interface AlignmentCell {
  distance: number;
  matches: number;
  spellingDistance: number;
  operation: 'matched' | SentenceDifference['kind'];
}

function spellingDistance(expected: string, heard: string): number {
  const target = Array.from(expected);
  const actual = Array.from(heard);
  let previous = Array.from({ length: actual.length + 1 }, (_, index) => index);
  for (let row = 1; row <= target.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= actual.length; column += 1) {
      current[column] = Math.min(current[column - 1] + 1, previous[column] + 1,
        previous[column - 1] + (target[row - 1] === actual[column - 1] ? 0 : 1));
    }
    previous = current;
  }
  return previous[actual.length];
}

function words(text: string): Word[] {
  return Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+/gu), match => ({
    text: match[0],
    normalized: match[0].normalize('NFC').toLowerCase(),
    start: match.index,
    end: match.index + match[0].length,
  }));
}

function textParts(text: string, tokens: Word[], differences: Map<number, SentenceDifference>): SentenceComparisonPart[] {
  const parts: SentenceComparisonPart[] = [];
  let end = 0;
  tokens.forEach((word, index) => {
    if (word.start > end) parts.push({ text: text.slice(end, word.start) });
    parts.push({ text: word.text, difference: differences.get(index) });
    end = word.end;
  });
  if (end < text.length) parts.push({ text: text.slice(end) });
  return parts;
}

/** Align recognized words with the model, retaining Vietnamese tones and original text. */
export function compareSentenceWords(expected: string, heard: string): {
  expected: SentenceComparisonPart[];
  heard: SentenceComparisonPart[];
  differences: SentenceDifference[];
} {
  const target = words(expected);
  const actual = words(heard);
  const table: AlignmentCell[][] = Array.from({ length: target.length + 1 }, (_, row) =>
    Array.from({ length: actual.length + 1 }, (_, column) => ({
      distance: row + column, matches: 0, spellingDistance: 0, operation: row ? 'missing' : 'extra',
    })));

  for (let row = 1; row <= target.length; row += 1) {
    for (let column = 1; column <= actual.length; column += 1) {
      const same = target[row - 1].normalized === actual[column - 1].normalized;
      const diagonal = table[row - 1][column - 1];
      const candidates: AlignmentCell[] = [
        { distance: diagonal.distance + (same ? 0 : 1), matches: diagonal.matches + (same ? 1 : 0),
          spellingDistance: diagonal.spellingDistance + (same ? 0 : spellingDistance(target[row - 1].normalized, actual[column - 1].normalized)),
          operation: same ? 'matched' : 'changed' },
        { ...table[row - 1][column], distance: table[row - 1][column].distance + 1, operation: 'missing' },
        { ...table[row][column - 1], distance: table[row][column - 1].distance + 1, operation: 'extra' },
      ];
      // Keep exact matches, then prefer similar substitutions (e.g. mèo → méo).
      table[row][column] = candidates.reduce((best, candidate) =>
        candidate.distance < best.distance || (candidate.distance === best.distance && (
          candidate.matches > best.matches || (candidate.matches === best.matches && candidate.spellingDistance < best.spellingDistance)))
          ? candidate : best);
    }
  }

  const expectedDifferences = new Map<number, SentenceDifference>();
  const heardDifferences = new Map<number, SentenceDifference>();
  const differences: SentenceDifference[] = [];
  let row = target.length;
  let column = actual.length;
  while (row || column) {
    const operation = table[row][column].operation;
    if (operation === 'matched') { row -= 1; column -= 1; continue; }
    const difference: SentenceDifference = operation === 'changed'
      ? { kind: 'changed', expected: target[row - 1].text, heard: actual[column - 1].text }
      : operation === 'missing' ? { kind: 'missing', expected: target[row - 1].text }
        : { kind: 'extra', heard: actual[column - 1].text };
    differences.push(difference);
    if (operation !== 'extra') { row -= 1; expectedDifferences.set(row, difference); }
    if (operation !== 'missing') { column -= 1; heardDifferences.set(column, difference); }
  }

  return {
    expected: textParts(expected, target, expectedDifferences),
    heard: textParts(heard, actual, heardDifferences),
    differences: differences.reverse(),
  };
}
