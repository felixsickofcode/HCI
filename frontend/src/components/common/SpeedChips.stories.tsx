import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SpeedChips } from './SpeedChips';

const meta: Meta<typeof SpeedChips> = {
  title: 'Common/SpeedChips',
  component: SpeedChips,
  args: {
    value: 1.0,
    onChange: fn(),
  },
};

export default meta;

export const Default: StoryObj<typeof SpeedChips> = {};
export const Slow: StoryObj<typeof SpeedChips> = { args: { value: 0.6 } };
export const Fast: StoryObj<typeof SpeedChips> = { args: { value: 1.2 } };
export const LegacySnapped: StoryObj<typeof SpeedChips> = { args: { value: 1.5 } };
