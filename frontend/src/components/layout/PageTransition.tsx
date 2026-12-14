import { useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import { useDisplaySettings } from '../../context';
import { revealPage } from '../../lib/motion-core';

export interface PageTransitionProps {
  children: ReactNode;
}

export const PageTransition: React.FC<PageTransitionProps> = ({ children }) => {
  const { pathname } = useLocation();
  const { settings } = useDisplaySettings();
  const pageRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (!pageRef.current || settings.reduceMotion) return;
    return revealPage(pageRef.current);
  }, [pathname, settings.reduceMotion]);

  // Giữ nguyên cây component khi chuyển trang; không đặt transform để tránh ảnh hưởng phần tử fixed.
  return <div ref={pageRef} className="min-h-svh">{children}</div>;
};
