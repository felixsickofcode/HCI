import { beforeEach, describe, expect, it } from 'vitest';
import {
  inferWordType,
  VocabularyMetaStore,
  VocabularyOrganizer,
} from './vocabulary-meta';
import type { VocabularyEntry } from './vocabulary';

beforeEach(() => {
  localStorage.clear();
});

describe('VocabularyMetaStore & VocabularyOrganizer', () => {
  it('isolates personal notes, mastery and pins per owner without mutating AI meaning', () => {
    const store = new VocabularyMetaStore();
    store.updateItem('user:1', 10, {
      masteryLevel: 'practicing',
      isPinned: true,
      personalNote: 'Mẹo của Alice',
      wordType: 'Thuật ngữ',
    });
    store.updateItem('user:2', 10, {
      masteryLevel: 'mastered',
      personalNote: 'Mẹo của Bob',
    });

    expect(store.getItem('user:1', 10)).toMatchObject({
      masteryLevel: 'practicing',
      isPinned: true,
      personalNote: 'Mẹo của Alice',
      wordType: 'Thuật ngữ',
    });
    expect(store.getItem('user:2', 10)).toMatchObject({
      masteryLevel: 'mastered',
      isPinned: false,
      personalNote: 'Mẹo của Bob',
    });
    expect(store.getItem('guest', 10)).toMatchObject({
      masteryLevel: 'new',
      isPinned: false,
      personalNote: null,
    });

    store.clearOwner('user:1');
    expect(store.getItem('user:1', 10).personalNote).toBeNull();
    expect(store.getItem('user:2', 10).personalNote).toBe('Mẹo của Bob');
  });

  it('infers Vietnamese word types and sorts review-first and Vietnamese alphabetical accurately', () => {
    expect(inferWordType('phát quang sinh học', 'Khả năng sinh vật tự phát sáng')).toBe('Thuật ngữ');
    expect(inferWordType('di chuyển', 'Hành động đổi vị trí trong không gian')).toBe('Động từ');
    expect(inferWordType('tĩnh lặng', 'Trạng thái yên ắng không tiếng động')).toBe('Tính từ');

    const entries: VocabularyEntry[] = [
      { id: '1', term: 'đom đóm', meaning: 'Côn trùng phát sáng', contextText: 'Con đom đóm.', createdAt: '2026-11-10T00:00:00Z' },
      { id: '2', term: 'ánh sáng', meaning: 'Bức xạ nhìn thấy', contextText: 'Luồng ánh sáng.', createdAt: '2026-11-12T00:00:00Z' },
      { id: '3', term: 'dịu mắt', meaning: 'Tính chất êm dịu cho mắt', contextText: 'Nền dịu mắt.', createdAt: '2026-11-11T00:00:00Z' },
    ];

    const store = new VocabularyMetaStore();
    store.updateItem('guest', '1', { masteryLevel: 'mastered' });
    store.updateItem('guest', '2', { masteryLevel: 'practicing' });
    store.updateItem('guest', '3', { masteryLevel: 'mastered', isPinned: true, personalNote: 'rất êm' });

    const enriched = VocabularyOrganizer.enrichAll(entries, store.getOwnerMap('guest'));
    expect(VocabularyOrganizer.summarize(enriched)).toEqual({
      all: 3,
      pinned: 1,
      new: 0,
      practicing: 1,
      mastered: 2,
    });

    // review-first: pinned ('3') -> practicing ('2') -> mastered ('1')
    expect(VocabularyOrganizer.filterAndSort(enriched, { sort: 'review-first' }).map((i) => i.id)).toEqual([
      '3',
      '2',
      '1',
    ]);

    // Vietnamese alphabetical: ánh sáng ('2') < dịu mắt ('3') < đom đóm ('1')
    expect(VocabularyOrganizer.filterAndSort(enriched, { sort: 'alphabetical' }).map((i) => i.id)).toEqual([
      '2',
      '3',
      '1',
    ]);

    // Search inside personalNote
    expect(VocabularyOrganizer.filterAndSort(enriched, { q: 'rất êm' }).map((i) => i.id)).toEqual(['3']);
  });
});
