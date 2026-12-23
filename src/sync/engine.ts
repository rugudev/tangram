import { createSecret, deriveKeys, seal, signEvent, unseal, type Pairing, type RelayEvent, type SyncKeys } from './crypto';
import { capture, firstMerge, merge, parseDoc, summarize, type MergeSummary, type SyncDoc } from './doc';
import type { DeviceStorage, SyncConfig } from './local';
import { DEFAULT_RELAYS, openRelays, PRESENCE_KIND, STATE_KIND, type RelayOptions, type RelayPool, type RelayStatus } from './relay';

/** Where copies travel. Relays are one implementation; tests use an in-memory one. */
export type OpenTransport = (options: RelayOptions) => RelayPool;

export interface SyncHost {
  /** Saves on-screen changes to storage. Returns false if storage is unavailable. */
  flush(): boolean;
  /** Shows what was just written to storage. */
  reload(): void;
  /** True while a piece is being dragged; merging waits until it is dropped. */
  busy(): boolean;
}

export interface SyncState {
  readonly config: SyncConfig;
  readonly running: boolean;
  readonly status: RelayStatus;
  readonly online: ReadonlySet<string>;
  readonly error: boolean;
}

/** A merge waiting for the player to confirm. */
export interface PendingMerge {
  readonly summary: MergeSummary;
  readonly devices: readonly string[];
  readonly names: readonly [mine: string, theirs: string] | null;
  readonly theirs: SyncDoc;
  readonly pairing?: Pairing;
}

interface Post {
  readonly v: 1;
  readonly id: string;
  readonly name: string;
  readonly at: number;
  readonly left?: true;
  readonly doc?: SyncDoc;
}

const SHARD_LIMIT = 40_000;
const POST_DELAY = 1200;
const BEAT = 40_000;
const AWAY_AFTER = 100_000;
const NO_RELAYS: RelayStatus = { connected: 0, loaded: 0, total: 0, stored: 0 };

function readPost(raw: unknown): Post | null {
  const post = raw as Post;
  return post?.v === 1 && typeof post.id === 'string' && /^[a-f0-9]{16}$/.test(post.id)
    && typeof post.name === 'string' && Number.isFinite(post.at) ? post : null;
}

const labelOf = (event: RelayEvent) => event.kind === STATE_KIND
  ? event.tags.find(tag => tag[0] === 'd')?.[1] ?? '' : 'live';

