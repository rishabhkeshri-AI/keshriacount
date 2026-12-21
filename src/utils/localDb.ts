import type { StoreState } from '../types/store';

const DB_NAME = 'shree_keshri_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'primary_store_state';
const LEGACY_LOCAL_STORAGE_KEY = 'sks_store_state_v1';

export const EMPTY_STORE_STATE: StoreState = {
  transactions: [],
  inventory: [],
  khata: [],
  sheets: [],
};

export interface StorageInfo {
  engine: 'IndexedDB' | 'LocalStorage';
  persisted: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
}

function isIndexedDbSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export function normalizeStoreState(raw: unknown, fallback: StoreState): StoreState {
  if (!raw || typeof raw !== 'object') return fallback;
  const parsed = raw as Partial<StoreState>;
  return {
    transactions: Array.isArray(parsed.transactions)
      ? parsed.transactions
      : fallback.transactions,
    inventory: Array.isArray(parsed.inventory)
      ? parsed.inventory
      : fallback.inventory,
    khata: Array.isArray(parsed.khata) ? parsed.khata : fallback.khata,
    sheets: Array.isArray(parsed.sheets) ? parsed.sheets : fallback.sheets,
  };
}

export function readLegacyLocalStorage(fallback: StoreState): StoreState | null {
  try {
    const raw = window.localStorage.getItem(LEGACY_LOCAL_STORAGE_KEY);
    if (!raw) return null;
    return normalizeStoreState(JSON.parse(raw), fallback);
  } catch {
    return null;
  }
}

export function writeFallbackLocalStorage(state: StoreState): void {
  try {
    window.localStorage.setItem(LEGACY_LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Quota exceeded on large datasets; IndexedDB holds the full copy.
  }
}

/**
 * Loads the full store state directly from on-device IndexedDB.
 * Automatically migrates any existing localStorage data on first run.
 */
export async function loadOnDeviceState(fallback: StoreState): Promise<{
  state: StoreState;
  engine: 'IndexedDB' | 'LocalStorage';
  migrated: boolean;
}> {
  if (!isIndexedDbSupported()) {
    const legacy = readLegacyLocalStorage(fallback);
    return {
      state: legacy || fallback,
      engine: 'LocalStorage',
      migrated: false,
    };
  }

  try {
    const db = await openDatabase();
    const existing = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });

    if (existing) {
      db.close();
      return {
        state: normalizeStoreState(existing, fallback),
        engine: 'IndexedDB',
        migrated: false,
      };
    }

    // One-time seamless migration from older localStorage key (or seed data)
    const legacy = readLegacyLocalStorage(fallback);
    const initial = legacy || fallback;
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(initial, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
    return {
      state: initial,
      engine: 'IndexedDB',
      migrated: Boolean(legacy),
    };
  } catch {
    const legacy = readLegacyLocalStorage(fallback);
    return {
      state: legacy || fallback,
      engine: 'LocalStorage',
      migrated: false,
    };
  }
}

/**
 * Saves the complete store state locally on the phone/browser via IndexedDB.
 * No external database or internet connection is used.
 */
export async function saveOnDeviceState(state: StoreState): Promise<void> {
  writeFallbackLocalStorage(state);
  if (!isIndexedDbSupported()) return;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    // Fallback mirror in localStorage already attempted
  }
}

/**
 * Erases all shop records stored on this device and persists an empty state
 * so reloading the app keeps it clean instead of re-loading sample data.
 */
export async function eraseAllOnDeviceData(
  extraLocalStorageKeys: string[] = []
): Promise<StoreState> {
  const empty: StoreState = {
    transactions: [],
    inventory: [],
    khata: [],
    sheets: [],
  };

  try {
    for (const key of extraLocalStorageKeys) {
      window.localStorage.removeItem(key);
    }
    window.localStorage.setItem(LEGACY_LOCAL_STORAGE_KEY, JSON.stringify(empty));
  } catch {
    // Ignore storage removal errors in restricted environments
  }

  if (!isIndexedDbSupported()) return empty;

  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const clearReq = store.clear();
      clearReq.onerror = () => reject(clearReq.error);
      clearReq.onsuccess = () => {
        const putReq = store.put(empty, STATE_KEY);
        putReq.onsuccess = () => resolve();
        putReq.onerror = () => reject(putReq.error);
      };
    });
    db.close();
  } catch {
    // Empty state already persisted to localStorage fallback
  }

  return empty;
}

/**
 * Asks Android Chrome to mark on-device storage as persistent so it won't
 * clear the shop database automatically when phone space runs low.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
    return false;
  }
  try {
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

export async function getOnDeviceStorageInfo(): Promise<StorageInfo> {
  const engine: 'IndexedDB' | 'LocalStorage' = isIndexedDbSupported()
    ? 'IndexedDB'
    : 'LocalStorage';

  let persisted = false;
  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;

  try {
    if (navigator.storage?.persisted) {
      persisted = await navigator.storage.persisted();
    }
    if (navigator.storage?.estimate) {
      const est = await navigator.storage.estimate();
      usageBytes = typeof est.usage === 'number' ? est.usage : null;
      quotaBytes = typeof est.quota === 'number' ? est.quota : null;
    }
  } catch {
    // StorageManager unavailable in older WebViews
  }

  return { engine, persisted, usageBytes, quotaBytes };
}

export function formatStorageBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function buildJsonBackupPayload(state: StoreState) {
  return {
    app: 'Shree Keshri Synthetics',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    data: state,
  };
}

export function parseJsonBackupPayload(rawText: string): StoreState {
  const parsed = JSON.parse(rawText) as {
    data?: Partial<StoreState>;
    transactions?: unknown;
    inventory?: unknown;
    khata?: unknown;
    sheets?: unknown;
  };
  const candidate = parsed && typeof parsed === 'object' && parsed.data ? parsed.data : parsed;
  if (
    !candidate ||
    typeof candidate !== 'object' ||
    (!Array.isArray(candidate.transactions) &&
      !Array.isArray(candidate.inventory) &&
      !Array.isArray(candidate.khata) &&
      !Array.isArray(candidate.sheets))
  ) {
    throw new Error('This file is not a valid Shree Keshri Synthetics backup.');
  }
  return {
    transactions: Array.isArray(candidate.transactions) ? candidate.transactions : [],
    inventory: Array.isArray(candidate.inventory) ? candidate.inventory : [],
    khata: Array.isArray(candidate.khata) ? candidate.khata : [],
    sheets: Array.isArray(candidate.sheets) ? candidate.sheets : [],
  };
}

export function downloadJsonBackup(state: StoreState): string {
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `shree-keshri-backup-${dateStamp}.json`;
  const payload = JSON.stringify(buildJsonBackupPayload(state), null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
