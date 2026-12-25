import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { RelayEvent } from './crypto';
import { createRelayHub, STATE_KIND, type RelayStatus } from './relay';

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: unknown[][] = [];
  onopen?: () => void;
  onclose?: () => void;
  onmessage?: (event: { data: string }) => void;
  constructor(readonly url: string) { FakeSocket.all.push(this); }
  send(text: string) { this.sent.push(JSON.parse(text)); }
  close() { this.readyState = 3; this.onclose?.(); }
  open() { this.readyState = 1; this.onopen?.(); }
  receive(...message: unknown[]) { this.onmessage?.({ data: JSON.stringify(message) }); }
}

const event = (id: string, pubkey: string): RelayEvent =>
  ({ id, pubkey, created_at: 1, kind: STATE_KIND, tags: [['d', id]], content: 'x', sig: '' });

function client(open: ReturnType<typeof createRelayHub>, address: string, relays = ['wss://one.example']) {
  const got: string[] = [];
  let status: RelayStatus | undefined;
  const pool = open({ relays, address, onEvent: e => got.push(e.id), onChange: s => { status = s; } });
  return { pool, got, get status() { return status!; } };
}

beforeEach(() => { FakeSocket.all = []; vi.stubGlobal('WebSocket', FakeSocket); vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

it('shares one connection per relay and keeps each player’s posts apart', async () => {
  const open = createRelayHub();
  const a = client(open, 'aa');
  const socket = FakeSocket.all[0]!;
  socket.open();
  const b = client(open, 'bb');
  await Promise.resolve();
  expect(FakeSocket.all).toHaveLength(1);
  expect(b.status.connected).toBe(1);
  const [subA, subB] = socket.sent.filter(m => m[0] === 'REQ').map(m => m[1]);
  expect(subA).not.toBe(subB);
  socket.receive('EVENT', subA, event('1', 'aa'));
  socket.receive('EVENT', subA, event('1', 'aa'));
  socket.receive('EVENT', subB, event('2', 'bb'));
  socket.receive('EVENT', subB, event('3', 'aa'));
  expect([a.got, b.got]).toEqual([['1'], ['2']]);
  socket.receive('EOSE', subA);
  expect([a.status.loaded, b.pool.status().loaded]).toEqual([1, 0]);
  a.pool.store([event('4', 'aa')]);
  socket.receive('OK', '4', true);
  expect(a.status.stored).toBe(1);

  a.pool.close();
  expect(socket.sent.at(-1)).toEqual(['CLOSE', subA]);
  expect(socket.readyState).toBe(1);
  b.pool.close();
  expect(socket.readyState).toBe(3);
  vi.advanceTimersByTime(120_000);
  expect(FakeSocket.all).toHaveLength(1);
});

it('reconnects after a drop, subscribing again and re-sending unconfirmed posts', () => {
  const open = createRelayHub();
  const a = client(open, 'aa');
  FakeSocket.all[0]!.open();
  a.pool.store([event('1', 'aa'), event('2', 'aa')]);
  FakeSocket.all[0]!.receive('OK', '1', true);
  FakeSocket.all[0]!.close();
  expect(a.status.connected).toBe(0);
  vi.advanceTimersByTime(1000);
  const next = FakeSocket.all[1]!;
  next.open();
  expect(next.sent.map(m => m[0] === 'EVENT' ? (m[1] as RelayEvent).id : m[0])).toEqual(['REQ', '2']);
});

it('asks again later when a relay refuses one subscription, without dropping the others', () => {
  const open = createRelayHub();
  client(open, 'aa');
  client(open, 'bb');
  const socket = FakeSocket.all[0]!;
  socket.open();
  const sub = socket.sent[0]![1];
  socket.receive('CLOSED', sub, 'busy');
  expect(socket.readyState).toBe(1);
  expect(socket.sent).toHaveLength(2);
  vi.advanceTimersByTime(60_000);
  expect(socket.sent.at(-1)!.slice(0, 2)).toEqual(['REQ', sub]);
});
