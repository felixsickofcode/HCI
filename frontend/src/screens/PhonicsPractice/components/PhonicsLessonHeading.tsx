import React from 'react';
import { Button } from '../../../components/common';
import { LessonStepper, Step1SubNav } from '../../../components/phonics';
import type { Bai01Lesson } from '../../../types/phonics';
import type { usePhonicsLessonState } from '../usePhonicsLessonState';
import { PhonicsHeader } from './PhonicsHeader';
import { Step3HeaderBar } from './Step3HeaderBar';

export interface PhonicsLessonHeadingProps {
  data: Bai01Lesson;
  lesson: ReturnType<typeof usePhonicsLessonState>;
  stepTitles: string[];
  onResults: () => void;
}

export const PhonicsLessonHeading: React.FC<PhonicsLessonHeadingProps> = ({ data, lesson, stepTitles, onResults }) => (
  <div className="mx-auto w-full max-w-6xl shrink-0">
    <PhonicsHeader title={`Bài ${String(data.number).padStart(2, '0')} – ${data.title}`} currentStep={lesson.currentStep} totalSteps={stepTitles.length} />
    <div className="my-2"><Button variant="ghost" size="sm" onClick={onResults}>Kết quả chương</Button></div>
    <LessonStepper currentStep={lesson.currentStep} totalSteps={stepTitles.length} stepTitles={stepTitles} onStepClick={lesson.selectStep} />
    {lesson.currentStep === 1 && <Step1SubNav sounds={data.step1.sounds} activeIndex={lesson.step1Screen}
      viewedTabs={lesson.viewedStep1Tabs} lessonNumber={data.number} onSelectTab={lesson.selectStep1Tab} />}
    {lesson.currentStep === 3 && <Step3HeaderBar items={data.step3.items} activeExercise={lesson.step3Exercise}
      completedExercises={lesson.step3Completed} onSelectExercise={lesson.selectStep3Exercise} />}
    {lesson.currentStep === 4 && <Step3HeaderBar items={data.step4.items} activeExercise={lesson.step4Item}
      completedExercises={lesson.step4Completed} onSelectExercise={lesson.selectStep4Item}
      label="Câu hỏi:" itemLabel="Câu" />}
  </div>
);
