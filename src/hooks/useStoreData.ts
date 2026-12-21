import { useCallback, useEffect, useState } from 'react';
import { SEED_STORE_STATE } from '../data/seedData';
import type { StoreState } from '../types/store';
import {
  eraseAllOnDeviceData,
  getOnDeviceStorageInfo,
  loadOnDeviceState,
  readLegacyLocalStorage,
  requestPersistentStorage,
  saveOnDeviceState,
  type StorageInfo,
} from '../utils/localDb';

export function useStoreData() {
  const [state, setState] = useState<StoreState>(
    () => readLegacyLocalStorage(SEED_STORE_STATE) || SEED_STORE_STATE
  );
  const [hydrated, setHydrated] = useState(false);
  const [storageInfo, setStorageInfo] = useState<StorageInfo>({
    engine: 'IndexedDB',
    persisted: false,
    usageBytes: null,
    quotaBytes: null,
  });

  const refreshStorageInfo = useCallback(async () => {
    const info = await getOnDeviceStorageInfo();
    setStorageInfo(info);
  }, []);

  // Load authoritative store state directly from on-device IndexedDB (zero external DB)
  useEffect(() => {
    let cancelled = false;
    async function hydrate() {
      const loaded = await loadOnDeviceState(SEED_STORE_STATE);
      if (cancelled) return;
      setState(loaded.state);
      setHydrated(true);

      // Politely ask Android Chrome to protect on-device storage from auto-eviction
      const info = await getOnDeviceStorageInfo();
      if (cancelled) return;
      if (!info.persisted) {
        const granted = await requestPersistentStorage();
        if (!cancelled) {
          setStorageInfo({ ...info, engine: loaded.engine, persisted: granted });
        }
      } else {
        setStorageInfo({ ...info, engine: loaded.engine });
      }
    }
    void hydrate();
    return () => {
      cancelled = true;
    };
  }, []);

  const commitState = useCallback((updater: (prev: StoreState) => StoreState) => {
    setState((prev) => {
      const next = updater(prev);
      void saveOnDeviceState(next).then(() => {
        void getOnDeviceStorageInfo().then(setStorageInfo);
      });
      return next;
    });
  }, []);

  const importState = useCallback(
    (nextState: StoreState) => {
      commitState(() => nextState);
    },
    [commitState]
  );

  const resetToDemoData = useCallback(() => {
    commitState(() => SEED_STORE_STATE);
  }, [commitState]);

  const requestPersist = useCallback(async () => {
    const granted = await requestPersistentStorage();
    await refreshStorageInfo();
    return granted;
  }, [refreshStorageInfo]);

  const eraseAllData = useCallback(
    async (extraLocalStorageKeys: string[] = []) => {
      const empty = await eraseAllOnDeviceData(extraLocalStorageKeys);
      setState(empty);
      await refreshStorageInfo();
    },
    [refreshStorageInfo]
  );

  return {
    state,
    commitState,
    importState,
    resetToDemoData,
    eraseAllData,
    hydrated,
    storageInfo,
    requestPersist,
    refreshStorageInfo,
  };
}
