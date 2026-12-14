import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { LessonStepper } from './LessonStepper';

const meta: Meta<typeof LessonStepper> = {
  title: 'Phonics/LessonStepper',
  component: LessonStepper,
  args: {
    totalSteps: 5,
    completedSteps: [],
    onStepClick: fn(),
  },
};

export default meta;

export const StepOne: StoryObj<typeof LessonStepper> = { args: { currentStep: 1 } };
/** Đang ở bước 3: bước 1 đã xong, bước 2 bị bỏ qua nên chưa có ✓. */
export const StepThree: StoryObj<typeof LessonStepper> = { args: { currentStep: 3, completedSteps: [1] } };
export const Completed: StoryObj<typeof LessonStepper> = { args: { currentStep: 5, completedSteps: [1, 2, 3, 4, 5] } };
