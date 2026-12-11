import { expect, it } from 'vitest';
import { allPhonicsLessons } from '../data/lessons/allLessons';
import { phonicsReviewAudio } from './phonics-review';

it('uses canonical consonant pronunciation and tone examples when reviewing passive items', () => {
  const lesson = allPhonicsLessons['bai-01'];
  expect(phonicsReviewAudio(lesson, 'step1:sound:c').text).toBe('cờ');
  expect(phonicsReviewAudio(lesson, 'step1:tone:huyền').text).toBe('cà');
  expect(phonicsReviewAudio(lesson, 'step2:ca').text).toBe('ca');
});
