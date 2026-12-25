import { describe, expect, it } from 'vitest';
import { PUZZLE_CATALOG } from '../core';
import { createPlayerStore, playerLabels } from './players';
import { PRINT_LOG_KEY } from './printLog';
import { createDefaultUserData, USER_DATA_STORAGE_KEY } from './userDataStore';

function memory() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => { entries.set(key, value); },
    removeItem: (key: string) => { entries.delete(key); },
  };
}

describe('players on a shared device', () => {
  it('preserves pre-profile progress, flushes changes, and restores the last player', () => {
    const storage = memory();
    const original = createDefaultUserData();
    const puzzle = PUZZLE_CATALOG[1]!;
    const saved = {
      ...original,
      completions: {
        'classic-square': {
          puzzleId: 'classic-square', completedAt: '2026-12-01T10:00:00.000Z',
          solveCount: 1, physicalSolveCount: 1, digitalSolveCount: 0,
        },
      },
      preferences: { ...original.preferences, lastPuzzleId: puzzle.id, locale: 'tr' as const },
    };
    storage.setItem(USER_DATA_STORAGE_KEY, JSON.stringify(saved));
    const store = createPlayerStore(storage);
    const first = store.load().active;
    expect(store.dataFor(first).load()).toEqual(saved);
    const moved = { ...saved, boardProgress: { [puzzle.id]: puzzle.referenceSolution } };
    store.change(first, moved, { type: 'add', name: ' Ada ' }, 'Oyuncu 1');
    const reloaded = createPlayerStore(storage);
    const second = reloaded.load().active;
    expect(second).not.toBe(first);
    expect(reloaded.load().list[1]?.name).toBe('Ada');
    const fresh = reloaded.dataFor(second).load();
    expect(fresh.completions).toEqual({});
    expect(fresh.boardProgress).toEqual({});
    expect(fresh.preferences.locale).toBe('tr');
    reloaded.change(second, fresh, { type: 'switch', id: first }, 'Oyuncu 1');
    expect(store.load().active).toBe(first);
    expect(store.dataFor(first).load()).toEqual(moved);
    store.change(first, moved, { type: 'rename', name: 'Deniz' }, 'Oyuncu 1');
    expect(store.load().list[0]).toEqual({ id: first, name: 'Deniz' });
    expect(store.dataFor(first).load()).toEqual(moved);
    expect(store.dataFor(second).load()).toEqual(fresh);
  });

  it('rejects blank and duplicate names without switching', () => {
    const store = createPlayerStore(memory());
    const before = store.load();
    const add = (name: string) =>
      store.change(before.active, createDefaultUserData(), { type: 'add', name }, 'Player 1');
    expect(add('  ')).toBe('invalidName');
    expect(add(' player 1 ')).toBe('duplicate');
    expect(store.load()).toEqual(before);
  });

  it('keeps the current profile when the browser cannot save', () => {
    const storage = memory();
    const store = createPlayerStore(storage);
    const before = store.load();
    storage.setItem = () => { throw new Error('Quota exceeded'); };
    expect(store.change(before.active, createDefaultUserData(), { type: 'add', name: 'Ada' }, 'Player 1'))
      .toBe('storageError');
    expect(store.load()).toEqual(before);
  });

  it('gives existing players a copy of the shared print log once, and new players an empty one', () => {
    const storage = memory();
    const store = createPlayerStore(storage);
    const ada = store.create('Ada', 'en');
    storage.removeItem(store.printsKeyFor(ada)); // As saved before each player had a log.
    storage.setItem(PRINT_LOG_KEY, '["shared"]');
    store.splitPrintLog();
    expect(storage.getItem(store.printsKeyFor(ada))).toBe('["shared"]');
    const added = store.change('original', createDefaultUserData(), { type: 'add', name: 'Can' }, 'Player 1');
    expect(added).toMatchObject({ list: [{ id: 'original' }, { id: ada }, { name: 'Can' }] });
    storage.setItem(store.printsKeyFor(ada), '[]');
    store.splitPrintLog();
    expect(storage.getItem(store.printsKeyFor(ada))).toBe('[]');
    expect(storage.getItem(store.printsKeyFor(store.load().active))).toBe('[]');
    expect(storage.getItem(PRINT_LOG_KEY)).toBe('["shared"]');
  });

  it('tells players with the same name apart', () => {
    const list = [{ id: 'a', name: '' }, { id: 'b', name: 'Deniz' }, { id: 'c', name: '' }, { id: 'd', name: 'deniz' }];
    expect([...playerLabels(list, 'Player 1').values()]).toEqual(['Player 1', 'Deniz', 'Player 1 (2)', 'deniz (2)']);
  });
});
