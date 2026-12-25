import type { RelayEvent } from './crypto';

export const DEFAULT_RELAYS = [
  'wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.snort.social', 'wss://relay.nostr.net',
];
/** Relays keep the newest post per device and part. */
export const STATE_KIND = 30078;
/** Relays forward these to open devices without storing them. */
export const PRESENCE_KIND = 20078;

export interface RelayOptions {
  readonly relays: readonly string[];
  readonly address: string;
  readonly onEvent: (event: RelayEvent) => void;
  /** Called as relays connect, finish sending stored posts, accept a post, or drop. */
  readonly onChange: (status: RelayStatus) => void;
}

export interface RelayStatus {
  readonly connected: number;
  readonly loaded: number;
  readonly total: number;
  /** Relays holding all of this device's latest posts. */
  readonly stored: number;
}

/** Where copies travel. Relays are one implementation; tests use an in-memory one. */
export type OpenTransport = (options: RelayOptions) => RelayPool;

export interface RelayPool {
  status(): RelayStatus;
  /** Replaces this device's stored posts, and re-sends them to relays that reconnect. */
  store(events: readonly RelayEvent[]): void;
  broadcast(event: RelayEvent): void;
  /** Retries dropped relays now, such as when the app returns to the foreground. */
  wake(): void;
  close(): void;
}

interface Client {
  readonly sub: string;
  readonly address: string;
  current: readonly RelayEvent[];
  onEvent(event: RelayEvent): void;
  report(): void;
}

/** What one client knows about one relay. */
interface View { loaded: boolean; accepted: Set<string>; retry?: ReturnType<typeof setTimeout> }

interface Link {
  readonly url: string;
  readonly clients: Map<Client, View>;
  socket?: WebSocket;
  delay: number;
  timer?: ReturnType<typeof setTimeout>;
}

/** Minimal Nostr client. Players paired with different devices share one connection per relay. */
export function createRelayHub(): OpenTransport {
  const links = new Map<string, Link>();
  let opened = 0;

  const isOpen = (link: Link) => link.socket?.readyState === 1;
  const send = (link: Link, message: unknown[]) => { if (isOpen(link)) link.socket!.send(JSON.stringify(message)); };

  function subscribe(link: Link, client: Client) {
    send(link, ['REQ', client.sub, { kinds: [STATE_KIND, PRESENCE_KIND], authors: [client.address] }]);
  }

  function connect(link: Link) {
    clearTimeout(link.timer);
    let socket: WebSocket;
    try {
      socket = new WebSocket(link.url);
    } catch {
      return;
    }
    link.socket = socket;
    const reportAll = () => { for (const client of [...link.clients.keys()]) client.report(); };
    socket.onopen = () => {
      if (link.socket !== socket) return;
      for (const [client, view] of link.clients) {
        subscribe(link, client);
        for (const event of client.current) if (!view.accepted.has(event.id)) send(link, ['EVENT', event]);
      }
      reportAll();
    };
    socket.onmessage = ({ data }) => {
      if (link.socket !== socket) return;
      let message: unknown;
      try { message = JSON.parse(String(data)); } catch { return; }
      if (!Array.isArray(message)) return;
      const [type, a, b] = message;
      if (type === 'OK') {
        if (b !== true) return;
        for (const [client, view] of [...link.clients]) {
          if (client.current.some(event => event.id === a)) { view.accepted.add(a); client.report(); }
        }
        return;
      }
      const [client, view] = [...link.clients].find(([{ sub }]) => sub === a) ?? [];
      if (!client || !view) return;
      if (type === 'EVENT' && b && typeof b === 'object') {
        if (b.pubkey === client.address && typeof b.id === 'string' && typeof b.content === 'string') client.onEvent(b);
      } else if (type === 'EOSE') {
        view.loaded = true;
        link.delay = 1000;
        client.report();
      } else if (type === 'CLOSED') {
        // The relay refuses this subscription; ask again later without disturbing the others.
        view.loaded = false;
        clearTimeout(view.retry);
        view.retry = setTimeout(() => subscribe(link, client), 60_000);
        client.report();
      }
    };
    socket.onclose = () => {
      if (link.socket !== socket) return;
      for (const view of link.clients.values()) {
        view.loaded = false;
        clearTimeout(view.retry);
      }
      link.timer = setTimeout(() => connect(link), link.delay);
      link.delay = Math.min(60_000, link.delay * 2);
      reportAll();
    };
  }

  return ({ relays, address, onEvent, onChange }) => {
    let stopped = false;
    const seen = new Set<string>();
    const mine: Link[] = [];
    const viewOf = (link: Link) => link.clients.get(client)!;
    const status = (): RelayStatus => ({
      connected: mine.filter(isOpen).length,
      loaded: mine.filter(l => isOpen(l) && viewOf(l).loaded).length,
      total: mine.length,
      stored: client.current.length
        ? mine.filter(l => client.current.every(e => viewOf(l).accepted.has(e.id))).length : 0,
    });
    const client: Client = {
      sub: `tangram-${++opened}`, address, current: [],
      onEvent(event) {
        if (stopped || seen.has(event.id)) return;
        seen.add(event.id);
        onEvent(event);
      },
      report() { if (!stopped) onChange(status()); },
    };

    for (const url of new Set(relays)) {
      let link = links.get(url);
      if (!link) links.set(url, link = { url, clients: new Map(), delay: 1000 });
      link.clients.set(client, { loaded: false, accepted: new Set() });
      mine.push(link);
      if (!link.socket) connect(link);
      else if (isOpen(link)) subscribe(link, client);
    }
    // Joining an open connection fires no event of its own.
    queueMicrotask(client.report);

    return {
      status,
      store(events) {
        client.current = events;
        for (const event of events) seen.add(event.id);
        for (const link of mine) {
          viewOf(link).accepted.clear();
          for (const event of events) send(link, ['EVENT', event]);
        }
        client.report();
      },
      broadcast(event) {
        seen.add(event.id);
        for (const link of mine) send(link, ['EVENT', event]);
      },
      wake() {
        for (const link of mine) if (!link.socket || link.socket.readyState > 1) connect(link);
      },
      close() {
        if (stopped) return;
        stopped = true;
        for (const link of mine) {
          clearTimeout(viewOf(link).retry);
          link.clients.delete(client);
          send(link, ['CLOSE', client.sub]);
          if (link.clients.size) continue;
          clearTimeout(link.timer);
          links.delete(link.url);
          const { socket } = link;
          link.socket = undefined;
          socket?.close();
        }
      },
    };
  };
}