export function createSyncEngine(
  device: DeviceStorage, host: SyncHost, onState: (state: SyncState) => void,
  open: OpenTransport = openRelays, now: () => number = Date.now,
) {
  let config = device.loadConfig();
  let pool: RelayPool | null = null;
  let keys: SyncKeys | null = null;
  let session = 0;
  let online = new Map<string, number>();
  let status = NO_RELAYS;
  let error = false;
  let posted = '';
  let resting = false;
  let inbox: SyncDoc[] = [];
  let postTimer: ReturnType<typeof setTimeout> | undefined;
  let mergeTimer: ReturnType<typeof setTimeout> | undefined;
  let beatTimer: ReturnType<typeof setInterval> | undefined;
  let posting: Promise<void> = Promise.resolve();

  const state = (): SyncState => ({ config, running: pool !== null, status, online: new Set(online.keys()), error });
  const report = () => onState(state());
  function setConfig(patch: Partial<SyncConfig>) {
    config = { ...config, ...patch };
    device.saveConfig(config);
  }
  const me = () => ({ v: 1 as const, id: config.deviceId, name: config.name, at: now() });
  const seconds = () => Math.floor(now() / 1000);

  /** Brings the sync document up to date with the app. */
  function captureNow(): SyncDoc {
    if (!host.flush()) throw new Error('Storage unavailable');
    const before = device.loadDoc();
    const after = capture(before, device.read(), now());
    if (after !== before) device.saveDoc(after);
    return after;
  }

  function guarded<T>(work: () => T): T | undefined {
    try {
      const result = work();
      if (error) { error = false; report(); }
      return result;
    } catch {
      error = true;
      report();
      return undefined;
    }
  }

  function apply(theirs: SyncDoc, first = false) {
    const mine = captureNow();
    const merged = first ? firstMerge(mine, theirs) : merge(mine, theirs);
    if (merged !== mine) {
      device.write(merged);
      host.reload();
    }
  }

  /** Splits a large document so every post stays under the size relays accept. */
  async function shards(entries: [string, SyncDoc[string]][], prefix: string, using: SyncKeys, header: Post): Promise<[string, string][]> {
    const label = `${config.deviceId}-${prefix}`;
    const content = await seal(using, label, { ...header, doc: Object.fromEntries(entries) });
    if (content.length <= SHARD_LIMIT || entries.length < 2) return [[label, content]];
    const half = Math.ceil(entries.length / 2);
    return [
      ...await shards(entries.slice(0, half), prefix + '0', using, header),
      ...await shards(entries.slice(half), prefix + '1', using, header),
    ];
  }

  function post(force = false): Promise<void> {
    clearTimeout(postTimer);
    postTimer = undefined;
    const run = session;
    posting = posting.then(async () => {
      if (run !== session || !pool || !keys) return;
      const doc = guarded(captureNow);
      if (!doc) return;
      const text = JSON.stringify(doc) + config.name;
      if (!force && text === posted) return;
      const using = keys;
      const parts = await shards(Object.entries(doc), 's', using, me());
      const created = Math.max(seconds(), config.lastPost + 1);
      const events = await Promise.all(parts.map(([label, content]) =>
        signEvent(using, STATE_KIND, created, [['d', label]], content)));
      if (run !== session || !pool) return;
      setConfig({ lastPost: created });
      posted = text;
      pool.store(events);
    }).catch(() => { error = true; report(); });
    return posting;
  }

  async function beat(leaving?: 'bye') {
    if (!pool || !keys || (resting && !leaving)) return;
    const run = session;
    const using = keys;
    const content = await seal(using, 'live', leaving ? { ...me(), bye: true } : me());
    const event = await signEvent(using, PRESENCE_KIND, seconds(), [], content);
    if (run === session) pool?.broadcast(event);
  }

  function drainInbox() {
    clearTimeout(mergeTimer);
    if (!pool || !inbox.length) return;
    if (host.busy()) {
      mergeTimer = setTimeout(drainInbox, 300);
      return;
    }
    const all = inbox;
    inbox = [];
    const done = guarded(() => { apply(all.reduce(merge)); return true; });
    if (!done) return;
    setConfig({ lastSync: now() });
    report();
    schedulePost();
  }

  async function receive(event: RelayEvent) {
    const run = session;
    if (!keys) return;
    let raw: unknown;
    try {
      raw = await unseal(keys, labelOf(event), event.content);
    } catch {
      return; // Not from a paired device.
    }
    const body = readPost(raw);
    if (run !== session || !body || body.id === config.deviceId) return;
    const seen = Math.min(body.at, now());
    const known = config.peers[body.id];
    if (!known || seen >= known.seen) {
      const peer = { name: body.name.slice(0, 32), seen, ...(body.left && { left: true as const }) };
      setConfig({ peers: { ...config.peers, [body.id]: peer } });
      if (body.left) online.delete(body.id);
    }
    if (event.kind === PRESENCE_KIND) {
      const isNew = !online.has(body.id);
      if ((raw as { bye?: boolean }).bye) online.delete(body.id);
      else if (now() - body.at < AWAY_AFTER) {
        online.set(body.id, now());
        if (isNew) void beat();
      }
    } else if (body.doc) {
      inbox.push(parseDoc(body.doc));
      clearTimeout(mergeTimer);
      mergeTimer = setTimeout(drainInbox, 150);
    }
    report();
  }

  function schedulePost() {
    if (!pool || postTimer !== undefined) return;
    postTimer = setTimeout(() => void post(), POST_DELAY);
  }

  function halt() {
    session++;
    clearTimeout(postTimer);
    postTimer = undefined;
    clearTimeout(mergeTimer);
    clearInterval(beatTimer);
    pool?.close();
    pool = null;
    keys = null;
    inbox = [];
    posted = '';
    online = new Map();
    status = NO_RELAYS;
  }

  async function start() {
    resting = false;
    config = device.loadConfig();
    if (pool || !config.secret) { report(); return; }
    const run = ++session;
    const derived = await deriveKeys(config.secret);
    if (run !== session) return;
    keys = derived;
    let greeted = 0;
    pool = open({
      relays: config.relays, address: derived.address,
      onEvent: event => void receive(event).catch(() => {}),
      onChange: next => {
        if (run !== session) return;
        status = next;
        if (next.connected > greeted) void beat();
        greeted = next.connected;
        report();
      },
    });
    beatTimer = setInterval(() => {
      for (const [id, at] of online) if (now() - at > AWAY_AFTER) online.delete(id);
      report();
      void beat();
    }, BEAT);
    report();
    await post(true);
  }

  /** Reads what other devices have stored, without changing anything here. */
  async function fetchCopies(pairing: Pairing, timeout: number) {
    const using = await deriveKeys(pairing.secret);
    const docs: SyncDoc[] = [];
    const devices = new Map<string, string>();
    const work: Promise<void>[] = [];
    await new Promise<void>(resolve => {
      const timer = setTimeout(finish, timeout);
      let settle: ReturnType<typeof setTimeout> | undefined;
      const temporary = open({
        relays: pairing.relays, address: using.address,
        onEvent: event => {
          if (event.kind !== STATE_KIND) return;
          work.push(unseal(using, labelOf(event), event.content).then(raw => {
            const body = readPost(raw);
            if (!body?.doc || body.left || body.id === config.deviceId) return;
            devices.set(body.id, body.name.slice(0, 32));
            docs.push(parseDoc(body.doc));
          }).catch(() => {}));
        },
        onChange: ({ loaded, total }) => {
          if (loaded === total) finish();
          // One slow relay should not hold up pairing once another has answered.
          else if (loaded && !settle) settle = setTimeout(() => { if (work.length) finish(); }, 1500);
        },
      });
      let finished = false;
      function finish() {
        if (finished) return;
        finished = true;
        clearTimeout(timer);
        clearTimeout(settle);
        // A transport may answer before `open` returns.
        queueMicrotask(() => { temporary.close(); resolve(); });
      }
    });
    await Promise.all(work);
    return { docs, devices: [...devices.values()] };
  }

  function preview(theirs: SyncDoc, extra: Partial<PendingMerge> = {}): PendingMerge {
    const fresh = device.loadDoc() === null;
    const mine = captureNow();
    const merged = fresh ? firstMerge(mine, theirs) : merge(mine, theirs);
    // Leave no trace of a preview, so a cancelled first pairing still counts as the first.
    if (fresh) device.clearDoc();
    const nameIn = (doc: SyncDoc) => (doc['player/original']?.[1] as { name?: string } | null)?.name ?? '';
    const names = [nameIn(mine), nameIn(theirs)] as const;
    return {
      summary: summarize(mine, merged), devices: [], theirs,
      names: 'player/original' in theirs && names[0] !== names[1] ? names : null, ...extra,
    };
  }

  return {
    state,
    start,
    stop: halt,
    /** Call after any change in the app. */
    touch() {
      if (pool) schedulePost();
      else if (device.loadDoc()) guarded(captureNow);
    },
    /** Sends pending changes and says goodbye, for when the app goes to the background. */
    async rest() {
      resting = true;
      if (postTimer !== undefined) await post();
      await beat('bye');
    },
    wake() {
      resting = false;
      pool?.wake();
      void beat();
    },
    rename(name: string) {
      setConfig({ name });
      report();
      schedulePost();
      void beat();
    },
    /** Starts a new group with this device as its first member. */
    async create() {
      halt();
      captureNow();
      setConfig({ secret: createSecret(), relays: DEFAULT_RELAYS, peers: {}, lastSync: 0 });
      await start();
    },
    async inspect(pairing: Pairing, timeout = 9000): Promise<PendingMerge | null> {
      const { docs, devices } = await fetchCopies(pairing, timeout);
      return docs.length ? preview(docs.reduce(merge), { pairing, devices }) : null;
    },
    inspectBackup: (theirs: SyncDoc) => preview(theirs),
    async accept({ theirs, pairing }: PendingMerge) {
      apply(theirs, device.loadDoc() === null);
      if (pairing) {
        halt();
        setConfig({ secret: pairing.secret, relays: pairing.relays, peers: {}, lastSync: now() });
        await start();
      } else schedulePost();
      report();
    },
    /** Leaves the group. Everything already on this device stays. */
    async leave() {
      if (pool && keys) {
        const using = keys;
        const label = `${config.deviceId}-s`;
        const content = await seal(using, label, { ...me(), left: true });
        const created = Math.max(seconds(), config.lastPost + 1);
        const event = await signEvent(using, STATE_KIND, created, [['d', label]], content);
        pool.broadcast(event);
        setConfig({ lastPost: created });
        await new Promise(resolve => setTimeout(resolve, 400));
      }
      halt();
      setConfig({ secret: undefined, peers: {}, lastSync: 0 });
      report();
    },
    backup: captureNow,
  };
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;
