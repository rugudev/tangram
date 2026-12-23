import { schnorr } from '@noble/curves/secp256k1.js';
import { afterEach, describe, expect, it } from 'vitest';
import { createInitialBoardPlacements, PUZZLE_CATALOG } from '../core';
import { createPlayerStore } from '../storage/players';
import { createDefaultUserData, type PersistedUserData } from '../storage/userDataStore';
import { createSecret, deriveKeys, pairingLink, parsePairing, seal, signEvent, unseal, type RelayEvent } from './crypto';
import { createSyncEngine, type OpenTransport, type SyncState } from './engine';
import { createDeviceStorage, decodeBackup, encodeBackup } from './local';

function memory() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

/** One relay: stores the newest state post per label and forwards everything to open devices. */
function fakeRelay() {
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

function phone(relay: ReturnType<typeof fakeRelay>) {
  const storage = memory();
  const players = createPlayerStore(storage);
  let data: PersistedUserData = createDefaultUserData();
  let state: SyncState | null = null;
  let dragging = false;
  const device = createDeviceStorage(storage, players);
  const engine = createSyncEngine(device, {
    flush: () => players.dataFor(players.load().active).save(data),
    reload: () => { data = players.dataFor(players.load().active).load(); },
    busy: () => dragging,
  }, next => { state = next; }, relay.open);
  stops.push(engine.stop);
  return {
    engine, storage, players,
    get state() { return state!; },
    get solved() { return Object.keys(data.completions).sort(); },
    get data() { return data; },
    drag(value: boolean) { dragging = value; },
    set(patch: Partial<PersistedUserData>) { data = { ...data, ...patch }; engine.touch(); },
    solve(id: string) {
      this.set({ completions: { ...data.completions, [id]: {
        puzzleId: id, completedAt: '2026-12-01T10:00:00.000Z', solveCount: 1, digitalSolveCount: 1, physicalSolveCount: 0,
      } } });
    },
  };
}

async function until(check: () => boolean) {
  for (let i = 0; i < 100 && !check(); i++) await new Promise(resolve => setTimeout(resolve, 50));
  expect(check()).toBe(true);
}

async function pair(a: ReturnType<typeof phone>, b: ReturnType<typeof phone>, relay: ReturnType<typeof fakeRelay>) {
  await a.engine.create();
  await until(() => relay.stored.size > 0);
  const { secret, relays } = a.state.config;
  const pending = await b.engine.inspect({ secret: secret!, relays }, 1000);
  expect(pending).not.toBeNull();
  await b.engine.accept(pending!);
  return pending!;
}

describe('pairing and encryption', () => {
  it('round-trips a pairing link and rejects anything else', () => {
    const pairing = { secret: createSecret(), relays: ['wss://nos.lol', 'wss://relay.example.com'] };
    const link = pairingLink(pairing, 'https://example.com/tangram/#old');
    expect(link).toMatch(/^https:\/\/example\.com\/tangram\/#sync=/);
    expect(parsePairing(link)).toEqual(pairing);
    for (const bad of ['', 'https://example.com/', '#sync=short.nos.lol', link + '/path', link.replace('nos.lol', 'localhost')]) {
      expect(parsePairing(bad)).toBeNull();
    }
  });

  it('opens posts only with the same secret and label, and signs them for relays', async () => {
    const keys = await deriveKeys(createSecret());
    const content = await seal(keys, 'a', { hello: 'kuğu' });
    expect(content).not.toContain('hello');
    expect(await unseal(keys, 'a', content)).toEqual({ hello: 'kuğu' });
    await expect(unseal(keys, 'b', content)).rejects.toThrow();
    await expect(unseal(await deriveKeys(createSecret()), 'a', content)).rejects.toThrow();
    const event = await signEvent(keys, 30078, 1, [['d', 'a']], content);
    const bytes = (hex: string) => Uint8Array.from(hex.match(/../g)!, pair => parseInt(pair, 16));
    expect(schnorr.verify(bytes(event.sig), bytes(event.id), bytes(event.pubkey))).toBe(true);
  });
});

describe('device sync', () => {
  it('pairs two diverged devices, then keeps them in step', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    a.solve('sitting-cat');
    b.solve('graceful-swan');
    const pending = await pair(a, b, relay);
    expect(pending.summary.solves).toBe(1);
    expect(b.solved).toEqual(['graceful-swan', 'sitting-cat']);
    await until(() => a.solved.length === 2);
    await until(() => a.state.online.size === 1 && b.state.online.size === 1);
    a.solve('running-fox');
    await until(() => b.solved.includes('running-fox'));
    a.set({ completions: {} });
    await until(() => b.solved.length === 0);
  });

  it('does not change anything when pairing is only previewed', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    a.solve('sitting-cat');
    await a.engine.create();
    await until(() => relay.stored.size > 0);
    const { secret, relays } = a.state.config;
    await b.engine.inspect({ secret: secret!, relays }, 1000);
    expect(b.solved).toEqual([]);
    expect(b.storage.data.has('tangram-studio.sync-doc.v1')).toBe(false);
    expect(await b.engine.inspect({ secret: createSecret(), relays }, 100)).toBeNull();
  });

  it('catches up on changes made while the other device was closed', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    await pair(a, b, relay);
    await until(() => Object.keys(a.state.config.peers).length === 1);
    b.engine.stop();
    a.solve('sitting-cat');
    await a.engine.rest();
    a.engine.stop();
    expect(b.solved).toEqual([]);
    await b.engine.start();
    await until(() => b.solved.includes('sitting-cat'));
  });

  it('waits for a dragged piece to be dropped before merging', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    await pair(a, b, relay);
    b.drag(true);
    a.solve('sitting-cat');
    await new Promise(resolve => setTimeout(resolve, 1900));
    expect(b.solved).toEqual([]);
    b.drag(false);
    await until(() => b.solved.includes('sitting-cat'));
  });

  it('splits a full library into posts relays accept', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    a.set({ boardProgress: Object.fromEntries(PUZZLE_CATALOG.map((puzzle, i) => [puzzle.id,
      createInitialBoardPlacements(puzzle, 'landscape').map((p, j) => ({ ...p, x: Math.sin(i * 31 + j) * 9, y: Math.cos(i * 17 + j) * 9 }))])) });
    await pair(a, b, relay);
    for (const event of relay.stored.values()) expect(event.content.length).toBeLessThan(45_000);
    await until(() => Object.keys(b.data.boardProgress).length === PUZZLE_CATALOG.length);
    expect(b.data.boardProgress).toEqual(a.data.boardProgress);
  });

  it('ignores posts from strangers and unlists a device that leaves', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    await pair(a, b, relay);
    await until(() => Object.keys(a.state.config.peers).length === 1);
    const address = [...relay.stored.values()][0]!.pubkey;
    relay.deliver({ id: 'x', pubkey: address, created_at: 1, kind: 30078, tags: [['d', 'x']], content: 'AAAA', sig: '' });
    b.solve('sitting-cat');
    await until(() => a.solved.includes('sitting-cat'));
    await b.engine.leave();
    await until(() => Object.values(a.state.config.peers).every(peer => peer.left));
    expect(b.solved).toEqual(['sitting-cat']);
    expect(b.state.config.secret).toBeUndefined();
  });

  it('never reports deletions when saved data is unreadable', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    a.solve('sitting-cat');
    await pair(a, b, relay);
    b.storage.data.set('tangram-studio.print-log.v1', '{broken');
    b.solve('graceful-swan');
    await until(() => b.state.error);
    expect(a.solved).toEqual(['sitting-cat']);
    expect(b.storage.data.get('tangram-studio.print-log.v1')).toBe('{broken');
  });

  it('moves progress with a backup file, without pairing', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    a.solve('sitting-cat');
    b.solve('graceful-swan');
    const pending = b.engine.inspectBackup(decodeBackup(encodeBackup(a.engine.backup())));
    expect(pending.summary.solves).toBe(1);
    await b.engine.accept(pending);
    expect(b.solved).toEqual(['graceful-swan', 'sitting-cat']);
    expect(relay.stored.size).toBe(0);
    expect(() => decodeBackup('{"format":"other"}')).toThrow();
  });
});
