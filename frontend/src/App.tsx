import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MinimalHomepage, MinimalReadingView, Auth, Vocabulary, PhonicsPracticeView, Achievement, Library, Accessibility, Feedback } from './screens';
import { PdfReview } from './dev/pdf-review/PdfReview';
import { ToastNotice } from './components/common';
import type { ToastKind } from './components/common/ToastNotice';
import { ACHIEVEMENT_TOAST_ENABLED_KEY } from './data/achievements';

interface AppToast {
  kind: ToastKind;
  title: string;
  message: string;
  xpGained?: number;
}

function GamificationToastOutlet() {
  const [queue, setQueue] = useState<AppToast[]>([]);
  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<AppToast>).detail;
      if (!detail) return;
      if (detail.kind === 'achievement') {
        try {
          if (localStorage.getItem(ACHIEVEMENT_TOAST_ENABLED_KEY) === 'false') return;
        } catch {
          // ignore storage errors
        }
      }
      setQueue((prev) => [...prev, detail]);
    };
    window.addEventListener('gamification-toast', onToast);
    return () => window.removeEventListener('gamification-toast', onToast);
  }, []);
  const current = queue[0];
  return current ? <ToastNotice {...current} onClose={() => setQueue((prev) => prev.slice(1))} /> : null;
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
      <Routes>
        <Route path="/" element={<MinimalHomepage />} />
        <Route path="/vocabulary" element={<Vocabulary />} />
        <Route path="/library" element={<Library />} />
        <Route path="/reading" element={<MinimalReadingView />} />
        <Route path="/phonics" element={<PhonicsPracticeView />} />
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
    </BrowserRouter>
  );
}

export default App;