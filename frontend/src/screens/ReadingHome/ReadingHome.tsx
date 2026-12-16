import React, { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Button, DocumentFormats, DropZoneInput, FeedbackBanner } from '../../components/common';
import { ReadingNav } from '../../components/layout/ReadingNav';
import { SidebarTrigger } from '../../components/layout/SidebarTrigger';
import { DocumentReplacementDialog } from '../../components/reading/DocumentReplacementDialog';
import { useAuth, useDocument } from '../../context';
import { useDocumentReplacement } from '../../hooks/useDocumentReplacement';
import { validateFile, validatePastedText } from '../../lib/document';
import { recordLearningEvent } from '../../lib/api';
import { buildReadingLessonText, getReadingLessons, type ReadingLesson } from '../../lib/reading-lessons';
import { filterReadingLessons, readLibraryFilters, readingLibrarySearch, type ReadingLibraryFilters as LibraryFilters } from '../../lib/reading-library';
import { ReadingLibraryFilters } from './components/ReadingLibraryFilters';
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
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = readLibraryFilters(searchParams);
  const documentHref = `/reading/document${readingLibrarySearch(filters)}`;
  const updateFilters = (next: LibraryFilters) => setSearchParams(readingLibrarySearch(next), { replace: true, preventScrollReset: true });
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
  const [ownTextOpen, setOwnTextOpen] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const extraction = useRef<AbortController | null>(null);
  const visibleLessons = filterReadingLessons(lessons, filters);
  const hasFilters = Boolean(filters.query || filters.level || filters.topic);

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
    if (document?.readingLessonId === lesson.id) {
      navigate(documentHref);
      return;
    }
    requestReplacement({ nextTitle: lesson.title, onConfirm: () => {
      submitArticle(lesson.title, buildReadingLessonText(lesson), lesson.id);
      void recordLearningEvent({
        eventKey: 'feature:library_visited',
        eventType: 'library_visited',
      }).catch(() => undefined);
      navigate(documentHref);
    } });
  }
  function openText() {
    const error = validatePastedText(text);
    if (error) { setInputError(error); return; }
    setInputError(null);
    requestReplacement({ nextTitle: 'Văn bản vừa dán', previewText: text, onConfirm: () => {
      try { submitPastedText(text); navigate(documentHref); }
      catch (error) { setInputError(error instanceof Error ? error.message : 'Bạn hãy thử mở lại văn bản.'); }
    } });
  }
  function openFile(file: File) {
    if (extraction.current) return;
    const error = validateFile(file);
    if (error) { setInputError(error); return; }
    setInputError(null);
    requestReplacement({ nextTitle: file.name, onConfirm: () => { void extractFile(file); } });
  }
  async function extractFile(file: File) {
    if (extraction.current) return;
    const controller = new AbortController();
    extraction.current = controller;
    setInputError(null); setFileName(file.name);
    try {
      await submitFile(file, controller.signal);
      if (!controller.signal.aborted) navigate(documentHref);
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
      <header className="sticky top-0 z-10 flex min-h-[72px] flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-background/95 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-8">
        <SidebarTrigger ref={sidebarTrigger} collapsed={desktopSidebar ? collapsed : !mobileSidebarOpen} onClick={handleSidebarToggle} className="-ml-2" />
      </header>
      <div className="mx-auto w-full max-w-6xl space-y-6 px-4 pb-10 pt-5 sm:px-6 lg:px-8">
        <ReadingLibraryHero />
        <section aria-labelledby="own-text-heading" className="space-y-3">
          <div>
            <h2 id="own-text-heading" className="text-xl font-strong leading-snug">Văn bản của bạn</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button type="button" variant="secondary" size="sm" icon={ownTextOpen ? 'expand_more' : 'expand_less'}
              disabled={fileName !== null} aria-expanded={ownTextOpen} aria-controls="reading-own-text"
              onClick={() => setOwnTextOpen(value => !value)}>Khung nhập liệu</Button>
            {document && <Link to={documentHref} className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 font-label text-sm font-emphasis text-on-primary transition-colors hover:bg-primary-container active:scale-[0.98] motion-reduce:transition-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Đọc tiếp<span className="material-symbols-outlined text-[20px]" aria-hidden="true">arrow_forward</span>
            </Link>}
          </div>
          <div
            id="reading-own-text"
            aria-hidden={!ownTextOpen || undefined}
            inert={!ownTextOpen}
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
              ownTextOpen ? 'grid-rows-[1fr] opacity-100 visible' : 'grid-rows-[0fr] opacity-0 invisible'
            }`}
          >
            <div className="min-h-0 overflow-hidden">
              <DropZoneInput className="!max-w-none" value={text} onChange={event => { setText(event.target.value); setInputError(null); }} onSubmit={openText}
                onFileSelect={file => void openFile(file)} onCancel={() => extraction.current?.abort()}
                isLoading={fileName !== null} fileName={fileName} error={inputError} uploadText="Tải tệp lên" />
              <DocumentFormats className="mx-auto" />
            </div>
          </div>
        </section>
        <section aria-labelledby="reading-library-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="reading-library-heading" className="text-2xl font-strong leading-snug">Bài đọc mẫu</h2>
          </div>
          <ReadingLibraryFilters filters={filters} lessons={lessons} onChange={updateFilters} />
          {loading && <p role="status" className="mt-5 text-base text-on-surface-variant">Đang tải bài đọc…</p>}
          {libraryError && <div role="alert" className="mt-5 space-y-3">
            <FeedbackBanner type="info" message={libraryError} />
            <Button variant="secondary" onClick={() => { setLibraryError(''); setLoading(true); setAttempt(value => value + 1); }}>Tải lại bài đọc</Button>
          </div>}
          <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-3">
            <p role="status" aria-live="polite" aria-atomic="true" className="text-base font-emphasis text-on-surface-variant">
              {!loading && !libraryError ? `${visibleLessons.length} bài đọc` : ''}
            </p>
            {hasFilters && <Button type="button" variant="ghost" size="sm" onClick={() => updateFilters({ query: '', level: '', topic: '' })}>Bỏ lọc</Button>}
          </div>
          {!loading && !libraryError && lessons.length === 0 && <p className="mt-4 max-w-prose text-base leading-relaxed text-on-surface-variant">Chưa có bài đọc mẫu; bạn có thể mở khung nhập văn bản ở trên.</p>}
          {!loading && !libraryError && lessons.length > 0 && visibleLessons.length === 0 && <p className="mt-4 max-w-prose text-base leading-relaxed text-on-surface-variant">Không tìm thấy bài phù hợp. Bạn có thể đổi từ khóa hoặc bỏ lọc.</p>}
          {!loading && !libraryError && <div className="mt-4 grid gap-4 md:grid-cols-2">
            {visibleLessons.map((lesson, index) => <ReadingLessonCard key={lesson.id} lesson={lesson} priority={index < 2} onOpen={openLesson} />)}
          </div>}
        </section>
      </div>
    </main>
    <DocumentReplacementDialog replacement={pendingReplacement} onCancel={cancelReplacement} onConfirm={confirmReplacement} />
  </div>;
};
