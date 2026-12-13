export interface RecentGameEntry {
  id: string;
  title: string;
  system: string;
  systemName: string;
  coverImage: string;
  lastPlayedAt: number;
  playCount: number;
}

export interface KeyBindingsConfig {
  java: {
    up: string;
    down: string;
    left: string;
    right: string;
    fire: string;
    lsk: string;
    rsk: string;
  };
  nds: {
    up: string;
    down: string;
    left: string;
    right: string;
    a: string;
    b: string;
    x: string;
    y: string;
    l: string;
    r: string;
    start: string;
    select: string;
    mic: string;
    swapScreen: string;
  };
}

export interface SaveSlotRecord {
  slotId: string;
  gameId: string;
  gameTitle: string;
  system: string;
  savedAt: number;
  thumbnail?: string;
  note?: string;
  payloadBase64?: string;
}

export const STORAGE_KEYS = {
  favorites: 'dpz_favorites_v1',
  recents: 'dpz_recents_v1',
  keybindings: 'dpz_keybindings_v1',
  crtMode: 'dpz_crt_mode',
  audioVolume: 'dpz_audio_volume',
  ndsCore: 'dpz_nds_core',
  ndsLayout: 'dpz_nds_layout',
  ndsPerfMode: 'dpz_nds_perf_mode',
} as const;

export const DEFAULT_KEYBINDINGS: KeyBindingsConfig = {
  java: {
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    fire: 'Enter',
    lsk: 'KeyQ',
    rsk: 'KeyE',
  },
  nds: {
    up: 'ArrowUp',
    down: 'ArrowDown',
    left: 'ArrowLeft',
    right: 'ArrowRight',
    a: 'KeyX',
    b: 'KeyZ',
    x: 'KeyS',
    y: 'KeyA',
    l: 'KeyQ',
    r: 'KeyW',
    start: 'Enter',
    select: 'ShiftRight',
    mic: 'KeyM',
    swapScreen: 'Tab',
  },
};

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStore(store?: KeyValueStore): KeyValueStore | null {
  if (store) return store;
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return null;
}

export function getFavoriteIds(store?: KeyValueStore): string[] {
  const s = resolveStore(store);
  if (!s) return [];
  try {
    const raw = s.getItem(STORAGE_KEYS.favorites);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string')
      : [];
  } catch {
    return [];
  }
}

export function toggleFavoriteId(
  gameId: string,
  store?: KeyValueStore
): { favorites: string[]; isFavorite: boolean } {
  const current = new Set(getFavoriteIds(store));
  let isFavorite: boolean;
  if (current.has(gameId)) {
    current.delete(gameId);
    isFavorite = false;
  } else {
    current.add(gameId);
    isFavorite = true;
  }
  const next = Array.from(current);
  const s = resolveStore(store);
  if (s) {
    s.setItem(STORAGE_KEYS.favorites, JSON.stringify(next));
  }
  return { favorites: next, isFavorite };
}

export function getRecentGames(store?: KeyValueStore): RecentGameEntry[] {
  const s = resolveStore(store);
  if (!s) return [];
  try {
    const raw = s.getItem(STORAGE_KEYS.recents);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item.id === 'string')
      .sort((a, b) => (b.lastPlayedAt || 0) - (a.lastPlayedAt || 0));
  } catch {
    return [];
  }
}

export function recordRecentGame(
  entry: Omit<RecentGameEntry, 'lastPlayedAt' | 'playCount'>,
  store?: KeyValueStore,
  now = Date.now(),
  maxEntries = 10
): RecentGameEntry[] {
  const existing = getRecentGames(store);
  const prev = existing.find((item) => item.id === entry.id);
  const updated: RecentGameEntry = {
    ...entry,
    lastPlayedAt: now,
    playCount: (prev?.playCount || 0) + 1,
  };
  const next = [updated, ...existing.filter((item) => item.id !== entry.id)].slice(
    0,
    maxEntries
  );
  const s = resolveStore(store);
  if (s) {
    s.setItem(STORAGE_KEYS.recents, JSON.stringify(next));
  }
  return next;
}

export function clearRecentGames(store?: KeyValueStore): void {
  const s = resolveStore(store);
  if (s) s.removeItem(STORAGE_KEYS.recents);
}

export function getKeybindings(store?: KeyValueStore): KeyBindingsConfig {
  const s = resolveStore(store);
  if (!s) return structuredClone(DEFAULT_KEYBINDINGS);
  try {
    const raw = s.getItem(STORAGE_KEYS.keybindings);
    if (!raw) return structuredClone(DEFAULT_KEYBINDINGS);
    const parsed = JSON.parse(raw);
    return {
      java: { ...DEFAULT_KEYBINDINGS.java, ...(parsed?.java || {}) },
      nds: { ...DEFAULT_KEYBINDINGS.nds, ...(parsed?.nds || {}) },
    };
  } catch {
    return structuredClone(DEFAULT_KEYBINDINGS);
  }
}

export function saveKeybindings(
  config: KeyBindingsConfig,
  store?: KeyValueStore
): KeyBindingsConfig {
  const merged: KeyBindingsConfig = {
    java: { ...DEFAULT_KEYBINDINGS.java, ...(config.java || {}) },
    nds: { ...DEFAULT_KEYBINDINGS.nds, ...(config.nds || {}) },
  };
  const s = resolveStore(store);
  if (s) {
    s.setItem(STORAGE_KEYS.keybindings, JSON.stringify(merged));
  }
  return merged;
}

