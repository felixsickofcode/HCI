import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MinimalHomepage, MinimalReadingView, ReadingHome, Auth, Vocabulary, PhonicsPracticeView, PhonicsProgressView, Achievement, Accessibility, Feedback } from './screens';
import { FreePracticeView } from './screens/PhonicsPractice/FreePracticeView';
import { PdfReview } from './dev/pdf-review/PdfReview';
import { ToastNotice } from './components/common';
import { PageTransition } from './components/layout';
import type { ToastKind } from './components/common/ToastNotice';
import { isAchievementNotificationsEnabled } from './data/achievements';

interface AppToast {
  id: number;
  kind: ToastKind;
  title: string;
  message: string;
  xpGained?: number;
  fastClosing?: boolean;
}

let nextToastId = 1;

function GamificationToastOutlet() {
  const [queue, setQueue] = useState<AppToast[]>([]);
  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<Omit<AppToast, 'id'>>).detail;
      if (!detail) return;
      if (detail.kind === 'achievement' && !isAchievementNotificationsEnabled()) {
        return;
      }
      setQueue((prev) => [...prev, { ...detail, id: nextToastId++ }]);
    };
    const onNotificationSettingChanged = () => {
      if (!isAchievementNotificationsEnabled()) {
        setQueue((prev) => prev.filter((item) => item.kind !== 'achievement'));
      }
    };
    const onFastClose = () => {
      setQueue((prev) => prev.map((item) => (item.kind === 'achievement' ? item : { ...item, fastClosing: true })));
    };
    window.addEventListener('gamification-toast', onToast);
    window.addEventListener('gamification-toast-fast-close', onFastClose);
    window.addEventListener('lexiease:achievement-notifications-changed', onNotificationSettingChanged);
    return () => {
      window.removeEventListener('gamification-toast', onToast);
      window.removeEventListener('gamification-toast-fast-close', onFastClose);
      window.removeEventListener('lexiease:achievement-notifications-changed', onNotificationSettingChanged);
    };
  }, []);
  const visible = queue.slice(-2);
  if (visible.length === 0) return null;
  return (
    <div className="pointer-events-none fixed left-1/2 top-[5.5rem] z-[110] w-[min(34rem,calc(100vw-1.5rem))] -translate-x-1/2">
      <div className="relative">
        {visible.map((item, idx) => {
          const isOlderBehind = visible.length === 2 && idx === 0;
          return (
            <div
              key={item.id}
              className={
                isOlderBehind
                  ? 'absolute inset-x-0 top-0 z-10 translate-y-2.5 scale-[0.96] opacity-60 blur-[0.5px] transition-all duration-200'
                  : 'relative z-20 transition-all duration-200'
              }
            >
              <ToastNotice
                kind={item.kind}
                title={item.title}
                message={item.message}
                xpGained={item.xpGained}
                stacked
                fastClosing={item.fastClosing}
                onClose={() => setQueue((prev) => prev.filter((t) => t.id !== item.id))}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function GlobalClickRipple() {
  const [ripples, setRipples] = useState<Array<{ id: number; x: number; y: number }>>([]);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let nextId = 0;
    const onPointerDown = (event: PointerEvent) => {
      const id = ++nextId;
      setRipples((prev) => [...prev.slice(-4), { id, x: event.clientX, y: event.clientY }]);
      window.setTimeout(() => {
        setRipples((prev) => prev.filter((item) => item.id !== id));
      }, 850);
    };
    window.addEventListener('pointerdown', onPointerDown);
    return () => window.removeEventListener('pointerdown', onPointerDown);
  }, []);

  return (
    <>
      {ripples.map((ripple) => (
        <span
          key={ripple.id}
          aria-hidden="true"
          style={{ left: ripple.x, top: ripple.y }}
          className="pointer-events-none fixed z-[120] h-9 w-9 animate-[click-ripple_850ms_ease-out_forwards] rounded-full border-2 border-primary/75 bg-primary/25"
        />
      ))}
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <GlobalClickRipple />
      <GamificationToastOutlet />
      <PageTransition>
        <Routes>
          <Route path="/" element={<MinimalHomepage />} />
          <Route path="/vocabulary" element={<Vocabulary />} />
          <Route path="/reading" element={<ReadingHome />} />
          <Route path="/reading/document" element={<MinimalReadingView />} />
          <Route path="/phonics" element={<PhonicsPracticeView />} />
          <Route path="/phonics/practice" element={<FreePracticeView />} />
          <Route path="/phonics/progress" element={<PhonicsProgressView />} />
          <Route path="/phonics/:lessonId" element={<PhonicsPracticeView />} />
          <Route path="/achievement" element={<Achievement />} />
          <Route path="/tro-nang" element={<Accessibility />} />
          <Route path="/gop-y" element={<Feedback />} />
          {import.meta.env.DEV && <Route path="/dev/pdf-review" element={<PdfReview />} />}
          <Route path="/auth" element={<Auth key="auth" initialMode="login" />} />
          <Route path="/login" element={<Auth key="login" initialMode="login" />} />
          <Route path="/register" element={<Auth key="register" initialMode="register" />} />
          {/* Support the Vietnamese paths from design links */}
          <Route path="/doc-sach-tap-trung" element={<Navigate to="/reading" replace />} />
          <Route path="/hoc-da-giac-quan" element={<Navigate to="/phonics" replace />} />
          <Route path="/hoc-am" element={<Navigate to="/phonics" replace />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </PageTransition>
    </BrowserRouter>
  );
}

export default App;
