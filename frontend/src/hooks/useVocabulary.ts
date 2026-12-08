import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/auth-context';
import { tokenStore } from '../lib/api';
import {
  CorruptGuestShelfError, VOCABULARY_CHANGED, VOCABULARY_KEY,
  deleteGuestVocabulary, mutateGuest, readGuestShelf, quickSaveGuest,
  restoreGuestWord, updateGuestMeaning,
} from '../lib/vocabulary-guest-storage';
import {
  deleteVocabulary, fetchSources, fetchVocabulary, fetchAllVocabulary, queryString, restoreWord,
  updateMeaning, saveVocabulary, vocabularyError,
} from '../lib/vocabulary';
import { isAchievementNotificationsEnabled } from '../data/achievements';
import { recordLearningEvent } from '../lib/api';
import { filterGuestVocabulary, guestSources } from '../lib/vocabulary-selectors';
import type {
  MutationResult, SaveResult, VocabularyDraft, VocabularyFilters,
  VocabularyId, VocabularyEntry, VocabularyPage, VocabularySource,
} from '../types/vocabulary';

export interface UseVocabularyOptions {
  includeSources?: boolean;
  /** Load all API pages before applying filters that depend on local metadata. */
  loadAll?: boolean;
}

export interface UseVocabularyResult {
  scope: string;
  ownerKey: string;
  ready: boolean;
  signedIn: boolean;
  page?: VocabularyPage;
  sources: VocabularySource[];
  corruptShelf: boolean;
  loading: boolean;
  busy: boolean;
  error?: string;
  save: (draft: VocabularyDraft) => Promise<MutationResult<SaveResult>>;
  updateMeaning: (id: VocabularyId, meaning: string | null) => Promise<MutationResult<VocabularyEntry>>;
  remove: (id?: VocabularyId, expectedTotal?: number) => Promise<MutationResult<void>>;
  restore: (id: VocabularyId) => Promise<MutationResult<void>>;
  refresh: () => void;
}

interface LoadedVocabulary {
  key: string;
  corruptShelf?: boolean;
  page?: VocabularyPage;
  sources?: VocabularySource[];
  error?: string;
}

function guestQuery(query: string): VocabularyFilters {
  const params = new URLSearchParams(query);
  return {
    q: params.get('q') ?? undefined,
    sourceDocumentId: params.get('sourceDocumentId') ?? undefined,
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
    skip: Number(params.get('skip') ?? 0),
    limit: Number(params.get('limit') ?? 20),
  };
}

