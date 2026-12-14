import { describe, expect, it } from 'vitest';
import { allPhonicsLessons } from '../data/lessons/allLessons';
import {
  buildSpelling,
  buildToneSpelling,
  ONSET_NAMES,
  splitTone,
} from './phonics-spelling';

describe('splitTone', () => {
  it('strips only the five tone marks while keeping circumflex, breve, horn and đ', () => {
    expect(splitTone('ca')).toEqual({ base: 'ca', tone: null });
    expect(splitTone('hồ')).toEqual({ base: 'hô', tone: 'huyền' });
    expect(splitTone('hát')).toEqual({ base: 'hat', tone: 'sắc' });
    expect(splitTone('phở')).toEqual({ base: 'phơ', tone: 'hỏi' });
    expect(splitTone('vũ')).toEqual({ base: 'vu', tone: 'ngã' });
    expect(splitTone('đạp')).toEqual({ base: 'đap', tone: 'nặng' });
    expect(splitTone('bướm')).toEqual({ base: 'bươm', tone: 'sắc' });
    expect(splitTone('khăn')).toEqual({ base: 'khăn', tone: null });
  });
});

describe('buildSpelling', () => {
  const cases: Array<[string, string, string]> = [
    ['c', 'ca', 'cờ, a, ca.'],
    ['b', 'bi', 'bờ, i, bi.'],
    ['h', 'hồ', 'hờ, ô, hô, huyền, hồ.'],
    ['b', 'bàn', 'bờ, an, ban, huyền, bàn.'],
    ['h', 'hát', 'hờ, at, hat, sắc, hát.'],
    ['h', 'hộp', 'hờ, ôp, hôp, nặng, hộp.'],
    ['gi', 'giá', 'di, a, gia, sắc, giá.'],
    ['k', 'kê', 'ca, ê, kê.'],
    ['ngh', 'nghe', 'ngờ, e, nghe.'],
    ['qu', 'quà', 'quờ, a, qua, huyền, quà.'],
    ['kh', 'khoai', 'khờ, oai, khoai.'],
  ];

  it.each(cases)('spells %s + %s as "%s"', (onset, result, expectedPhrase) => {
    const spelling = buildSpelling(onset, result);
    expect(spelling.phrase).toBe(expectedPhrase);
    const { tone } = splitTone(result);
    expect(spelling.segments).toHaveLength(tone ? 5 : 3);
  });

  it('throws when onset is not in ONSET_NAMES instead of falling back to a bare letter', () => {
    expect(() => buildSpelling('z', 'za')).toThrow();
    expect(() => buildSpelling('', 'ca')).toThrow();
  });

  it('formats base + tone examples consistently with commas', () => {
    const spelling = buildToneSpelling('ca', 'huyền', 'cà');
    expect(spelling.phrase).toBe('ca, huyền, cà.');
    expect(spelling.segments.map((s) => s.role)).toEqual(['base', 'tone', 'result']);
  });
});

describe('allPhonicsLessons step2 blending examples', () => {
  const bareOnsets = new Set(Object.keys(ONSET_NAMES));

  it('uses valid toneless rimes, never emits bare consonant letters, and names tones whenever result has a tone', () => {
    let checked = 0;

    for (const lesson of Object.values(allPhonicsLessons)) {
      for (const example of lesson.step2.examples) {
        checked += 1;
        const { tone } = splitTone(example.result);

        if (example.parts) {
          const [onset, rime] = example.parts;
          expect(splitTone(rime).tone).toBeNull();
          const spelling = buildSpelling(onset, example.result);

          for (const segment of spelling.segments) {
            expect(bareOnsets.has(segment.text)).toBe(false);
          }

          if (tone) {
            expect(spelling.phrase).toContain(`, ${tone}, `);
          }
        } else {
          const baseText = example.base || lesson.step1.sounds[0]?.readAs || '';
          const spelling = buildToneSpelling(baseText, example.tone || '', example.result);
          for (const segment of spelling.segments) {
            expect(bareOnsets.has(segment.text)).toBe(false);
          }
          if (tone) {
            expect(spelling.phrase).toContain(`, ${tone}, `);
          }
        }
      }
    }

    expect(checked).toBeGreaterThan(0);
  });
});
