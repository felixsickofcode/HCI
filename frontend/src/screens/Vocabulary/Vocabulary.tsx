import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ReadingNav } from '../MinimalReadingView/components/ReadingNav';
import { SidebarTrigger } from '../../components/layout/SidebarTrigger';
import { buildReaderShellVars } from '../MinimalReadingView/reader-theme';
import { AppearancePanel } from '../MinimalReadingView/components/AppearancePanel';
import { ReadingPanel } from '../MinimalReadingView/components/ReadingPanel';
import { ToolRail } from '../MinimalReadingView/components/ToolRail';
import '../MinimalReadingView/reader-layout.css';
import './vocabulary.css';
import { useAuth, useDocument } from '../../context';
import {
  FONT_STACKS,
  DEFAULTS,
  ASSIST_DEFAULTS,
  columnChToPx,
  useDisplaySettings,
} from '../../context/DisplaySettingsProvider';
import { useVocabulary } from '../../hooks/useVocabulary';
import { useVocabularyFilters, useVocabularyResults } from '../../hooks/useVocabularyFilters';
import { useVocabularyMeta } from '../../hooks/useVocabularyMeta';
import { useVocabularySpeech } from '../../hooks/useVocabularySpeech';
import { enrichAll } from '../../lib/vocabulary-selectors';
import type { MutationResult } from '../../types/vocabulary';
import { DeleteVocabularyDialog } from '../../components/vocabulary/DeleteVocabularyDialog';
import { VocabularyEmptyState } from '../../components/vocabulary/VocabularyEmptyState';
import { VocabularyFilterBar } from '../../components/vocabulary/VocabularyFilterBar';
import { VocabularyHeader } from '../../components/vocabulary/VocabularyHeader';
import { VocabularyList } from '../../components/vocabulary/VocabularyList';
import { VocabularyPagination } from '../../components/vocabulary/VocabularyPagination';
import { resolveVocabularyTheme } from '../../components/vocabulary/vocabulary-theme';

const NAV_STORAGE_KEY = 'reader-nav-collapsed';
const OVERLAY_QUERY = '(max-width: 767px)';
const isOverlay = () => window.matchMedia(OVERLAY_QUERY).matches;
function subscribeOverlay(listener: () => void) {
  const query = window.matchMedia(OVERLAY_QUERY);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}
const APPEARANCE_TOOLS = [{ key: 'appearance', label: 'Giao diện', icon: 'palette' }];

