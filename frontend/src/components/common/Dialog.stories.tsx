import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';
import { Dialog } from './Dialog';

const meta: Meta<typeof Dialog> = {
  title: 'Common/Dialog',
  component: Dialog,
};

export default meta;

const DialogDemo = () => {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Mở hộp thoại</Button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Cài đặt" className="max-w-lg">
        <p className="px-6 pb-6 pt-3 text-base text-on-surface-variant">Esc, bấm nền hoặc nút ✕ để đóng.</p>
      </Dialog>
    </>
  );
};

export const Default: StoryObj<typeof Dialog> = {
  render: () => <DialogDemo />,
};
