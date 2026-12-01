import { useCallback, useState } from 'react';
import type { ToastKind } from '../components/common/ToastNotice';

export interface ToastMessage {
  kind: ToastKind;
  title: string;
  message: string;
  xpGained?: number;
}

export const useToastNotice = () => {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const dismiss = useCallback(() => setToast(null), []);
  const show = useCallback((nextToast: ToastMessage) => setToast(nextToast), []);
  return { toast, show, dismiss };
};
