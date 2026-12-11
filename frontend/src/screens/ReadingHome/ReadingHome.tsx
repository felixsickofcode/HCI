import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Card, DropZoneInput, FeedbackBanner } from '../../components/common';
import { ReadingNav } from '../../components/layout/ReadingNav';
import { SidebarTrigger } from '../../components/layout/SidebarTrigger';
import { useAuth, useDocument } from '../../context';
import { buildReadingLessonText, getReadingLessons, type ReadingLesson } from '../../lib/reading-lessons';

export const ReadingHome: React.FC = () => {
  const { user, logout } = useAuth();
  const { document, submitArticle, submitPastedText, submitFile } = useDocument();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem('reader-nav-collapsed');
      return saved === null ? window.matchMedia('(max-width: 1023px)').matches : saved === '1';
    } catch { return true; }
  });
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

  const toggleSidebar = () => setCollapsed(value => {
    try { localStorage.setItem('reader-nav-collapsed', value ? '0' : '1'); } catch { /* use current state */ }
    return !value;
  });
  function openLesson(lesson: ReadingLesson) {
    submitArticle(lesson.title, buildReadingLessonText(lesson), lesson.id);
    navigate('/reading/document');
  }
  function openText() {
    try { submitPastedText(text); navigate('/reading/document'); }
    catch (error) { setInputError(error instanceof Error ? error.message : 'Bạn hãy thử mở lại văn bản.'); }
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
    <ReadingNav collapsed={collapsed} onToggleCollapsed={toggleSidebar} user={user} onLogout={logout} />
    <main className="min-w-0 flex-1 overflow-y-auto">
      <header className="flex min-h-[80px] items-center justify-between gap-4 px-4 sm:px-7">
        <SidebarTrigger collapsed={collapsed} onClick={toggleSidebar} />
        {document && <Link to="/reading/document" className="inline-flex min-h-[44px] items-center rounded-full px-4 text-primary underline underline-offset-4">Đọc tiếp</Link>}
      </header>
      <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-4 sm:px-8">
        <h1 className="font-headline text-4xl font-bold tracking-display">Hỗ trợ đọc</h1>
        <p className="mt-4 max-w-prose text-base leading-relaxed text-on-surface-variant">Chọn bài có sẵn hoặc dùng văn bản của bạn.</p>
        <section aria-labelledby="reading-library-heading" className="mt-10">
          <h2 id="reading-library-heading" className="text-2xl font-strong">Bài đọc có sẵn</h2>
          {loading && <p role="status" className="mt-5 text-base text-on-surface-variant">Đang tải bài đọc…</p>}
          {libraryError && <div className="mt-5 space-y-3">
            <FeedbackBanner type="info" message={libraryError} />
            <Button variant="secondary" onClick={() => { setLibraryError(''); setLoading(true); setAttempt(value => value + 1); }}>Tải lại bài đọc</Button>
          </div>}
          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            {lessons.map(lesson => <Card key={lesson.id} className="flex min-w-0 flex-col !p-5 motion-reduce:transition-none">
              <span className="material-symbols-outlined mb-4 flex h-14 w-14 items-center justify-center rounded-card bg-primary-fixed text-[30px] text-primary" aria-hidden="true">{lesson.icon}</span>
              <h3 className="text-xl font-strong leading-snug">{lesson.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-on-surface-variant">{lesson.sentences.length} câu · {lesson.questions.length} câu hỏi</p>
              <Button variant="secondary" className="mt-5 w-full" aria-label={`Chọn bài ${lesson.title}`} onClick={() => openLesson(lesson)}>Chọn bài</Button>
            </Card>)}
          </div>
        </section>
        <section aria-labelledby="own-text-heading" className="mt-12">
          <h2 id="own-text-heading" className="mb-5 text-2xl font-strong">Văn bản của bạn</h2>
          <DropZoneInput value={text} onChange={event => { setText(event.target.value); setInputError(null); }} onSubmit={openText}
            onFileSelect={file => void openFile(file)} onCancel={() => extraction.current?.abort()}
            isLoading={fileName !== null} fileName={fileName} error={inputError} uploadText="Tải tệp lên" />
          <p className="mt-3 text-sm leading-relaxed text-on-surface-variant">Word · PDF · Ảnh · Văn bản dán</p>
        </section>
      </div>
    </main>
  </div>;
};