export function resetKeybindings(store?: KeyValueStore): KeyBindingsConfig {
  const defaults = structuredClone(DEFAULT_KEYBINDINGS);
  const s = resolveStore(store);
  if (s) {
    s.setItem(STORAGE_KEYS.keybindings, JSON.stringify(defaults));
  }
  return defaults;
}

export function formatKeyCodeLabel(code: string): string {
  const map: Record<string, string> = {
    ArrowUp: '↑ Up',
    ArrowDown: '↓ Down',
    ArrowLeft: '← Left',
    ArrowRight: '→ Right',
    ControlLeft: 'L-Ctrl',
    ControlRight: 'R-Ctrl',
    AltLeft: 'L-Alt',
    AltRight: 'R-Alt',
    ShiftLeft: 'L-Shift',
    ShiftRight: 'R-Shift',
    Space: 'Space',
    Enter: 'Enter',
    Escape: 'Esc',
  };
  if (map[code]) return map[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  return code;
}

export function formatRelativeTime(timestamp: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(timestamp).toLocaleDateString();
}

// =========================================================================
// IndexedDB Save Slots Manager (Browser Runtime)
// =========================================================================
const IDB_NAME = 'dosplayzone_saves_v1';
const IDB_STORE = 'save_slots';

function openSaveDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE, { keyPath: 'slotId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listSaveSlots(): Promise<SaveSlotRecord[]> {
  try {
    const db = await openSaveDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = (req.result as SaveSlotRecord[]) || [];
        rows.sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function putSaveSlot(slot: SaveSlotRecord): Promise<void> {
  const db = await openSaveDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).put(slot);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteSaveSlot(slotId: string): Promise<void> {
  const db = await openSaveDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, 'readwrite');
    tx.objectStore(IDB_STORE).delete(slotId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllSaveSlots(): Promise<void> {
  try {
    const db = await openSaveDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore if unavailable
  }
}

// =========================================================================
// IndexedDB Cached NDS ROMs (User-supplied local ROMs remembered locally)
// =========================================================================
const NDS_ROM_DB_NAME = 'dosplayzone_nds_roms_v1';
const NDS_ROM_STORE = 'nds_roms';

export interface CachedNdsRomRecord {
  gameId: string;
  fileName: string;
  sizeBytes: number;
  cachedAt: number;
  blob: Blob;
}

function openNdsRomDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(NDS_ROM_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(NDS_ROM_STORE)) {
        db.createObjectStore(NDS_ROM_STORE, { keyPath: 'gameId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function putCachedNdsRom(record: CachedNdsRomRecord): Promise<void> {
  const db = await openNdsRomDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(NDS_ROM_STORE, 'readwrite');
    tx.objectStore(NDS_ROM_STORE).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCachedNdsRom(gameId: string): Promise<CachedNdsRomRecord | null> {
  try {
    const db = await openNdsRomDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(NDS_ROM_STORE, 'readonly');
      const req = tx.objectStore(NDS_ROM_STORE).get(gameId);
      req.onsuccess = () => resolve((req.result as CachedNdsRomRecord | undefined) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function deleteCachedNdsRom(gameId: string): Promise<void> {
  try {
    const db = await openNdsRomDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(NDS_ROM_STORE, 'readwrite');
      tx.objectStore(NDS_ROM_STORE).delete(gameId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore if unavailable
  }
}

export async function listCachedNdsRomIds(): Promise<string[]> {
  try {
    const db = await openNdsRomDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(NDS_ROM_STORE, 'readonly');
      const req = tx.objectStore(NDS_ROM_STORE).getAllKeys();
      req.onsuccess = () => resolve((req.result as string[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function clearAllCachedNdsRoms(): Promise<void> {
  try {
    const db = await openNdsRomDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(NDS_ROM_STORE, 'readwrite');
      tx.objectStore(NDS_ROM_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore if unavailable
  }
}

export interface BackupBundle {
  version: 1;
  exportedAt: string;
  favorites: string[];
  recents: RecentGameEntry[];
  keybindings: KeyBindingsConfig;
  preferences: {
    crtMode: string | null;
    audioVolume: string | null;
  };
  saveSlots: SaveSlotRecord[];
}

export function buildBackupBundle(
  saveSlots: SaveSlotRecord[],
  store?: KeyValueStore
): BackupBundle {
  const s = resolveStore(store);
  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    favorites: getFavoriteIds(store),
    recents: getRecentGames(store),
    keybindings: getKeybindings(store),
    preferences: {
      crtMode: s ? s.getItem(STORAGE_KEYS.crtMode) : null,
      audioVolume: s ? s.getItem(STORAGE_KEYS.audioVolume) : null,
    },
    saveSlots,
  };
}

export function validateBackupBundle(raw: unknown): BackupBundle | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<BackupBundle>;
  if (obj.version !== 1) return null;
  return {
    version: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
    favorites: Array.isArray(obj.favorites)
      ? obj.favorites.filter((x): x is string => typeof x === 'string')
      : [],
    recents: Array.isArray(obj.recents) ? obj.recents : [],
    keybindings: obj.keybindings
      ? {
          java: { ...DEFAULT_KEYBINDINGS.java, ...(obj.keybindings.java || {}) },
          nds: { ...DEFAULT_KEYBINDINGS.nds, ...(obj.keybindings.nds || {}) },
        }
      : structuredClone(DEFAULT_KEYBINDINGS),
    preferences: {
      crtMode: obj.preferences?.crtMode ?? null,
      audioVolume: obj.preferences?.audioVolume ?? null,
    },
    saveSlots: Array.isArray(obj.saveSlots) ? obj.saveSlots : [],
  };
}
