import { describe, expect, it } from 'vitest';
import { compareSentenceWords, type SentenceComparisonPart } from './sentence-comparison';

const highlighted = (parts: SentenceComparisonPart[]) => parts.filter(part => part.difference).map(part => part.text);

describe('compareSentenceWords', () => {
  it('ignores case, punctuation and spacing while retaining the original strings', () => {
    const expected = '  “Buổi sáng, Lan cho mèo ăn.”';
    const heard = 'buổi SÁNG lan   cho mèo ăn!';
    const result = compareSentenceWords(expected, heard);
    expect(result.differences).toEqual([]);
    expect(result.expected.map(part => part.text).join('')).toBe(expected);
    expect(result.heard.map(part => part.text).join('')).toBe(heard);
  });

  it('normalizes Unicode without dropping Vietnamese tone marks or đ', () => {
    expect(compareSentenceWords('Mèo ăn cá.', 'Mèo ăn cá.'.normalize('NFD')).differences).toEqual([]);
    expect(compareSentenceWords('bé đi ăn cá', 'bè di ăn cà').differences).toEqual([
      { kind: 'changed', expected: 'bé', heard: 'bè' },
      { kind: 'changed', expected: 'đi', heard: 'di' },
      { kind: 'changed', expected: 'cá', heard: 'cà' },
    ]);
  });

  it('marks only the substituted word on both sides', () => {
    const result = compareSentenceWords('Lan có một con mèo.', 'Lan có một con méo.');
    expect(result.differences).toEqual([{ kind: 'changed', expected: 'mèo', heard: 'méo' }]);
    expect(highlighted(result.expected)).toEqual(['mèo']);
    expect(highlighted(result.heard)).toEqual(['méo']);
  });

  it('aligns around a skipped word instead of marking every following word', () => {
    const result = compareSentenceWords('Lan có một con mèo.', 'Lan có con mèo.');
    expect(result.differences).toEqual([{ kind: 'missing', expected: 'một' }]);
    expect(highlighted(result.expected)).toEqual(['một']);
    expect(highlighted(result.heard)).toEqual([]);
  });

  it('marks extra speech without assigning the error to a correct model word', () => {
    const result = compareSentenceWords('Lan có mèo.', 'À Lan có một mèo nhé.');
    expect(result.differences).toEqual([
      { kind: 'extra', heard: 'À' }, { kind: 'extra', heard: 'một' }, { kind: 'extra', heard: 'nhé' },
    ]);
    expect(highlighted(result.expected)).toEqual([]);
    expect(highlighted(result.heard)).toEqual(['À', 'một', 'nhé']);
  });

  it('keeps repeated words and exact matches aligned when edits have equal cost', () => {
    expect(compareSentenceWords('Mèo ơi mèo ra sân.', 'Mèo mèo ra sân.').differences)
      .toEqual([{ kind: 'missing', expected: 'ơi' }]);
    expect(compareSentenceWords('Lan có mèo.', 'Lan mèo con.').differences)
      .toEqual([{ kind: 'missing', expected: 'có' }, { kind: 'extra', heard: 'con' }]);
  });

  it('aligns a tone difference with the closest word when missing and extra words occur together', () => {
    const result = compareSentenceWords('Lan có một con mèo.', 'Lan có con méo nhỏ.');
    expect(result.differences).toEqual([
      { kind: 'missing', expected: 'một' },
      { kind: 'changed', expected: 'mèo', heard: 'méo' },
      { kind: 'extra', heard: 'nhỏ' },
    ]);
    expect(highlighted(result.expected)).toEqual(['một', 'mèo']);
    expect(highlighted(result.heard)).toEqual(['méo', 'nhỏ']);
  });

  it('handles numbers and an empty side without losing text', () => {
    expect(compareSentenceWords('Có 2 con mèo.', 'Có 3 con mèo.').differences)
      .toEqual([{ kind: 'changed', expected: '2', heard: '3' }]);
    expect(compareSentenceWords('Mèo.', '').differences).toEqual([{ kind: 'missing', expected: 'Mèo' }]);
    expect(compareSentenceWords('', 'Mèo.').differences).toEqual([{ kind: 'extra', heard: 'Mèo' }]);
    expect(compareSentenceWords('', '').differences).toEqual([]);
  });
});