export function useVocabulary(filters?: VocabularyFilters, options?: UseVocabularyOptions): UseVocabularyResult {
  const includeSources = options?.includeSources ?? true;
  const loadAll = options?.loadAll ?? false;
  const { user, token, isLoading } = useAuth();
  const ready = !isLoading && (!token || !!user);
  const scope = !ready ? 'pending' : user ? 'user:' + user.id + ':' + token : 'guest';
  const ownerKey = !ready ? 'pending' : user ? 'user:' + user.id : 'guest';
  const query = filters === undefined ? undefined : queryString(filters);
  const key = JSON.stringify([scope, query, includeSources, loadAll]);
  const [revision, setRevision] = useState(0);
  const [loaded, setLoaded] = useState<LoadedVocabulary>();
  const [mutation, setMutation] = useState<{ scope: string; busy: boolean; error?: string }>();
  const requests = useRef(new Set<AbortController>());
  const busy = useRef(false);

  const refresh = useCallback(() => {
    setRevision(value => value + 1);
    setMutation(undefined);
  }, []);

  useEffect(() => {
    const controllers = requests.current;
    return () => {
      controllers.forEach(controller => controller.abort());
      controllers.clear();
      busy.current = false;
    };
  }, [scope]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === VOCABULARY_KEY || event.key === null) refresh();
    };
    window.addEventListener(VOCABULARY_CHANGED, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(VOCABULARY_CHANGED, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, [refresh]);

  useEffect(() => {
    if (!ready || query === undefined) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        let page: VocabularyPage;
        let sources: VocabularySource[];
        if (token) {
          const load = loadAll ? fetchAllVocabulary : fetchVocabulary;
          if (includeSources) {
            [page, sources] = await Promise.all([
              load(query, token, controller.signal),
              fetchSources(token, controller.signal),
            ]);
          } else {
            page = await load(query, token, controller.signal);
            sources = [];
          }
        } else {
          const { entries, lastRemoved } = readGuestShelf();
          const localFilters = guestQuery(query);
          page = filterGuestVocabulary(entries, loadAll ? { ...localFilters, skip: 0, limit: entries.length } : localFilters, lastRemoved);
          sources = includeSources ? guestSources(entries) : [];
        }
        if (!controller.signal.aborted) setLoaded({ key, page, sources });
      } catch (error) {
        if (!controller.signal.aborted) {
          setLoaded({ key, error: vocabularyError(error), corruptShelf: error instanceof CorruptGuestShelfError });
        }
      }
    }, 180);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [includeSources, loadAll, key, query, ready, token, revision]);

  const mutate = useCallback(async <T,>(
    operation: (signal: AbortSignal, assertScope: () => void) => Promise<T>,
  ): Promise<MutationResult<T>> => {
    if (!ready) return { ok: false, message: 'Phiên người dùng chưa sẵn sàng.' };
    if (busy.current) return { ok: false, message: 'Đang xử lý thao tác trước đó.' };
    const controller = new AbortController();
    requests.current.add(controller);
    busy.current = true;
    setMutation({ scope, busy: true });
    const assertScope = () => {
      if (controller.signal.aborted || tokenStore.get() !== token) {
        throw new DOMException('Account changed', 'AbortError');
      }
    };
    try {
      assertScope();
      const data = await operation(controller.signal, assertScope);
      assertScope();
      window.dispatchEvent(new Event(VOCABULARY_CHANGED));
      setMutation({ scope, busy: false });
      return { ok: true, data };
    } catch (error) {
      if (controller.signal.aborted || (error instanceof DOMException && error.name === 'AbortError')) {
        return { ok: false, cancelled: true, message: 'Thao tác đã được hủy.' };
      }
      const message = vocabularyError(error);
      setMutation({ scope, busy: false, error: message });
      return { ok: false, message };
    } finally {
      requests.current.delete(controller);
      if (!controller.signal.aborted) busy.current = false;
    }
  }, [ready, scope, token]);

  const save = useCallback((draft: VocabularyDraft) => mutate(async (signal, assertScope) => {
    if (token) {
      const result = await saveVocabulary(draft, token, signal);
      if (result.created) {
        try {
          localStorage.setItem('lexiease:nav-dot:vocabulary', '1');
          window.dispatchEvent(new Event('lexiease:nav-badges-changed'));
        } catch {
          // ignore storage errors
        }
        void recordLearningEvent({ eventKey: `vocab:${result.entry.id}`, eventType: 'vocab_saved' })
          .then((eventResult) => {
            if (!eventResult.accepted) return;
            if (eventResult.awardedXp >= 50) {
              if (isAchievementNotificationsEnabled()) {
                try {
                  localStorage.setItem('lexiease:nav-dot:achievement', '1');
                  window.dispatchEvent(new Event('lexiease:nav-badges-changed'));
                } catch {
                  // ignore storage errors
                }
              }
              window.dispatchEvent(new CustomEvent('gamification-toast', {
                detail: {
                  kind: 'achievement',
                  title: 'Bạn vừa mở khóa huy hiệu!',
                  message: `Lưu từ khó thành công và nhận +${eventResult.awardedXp} XP.`,
                  xpGained: eventResult.awardedXp,
                },
              }));
            } else {
              window.dispatchEvent(new CustomEvent('gamification-toast', {
                detail: {
                  kind: 'success',
                  title: 'Đã lưu từ khó!',
                  message: 'Từ mới đã được thêm vào sổ tay của bạn.',
                  xpGained: eventResult.awardedXp,
                },
              }));
            }
          })
          .catch(() => undefined);
      }
      return result;
    }
    return mutateGuest(() => { assertScope(); return quickSaveGuest(draft); });
  }), [mutate, token]);

  const editMeaning = useCallback((id: VocabularyId, meaning: string | null) => mutate(async (signal, assertScope) => {
    if (token) return updateMeaning(id, meaning, token, signal);
    return mutateGuest(() => { assertScope(); return updateGuestMeaning(id, meaning); });
  }), [mutate, token]);

  const restore = useCallback((id: VocabularyId) => mutate(async (signal, assertScope) => {
    if (token) await restoreWord(id, token, signal);
    else await mutateGuest(() => { assertScope(); restoreGuestWord(id); });
  }), [mutate, token]);

  const remove = useCallback((id?: VocabularyId, expectedTotal?: number) => mutate(async (signal, assertScope) => {
    if (token) await deleteVocabulary(token, signal, id, expectedTotal);
    else await mutateGuest(() => { assertScope(); deleteGuestVocabulary(id, expectedTotal); });
  }), [mutate, token]);

  const current = loaded?.key === key ? loaded : undefined;
  return {
    scope, ownerKey, ready, signedIn: !!user, save, updateMeaning: editMeaning, remove, restore, refresh,
    page: current?.page, sources: current?.sources ?? [],
    corruptShelf: current?.corruptShelf === true,
    loading: !ready || (query !== undefined && !current),
    error: (mutation?.scope === scope ? mutation.error : undefined) || current?.error,
    busy: mutation?.scope === scope && mutation.busy === true,
  };
}
