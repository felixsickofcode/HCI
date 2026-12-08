import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastKind } from '../../components/common/ToastNotice';
import { recordLearningEvent, type AuthUser } from '../../lib/api';

export interface PhonicsToast {
  kind: ToastKind;
  title: string;
  message: string;
  xpGained?: number;
}

interface UsePhonicsTelemetryOptions {
  user: AuthUser | null;
  activeLessonId: string;
  lessonAvailable: boolean;
  currentStep: number;
  step4Item: number;
  onToast: (toast: PhonicsToast) => void;
}

/**
 * Theo dõi thời gian học tích cực và ghi nhận XP khi trả lời đúng hoặc hoàn thành bài học.
 */
export function usePhonicsTelemetry({
  user,
  activeLessonId,
  lessonAvailable,
  currentStep,
  step4Item,
  onToast,
}: UsePhonicsTelemetryOptions) {
  const awardedStep3Ref = useRef<Set<number>>(new Set());
  const [step4AwardedItems, setStep4AwardedItems] = useState<number[]>([]);
  const completedRef = useRef(false);
  const activeSinceRef = useRef(0);

  useEffect(() => {
    if (!user || !lessonAvailable) return;
    let lastInteraction = Date.now();
    activeSinceRef.current = lastInteraction;
    const activity = () => {
      lastInteraction = Date.now();
    };
    const names = ['pointerdown', 'keydown', 'touchstart'];
    names.forEach((name) => window.addEventListener(name, activity, { passive: true }));
    const timer = window.setInterval(() => {
      const now = Date.now();
      const elapsed = Math.floor((now - lastInteraction) / 1000);
      if (document.visibilityState === 'visible' && elapsed < 120) {
        const minutes = Math.floor((now - activeSinceRef.current) / 60_000);
        if (minutes > 0) {
          activeSinceRef.current += minutes * 60_000;
          void recordLearningEvent({
            eventKey: `phonics:${activeLessonId}:${crypto.randomUUID()}`,
            eventType: 'phonics_time',
            lessonId: activeLessonId,
            durationSeconds: minutes * 60,
          }).catch(() => undefined);
        }
      } else {
        activeSinceRef.current = now;
      }
    }, 15_000);
    return () => {
      window.clearInterval(timer);
      names.forEach((name) => window.removeEventListener(name, activity));
    };
  }, [activeLessonId, lessonAvailable, user]);

  useEffect(() => {
    if (currentStep !== 4 || step4Item !== 4 || completedRef.current || !user) return;
    completedRef.current = true;
    void recordLearningEvent({
      eventKey: `lesson:${activeLessonId}:completed`,
      eventType: 'lesson_completed',
      lessonId: activeLessonId,
    })
      .then((result) => {
        if (!result.accepted) return;
        if (result.awardedXp > 50) {
          onToast({
            kind: 'achievement',
            title: 'Huy hiệu mới được mở khóa!',
            message: `Hoàn thành bài học và nhận tổng ${result.awardedXp} XP.`,
            xpGained: result.awardedXp,
          });
        } else {
          onToast({
            kind: 'success',
            title: 'Hoàn thành bài học!',
            message: `Bạn nhận được ${result.awardedXp} XP. Tự hào về nỗ lực của mình nhé!`,
            xpGained: result.awardedXp,
          });
        }
      })
      .catch(() => undefined);
  }, [activeLessonId, currentStep, onToast, step4Item, user]);

  const awardStep3Answer = useCallback(
    (exerciseIndex: number) => {
      if (!user || awardedStep3Ref.current.has(exerciseIndex)) return;
      awardedStep3Ref.current.add(exerciseIndex);
      void recordLearningEvent({
        eventKey: `correct:${activeLessonId}:step3:${exerciseIndex}`,
        eventType: 'correct_answer',
        lessonId: activeLessonId,
      }).catch(() => undefined);
    },
    [activeLessonId, user],
  );

  const awardStep4Answer = useCallback(
    (itemIndex: number) => {
      if (!user || step4AwardedItems.includes(itemIndex)) return;
      setStep4AwardedItems((items) => (items.includes(itemIndex) ? items : [...items, itemIndex]));
      void recordLearningEvent({
        eventKey: `correct:${activeLessonId}:step4:${itemIndex}`,
        eventType: 'correct_answer',
        lessonId: activeLessonId,
      }).catch(() => undefined);
    },
    [activeLessonId, step4AwardedItems, user],
  );

  const resetTelemetry = useCallback(() => {
    completedRef.current = false;
  }, []);

  return {
    awardStep3Answer,
    awardStep4Answer,
    resetTelemetry,
  };
}
