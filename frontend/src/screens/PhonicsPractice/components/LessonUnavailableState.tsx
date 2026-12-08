import React from 'react';
import { Button } from '../../../components/common';
import { SidebarTrigger } from '../../../components/layout/SidebarTrigger';

export interface LessonUnavailableStateProps {
  mobileMenuButtonRef: React.RefObject<HTMLButtonElement | null>;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onOpenBai01: () => void;
}

/**
 * Trạng thái chờ cho các bài học chưa có dữ liệu chi tiết.
 */
export const LessonUnavailableState: React.FC<LessonUnavailableStateProps> = ({
  mobileMenuButtonRef,
  sidebarCollapsed,
  onToggleSidebar,
  onOpenBai01,
}) => (
  <main className="flex-1 flex flex-col p-4 sm:p-8">
    <div className="mb-4">
      {/* Cùng vị trí với nút thu gọn ở /reading, /vocabulary: cách mép 12px (lg 20px), cách trên 18px. */}
      <SidebarTrigger
        ref={mobileMenuButtonRef}
        collapsed={sidebarCollapsed}
        onClick={onToggleSidebar}
        className="-ml-1 mt-0.5 sm:-ml-5 sm:-mt-3.5 lg:-ml-3"
      />
    </div>
    <div className="flex-1 flex items-center justify-center">
      <div
        role="status"
        className="rounded-panel border border-outline-variant bg-surface-container-lowest px-8 py-6 text-center animate-ui-enter"
      >
        <h1 className="font-label text-xl font-strong text-on-surface">Bài này sắp có</h1>
        <Button variant="primary-solid" size="lg" onClick={onOpenBai01} className="mt-4">
          Mở Bài 01
        </Button>
      </div>
    </div>
  </main>
);
