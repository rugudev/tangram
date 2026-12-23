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

interface Link {
  readonly url: string;
  socket?: WebSocket;
  loaded: boolean;
  accepted: Set<string>;
  delay: number;
  timer?: ReturnType<typeof setTimeout>;
}

/** Minimal Nostr client: one subscription to our own address on every relay. */
export function openRelays({ relays, address, onEvent, onChange }: RelayOptions) {
  let stopped = false;
  let current: readonly RelayEvent[] = [];
  const seen = new Set<string>();
  const links: Link[] = relays.map(url => ({ url, loaded: false, accepted: new Set(), delay: 1000 }));
  const isOpen = (link: Link) => link.socket?.readyState === 1;

  const status = (): RelayStatus => ({
    connected: links.filter(isOpen).length,
    loaded: links.filter(l => isOpen(l) && l.loaded).length,
    total: links.length,
    stored: current.length ? links.filter(l => current.every(e => l.accepted.has(e.id))).length : 0,
  });
  const report = () => { if (!stopped) onChange(status()); };
  const send = (link: Link, message: unknown[]) => { if (isOpen(link)) link.socket!.send(JSON.stringify(message)); };

  function connect(link: Link) {
    clearTimeout(link.timer);
    if (stopped) return;
    let socket: WebSocket;
    try {
      socket = new WebSocket(link.url);
    } catch {
      return;
    }
    link.socket = socket;
    link.loaded = false;
    socket.onopen = () => {
      send(link, ['REQ', 'tangram', { kinds: [STATE_KIND, PRESENCE_KIND], authors: [address] }]);
      for (const event of current) if (!link.accepted.has(event.id)) send(link, ['EVENT', event]);
      report();
    };
    socket.onmessage = ({ data }) => {
      if (stopped || link.socket !== socket) return;
      let message: unknown;
      try { message = JSON.parse(String(data)); } catch { return; }
      if (!Array.isArray(message)) return;
      const [type, a, b] = message;
      if (type === 'EVENT' && b && typeof b === 'object') {
        if (b.pubkey !== address || typeof b.id !== 'string' || typeof b.content !== 'string' || seen.has(b.id)) return;
        seen.add(b.id);
        onEvent(b as RelayEvent);
      } else if (type === 'EOSE') {
        link.loaded = true;
        link.delay = 1000;
        report();
      } else if (type === 'OK' && b === true) {
        link.accepted.add(a);
        report();
      } else if (type === 'CLOSED') {
        // The relay refuses this subscription; back off instead of asking again at once.
        link.delay = 60_000;
        socket.close();
      }
    };
    socket.onclose = () => {
      if (stopped || link.socket !== socket) return;
      link.loaded = false;
      link.timer = setTimeout(() => connect(link), link.delay);
      link.delay = Math.min(60_000, link.delay * 2);
      report();
    };
  }
  links.forEach(connect);

  return {
    status,
    /** Replaces this device's stored posts, and re-sends them to relays that reconnect. */
    store(events: readonly RelayEvent[]) {
      current = events;
      for (const event of events) seen.add(event.id);
      for (const link of links) {
        link.accepted.clear();
        for (const event of events) send(link, ['EVENT', event]);
      }
      report();
    },
    broadcast(event: RelayEvent) {
      seen.add(event.id);
      for (const link of links) send(link, ['EVENT', event]);
    },
    /** Retries dropped relays now, such as when the app returns to the foreground. */
    wake() {
      for (const link of links) if (!link.socket || link.socket.readyState > 1) connect(link);
    },
    close() {
      stopped = true;
      for (const link of links) {
        clearTimeout(link.timer);
        link.socket?.close();
      }
    },
  };
}

export type RelayPool = ReturnType<typeof openRelays>;
