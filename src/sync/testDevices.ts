import { afterEach, expect } from 'vitest';
import { createPlayerStore, type PlayerChange } from '../storage/players';
import type { PersistedUserData } from '../storage/userDataStore';
import type { Pairing, RelayEvent } from './crypto';
import { createSyncManager } from './manager';
import type { OpenTransport } from './relay';

export function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

/** One relay: stores the newest state post per label and forwards everything to open devices. */
export function fakeRelay() {
  const stored = new Map<string, RelayEvent>();
  const listeners = new Set<(event: RelayEvent) => void>();
  const deliver = (event: RelayEvent) => { for (const listener of [...listeners]) queueMicrotask(() => listener(event)); };
  const open: OpenTransport = ({ address, onEvent, onChange }) => {
    const listen = (event: RelayEvent) => { if (event.pubkey === address) onEvent(event); };
    const status = () => ({ connected: 1, loaded: 1, total: 1, stored: 1 });
    listeners.add(listen);
    queueMicrotask(() => { [...stored.values()].forEach(listen); onChange(status()); });
    return {
      status, wake() {},
      store(events) {
        for (const event of events) { stored.set(event.pubkey + event.tags[0]![1], event); deliver(event); }
      },
      broadcast(event) { if (event.tags.length) stored.set(event.pubkey + event.tags[0]![1], event); deliver(event); },
      close() { listeners.delete(listen); },
    };
  };
  return { open, stored, deliver };
}

const stops: (() => void)[] = [];
afterEach(() => { stops.splice(0).forEach(stop => stop()); });

export function phone(relay: ReturnType<typeof fakeRelay>, storage = memory()) {
  const players = createPlayerStore(storage);
  let active = players.load().active;
  let data: PersistedUserData = players.dataFor(active).load();
  let dragging = false;
  const manager = createSyncManager(storage, players, {
    flush: id => id !== active || players.dataFor(id).save(data),
    reload: id => { if (id === active) data = players.dataFor(id).load(); },
    busy: id => id === active && dragging,
  }, () => {}, relay.open);
  stops.push(manager.stop);
  return {
    manager, storage, players,
    get id() { return active; },
    get state() { return manager.states()[active]!; },
    get solved() { return Object.keys(data.completions).sort(); },
    get data() { return data; },
    get names() { return players.load().list.map(p => p.name); },
    solvedBy: (id: string) => Object.keys(players.dataFor(id).load().completions).sort(),
    drag(value: boolean) { dragging = value; },
    play(action: PlayerChange) {
      const next = players.change(active, data, action, 'Player 1');
      if (typeof next === 'string') throw new Error(next);
      manager.touch(active);
      active = next.active;
      data = players.dataFor(active).load();
      manager.touch(active);
      return active;
    },
    set(patch: Partial<PersistedUserData>) { data = { ...data, ...patch }; manager.touch(active); },
    solve(id: string) {
      this.set({ completions: { ...data.completions, [id]: {
        puzzleId: id, completedAt: '2026-12-01T10:00:00.000Z', solveCount: 1, digitalSolveCount: 1, physicalSolveCount: 0,
      } } });
    },
  };
}

export type Phone = ReturnType<typeof phone>;

export async function until(check: () => boolean) {
  for (let i = 0; i < 100 && !check(); i++) await new Promise(resolve => setTimeout(resolve, 50));
  expect(check()).toBe(true);
}

export const pairingOf = (device: Phone): Pairing => {
  const { secret, relays } = device.state.config;
  return { secret: secret!, relays };
};

/** `b` scans the code of the player on `a`'s screen. */
export async function pair(a: Phone, b: Phone, relay: ReturnType<typeof fakeRelay>, target: string | null = b.id) {
  const before = relay.stored.size;
  await a.manager.create(a.id);
  await until(() => relay.stored.size > before);
  const incoming = (await b.manager.fetch(pairingOf(a), 1000))!;
  expect(incoming).not.toBeNull();
  const summary = await b.manager.preview(incoming, target);
  return { incoming, summary, id: await b.manager.accept(incoming, target) };
}
