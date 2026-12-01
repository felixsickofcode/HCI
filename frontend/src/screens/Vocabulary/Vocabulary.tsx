import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { ReaderSidebar } from '../../components/layout/ReaderSidebar';
import { useAuth, useDocument } from '../../context';
import {
  ASSIST_DEFAULTS,
  DEFAULTS,
  FONT_STACKS,
  useOptionalDisplaySettings,
} from '../../context/DisplaySettingsProvider';
import { useVocabulary } from '../../hooks/useVocabulary';
import { dateBounds, type VocabularyFilters } from '../../lib/vocabulary';
import {
  VOCABULARY_META_CHANGED,
  VocabularyOrganizer,
  vocabularyMetaStore,
  type MasteryLevel,
  type VocabularySortMode,
  type VocabularyStatusFilter,
  type WordType,
} from '../../lib/vocabulary-meta';
import { isSpeechSupported } from '../../lib/speech';
import { VocabularyPronouncer, type ActiveSpeechTarget, type SpeakMode } from '../../lib/vocabulary-speech';
import { DeleteVocabularyDialog } from '../../components/vocabulary/DeleteVocabularyDialog';
import { VocabularyEmptyState } from '../../components/vocabulary/VocabularyEmptyState';
import { VocabularyFilterBar } from '../../components/vocabulary/VocabularyFilterBar';
import { VocabularySettingsDrawer } from '../../components/vocabulary/VocabularySettingsDrawer';
import { WordCard } from '../../components/vocabulary/WordCard';
import { resolveVocabularyTheme } from '../../components/vocabulary/vocabulary-theme';

const PAGE_SIZE = 20;
const FETCH_LIMIT = 100;

