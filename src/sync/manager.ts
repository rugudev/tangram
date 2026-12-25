import type { createPlayerStore } from '../storage/players';
import type { KeyValueStorage, PersistedUserData } from '../storage/userDataStore';
import type { Pairing } from './crypto';
import { nameIn, summarize, type MergeSummary } from './doc';
import { createSyncEngine, fetchCopies, type Incoming, type SyncEngine, type SyncState } from './engine';
import { createDeviceStorage, decodeBackup, encodeBackup, type DeviceStorage } from './local';
import type { OpenTransport } from './relay';

export interface ManagerHost {
  /** Saves on-screen changes to storage if this player is on screen. Returns false if storage is unavailable. */
  flush(id: string): boolean;
  /** Shows what was just written to storage for this player. */
  reload(id: string): void;
  /** True while a piece of this player's is being dragged. */
  busy(id: string): boolean;
}

export type SyncStates = Readonly<Record<string, SyncState>>;

/** Runs one sync engine per player, so each decides which devices to sync with. */
export function createSyncManager(
  storage: KeyValueStorage, players: ReturnType<typeof createPlayerStore>, host: ManagerHost,
  onStates: (states: SyncStates) => void, open: OpenTransport,
) {
  const engines = new Map<string, { engine: SyncEngine; device: DeviceStorage }>();
  let states: SyncStates = {};

  function at(id: string) {
    let entry = engines.get(id);
    if (!entry) {
      const device = createDeviceStorage(storage, players, id);
      const engine = createSyncEngine(device, {
        flush: () => host.flush(id), reload: () => host.reload(id), busy: () => host.busy(id),
      }, state => { states = { ...states, [id]: state }; onStates(states); }, open);
      engines.set(id, entry = { engine, device });
    }
    return entry;
  }
  const engineOf = (id: string) => at(id).engine;
  const all = () => players.load().list.map(({ id }) => engineOf(id));

  return {
    states: () => states,
    /** Starts every paired player that is not running yet. */
    async start() {
      await Promise.all(all().map(engine => engine.start().catch(() => {})));
    },
    stop() {
      for (const { engine } of engines.values()) engine.stop();
    },
    refresh() {
      for (const engine of all()) engine.refresh();
    },
    wake() {
      for (const engine of all()) engine.wake();
    },
    async rest() {
      await Promise.all(all().map(engine => engine.rest()));
    },
    /** Call after any change to this player's data. */
    touch(id: string) {
      engineOf(id).touch();
    },
    create: (id: string) => engineOf(id).create(),
    leave: (id: string) => engineOf(id).leave(),
    renameDevice(name: string) {
      at(players.load().active).device.saveName(name);
      for (const engine of all()) engine.rename(name);
    },

    /** The player here who already syncs with this code. */
    ownerOf: ({ secret }: Pairing): string | undefined =>
      players.load().list.find(({ id }) => at(id).device.loadConfig().secret === secret)?.id,
    isPaired: (id: string) => Boolean(at(id).device.loadConfig().secret),
    /** Nothing solved, placed, printed or designed yet, so combining cannot mix up two people. */
    isEmpty(id: string): boolean {
      try {
        if (!host.flush(id)) return false;
        const { completions, boardProgress, customThemes, prints } = at(id).device.read();
        return ![completions, boardProgress, customThemes, prints].some(part => Object.keys(part).length);
      } catch {
        return false; // Something is there, even if it can't be read.
      }
    },
    fetch: (pairing: Pairing, timeout?: number): Promise<Incoming | null> => fetchCopies(open, pairing, timeout),
    /** What this device would get, for an existing player or for a new one (`null`). */
    preview(incoming: Incoming, id: string | null): Promise<MergeSummary> | MergeSummary {
      return id === null ? summarize({}, incoming.doc) : engineOf(id).preview(incoming);
    },
    /** Returns the player that now holds the data. */
    async accept(incoming: Incoming, id: string | null, locale?: PersistedUserData['preferences']['locale']): Promise<string> {
      if (incoming.pairing && id !== null && at(id).device.loadConfig().secret) throw new Error('Already paired');
      if (id !== null) {
        await engineOf(id).accept(incoming);
        return id;
      }
      const added = players.create(nameIn(incoming.doc), locale);
      try {
        await engineOf(added).accept(incoming);
        return added;
      } catch (error) {
        const { engine, device } = at(added);
        engine.stop();
        engines.delete(added);
        device.clear();
        players.discard(added);
        host.reload(added);
        throw error;
      }
    },
    backup: (ids: readonly string[]): string => encodeBackup(ids.map(id => engineOf(id).backup())),
    readBackup: (text: string): Incoming[] => decodeBackup(text).map(doc => ({ doc, devices: [] })),
  };
}

export type SyncManager = ReturnType<typeof createSyncManager>;
