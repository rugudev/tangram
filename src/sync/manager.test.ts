import { describe, expect, it } from 'vitest';
import { DEFAULT_STL_PARAMETERS } from '../core';
import { createPlayerStore } from '../storage/players';
import { nameIn, toSnapshot } from './doc';
import { createDeviceStorage, decodeBackup, dropDeviceWideSync } from './local';
import { fakeRelay, memory, pair, pairingOf, phone, until } from './testDevices';

describe('several players on one device', () => {
  it('syncs each player only with their own devices, also while someone else plays', async () => {
    const relay = fakeRelay();
    const [adaPhone, bobLaptop, tablet] = [phone(relay), phone(relay), phone(relay)];
    adaPhone.play({ type: 'rename', name: 'Ada' });
    bobLaptop.play({ type: 'rename', name: 'Bob' });
    adaPhone.solve('sitting-cat');
    bobLaptop.solve('graceful-swan');
    const ada = (await pair(adaPhone, tablet, relay)).id;
    const bob = (await pair(bobLaptop, tablet, relay, null)).id;
    expect(ada).toBe(tablet.id);
    expect(tablet.names).toEqual(['Ada', 'Bob']);
    expect([tablet.solved, tablet.solvedBy(bob)]).toEqual([['sitting-cat'], ['graceful-swan']]);

    // Ada is on the tablet's screen, and Bob's changes still arrive.
    bobLaptop.solve('running-fox');
    await until(() => tablet.solvedBy(bob).includes('running-fox'));
    tablet.solve('classic-square');
    tablet.play({ type: 'switch', id: bob });
    await until(() => adaPhone.solved.includes('classic-square'));
    adaPhone.solve('swimming-fish');
    await new Promise(resolve => setTimeout(resolve, 1800));
    expect(bobLaptop.solved).toEqual(['graceful-swan', 'running-fox']);
    expect(tablet.solved).toEqual(['graceful-swan', 'running-fox']);
    expect(adaPhone.names).toEqual(['Ada']);
    expect(bobLaptop.names).toEqual(['Bob']);
    // Relays see unrelated addresses and device labels.
    const labels = [...relay.stored.values()].map(e => [e.pubkey, e.tags[0]![1]!.slice(0, 16)] as const);
    expect(new Set(labels.map(([address]) => address)).size).toBe(2);
    expect(new Set(labels.map(([, label]) => label)).size).toBe(4);
  }, 15_000);

  it('keeps players without a pairing on the device, and leaves one group at a time', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const tablet = phone(relay);
    const guest = tablet.play({ type: 'add', name: 'Guest' });
    tablet.solve('graceful-swan');
    tablet.play({ type: 'switch', id: 'original' });
    await pair(a, tablet, relay);
    const other = (await pair(phone(relay), tablet, relay, null)).id;
    expect(tablet.manager.ownerOf(pairingOf(a))).toBe('original');
    await tablet.manager.leave('original');
    expect([guest, 'original', other].map(tablet.manager.isPaired)).toEqual([false, false, true]);
    expect(a.names).toHaveLength(1);
    expect(a.solved).toEqual([]);
  });

  it('refuses to combine a paired player with another group', async () => {
    const relay = fakeRelay();
    const [a, b, c] = [phone(relay), phone(relay), phone(relay)];
    await pair(a, c, relay);
    await expect(pair(b, c, relay)).rejects.toThrow('Already paired');
  });

  it('syncs a new name', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    const b = phone(relay);
    await pair(a, b, relay);
    a.play({ type: 'rename', name: 'Deniz' });
    await until(() => b.names[0] === 'Deniz');
  });

  it('backs up everyone, and adds a player from the file', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    a.solve('sitting-cat');
    a.play({ type: 'add', name: 'Deniz' });
    a.solve('graceful-swan');
    const b = phone(relay);
    const found = b.manager.readBackup(a.manager.backup(a.players.load().list.map(p => p.id)));
    expect(found.map(({ doc }) => nameIn(doc))).toEqual(['', 'Deniz']);
    const id = await b.manager.accept(found[1]!, null, 'tr');
    expect(b.solvedBy(id)).toEqual(['graceful-swan']);
    expect(b.players.dataFor(id).load().preferences.locale).toBe('tr');
    expect(b.solved).toEqual([]);
  });

  it('takes a new player back if their data cannot be saved', async () => {
    const relay = fakeRelay();
    const a = phone(relay);
    a.solve('sitting-cat');
    const storage = memory();
    const b = phone(relay, storage);
    const [incoming] = b.manager.readBackup(a.manager.backup([a.id]));
    const { setItem } = storage;
    storage.setItem = (key, value) => {
      if (value.includes('sitting-cat')) throw new Error('Full');
      setItem(key, value);
    };
    await expect(b.manager.accept(incoming!, null)).rejects.toThrow();
    expect(b.players.load().list).toHaveLength(1);
    expect([...storage.data.keys()].filter(key => /\d+-\d+/.test(key))).toEqual([]);
  });
});

describe('data from before players synced separately', () => {
  it('opens old backups, one document per player with the shared print log', () => {
    const solve = { at: '2026-12-01T10:00:00.000Z', count: 1 };
    const print = { id: 'p1', puzzleId: 'graceful-swan', parameters: DEFAULT_STL_PARAMETERS, note: '', printedOn: null };
    const found = decodeBackup(JSON.stringify({ format: 'tangram-backup', version: 1, doc: {
      'player/original': [0, { name: '' }], 'player/9-9': [4, { name: 'Deniz' }], 'player/3-3': [5, { to: '9-9' }],
      'digital/original/sitting-cat': [1, solve], 'physical/9-9/running-fox': [2, solve],
      'digital/9-9/graceful-swan': [3, null], 'print/p1': [1, print],
    } })).map(toSnapshot);
    expect(found.map(p => [p.name, Object.keys(p.completions), p.prints.length]))
      .toEqual([['', ['sitting-cat'], 1], ['Deniz', ['running-fox'], 1]]);
  });

  it('removes the device-wide pairing but keeps the device name', () => {
    const storage = memory();
    storage.setItem('tangram-studio.sync.v1', JSON.stringify({ secret: 'x', name: 'Kitchen tablet' }));
    storage.setItem('tangram-studio.sync-doc.v1', '{}');
    storage.setItem('tangram-studio.user-data.v1', '{"kept":true}');
    dropDeviceWideSync(storage);
    expect([...storage.data.keys()].sort()).toEqual(['tangram-studio.device-name.v1', 'tangram-studio.user-data.v1']);
    const device = createDeviceStorage(storage, createPlayerStore(storage), 'original');
    expect(device.loadConfig()).toMatchObject({ name: 'Kitchen tablet', peers: {} });
    expect(device.loadConfig().secret).toBeUndefined();
  });
});
