import type { createPlayerStore } from '../storage/players';
import { PRINT_LOG_KEY, readPrintLog } from '../storage/printLog';
import {
  createDefaultUserData, parsePersistedUserData, type KeyValueStorage, type PersistedUserData,
} from '../storage/userDataStore';
import { DEFAULT_RELAYS } from './relay';
import { currentPlayerId, parseDoc, toSnapshot, type Snapshot, type SyncDoc } from './doc';

export const SYNC_DOC_KEY = 'tangram-studio.sync-doc.v1';
export const SYNC_CONFIG_KEY = 'tangram-studio.sync.v1';

export interface PeerDevice {
  readonly name: string;
  readonly seen: number;
  /** Stopped syncing. Kept so its older posts do not list it again. */
  readonly left?: true;
}

export interface SyncConfig {
  readonly deviceId: string;
  readonly name: string;
  /** Absent until this device is paired. */
  readonly secret?: string;
  readonly relays: readonly string[];
  readonly lastPost: number;
  readonly lastSync: number;
  readonly peers: Readonly<Record<string, PeerDevice>>;
}

function guessDeviceName(): string {
  const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  for (const name of ['iPhone', 'iPad', 'Android', 'Windows', 'Linux']) if (agent.includes(name)) return name;
  return agent.includes('Mac') ? 'Mac' : 'Tangram';
}

type PlayerStore = ReturnType<typeof createPlayerStore>;

/** Reads and writes everything that syncs. Throws rather than report unreadable data as deleted. */
export function createDeviceStorage(storage: KeyValueStorage, players: PlayerStore) {
  function loadStrict(id: string): PersistedUserData {
    const raw = storage.getItem(players.keyFor(id));
    if (raw === null) return createDefaultUserData();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Unreadable player data');
    return parsePersistedUserData(raw);
  }

  return {
    loadConfig(): SyncConfig {
      const fresh: SyncConfig = {
        deviceId: Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''),
        name: guessDeviceName(), relays: DEFAULT_RELAYS, lastPost: 0, lastSync: 0, peers: {},
      };
      try {
        const saved = JSON.parse(storage.getItem(SYNC_CONFIG_KEY) ?? 'null');
        return saved && typeof saved === 'object' ? { ...fresh, ...saved } : fresh;
      } catch {
        return fresh;
      }
    },
    saveConfig(config: SyncConfig) {
      storage.setItem(SYNC_CONFIG_KEY, JSON.stringify(config));
    },
    loadDoc(): SyncDoc | null {
      try {
        const raw = JSON.parse(storage.getItem(SYNC_DOC_KEY) ?? 'null');
        return raw && parseDoc(raw);
      } catch {
        return null; // Start over from the app's own data, which is still intact.
      }
    },
    saveDoc(doc: SyncDoc) {
      storage.setItem(SYNC_DOC_KEY, JSON.stringify(doc));
    },
    clearDoc() {
      storage.removeItem(SYNC_DOC_KEY);
    },
    read(): Snapshot {
      return {
        prints: readPrintLog(storage),
        players: players.read().list.map(({ id, name }) => {
          const { completions, boardProgress, customThemes } = loadStrict(id);
          return { id, name, completions, boardProgress, customThemes };
        }),
      };
    },
    /** App data goes first: if the browser runs out of space midway, nothing looks deleted later. */
    write(doc: SyncDoc) {
      const { players: next, prints } = toSnapshot(doc);
      for (const { id, completions, boardProgress, customThemes } of next) {
        const saved = { ...loadStrict(id), completions, boardProgress, customThemes };
        if (!players.dataFor(id).save(saved)) throw new Error('Storage unavailable');
      }
      const order = new Map(readPrintLog(storage).map((print, index) => [print.id, index]));
      const at = (id: string) => doc[`print/${id}`]![0];
      storage.setItem(PRINT_LOG_KEY, JSON.stringify([...prints].sort((a, b) =>
        at(b.id) - at(a.id) || (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) || 0)));
      players.sync(next.map(({ id, name }) => ({ id, name })), id => currentPlayerId(doc, id));
      storage.setItem(SYNC_DOC_KEY, JSON.stringify(doc));
    },
  };
}

export type DeviceStorage = ReturnType<typeof createDeviceStorage>;

const FILE_FORMAT = 'tangram-backup';

export function encodeBackup(doc: SyncDoc): string {
  return JSON.stringify({ format: FILE_FORMAT, version: 1, doc });
}

export function decodeBackup(text: string): SyncDoc {
  const file = JSON.parse(text);
  if (file?.format !== FILE_FORMAT || file.version !== 1) throw new Error('Not a Tangram backup');
  return parseDoc(file.doc);
}