export function Vocabulary() {
  const { document: currentDoc } = useDocument();
  const { user, logout } = useAuth();
  const { settings, assist, update, updateAssist } = useDisplaySettings();
  const theme = resolveVocabularyTheme(settings.theme);
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const narrow = useSyncExternalStore(subscribeOverlay, isOverlay);
  const modal = narrow && appearanceOpen;
  const mobileTriggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const railRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const focusAfterToggle = useRef(false);
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem(NAV_STORAGE_KEY);
      if (saved !== null) return saved === '1';
    } catch {
      // Use the viewport default when browser storage is unavailable.
    }
    return window.innerWidth < 1024;
  });
  const changeNavCollapsed = (collapsed: boolean) => {
    setNavCollapsed(collapsed);
    try {
      localStorage.setItem(NAV_STORAGE_KEY, collapsed ? '1' : '0');
    } catch {
      // Navigation remains usable without persisted preferences.
    }
  };
  const toggleNavCollapsed = () => {
    if (navCollapsed) setAppearanceOpen(false);
    changeNavCollapsed(!navCollapsed);
  };
  const toggleAppearance = () => {
    focusAfterToggle.current = true;
    if (!appearanceOpen) changeNavCollapsed(true);
    setAppearanceOpen(!appearanceOpen);
  };
  const closeAppearance = () => {
    focusAfterToggle.current = true;
    setAppearanceOpen(false);
  };

  useLayoutEffect(() => {
    if (!focusAfterToggle.current) return;
    focusAfterToggle.current = false;
    if (appearanceOpen) closeRef.current?.focus({ preventScroll: true });
    else (narrow ? mobileTriggerRef.current : railRefs.current.appearance)?.focus({ preventScroll: true });
  }, [appearanceOpen, narrow]);

  useEffect(() => {
    if (!appearanceOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || document.querySelector('[role="dialog"]:not(#vocabulary-display-settings)')) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        focusAfterToggle.current = true;
        setAppearanceOpen(false);
      }
      if (modal && event.key === 'Tab') {
        const controls = closeRef.current?.closest('aside')?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)');
        if (!controls?.length) return;
        const first = controls[0];
        const last = controls[controls.length - 1];
        if (document.activeElement === (event.shiftKey ? first : last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [appearanceOpen, modal]);

  const readingStyle = {
    fontFamily: FONT_STACKS[settings.fontFamily],
    '--vocabulary-font-family': FONT_STACKS[settings.fontFamily],
    '--vocabulary-font-size': `${settings.fontSize}px`,
    '--vocabulary-line-height': settings.lineHeight,
    '--vocabulary-letter-spacing': `${settings.letterSpacing}em`,
    '--vocabulary-word-spacing': `${assist.wordSpacing}em`,
  } as CSSProperties;

  const { filters, updateFilters, resetFilters, pageIndex, setPageIndex, queryFilters, dateError } = useVocabularyFilters();
  const library = useVocabulary(queryFilters, { includeSources: false, loadAll: true });
  const { scope, ownerKey, signedIn, ready, page, loading, busy, error } = library;
  const meta = useVocabularyMeta(ownerKey);
  const speech = useVocabularySpeech(scope, settings.speech);
  const enrichedItems = useMemo(() => enrichAll(page?.items ?? [], meta.entries), [page?.items, meta.entries]);
  const results = useVocabularyResults(enrichedItems, filters, pageIndex);
  const [confirmation, setConfirmation] = useState<{ scope: string; total?: number }>();
  const [notice, setNotice] = useState<{ scope: string; text: string; kind?: 'error' }>();

  const reportMetaResult = (result: MutationResult<unknown>) => {
    if (!result.ok) setNotice({ scope, text: result.message, kind: 'error' });
  };

  const canClear = library.corruptShelf || Boolean(page && (page.libraryTotal > 0 || page.lastRemoved));
  const isCompletelyEmpty = Boolean(page && page.libraryTotal === 0 && !filters.from && !filters.to);

  return (
    <div
      className="reader-shell antialiased flex h-screen overflow-hidden relative isolate"
      style={buildReaderShellVars()}
    >
      <div className="flex h-full shrink-0" inert={modal}>
        <ReadingNav
          collapsed={navCollapsed}
          onToggleCollapsed={toggleNavCollapsed}
          user={user}
          onLogout={logout}
        />
      </div>

      <div className="flex h-full min-w-0 flex-1 overflow-hidden font-body" inert={modal}>
        <main
          aria-label="Danh sách từ khó"
          className="min-w-0 flex-1 overflow-y-auto"
          style={readingStyle}
        >
          {/* Nút thu gọn thanh bên ở góc trên trái, cùng vị trí với trang đọc. */}
          <div className="flex px-3 pt-[18px] lg:px-5">
            <SidebarTrigger collapsed={navCollapsed} onClick={toggleNavCollapsed} />
          </div>
          <div className="mx-auto px-4 pb-16 pt-2 sm:px-8 sm:pt-4" style={{ maxWidth: columnChToPx(settings.columnWidth) }}>
            {narrow && (
              <div className="mb-4 flex justify-end">
                <button
                  ref={mobileTriggerRef}
                  type="button"
                  aria-label="Giao diện"
                  aria-controls="vocabulary-display-settings"
                  aria-expanded={appearanceOpen}
                  onClick={toggleAppearance}
                  className="reader-surface-btn inline-flex min-h-11 items-center gap-2 rounded-card px-3 font-label text-sm"
                >
                  <span className="material-symbols-outlined" aria-hidden="true">palette</span>
                  Giao diện
                </button>
              </div>
            )}
            {/* Editorial Header chuẩn DESIGN.md */}
            <VocabularyHeader
              total={page?.libraryTotal ?? 0}
              user={user}
              ready={ready}
              hasActiveDocument={Boolean(currentDoc)}
              theme={theme}
            />

            {/* Thanh hoàn tác xóa từ gần nhất (hiển thị kể cả khi vừa xóa từ cuối cùng) */}
            {page?.lastRemoved && (
              <div
                className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-card px-4 py-3 font-label text-sm"
                style={{
                  backgroundColor: theme.panelBg,
                  border: `1px solid ${theme.border}`,
                }}
              >
                <span role="status">Đã xóa “{page.lastRemoved.term}”.</span>
                <button
                  type="button"
                  disabled={busy}
                  className="font-strong underline underline-offset-4 disabled:opacity-50"
                  style={{ color: theme.activeFg }}
                  onClick={async () => {
                    const word = page.lastRemoved!;
                    const result = await library.restore(word.id);
                    if (result.ok) {
                      setNotice({ scope, text: `Đã khôi phục “${word.term}”.` });
                    }
                  }}
                >
                  Hoàn tác
                </button>
              </div>
            )}

            {notice?.scope === scope && (
              <p role={notice.kind === 'error' ? 'alert' : 'status'} className="mt-4 font-label text-sm font-emphasis" style={{ color: notice.kind === 'error' ? theme.errorFg : theme.activeFg }}>
                {notice.text}
              </p>
            )}

            {dateError && (
              <p role="alert" className="mt-5 font-label text-sm font-emphasis" style={{ color: theme.errorFg }}>
                {dateError}
              </p>
            )}

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-card p-4 text-sm"
                style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}
              >
                <p>{error}</p>
                <div className="mt-2 flex gap-4 font-label font-strong">
                  <button type="button" onClick={library.refresh} className="underline">
                    Thử lại
                  </button>
                  {signedIn && (
                    <Link to="/login" state={{ from: '/vocabulary' }} className="underline">
                      Đăng nhập lại
                    </Link>
                  )}
                </div>
              </div>
            )}

            {!dateError && loading && (
              <p role="status" className="py-14 text-center font-label text-sm" style={{ color: theme.secondaryText }}>
                Đang tải danh sách từ khó…
              </p>
            )}

            {/* Trạng thái rỗng hoàn toàn: ẩn thanh lọc & xóa toàn bộ, hiện thẻ dẫn hướng trực quan */}
            {!dateError && !loading && page && isCompletelyEmpty && (
              <VocabularyEmptyState hasActiveDocument={Boolean(currentDoc)} theme={theme} />
            )}

            {/* Trạng thái đã có từ: hiện thanh lọc/sắp xếp + danh sách thẻ từ */}
            {!dateError && !loading && page && !isCompletelyEmpty && (
              <>
                <VocabularyFilterBar
                  counts={results.counts}
                  filters={filters}
                  theme={theme}
                  onFiltersChange={updateFilters}
                  onResetFilters={resetFilters}
                />

                <VocabularyList
                  items={results.items}
                  total={results.total}
                  theme={theme}
                  busy={busy}
                  speechSupported={speech.supported}
                  activeSpeech={speech.active}
                  onSpeak={speech.speak}
                  onChangeMastery={(id, masteryLevel) => reportMetaResult(meta.updateItem(id, { masteryLevel }))}
                  onTogglePin={(id, isPinned) => reportMetaResult(meta.updateItem(id, { isPinned }))}
                  onChangeWordType={(id, wordType) => reportMetaResult(meta.updateItem(id, { wordType }))}
                  onSavePersonalNote={(id, personalNote) => {
                    const result = meta.updateItem(id, { personalNote });
                    if (result.ok) setNotice({ scope, text: 'Đã lưu ghi chú cá nhân.' });
                    return result;
                  }}
                  onDelete={async id => {
                    speech.stop();
                    const result = await library.remove(id);
                    if (result.ok) setNotice(undefined);
                  }}
                  onResetFilters={resetFilters}
                />

                <VocabularyPagination
                  pageIndex={results.pageIndex}
                  totalPages={results.totalPages}
                  busy={busy}
                  theme={theme}
                  onPageChange={setPageIndex}
                />
              </>
            )}

            {/* Quản lý xóa toàn bộ: chỉ hiện khi có dữ liệu (hoặc lỗi kệ khách bị hỏng cần dọn) */}
            {canClear && (!isCompletelyEmpty || library.corruptShelf) && (
              <details
                className="mt-8 pt-4 font-label text-sm"
                style={{ borderTop: `1px solid ${theme.border}`, color: theme.secondaryText }}
              >
                <summary className="cursor-pointer select-none font-strong">
                  Quản lý danh sách
                </summary>
                <p className="mt-2.5 leading-relaxed">
                  Bạn có thể hoàn tác lần xóa 1 từ gần nhất hoặc dọn sạch toàn bộ danh sách Từ khó.
                </p>
                <button
                  type="button"
                  disabled={!ready || busy || !canClear}
                  onClick={() => {
                    library.refresh();
                    setConfirmation({ scope, total: page?.libraryTotal });
                  }}
                  className="mt-2 rounded-control px-2.5 py-1.5 font-strong text-error transition-colors hover:bg-error/10 disabled:opacity-40"
                >
                  Xóa toàn bộ từ khó
                </button>
              </details>
            )}

            {confirmation?.scope === scope && (
              <DeleteVocabularyDialog
                total={confirmation.total}
                signedIn={signedIn}
                busy={Boolean(busy)}
                error={error}
                theme={theme}
                onClose={() => setConfirmation(undefined)}
                onDelete={async () => {
                  const result = await library.remove(undefined, confirmation.total);
                  if (result.ok) {
                    const cleared = meta.clear();
                    if (!cleared.ok) {
                      setNotice({ scope, text: cleared.message, kind: 'error' });
                      setConfirmation(undefined);
                      return;
                    }
                    setConfirmation(undefined);
                    setNotice({ scope, text: 'Đã xóa toàn bộ danh sách Từ khó.' });
                    resetFilters();
                  }
                }}
              />
            )}
          </div>
        </main>
      </div>

      {modal && (
        <div aria-hidden="true" className="fixed inset-0 z-40 bg-black/30" onClick={closeAppearance} />
      )}
      <ReadingPanel
        id="vocabulary-display-settings"
        title="Giao diện"
        theme={theme}
        modal={narrow}
        open={appearanceOpen}
        onClose={closeAppearance}
        closeRef={closeRef}
        footer={(
          <button
            type="button"
            className="min-h-11 w-full rounded-card font-label text-sm"
            style={{ color: theme.secondaryText }}
            onClick={() => {
              update({
                fontFamily: DEFAULTS.fontFamily,
                fontSize: DEFAULTS.fontSize,
                lineHeight: DEFAULTS.lineHeight,
                letterSpacing: DEFAULTS.letterSpacing,
                theme: DEFAULTS.theme,
                columnWidth: DEFAULTS.columnWidth,
              });
              updateAssist({ wordSpacing: ASSIST_DEFAULTS.wordSpacing });
            }}
          >
            Đặt lại mặc định
          </button>
        )}
      >
        <AppearancePanel
          settings={settings}
          assist={assist}
          theme={theme}
          onChange={update}
          onAssistChange={updateAssist}
        />
      </ReadingPanel>
      {!narrow && (
        <ToolRail
          tools={APPEARANCE_TOOLS}
          activeKey={appearanceOpen ? 'appearance' : null}
          onPick={toggleAppearance}
          theme={theme}
          buttonRefs={railRefs}
        />
      )}
    </div>
  );
}
