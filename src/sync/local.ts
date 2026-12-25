import type { createPlayerStore } from '../storage/players';
import { readPrintLog } from '../storage/printLog';
import {
  createDefaultUserData, parsePersistedUserData, type KeyValueStorage, type PersistedUserData,
} from '../storage/userDataStore';
import { DEFAULT_RELAYS } from './relay';
import { parseDoc, toSnapshot, type Entry, type Snapshot, type SyncDoc } from './doc';

/** Each player has their own pairing and document, so these are followed by the player's ID. */
export const SYNC_DOC_KEY = 'tangram-studio.sync-doc.v2.';
export const SYNC_CONFIG_KEY = 'tangram-studio.sync.v2.';
export const DEVICE_NAME_KEY = 'tangram-studio.device-name.v1';
const OLD_DOC_KEY = 'tangram-studio.sync-doc.v1';
const OLD_CONFIG_KEY = 'tangram-studio.sync.v1';

export interface PeerDevice {
  readonly name: string;
  readonly seen: number;
  /** Stopped syncing. Kept so its older posts do not list it again. */
  readonly left?: true;
}

export interface SyncConfig {
  /** Differs per player, so relays cannot tell that two players share a device. */
  readonly deviceId: string;
  /** This device's name, shared by its players. */
  readonly name: string;
  /** Absent until this player is paired. */
  readonly secret?: string;
  /** Address of the group the sync document belongs to. Kept after leaving, in case the player returns. */
  readonly group?: string;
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

/**
 * Sync used to cover the whole device with one secret. Those pairings end here and are set up again
 * per player. The old document only repeated the app's own data.
 */
export function dropDeviceWideSync(storage: KeyValueStorage) {
  try {
    const old = JSON.parse(storage.getItem(OLD_CONFIG_KEY) ?? 'null') as { name?: unknown } | null;
    if (typeof old?.name === 'string' && storage.getItem(DEVICE_NAME_KEY) === null) {
      storage.setItem(DEVICE_NAME_KEY, old.name);
    }
  } catch { /* The device gets a new name. */ }
  storage.removeItem(OLD_CONFIG_KEY);
  storage.removeItem(OLD_DOC_KEY);
}

/** Reads and writes everything that syncs for one player. Throws rather than report unreadable data as deleted. */
export function createDeviceStorage(storage: KeyValueStorage, players: PlayerStore, id: string) {
  const configKey = SYNC_CONFIG_KEY + id;
  const docKey = SYNC_DOC_KEY + id;
  const printsKey = players.printsKeyFor(id);

  function loadStrict(): PersistedUserData {
    const raw = storage.getItem(players.keyFor(id));
    if (raw === null) return createDefaultUserData();
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Unreadable player data');
    return parsePersistedUserData(raw);
  }

  return {
    loadConfig(): SyncConfig {
      const fresh = {
        deviceId: Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join(''),
        relays: DEFAULT_RELAYS, lastPost: 0, lastSync: 0, peers: {},
      };
      const name = storage.getItem(DEVICE_NAME_KEY) || guessDeviceName();
      try {
        const saved = JSON.parse(storage.getItem(configKey) ?? 'null');
        return saved && typeof saved === 'object' ? { ...fresh, ...saved, name } : { ...fresh, name };
      } catch {
        return { ...fresh, name };
      }
    },
    saveConfig(config: SyncConfig) {
      storage.setItem(configKey, JSON.stringify({ ...config, name: undefined }));
    },
    saveName(name: string) {
      storage.setItem(DEVICE_NAME_KEY, name);
    },
    loadDoc(): SyncDoc | null {
      try {
        const raw = JSON.parse(storage.getItem(docKey) ?? 'null');
        return raw && parseDoc(raw);
      } catch {
        return null; // Start over from the app's own data, which is still intact.
      }
    },
    saveDoc(doc: SyncDoc) {
      storage.setItem(docKey, JSON.stringify(doc));
    },
    read(): Snapshot {
      const player = players.read().list.find(p => p.id === id);
      if (!player) throw new Error('Unknown player');
      const { completions, boardProgress, customThemes } = loadStrict();
      return { name: player.name, completions, boardProgress, customThemes, prints: readPrintLog(storage, printsKey) };
    },
    /** App data goes first: if the browser runs out of space midway, nothing looks deleted later. */
    write(doc: SyncDoc) {
      const { name, completions, boardProgress, customThemes, prints } = toSnapshot(doc);
      const saved = { ...loadStrict(), completions, boardProgress, customThemes };
      if (!players.dataFor(id).save(saved)) throw new Error('Storage unavailable');
      const order = new Map(readPrintLog(storage, printsKey).map((print, index) => [print.id, index]));
      const at = (print: string) => doc[`print/${print}`]![0];
      storage.setItem(printsKey, JSON.stringify([...prints].sort((a, b) =>
        at(b.id) - at(a.id) || (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) || 0)));
      players.rename(id, name);
      storage.setItem(docKey, JSON.stringify(doc));
    },
    /** Forgets everything about syncing this player. */
    clear() {
      storage.removeItem(configKey);
      storage.removeItem(docKey);
    },
  };
}

export type DeviceStorage = ReturnType<typeof createDeviceStorage>;

const FILE_FORMAT = 'tangram-backup';

/** A backup holds one document per player. */
export function encodeBackup(docs: readonly SyncDoc[]): string {
  return JSON.stringify({ format: FILE_FORMAT, version: 2, players: docs });
}

export function decodeBackup(text: string): SyncDoc[] {
  const file = JSON.parse(text);
  const docs = file?.format !== FILE_FORMAT ? []
    : file.version === 1 ? splitOldBackup(file.doc)
    : file.version === 2 && Array.isArray(file.players) ? (file.players as unknown[]).map(parseDoc) : [];
  if (!docs.length) throw new Error('Not a Tangram backup');
  return docs;
}

/** Version 1 kept every player in one document, with a print log they shared. */
function splitOldBackup(raw: unknown): SyncDoc[] {
  const people = new Map<string, Record<string, unknown>>();
  const shared: Record<string, unknown> = {};
  const entries = Object.entries(raw && typeof raw === 'object' ? raw as Record<string, Entry> : {});
  for (const [key, entry] of entries) {
    const id = /^player\/([a-z0-9-]+)$/.exec(key)?.[1];
    // Players that were joined into another one have no name or data of their own.
    if (id && typeof (entry?.[1] as { name?: unknown } | null)?.name === 'string') people.set(id, { profile: entry });
  }
  for (const [key, entry] of entries) {
    const [kind, id, item] = key.split('/') as [string, string, string?];
    if (kind === 'print') shared[key] = entry;
    else if (item && people.has(id)) people.get(id)![`${kind}/${item}`] = entry;
  }
  return [...people.values()].map(doc => parseDoc({ ...doc, ...shared }));
}
