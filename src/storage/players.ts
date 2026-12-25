import { PRINT_LOG_KEY } from './printLog';
import {
  createDefaultUserData, createLocalUserDataRepository, USER_DATA_STORAGE_KEY,
  type KeyValueStorage, type PersistedUserData,
} from './userDataStore';

const DIRECTORY_KEY = 'tangram-studio.players.v1';
const FIRST = 'original';

export interface Player {
  readonly id: string;
  readonly name: string;
}

export interface Players {
  readonly active: string;
  readonly list: readonly Player[];
}

export type PlayerChange =
  | { type: 'switch'; id: string }
  | { type: 'add' | 'rename'; name: string };

export function createPlayerStore(storage: KeyValueStorage | null) {
  // Retain the original key so existing boards and history never need copying.
  function keyFor(id: string) {
    return id === FIRST ? USER_DATA_STORAGE_KEY : USER_DATA_STORAGE_KEY + '.' + id;
  }

  function dataFor(id: string) {
    return createLocalUserDataRepository(storage, keyFor(id));
  }

  function printsKeyFor(id: string) {
    return id === FIRST ? PRINT_LOG_KEY : PRINT_LOG_KEY + '.' + id;
  }

  /** Players used to share one print log. Each one without a log of their own gets a copy. */
  function splitPrintLog() {
    try {
      for (const { id } of read().list) {
        if (storage?.getItem(printsKeyFor(id)) === null) {
          storage.setItem(printsKeyFor(id), storage.getItem(PRINT_LOG_KEY) ?? '[]');
        }
      }
    } catch {
      // The first player's log is untouched, so this can run again next time.
    }
  }

  function saveDirectory(directory: Players) {
    storage!.setItem(DIRECTORY_KEY, JSON.stringify(directory));
  }

  /** Saves an empty player. They are not listed until the directory is saved. */
  function prepare(locale: PersistedUserData['preferences']['locale']): string {
    const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
    const fresh = createDefaultUserData();
    if (!dataFor(id).save({ ...fresh, preferences: { ...fresh.preferences, locale } })) throw new Error('Storage unavailable');
    storage!.setItem(printsKeyFor(id), '[]');
    return id;
  }

  function read(): Players {
    const raw = storage?.getItem(DIRECTORY_KEY);
    if (!raw) return { active: FIRST, list: [{ id: FIRST, name: '' }] };
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed?.list)) throw new Error('Invalid player list');
    const list: Player[] = parsed.list.filter((p: Player) =>
      p && typeof p.id === 'string' && /^[a-z0-9-]+$/.test(p.id) && typeof p.name === 'string',
    );
    if (list[0]?.id !== FIRST || list.length !== parsed.list.length) throw new Error('Invalid profile');
    return { active: list.some(p => p.id === parsed.active) ? parsed.active : FIRST, list };
  }

  function load(): Players {
    try {
      return read();
    } catch {
      return { active: FIRST, list: [{ id: FIRST, name: '' }] };
    }
  }

  function change(currentId: string, current: PersistedUserData, action: PlayerChange, defaultName: string) {
    try {
      if (!storage) return 'storageError';
      // Read again so adding a player in another tab doesn't erase earlier names.
      const directory = read();
      let list = directory.list;
      let active = currentId;
      if (action.type === 'switch') {
        if (!list.some(p => p.id === action.id)) return 'storageError';
        active = action.id;
      } else {
        const name = action.name.trim();
        if (!name || name.length > 32) return 'invalidName';
        const duplicate = list.some(p =>
          (action.type === 'add' || p.id !== currentId)
          && (p.name || defaultName).localeCompare(name, current.preferences.locale, { sensitivity: 'accent' }) === 0,
        );
        if (duplicate) return 'duplicate';
        if (action.type === 'rename') {
          list = list.map(p => p.id === currentId ? { ...p, name } : p);
        }
      }
      // Flush any pending drag before switching. Stay on the current board on failure.
      if (!dataFor(currentId).save(current)) return 'storageError';
      if (action.type === 'add') {
        active = prepare(current.preferences.locale);
        list = [...list, { id: active, name: action.name.trim() }];
      }
      const next = { active, list };
      saveDirectory(next);
      return next;
    } catch {
      return 'storageError';
    }
  }

  /** Adds a player whose data comes from another device or a backup. The current player stays active. */
  function create(name: string, locale: PersistedUserData['preferences']['locale']): string {
    if (!storage) throw new Error('Storage unavailable');
    const directory = read();
    const id = prepare(locale);
    saveDirectory({ ...directory, list: [...directory.list, { id, name }] });
    return id;
  }

  /** Takes back a player that `create` just added, when their data could not be saved. */
  function discard(id: string) {
    if (!storage || id === FIRST) return;
    const directory = read();
    saveDirectory({
      active: directory.active === id ? FIRST : directory.active, list: directory.list.filter(p => p.id !== id),
    });
    storage.removeItem(keyFor(id));
    storage.removeItem(printsKeyFor(id));
  }

  /** Applies a name that was changed on another device. */
  function rename(id: string, name: string) {
    if (!storage) throw new Error('Storage unavailable');
    const directory = read();
    if (directory.list.find(p => p.id === id)?.name === name) return;
    saveDirectory({ ...directory, list: directory.list.map(p => p.id === id ? { ...p, name } : p) });
  }

  return {
    load, read, change, create, discard, rename, splitPrintLog, dataFor, keyFor, printsKeyFor, directoryKey: DIRECTORY_KEY,
  };
}

/** Names to show. Players from different devices can share a name, so later ones get a number. */
export function playerLabels(list: readonly Player[], defaultName: string): ReadonlyMap<string, string> {
  const labels = new Map<string, string>();
  const used = new Set<string>();
  for (const { id, name } of list) {
    const base = name || defaultName;
    let label = base;
    for (let n = 2; used.has(label.toLowerCase()); n++) label = `${base} (${n})`;
    used.add(label.toLowerCase());
    labels.set(id, label);
  }
  return labels;
}
