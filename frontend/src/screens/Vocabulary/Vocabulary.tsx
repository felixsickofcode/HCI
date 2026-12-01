import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ReadingNav } from '../MinimalReadingView/components/ReadingNav';
import { buildReaderShellVars } from '../MinimalReadingView/reader-theme';
import '../MinimalReadingView/reader-layout.css';
import { useAuth, useDocument } from '../../context';
import {
  FONT_STACKS,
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

export function Vocabulary() {
  const { document: currentDoc } = useDocument();
  const { user, logout } = useAuth();
  const { settings } = useDisplaySettings();
  const theme = resolveVocabularyTheme(settings.theme);
  const [navCollapsed, setNavCollapsed] = useState(() => {
    try {
      const saved = localStorage.getItem(NAV_STORAGE_KEY);
      if (saved !== null) return saved === '1';
    } catch {
      // Use the viewport default when browser storage is unavailable.
    }
    return window.innerWidth < 1024;
  });
  const toggleNavCollapsed = () => {
    setNavCollapsed(current => {
      const next = !current;
      try {
        localStorage.setItem(NAV_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Navigation remains usable without persisted preferences.
      }
      return next;
    });
  };

  const { filters, updateFilters, resetFilters, pageIndex, setPageIndex, queryFilters, dateError } = useVocabularyFilters();
  const library = useVocabulary(queryFilters, { includeSources: false, loadAll: true });
  const { scope, ownerKey, signedIn, ready, page, loading, busy, error } = library;
  const meta = useVocabularyMeta(ownerKey);
  const speech = useVocabularySpeech(scope);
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
      style={buildReaderShellVars(theme)}
    >
      <ReadingNav
        collapsed={navCollapsed}
        onToggleCollapsed={toggleNavCollapsed}
        theme={theme}
        user={user}
        onLogout={logout}
      />

      <div className="flex h-full min-w-0 flex-1 overflow-hidden font-body">
        <main
          aria-label="Danh sách từ khó"
          className="min-w-0 flex-1 overflow-y-auto"
          style={{ fontFamily: FONT_STACKS[settings.fontFamily] }}
        >
          <div className="mx-auto max-w-5xl px-4 pb-16 pt-8 sm:px-8 sm:pt-10">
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
              <p role={notice.kind === 'error' ? 'alert' : 'status'} className="mt-4 font-label text-sm font-medium" style={{ color: notice.kind === 'error' ? theme.errorFg : theme.activeFg }}>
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
    </div>
  );
}
