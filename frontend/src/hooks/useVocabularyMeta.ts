import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { VOCABULARY_META_CHANGED, VOCABULARY_META_KEY, vocabularyMetaStore } from '../lib/vocabulary-meta';
import type { MutationResult, VocabularyId, VocabularyItemMeta } from '../types/vocabulary';

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === VOCABULARY_META_KEY || event.key === null) listener();
  };
  window.addEventListener(VOCABULARY_META_CHANGED, listener);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(VOCABULARY_META_CHANGED, listener);
    window.removeEventListener('storage', onStorage);
  };
}

const getSnapshot = () => vocabularyMetaStore.getSnapshot();
const getServerSnapshot = () => null;

export function useVocabularyMeta(ownerKey: string) {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const entries = useMemo(() => {
    // getOwnerMap sanitizes persisted data; the raw snapshot is a stable change signal.
    void snapshot;
    return vocabularyMetaStore.getOwnerMap(ownerKey);
  }, [ownerKey, snapshot]);

  const updateItem = useCallback((id: VocabularyId, patch: Partial<Omit<VocabularyItemMeta, 'updatedAt'>>): MutationResult<VocabularyItemMeta> => {
    try {
      return { ok: true, data: vocabularyMetaStore.updateItem(ownerKey, id, patch) };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : 'Chưa lưu được thay đổi.' };
    }
  }, [ownerKey]);

  const clear = useCallback((): MutationResult<void> => {
    try {
      vocabularyMetaStore.clearOwner(ownerKey);
      return { ok: true, data: undefined };
    } catch (error) {
      return { ok: false, message: error instanceof Error ? error.message : 'Chưa xóa được ghi chú cá nhân.' };
    }
  }, [ownerKey]);

  return { entries, updateItem, clear };
}
