import { schnorr } from '@noble/curves/secp256k1.js';
import { describe, expect, it } from 'vitest';
import { createInitialBoardPlacements, PUZZLE_CATALOG } from '../core';
import { createSecret, deriveKeys, pairingLink, parsePairing, seal, signEvent, unseal } from './crypto';
import { fakeRelay, pair, pairingOf, phone, until } from './testDevices';

describe('pairing and encryption', () => {
  it('round-trips a pairing link and rejects anything else', () => {
    const pairing = { secret: createSecret(), relays: ['wss://nos.lol', 'wss://relay.example.com'] };
    const link = pairingLink(pairing, 'https://example.com/tangram/#old');
    expect(link).toMatch(/^https:\/\/example\.com\/tangram\/#pair=/);
    expect(parsePairing(link)).toEqual(pairing);
    for (const bad of ['', 'https://example.com/', link.replace('#pair', '#sync'), '#pair=short.nos.lol', link + '/path', link.replace('nos.lol', 'localhost')]) {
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
    const { summary } = await pair(a, b, relay);
    expect(summary.solves).toBe(1);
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
    await a.manager.create(a.id);
    await until(() => relay.stored.size > 0);
    const before = new Map(b.storage.data);
    const incoming = (await b.manager.fetch(pairingOf(a), 1000))!;
    expect(await b.manager.preview(incoming, b.id)).toMatchObject({ solves: 1 });
    expect(b.manager.preview(incoming, null)).toMatchObject({ solves: 1 });
    expect(b.solved).toEqual([]);
    expect(b.players.load().list).toHaveLength(1);
    expect([...b.storage.data.keys()].filter(key => key.includes('sync'))).toEqual([...before.keys()].filter(key => key.includes('sync')));
    expect(await b.manager.fetch({ ...pairingOf(a), secret: createSecret() }, 100)).toBeNull();
  });

  it('catches up on changes made while the other device was closed', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    await pair(a, b, relay);
    await until(() => Object.keys(a.state.config.peers).length === 1);
    b.manager.stop();
    a.solve('sitting-cat');
    await a.manager.rest();
    a.manager.stop();
    expect(b.solved).toEqual([]);
    await b.manager.start();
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
    await b.manager.leave(b.id);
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
    const [incoming] = b.manager.readBackup(a.manager.backup([a.id]));
    expect(await b.manager.preview(incoming!, b.id)).toMatchObject({ solves: 1 });
    await b.manager.accept(incoming!, b.id);
    expect(b.solved).toEqual(['graceful-swan', 'sitting-cat']);
    expect(relay.stored.size).toBe(0);
    expect(() => b.manager.readBackup('{"format":"other"}')).toThrow();
  });

  it('restores deleted items from a backup, here and on paired devices, but keeps newer ones', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    await pair(a, b, relay);
    a.solve('sitting-cat');
    await until(() => b.solved.length === 1);
    const file = a.manager.backup([a.id]);
    a.set({ completions: {} });
    a.solve('running-fox');
    await until(() => b.solved[0] === 'running-fox');
    const [incoming] = a.manager.readBackup(file);
    expect(await a.manager.preview(incoming!, a.id)).toMatchObject({ solves: 1, removed: 0 });
    await a.manager.accept(incoming!, a.id);
    expect(a.solved).toEqual(['running-fox', 'sitting-cat']);
    await until(() => b.solved.length === 2);
  });

  it('does not carry deletions from an old group into another one', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    b.solve('sitting-cat');
    await b.manager.create(b.id);
    b.set({ completions: {} });
    await b.manager.rest();
    await b.manager.leave(b.id);
    a.solve('sitting-cat');
    await pair(a, b, relay);
    expect(b.solved).toEqual(['sitting-cat']);
    b.solve('running-fox');
    await until(() => a.solved.includes('running-fox'));
    expect(a.solved).toEqual(['running-fox', 'sitting-cat']);
  });

  it('remembers deletions when a player returns to the same group', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    a.solve('sitting-cat');
    await pair(a, b, relay);
    await b.manager.leave(b.id);
    b.set({ completions: {} });
    const incoming = (await b.manager.fetch(pairingOf(a), 1000))!;
    await b.manager.accept(incoming, b.id);
    expect(b.solved).toEqual([]);
    await until(() => a.solved.length === 0);
  });
});
