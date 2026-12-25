import { useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import type { GameAction } from '../state/gameReducer';
import type { createPlayerStore, Players } from '../storage/players';
import { getBrowserLocalStorage, type PersistedUserData, type UserDataRepository } from '../storage/userDataStore';
import { createSyncManager, type SyncManager, type SyncStates } from './manager';
import { DEVICE_NAME_KEY, SYNC_CONFIG_KEY } from './local';
import { createRelayHub } from './relay';

/** The player on screen. */
export interface ActiveGame {
  readonly id: string;
  readonly repository: UserDataRepository;
  readonly dispatch: React.Dispatch<GameAction>;
  readonly current: RefObject<PersistedUserData>;
  readonly onPrints: () => void;
}

export interface Sync {
  readonly manager: SyncManager | null;
  readonly states: SyncStates;
  /** Connects the game on screen to sync. Returns a function that disconnects it. */
  readonly attach: (game: ActiveGame) => () => void;
  /** Call after the player on screen changed something. */
  readonly touch: (id: string) => void;
}

const LOCK = 'tangram-sync';

/** Lives above the game, so every player keeps syncing while one of them plays. */
export function useSync(
  store: ReturnType<typeof createPlayerStore>, players: Players, onPlayers: (players: Players) => void,
): Sync {
  const latest = useRef({ players, onPlayers });
  latest.current = { players, onPlayers };
  const [states, setStates] = useState<SyncStates>({});
  const held = useRef(false);
  const dragging = useRef(false);
  const game = useRef<ActiveGame | null>(null);

  const { manager, reload, attach, touch } = useMemo(() => {
    const reload = (id: string) => {
      const { players, onPlayers } = latest.current;
      const saved = store.load();
      const active = saved.list.some(p => p.id === players.active) ? players.active : saved.active;
      const next = { active, list: saved.list };
      const shown = game.current?.id === id ? game.current : null;
      const data = shown?.repository.load();
      // Commit now: the next save must already include what was just merged.
      flushSync(() => {
        if (data) shown!.dispatch({ type: 'LOAD_SYNCED', data });
        shown?.onPrints();
        if (JSON.stringify(next) !== JSON.stringify(players)) onPlayers(next);
      });
    };
    const storage = getBrowserLocalStorage();
    const supported = storage && globalThis.crypto?.subtle && typeof CompressionStream !== 'undefined';
    const manager = supported ? createSyncManager(storage, store, {
      // Players off screen are always saved already.
      flush: id => game.current?.id !== id || game.current.repository.save(game.current.current.current),
      reload,
      busy: id => dragging.current && game.current?.id === id,
    }, setStates, createRelayHub()) : null;
    const touch = (id: string) => { if (held.current) manager?.touch(id); };
    const attach = (next: ActiveGame) => {
      game.current = next;
      return () => {
        if (game.current === next) game.current = null;
        // Changes made just before switching players still have to go out.
        touch(next.id);
      };
    };
    return { manager, reload, attach, touch };
  }, [store]);

  // One tab syncs at a time: the one used most recently takes over from the others.
  useEffect(() => {
    if (!manager) return;
    let disposed = false;
    let release: (() => void) | undefined;

    async function claim() {
      if (held.current) { manager!.wake(); return; }
      const run = async () => {
        if (disposed) return;
        held.current = true;
        // Another tab may have merged changes since this one last read storage.
        reload(latest.current.players.active);
        void manager!.start();
        await new Promise<void>(resolve => { release = resolve; });
      };
      try {
        if (navigator.locks) await navigator.locks.request(LOCK, { steal: true }, run);
        else await run();
      } catch {
        if (disposed) return;
        held.current = false;
        manager!.stop();
        manager!.refresh();
      }
    }

    const onVisibility = () => {
      if (document.visibilityState === 'visible') void claim();
      else if (held.current) void manager.rest();
    };
    const onStorage = ({ key }: StorageEvent) => {
      const { active } = latest.current.players;
      if (key === store.keyFor(active) || key === store.directoryKey) reload(active);
      // Another tab paired or stopped syncing just before this one took over.
      if ((key?.startsWith(SYNC_CONFIG_KEY) || key === DEVICE_NAME_KEY) && !held.current) manager.refresh();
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
      manager.stop();
      release?.();
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onFocus);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pointerdown', press, true);
      window.removeEventListener('pointerup', drop, true);
      window.removeEventListener('pointercancel', drop, true);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [manager, reload, store]);

  return useMemo(() => ({ manager, states, attach, touch }), [manager, states, attach, touch]);
}

/** Connects the player on screen, and reports their changes. */
export function useSyncedGame(sync: Sync, game: ActiveGame, entries: unknown, name: string) {
  const { attach, touch } = sync;
  const { id, repository, dispatch, current } = game;
  const onPrints = useRef(game.onPrints);
  onPrints.current = game.onPrints;
  useEffect(
    () => attach({ id, repository, dispatch, current, onPrints: () => onPrints.current() }),
    [attach, id, repository, dispatch, current],
  );
  const { completions, boardProgress, customThemes } = current.current;
  useEffect(() => {
    const timer = setTimeout(() => touch(id), 400);
    return () => clearTimeout(timer);
  }, [touch, id, completions, boardProgress, customThemes, entries, name]);
}
