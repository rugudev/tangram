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
        } else {
          active = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
          list = [...list, { id: active, name }];
        }
      }
      // Flush any pending drag before switching. Stay on the current board on failure.
      if (!dataFor(currentId).save(current)) return 'storageError';
      if (action.type === 'add') {
        const fresh = createDefaultUserData();
        if (!dataFor(active).save({
          ...fresh, preferences: { ...fresh.preferences, locale: current.preferences.locale },
        })) return 'storageError';
      }
      const next = { active, list };
      storage.setItem(DIRECTORY_KEY, JSON.stringify(next));
      return next;
    } catch {
      return 'storageError';
    }
  }

  /** Adopts the player list after a device sync, following players that were joined under another ID. */
  function sync(next: readonly Player[], currentId: (id: string) => string) {
    if (!storage) throw new Error('Storage unavailable');
    const { active, list } = read();
    const order = [FIRST, ...list.map(p => p.id)];
    const rank = (id: string) => order.includes(id) ? order.indexOf(id) : order.length;
    const sorted = [...next].sort((a, b) => rank(a.id) - rank(b.id) || (a.id < b.id ? -1 : 1));
    const directory = { active: currentId(active), list: sorted };
    if (sorted[0]?.id !== FIRST) throw new Error('Missing first player');
    if (JSON.stringify(directory) !== JSON.stringify({ active, list })) {
      storage.setItem(DIRECTORY_KEY, JSON.stringify(directory));
    }
  }

  return { load, read, change, dataFor, keyFor, sync, directoryKey: DIRECTORY_KEY };
}