const overlayQuery = '(max-width: 767px)';
const isOverlay = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(overlayQuery).matches : false);
function subscribeOverlay(listener: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const query = window.matchMedia(overlayQuery);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

function getInitials(fullName?: string | null, email?: string | null): string {
  const clean = (fullName ?? '').trim();
  if (clean) {
    return clean
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }
  return email?.charAt(0).toUpperCase() || 'U';
}

export function Vocabulary() {
  const { document: currentDoc } = useDocument();
  const { user } = useAuth();
  const displayCtx = useOptionalDisplaySettings();
  const settings = displayCtx?.settings ?? DEFAULTS;
  const updateDisplay = useCallback(
    (patch: Partial<Omit<typeof DEFAULTS, 'focus'>>) => displayCtx?.update(patch),
    [displayCtx],
  );
  const resetDisplay = useCallback(() => displayCtx?.reset(), [displayCtx]);

  const theme = resolveVocabularyTheme(settings.theme);
  const narrow = useSyncExternalStore(subscribeOverlay, isOverlay);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // State lọc & sắp xếp từ khó (độc lập, không phụ thuộc nguồn/tiêu đề tài liệu)
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<VocabularyStatusFilter>('all');
  const [wordTypeFilter, setWordTypeFilter] = useState<'all' | WordType>('all');
  const [sortMode, setSortMode] = useState<VocabularySortMode>('review-first');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [pageIndex, setPageIndex] = useState(0);

  const [confirmation, setConfirmation] = useState<{ scope: string; total?: number }>();
  const [notice, setNotice] = useState<{ scope: string; text: string }>();
  const [metaRevision, setMetaRevision] = useState(0);

  // Điều khiển phát âm TTS
  const pronouncerRef = useRef<VocabularyPronouncer | null>(null);
  const [activeSpeech, setActiveSpeech] = useState<ActiveSpeechTarget | null>(null);

  useEffect(() => {
    const pronouncer = new VocabularyPronouncer(setActiveSpeech);
    pronouncerRef.current = pronouncer;
    return () => {
      pronouncer.destroy();
      pronouncerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const bump = () => setMetaRevision((v) => v + 1);
    window.addEventListener(VOCABULARY_META_CHANGED, bump);
    window.addEventListener('storage', bump);
    return () => {
      window.removeEventListener(VOCABULARY_META_CHANGED, bump);
      window.removeEventListener('storage', bump);
    };
  }, []);

  const { queryFilters, dateError } = useMemo(() => {
    try {
      const bounds = dateBounds(from, to);
      return {
        queryFilters: { ...bounds, skip: 0, limit: FETCH_LIMIT } as VocabularyFilters,
        dateError: '',
      };
    } catch (err) {
      return {
        queryFilters: undefined,
        dateError: (err as Error).message,
      };
    }
  }, [from, to]);

  const library = useVocabulary(queryFilters, { includeSources: false });
  const { scope, ownerKey, signedIn, ready, page, loading, busy, error } = library;

  // Khi mở bảng Cài đặt hiển thị, nhấn Escape để đóng gọn
  const modal = narrow && settingsOpen;
  useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.querySelector('dialog[open]')) {
        event.preventDefault();
        setSettingsOpen(false);
        triggerRef.current?.focus({ preventScroll: true });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [settingsOpen]);

  const metaMap = useMemo(() => {
    void metaRevision;
    return vocabularyMetaStore.getOwnerMap(ownerKey);
  }, [ownerKey, metaRevision]);

  const enrichedAll = useMemo(
    () => VocabularyOrganizer.enrichAll(page?.items ?? [], metaMap),
    [page?.items, metaMap],
  );

  const summaryCounts = useMemo(
    () => VocabularyOrganizer.summarize(enrichedAll),
    [enrichedAll],
  );

  const organizedItems = useMemo(
    () =>
      VocabularyOrganizer.filterAndSort(enrichedAll, {
        q: search,
        status: statusFilter,
        wordType: wordTypeFilter,
        sort: sortMode,
      }),
    [enrichedAll, search, statusFilter, wordTypeFilter, sortMode],
  );

  const totalPages = Math.max(1, Math.ceil(organizedItems.length / PAGE_SIZE));
  const safePageIndex = Math.min(pageIndex, totalPages - 1);
  const pagedItems = useMemo(
    () => organizedItems.slice(safePageIndex * PAGE_SIZE, (safePageIndex + 1) * PAGE_SIZE),
    [organizedItems, safePageIndex],
  );

  const resetAllFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setWordTypeFilter('all');
    setFrom('');
    setTo('');
    setPageIndex(0);
  };

  const handleSpeak = useCallback((entryId: string | number, text: string, mode: SpeakMode) => {
    pronouncerRef.current?.speak(entryId, text, mode);
  }, []);

  const handleChangeMastery = useCallback(
    (entryId: string | number, masteryLevel: MasteryLevel) => {
      try {
        vocabularyMetaStore.updateItem(ownerKey, entryId, { masteryLevel });
      } catch (err) {
        setNotice({ scope, text: err instanceof Error ? err.message : 'Chưa cập nhật được trạng thái.' });
      }
    },
    [ownerKey, scope],
  );

  const handleTogglePin = useCallback(
    (entryId: string | number, isPinned: boolean) => {
      try {
        vocabularyMetaStore.updateItem(ownerKey, entryId, { isPinned });
      } catch (err) {
        setNotice({ scope, text: err instanceof Error ? err.message : 'Chưa ghim được từ.' });
      }
    },
    [ownerKey, scope],
  );

  const handleChangeWordType = useCallback(
    (entryId: string | number, wordType: WordType) => {
      try {
        vocabularyMetaStore.updateItem(ownerKey, entryId, { wordType });
      } catch (err) {
        setNotice({ scope, text: err instanceof Error ? err.message : 'Chưa đổi được loại từ.' });
      }
    },
    [ownerKey, scope],
  );

  const handleSavePersonalNote = useCallback(
    (entryId: string | number, personalNote: string | null) => {
      vocabularyMetaStore.updateItem(ownerKey, entryId, { personalNote });
      setNotice({ scope, text: 'Đã lưu ghi chú cá nhân.' });
      return true;
    },
    [ownerKey, scope],
  );

  const canClear = library.corruptShelf || Boolean(page && (page.libraryTotal > 0 || page.lastRemoved));
  const isCompletelyEmpty = Boolean(page && page.libraryTotal === 0 && !from && !to);
  const speechSupported = isSpeechSupported();

  const shellVars = {
    backgroundColor: theme.bg,
    color: theme.fg,
    '--reader-bg': theme.bg,
    '--reader-fg': theme.fg,
    '--reader-secondary-text': theme.secondaryText,
    '--reader-sidebar-bg': theme.sidebarBg,
    '--reader-panel-bg': theme.panelBg,
    '--reader-surface-bg': theme.surfaceBg,
    '--reader-control-bg': theme.controlBg,
    '--reader-hover-bg': theme.hoverBg,
    '--reader-active-bg': theme.activeBg,
    '--reader-active-fg': theme.activeFg,
    '--reader-border': theme.border,
    '--reader-border-strong': theme.borderStrong,
    '--reader-accent': theme.accent,
    '--reader-accent-fg': theme.accentFg,
    '--reader-accent-soft': theme.accentSoft,
    '--reader-highlight-bg': theme.highlightBg,
    '--reader-highlight-fg': theme.highlightFg,
    '--reader-highlight-outline': theme.highlightOutline,
    '--reader-warning-bg': theme.warningBg,
    '--reader-warning-fg': theme.warningFg,
    '--reader-warning-border': theme.warningBorder,
    '--reader-error-bg': theme.errorBg,
    '--reader-error-fg': theme.errorFg,
    '--reader-tooltip-bg': theme.tooltipBg,
    '--reader-tooltip-fg': theme.tooltipFg,
    '--reader-brand-badge-bg': theme.brandBadgeBg,
    '--reader-brand-badge-fg': theme.brandBadgeFg,
    '--reader-brand-badge-border': theme.brandBadgeBorder,
    '--reader-brand-dot': theme.brandDot,
  } as React.CSSProperties;

  void ASSIST_DEFAULTS;

  return (
    <div
      className={`reader-shell antialiased flex h-screen overflow-hidden relative isolate ${
        settings.theme === 'cream' ? 'bg-paper-texture' : ''
      }`}
      style={shellVars}
    >
      <ReaderSidebar
        theme={theme}
        activeThemeKey={settings.theme}
        onSelectTheme={(k) => updateDisplay({ theme: k })}
        showSettingsButton={Boolean(displayCtx)}
        settingsOpen={settingsOpen}
        settingsControlsId="vocabulary-display-settings"
        onToggleSettings={() => setSettingsOpen((open) => !open)}
        settingsTriggerRef={triggerRef}
        inert={modal}
        creamSwatchBg="#FAF7F2"
      />

      <div className="flex h-screen min-w-0 flex-1 overflow-hidden font-body">
        {settingsOpen && displayCtx && (
          <>
            {modal && (
              <div
                aria-hidden="true"
                className="fixed inset-0 z-40 bg-black/30"
                onClick={() => setSettingsOpen(false)}
              />
            )}
            <div className={modal ? 'fixed inset-y-0 right-0 z-50 p-2' : 'order-last h-full shrink-0 py-4 pr-4'}>
              <VocabularySettingsDrawer
                settings={settings}
                theme={theme}
                modal={modal}
                closeRef={closeRef}
                onUpdate={updateDisplay}
                onReset={resetDisplay}
                onClose={() => {
                  setSettingsOpen(false);
                  triggerRef.current?.focus({ preventScroll: true });
                }}
              />
            </div>
          </>
        )}

        <main
          inert={modal || undefined}
          className="min-w-0 flex-1 overflow-y-auto"
          style={{
            fontFamily: settings.fontFamily === 'lexend' ? undefined : FONT_STACKS[settings.fontFamily],
          }}
        >
          <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
            {/* Editorial Header chuẩn DESIGN.md */}
            <header className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p
                  className="inline-flex items-center gap-2 font-label text-[11px] font-semibold uppercase tracking-[0.2em]"
                  style={{ color: theme.badgeText }}
                >
                  <span
                    aria-hidden="true"
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: theme.brandDot }}
                  />
                  <span>Từ điển cá nhân</span>
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <h1 className="font-headline text-3xl sm:text-4xl font-semibold tracking-tight" style={{ color: theme.fg }}>
                    Từ khó
                  </h1>
                  {page && page.libraryTotal > 0 && (
                    <span
                      className="rounded-full px-3 py-1 font-label text-xs font-semibold"
                      style={{ backgroundColor: theme.accentSoft, color: theme.activeFg }}
                    >
                      {page.libraryTotal} từ
                    </span>
                  )}
                </div>

                <p className="mt-2 max-w-xl text-sm leading-relaxed" style={{ color: theme.secondaryText }}>
                  Lưu lại những từ mới cùng câu ngữ cảnh để nghe lại và ôn tập mỗi ngày.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 font-label">
                {!ready ? (
                  <span
                    className="rounded-full px-3.5 py-2 text-xs font-medium"
                    style={{ backgroundColor: theme.panelBg, border: `1px solid ${theme.border}`, color: theme.secondaryText }}
                  >
                    Đang kiểm tra…
                  </span>
                ) : signedIn && user ? (
                  <span
                    className="inline-flex items-center gap-2 rounded-full py-1.5 pl-2 pr-3.5 text-xs font-medium"
                    style={{ backgroundColor: theme.panelBg, border: `1px solid ${theme.border}`, color: theme.fg }}
                  >
                    <span
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold"
                      style={{ backgroundColor: theme.surfaceBg, color: theme.activeFg }}
                    >
                      {getInitials(user.fullName, user.email)}
                    </span>
                    <span className="max-w-[140px] truncate">{user.fullName || user.email}</span>
                  </span>
                ) : (
                  <Link
                    to="/login"
                    state={{ from: '/vocabulary' }}
                    className="inline-flex items-center rounded-full px-4 py-2.5 text-xs font-medium transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: theme.panelBg,
                      border: `1px solid ${theme.border}`,
                      color: theme.fg,
                    }}
                  >
                    Khách · Đăng nhập để đồng bộ
                  </Link>
                )}

                <Link
                  to={currentDoc ? '/reading' : '/'}
                  aria-label={currentDoc ? 'Tiếp tục đọc' : 'Mở văn bản'}
                  className="inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-sm transition-transform active:scale-[0.98]"
                  style={{
                    background: theme.isDark
                      ? theme.accent
                      : `linear-gradient(90deg, ${theme.accent}, #3366CC)`,
                    color: theme.accentFg,
                  }}
                >
                  <span>{currentDoc ? 'Tiếp tục đọc' : 'Mở văn bản'}</span>
                  <span aria-hidden="true">→</span>
                </Link>
              </div>
            </header>

            {/* Thanh hoàn tác xóa từ gần nhất (hiển thị kể cả khi vừa xóa từ cuối cùng) */}
            {page?.lastRemoved && (
              <div
                className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl px-4 py-3 font-label text-sm"
                style={{
                  backgroundColor: theme.panelBg,
                  border: `1px solid ${theme.border}`,
                }}
              >
                <span role="status">Đã xóa “{page.lastRemoved.term}”.</span>
                <button
                  type="button"
                  disabled={busy}
                  className="font-semibold underline underline-offset-4 disabled:opacity-50"
                  style={{ color: theme.activeFg }}
                  onClick={async () => {
                    const word = page.lastRemoved!;
                    if (await library.restore(word.id)) {
                      setNotice({ scope, text: `Đã khôi phục “${word.term}”.` });
                    }
                  }}
                >
                  Hoàn tác
                </button>
              </div>
            )}

            {notice?.scope === scope && (
              <p role="status" className="mt-4 font-label text-sm font-medium" style={{ color: theme.activeFg }}>
                {notice.text}
              </p>
            )}

            {dateError && (
              <p role="alert" className="mt-5 font-label text-sm font-medium" style={{ color: theme.errorFg }}>
                {dateError}
              </p>
            )}

            {error && (
              <div
                role="alert"
                className="mt-5 rounded-2xl p-4 text-sm"
                style={{ backgroundColor: theme.errorBg, color: theme.errorFg }}
              >
                <p>{error}</p>
                <div className="mt-2 flex gap-4 font-label font-semibold">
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
                  counts={summaryCounts}
                  statusFilter={statusFilter}
                  sortMode={sortMode}
                  search={search}
                  wordTypeFilter={wordTypeFilter}
                  fromDate={from}
                  toDate={to}
                  theme={theme}
                  onStatusChange={(next) => {
                    setStatusFilter(next);
                    setPageIndex(0);
                  }}
                  onSortChange={(next) => {
                    setSortMode(next);
                    setPageIndex(0);
                  }}
                  onSearchChange={(q) => {
                    setSearch(q);
                    setPageIndex(0);
                  }}
                  onWordTypeChange={(wt) => {
                    setWordTypeFilter(wt);
                    setPageIndex(0);
                  }}
                  onFromDateChange={(val) => {
                    setFrom(val);
                    setPageIndex(0);
                  }}
                  onToDateChange={(val) => {
                    setTo(val);
                    setPageIndex(0);
                  }}
                  onResetFilters={resetAllFilters}
                />

                <p className="my-4 font-label text-xs font-medium" style={{ color: theme.secondaryText }}>
                  {organizedItems.length} từ/cụm từ phù hợp
                </p>

                {organizedItems.length === 0 ? (
                  <div
                    className="rounded-3xl px-6 py-12 text-center"
                    style={{
                      backgroundColor: theme.panelBg,
                      border: `1px dashed ${theme.borderStrong}`,
                    }}
                  >
                    <span
                      className="material-symbols-outlined text-3xl"
                      style={{ color: theme.secondaryText }}
                      aria-hidden="true"
                    >
                      search_off
                    </span>
                    <h2 className="mt-3 font-headline text-xl font-semibold" style={{ color: theme.fg }}>
                      Chưa tìm thấy từ phù hợp
                    </h2>
                    <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed" style={{ color: theme.secondaryText }}>
                      Thử đổi từ khóa tìm kiếm, trạng thái mức độ nhớ hoặc bỏ bộ lọc để xem lại toàn bộ danh sách.
                    </p>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="mt-5 rounded-full px-5 py-2 font-label text-xs font-semibold"
                      style={{
                        backgroundColor: theme.accentSoft,
                        color: theme.activeFg,
                      }}
                    >
                      Bỏ lọc
                    </button>
                  </div>
                ) : (
                  <ul className="space-y-4" aria-label="Danh sách từ khó">
                    {pagedItems.map((item) => (
                      <WordCard
                        key={item.id}
                        item={item}
                        theme={theme}
                        busy={Boolean(busy)}
                        speechSupported={speechSupported}
                        activeSpeech={activeSpeech}
                        onSpeak={handleSpeak}
                        onChangeMastery={handleChangeMastery}
                        onTogglePin={handleTogglePin}
                        onChangeWordType={handleChangeWordType}
                        onSavePersonalNote={handleSavePersonalNote}
                        onDelete={async (entryId) => {
                          pronouncerRef.current?.stop();
                          if (await library.remove(entryId)) setNotice(undefined);
                        }}
                      />
                    ))}
                  </ul>
                )}

                {organizedItems.length > PAGE_SIZE && (
                  <nav
                    aria-label="Phân trang danh sách từ khó"
                    className="mt-7 flex items-center justify-center gap-4 font-label text-xs font-semibold"
                  >
                    <button
                      type="button"
                      disabled={safePageIndex === 0 || busy}
                      onClick={() => setPageIndex((idx) => Math.max(0, idx - 1))}
                      className="rounded-full px-4 py-2 disabled:opacity-40"
                      style={{
                        backgroundColor: theme.panelBg,
                        border: `1px solid ${theme.border}`,
                        color: theme.fg,
                      }}
                    >
                      Trang trước
                    </button>
                    <span style={{ color: theme.secondaryText }}>
                      {safePageIndex + 1} / {totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePageIndex + 1 >= totalPages || busy}
                      onClick={() => setPageIndex((idx) => Math.min(totalPages - 1, idx + 1))}
                      className="rounded-full px-4 py-2 disabled:opacity-40"
                      style={{
                        backgroundColor: theme.panelBg,
                        border: `1px solid ${theme.border}`,
                        color: theme.fg,
                      }}
                    >
                      Trang sau
                    </button>
                  </nav>
                )}
              </>
            )}

            {/* Quản lý xóa toàn bộ: chỉ hiện khi có dữ liệu (hoặc lỗi kệ khách bị hỏng cần dọn) */}
            {canClear && (!isCompletelyEmpty || library.corruptShelf) && (
              <details
                className="mt-8 pt-4 font-label text-xs"
                style={{ borderTop: `1px solid ${theme.border}`, color: theme.secondaryText }}
              >
                <summary className="cursor-pointer select-none font-semibold">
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
                  className="mt-2 rounded-lg px-2.5 py-1.5 font-semibold text-error transition-colors hover:bg-error/10 disabled:opacity-40"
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
                  if (await library.remove(undefined, confirmation.total)) {
                    vocabularyMetaStore.clearOwner(ownerKey);
                    setConfirmation(undefined);
                    setNotice({ scope, text: 'Đã xóa toàn bộ danh sách Từ khó.' });
                    resetAllFilters();
                  }
                }}
              />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
