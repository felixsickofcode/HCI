import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, DocumentFormats, DropZoneInput, FeedbackBanner } from '../../components/common';
import { ReadingNav } from '../../components/layout/ReadingNav';
import { SidebarTrigger } from '../../components/layout/SidebarTrigger';
import { DocumentReplacementDialog } from '../../components/reading/DocumentReplacementDialog';
import { useAuth, useDocument } from '../../context';
import { useDocumentReplacement } from '../../hooks/useDocumentReplacement';
import { validatePastedText } from '../../lib/document';
import { buildReadingLessonText, getReadingLessons, type ReadingLesson } from '../../lib/reading-lessons';
import { ReadingLibraryHero } from './components/ReadingLibraryHero';
import { ReadingLessonCard } from './components/ReadingLessonCard';

const DESKTOP_SIDEBAR_QUERY = '(min-width: 1024px)';
const isDesktopSidebar = () => typeof window.matchMedia !== 'function' || window.matchMedia(DESKTOP_SIDEBAR_QUERY).matches;
function subscribeSidebar(listener: () => void) {
  const query = window.matchMedia?.(DESKTOP_SIDEBAR_QUERY);
  query?.addEventListener('change', listener);
  return () => query?.removeEventListener('change', listener);
}

export const ReadingHome: React.FC = () => {
  const { user, logout } = useAuth();
  const { document, submitArticle, submitPastedText, submitFile } = useDocument();
  const { pendingReplacement, requestReplacement, cancelReplacement, confirmReplacement } = useDocumentReplacement();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem('reader-nav-collapsed');
      return saved === null ? window.matchMedia('(max-width: 1023px)').matches : saved === '1';
    } catch { return true; }
  });
  const desktopSidebar = useSyncExternalStore(subscribeSidebar, isDesktopSidebar);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const sidebarTrigger = useRef<HTMLButtonElement>(null);
  const wasMobileOpen = useRef(false);
  const [lessons, setLessons] = useState<ReadingLesson[]>([]);
  const [libraryError, setLibraryError] = useState('');
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [text, setText] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const extraction = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    getReadingLessons(controller.signal).then(result => {
      if (!controller.signal.aborted) setLessons(result.items);
    }).catch(() => {
      if (!controller.signal.aborted) setLibraryError('Chưa tải được bài đọc. Bạn có thể tải lại hoặc mở văn bản của mình.');
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [attempt]);
  useEffect(() => () => extraction.current?.abort(), []);
  useEffect(() => {
    if (mobileSidebarOpen) { wasMobileOpen.current = true; return; }
    if (wasMobileOpen.current) {
      wasMobileOpen.current = false;
      sidebarTrigger.current?.focus({ preventScroll: true });
    }
  }, [mobileSidebarOpen]);

  const toggleSidebar = () => setCollapsed(value => {
    try { localStorage.setItem('reader-nav-collapsed', value ? '0' : '1'); } catch { /* use current state */ }
    return !value;
  });
  const handleSidebarToggle = () => {
    if (desktopSidebar) toggleSidebar();
    else setMobileSidebarOpen(value => !value);
  };
  function openLesson(lesson: ReadingLesson) {
    requestReplacement({ nextTitle: lesson.title, onConfirm: () => {
      submitArticle(lesson.title, buildReadingLessonText(lesson), lesson.id);
      navigate('/reading/document');
    } });
  }
  function openText() {
    const error = validatePastedText(text);
    if (error) { setInputError(error); return; }
    setInputError(null);
    requestReplacement({ nextTitle: 'Văn bản vừa dán', previewText: text, onConfirm: () => {
      try { submitPastedText(text); navigate('/reading/document'); }
      catch (error) { setInputError(error instanceof Error ? error.message : 'Bạn hãy thử mở lại văn bản.'); }
    } });
  }
  async function openFile(file: File) {
    if (extraction.current) return;
    const controller = new AbortController();
    extraction.current = controller;
    setInputError(null); setFileName(file.name);
    try {
      await submitFile(file, controller.signal);
      if (!controller.signal.aborted) navigate('/reading/document');
    } catch (error) {
      if (!controller.signal.aborted) setInputError(error instanceof Error ? error.message : 'Chưa mở được tệp. Bạn hãy thử lại.');
    } finally {
      if (extraction.current === controller) { extraction.current = null; setFileName(null); }
    }
  }

  return <div className="flex h-dvh overflow-hidden bg-background text-on-surface font-body">
    <ReadingNav collapsed={collapsed} onToggleCollapsed={handleSidebarToggle} user={user} onLogout={logout}
      responsiveDrawer mobileOpen={mobileSidebarOpen} onCloseMobile={() => setMobileSidebarOpen(false)} />
    <main className="min-w-0 flex-1 overflow-y-auto" inert={!desktopSidebar && mobileSidebarOpen}>
      <header className="sticky top-0 z-10 flex min-h-[72px] flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-outline-variant bg-background/95 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-8">
        <SidebarTrigger ref={sidebarTrigger} collapsed={desktopSidebar ? collapsed : !mobileSidebarOpen} onClick={handleSidebarToggle} className="-ml-2" />
        {document && <Link to="/reading/document" className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-primary bg-primary px-4 py-2 font-label text-sm font-emphasis text-on-primary transition-colors hover:border-primary-container hover:bg-primary-container motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
          Đọc tiếp<span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
        </Link>}
      </header>
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-10 pt-5 sm:px-6 lg:px-8">
        <ReadingLibraryHero />
        <section aria-labelledby="reading-library-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="reading-library-heading" className="text-2xl font-strong leading-snug">Bài đọc có sẵn</h2>
            {!loading && !libraryError && <span className="rounded-full bg-surface-container-low px-3 py-1.5 text-sm leading-relaxed text-on-surface-variant">{lessons.length} bài đọc</span>}
          </div>
          {loading && <p role="status" className="mt-5 text-base text-on-surface-variant">Đang tải bài đọc…</p>}
          {libraryError && <div role="alert" className="mt-5 space-y-3">
            <FeedbackBanner type="info" message={libraryError} />
            <Button variant="secondary" onClick={() => { setLibraryError(''); setLoading(true); setAttempt(value => value + 1); }}>Tải lại bài đọc</Button>
          </div>}
          {!loading && !libraryError && lessons.length === 0 && <p role="status" className="mt-5 max-w-prose text-base leading-relaxed text-on-surface-variant">Chưa có bài đọc có sẵn; bạn có thể dùng văn bản của mình bên dưới.</p>}
          <div className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            {lessons.map((lesson, index) => <ReadingLessonCard key={lesson.id} lesson={lesson} featured={index === 0} onOpen={openLesson} />)}
          </div>
        </section>
        <section aria-labelledby="own-text-heading">
          <Card hoverable={false} className="!p-5 !shadow-none motion-reduce:transition-none sm:!p-6">
            <h2 id="own-text-heading" className="text-2xl font-strong leading-snug">Văn bản của bạn</h2>
            <p className="mt-2 max-w-prose text-base leading-relaxed text-on-surface-variant">Dán văn bản hoặc tải tài liệu để đọc.</p>
            <DropZoneInput className="mt-4 !max-w-none" value={text} onChange={event => { setText(event.target.value); setInputError(null); }} onSubmit={openText}
              onFileSelect={file => void openFile(file)} onCancel={() => extraction.current?.abort()}
              isLoading={fileName !== null} fileName={fileName} error={inputError} uploadText="Tải tệp lên" />
            <DocumentFormats className="mx-auto" />
          </Card>
        </section>
      </div>
    </main>
    <DocumentReplacementDialog replacement={pendingReplacement} onCancel={cancelReplacement} onConfirm={confirmReplacement} />
  </div>;
};
