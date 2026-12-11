import type { Meta, StoryObj } from '@storybook/react-vite';
import { DocumentFormats } from './DocumentFormats';

const meta: Meta<typeof DocumentFormats> = {
  title: 'Common/DocumentFormats',
  component: DocumentFormats,
};

export default meta;

export const Default: StoryObj<typeof DocumentFormats> = {};

export const Narrow: StoryObj<typeof DocumentFormats> = {
  render: () => <div className="w-72 bg-background p-4"><DocumentFormats /></div>,
};
