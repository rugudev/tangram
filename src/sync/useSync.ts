import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { GameAction } from '../state/gameReducer';
import type { createPlayerStore, Players } from '../storage/players';
import { getBrowserLocalStorage, type PersistedUserData, type UserDataRepository } from '../storage/userDataStore';
import { createSyncEngine, type SyncEngine, type SyncState } from './engine';
import { createDeviceStorage, SYNC_CONFIG_KEY } from './local';

interface Options {
  readonly store: ReturnType<typeof createPlayerStore>;
  readonly repository: UserDataRepository;
  readonly players: Players;
  readonly onPlayers: (players: Players) => void;
  readonly dispatch: React.Dispatch<GameAction>;
  readonly current: RefObject<PersistedUserData>;
  readonly entries: unknown;
  readonly onPrints: () => void;
}

export interface Sync {
  readonly engine: SyncEngine | null;
  readonly state: SyncState | null;
}

const LOCK = 'tangram-sync';

export function useSync(options: Options): Sync {
  const latest = useRef(options);
  latest.current = options;
  const [state, setState] = useState<SyncState | null>(null);
  const held = useRef(false);
  const dragging = useRef(false);

  const { engine, reload } = useMemo(() => {
    const reload = () => {
      const { repository, dispatch, onPrints, onPlayers, players, store } = latest.current;
      const saved = store.load();
      const active = saved.list.some(p => p.id === players.active) ? players.active : saved.active;
      const data = repository.load();
      // Commit now: the next save must already include what was just merged.
      flushSync(() => {
        dispatch({ type: 'LOAD_SYNCED', data });
        onPrints();
        const next = { active, list: saved.list };
        if (JSON.stringify(next) !== JSON.stringify(players)) onPlayers(next);
      });
    };
    const storage = getBrowserLocalStorage();
    if (!storage || !globalThis.crypto?.subtle || typeof CompressionStream === 'undefined') {
      return { engine: null, reload };
    }
    const engine = createSyncEngine(createDeviceStorage(storage, latest.current.store), {
      flush: () => latest.current.repository.save(latest.current.current.current),
      reload,
      busy: () => dragging.current,
    }, setState);
    return { engine, reload };
  }, []);

  // One tab syncs at a time: the one used most recently takes over from the others.
  useEffect(() => {
    if (!engine) return;
    let disposed = false;
    let release: (() => void) | undefined;

    async function claim() {
      if (held.current) { engine!.wake(); return; }
      const run = async () => {
        if (disposed) return;
        held.current = true;
        // Another tab may have merged changes since this one last read storage.
        reload();
        void engine!.start().catch(() => {});
        await new Promise<void>(resolve => { release = resolve; });
      };
      try {
        if (navigator.locks) await navigator.locks.request(LOCK, { steal: true }, run);
        else await run();
      } catch {
        if (disposed) return;
        held.current = false;
        engine!.stop();
        setState(engine!.state());
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void claim();
      else if (held.current) void engine.rest();
    };
    const onStorage = (event: StorageEvent) => {
      const { store, players } = latest.current;
      if (event.key === store.keyFor(players.active) || event.key === store.directoryKey) reload();
      // Another tab paired or stopped syncing just before this one took over.
      if (event.key === SYNC_CONFIG_KEY && !held.current) setState(engine.state());
    };
    const press = () => { dragging.current = true; };
    const drop = () => { dragging.current = false; };

    const first = setTimeout(() => { if (document.visibilityState === 'visible') void claim(); });
    const onFocus = () => void claim();
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onFocus);
    window.addEventListener('storage', onStorage);
    window.addEventListener('pointerdown', press, true);
    window.addEventListener('pointerup', drop, true);
    window.addEventListener('pointercancel', drop, true);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      disposed = true;
      held.current = false;
      clearTimeout(first);
      engine.stop();
      release?.();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onFocus);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pointerdown', press, true);
      window.removeEventListener('pointerup', drop, true);
      window.removeEventListener('pointercancel', drop, true);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [engine, reload]);

  const { completions, boardProgress, customThemes } = options.current.current;
  useEffect(() => {
    const timer = setTimeout(() => { if (held.current) engine?.touch(); }, 400);
    return () => clearTimeout(timer);
  }, [engine, completions, boardProgress, customThemes, options.entries, options.players]);

  return { engine, state };
}
