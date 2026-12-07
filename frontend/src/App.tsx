import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { MinimalHomepage, MinimalReadingView, Auth, Vocabulary, PhonicsPracticeView, Achievement, Library, Accessibility, Feedback } from './screens';
import { PdfReview } from './dev/pdf-review/PdfReview';
import { ToastNotice } from './components/common';
import type { ToastKind } from './components/common/ToastNotice';

interface AppToast {
  kind: ToastKind;
  title: string;
  message: string;
  xpGained?: number;
}

function GamificationToastOutlet() {
  const [toast, setToast] = useState<AppToast | null>(null);
  useEffect(() => {
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<AppToast>).detail;
      if (detail) setToast(detail);
    };
    window.addEventListener('gamification-toast', onToast);
    return () => window.removeEventListener('gamification-toast', onToast);
  }, []);
  return toast ? <ToastNotice {...toast} onClose={() => setToast(null)} /> : null;
}

function App() {
  return (
    <BrowserRouter>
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