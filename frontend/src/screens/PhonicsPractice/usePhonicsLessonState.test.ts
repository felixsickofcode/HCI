import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { allPhonicsLessons } from '../../data/lessons/allLessons';
import { usePhonicsLessonState } from './usePhonicsLessonState';

function setup() {
  return renderHook(() => usePhonicsLessonState({
    lessonData: allPhonicsLessons['bai-01'], activeLessonId: 'bai-01', lessonAvailable: true,
    user: null, play: vi.fn(), stop: vi.fn(), onToast: vi.fn(),
  }));
}

describe('five-step lesson progress', () => {
  it('keeps a completed lesson on its completion screen until restart', () => {
    const { result } = setup();
    act(() => { result.current.selectStep(5); result.current.finishStep5(); });
    act(() => result.current.selectStep(4));
    expect(result.current.currentStep).toBe(5);
    expect(result.current.step5Completed).toBe(true);
    act(() => result.current.resetLesson());
    expect(result.current.currentStep).toBe(1);
    expect(result.current.step5Completed).toBe(false);
  });

  it('restores the exact guided example instead of overwriting its cursor with the first', () => {
    const { result } = setup();
    act(() => result.current.restoreProgress({
      currentStep: 2, currentItemId: 'step2:cô', completed: false, correctItemIds: [], viewedItemIds: [],
    }));
    expect(result.current.currentStep).toBe(2);
    expect(result.current.step2Example).toBe(2);
  });

  it('moves from the last quiz into word reading without completing the lesson', () => {
    const { result } = setup();
    act(() => result.current.restoreProgress({
      currentStep: 4, currentItemId: 'step4:cô', completed: false, correctItemIds: ['step4:cô'], viewedItemIds: [],
    }));
    act(() => result.current.advanceStep4());
    expect(result.current.currentStep).toBe(5);
    expect(result.current.step5Completed).toBe(false);
  });
});
