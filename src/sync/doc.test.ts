import { describe, expect, it } from 'vitest';
import { createCustomTheme, createInitialBoardPlacements, DEFAULT_STL_PARAMETERS, DEFAULT_THEME, getPuzzleById } from '../core';
import type { PrintEntry } from '../storage/printLog';
import {
  capture, currentPlayerId, firstMerge, merge, parseDoc, summarize, toEntries, toSnapshot,
  type PlayerSnapshot, type Snapshot, type SyncDoc,
} from './doc';

const at = '2026-12-01T10:00:00.000Z';
const solve = (puzzleId: string, physical = false, completedAt = at) => ({
  puzzleId, completedAt, solveCount: 1, digitalSolveCount: physical ? 0 : 1, physicalSolveCount: physical ? 1 : 0,
});
const player = (patch: Partial<PlayerSnapshot> = {}): PlayerSnapshot =>
  ({ id: 'original', name: '', completions: {}, boardProgress: {}, customThemes: [], ...patch });
const app = (first: Partial<PlayerSnapshot> = {}, prints: PrintEntry[] = [], ...others: PlayerSnapshot[]): Snapshot =>
  ({ players: [player(first), ...others], prints });
const print = (id: string, note = ''): PrintEntry =>
  ({ id, puzzleId: 'graceful-swan', parameters: DEFAULT_STL_PARAMETERS, note, printedOn: null });
const solved = (doc: SyncDoc, index = 0) => Object.keys(toSnapshot(doc).players[index]!.completions).sort();

describe('sync document', () => {
  it('rebuilds exactly what it captured', () => {
    const swan = getPuzzleById('graceful-swan')!;
    const snapshot = app({
      completions: { 'graceful-swan': solve('graceful-swan', true) },
      boardProgress: { 'graceful-swan': createInitialBoardPlacements(swan, 'landscape') },
      customThemes: [createCustomTheme('Oak', DEFAULT_THEME.colors, 'custom-oak')],
    }, [print('1-2')]);
    const doc = capture(null, snapshot, 5);
    expect(toEntries(toSnapshot(doc))).toEqual(toEntries(snapshot));
    expect(capture(doc, toSnapshot(doc), 9)).toBe(doc);
    expect(parseDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc);
  });

  it('combines solves in either order and settles after one merge', () => {
    const a = capture(null, app({ completions: { 'graceful-swan': solve('graceful-swan') } }, [print('a')]), 1);
    const b = capture(null, app({
      completions: { 'graceful-swan': solve('graceful-swan', true, '2026-12-02T10:00:00.000Z'), 'sitting-cat': solve('sitting-cat') },
    }, [print('b')]), 1);
    const both = merge(a, b);
    expect(toEntries(toSnapshot(merge(b, a)))).toEqual(toEntries(toSnapshot(both)));
    expect(merge(both, b)).toBe(both);
    expect(solved(both)).toEqual(['graceful-swan', 'sitting-cat']);
    expect(toSnapshot(both).players[0]!.completions['graceful-swan']).toMatchObject({
      digitalSolveCount: 1, physicalSolveCount: 1, completedAt: at,
    });
    expect(toSnapshot(both).prints).toHaveLength(2);
  });

  it('keeps deletions deleted, and lets later edits win', () => {
    const start = capture(null, app({}, [print('a'), print('b')]), 1);
    const removed = capture(start, app({}, [print('b')]), 100);
    expect(toSnapshot(merge(start, removed)).prints.map(p => p.id)).toEqual(['b']);
    const edited = capture(start, app({}, [print('a'), print('b', 'older')]), 50);
    const later = capture(start, app({}, [print('a'), print('b', 'newer')]), 60);
    expect(toSnapshot(merge(later, edited)).prints.find(p => p.id === 'b')!.note).toBe('newer');
    // A device whose clock runs behind can still replace what it has seen.
    const slow = capture(later, app({}, [print('a'), print('b', 'slow clock')]), 10);
    expect(toSnapshot(merge(slow, later)).prints.find(p => p.id === 'b')!.note).toBe('slow clock');
  });

  it('never deletes a joining device’s items because of an earlier deletion elsewhere', () => {
    const cat = app({ completions: { 'sitting-cat': solve('sitting-cat') } });
    const theirs = capture(capture(null, cat, 1), app(), 500);
    const mine = capture(null, cat, 900);
    expect(solved(merge(mine, theirs))).toEqual([]);
    const joined = firstMerge(mine, theirs);
    expect(solved(joined)).toEqual(['sitting-cat']);
    expect(solved(merge(theirs, joined))).toEqual(['sitting-cat']);
  });

  it('treats added players with the same name as one player', () => {
    const a = capture(null, app({}, [], player({ id: '9-9', name: 'Deniz', completions: { 'sitting-cat': solve('sitting-cat') } })), 1);
    const b = capture(null, app({}, [], player({ id: '3-3', name: 'deniz', completions: { 'graceful-swan': solve('graceful-swan') } })), 1);
    const both = merge(a, b);
    expect(toSnapshot(both)).toEqual(toSnapshot(merge(b, a)));
    expect(toSnapshot(both).players.map(p => p.id).sort()).toEqual(['3-3', 'original']);
    expect(currentPlayerId(both, '9-9')).toBe('3-3');
    const people = toSnapshot(both).players;
    expect(solved(both, people.findIndex(p => p.id === '3-3'))).toEqual(['graceful-swan', 'sitting-cat']);
    // The other device solves another puzzle under its old ID before hearing about the change.
    const late = capture(a, app({}, [], player({
      id: '9-9', name: 'Deniz', completions: { 'sitting-cat': solve('sitting-cat'), 'running-fox': solve('running-fox') },
    })), 50);
    const settled = merge(both, late);
    expect(solved(settled, toSnapshot(settled).players.findIndex(p => p.id === '3-3'))).toContain('running-fox');
    expect(toSnapshot(settled)).toEqual(toSnapshot(merge(late, both)));
  });

  it('preserves items it cannot read instead of treating them as deleted', () => {
    const doc = capture(null, app(), 1);
    const future: SyncDoc = { ...doc, 'digital/original/future-puzzle': [5, { at, count: 1 }], 'print/x': [5, { id: 'x', odd: true }] };
    const next = capture(future, app({ completions: { 'sitting-cat': solve('sitting-cat') } }), 10);
    expect(next['digital/original/future-puzzle']).toEqual([5, { at, count: 1 }]);
    expect(next['print/x']![1]).not.toBeNull();
    expect(parseDoc({ '__proto__/x': [1, 1], 'print/ok': ['1', {}], 'player/original': [0, { name: '' }] }))
      .toEqual({ 'player/original': [0, { name: '' }] });
  });

  it('summarizes what a merge changes on this device', () => {
    const mine = capture(null, app({ completions: { 'sitting-cat': solve('sitting-cat') } }), 1);
    const theirs = capture(null, app({ completions: { 'graceful-swan': solve('graceful-swan') } }, [print('p')]), 1);
    expect(summarize(mine, merge(mine, theirs)))
      .toEqual({ solves: 1, prints: 1, boards: 0, themes: 0, players: 0, removed: 0 });
  });

  it('converges for any order of edits and merges across three devices', () => {
    let seed = 7;
    const random = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
    const puzzles = ['sitting-cat', 'graceful-swan', 'running-fox', 'classic-square'];
    for (let round = 0; round < 60; round++) {
      const docs = [0, 1, 2].map(i => capture(null, app({}, [], player({ id: `${i}-${i}`, name: ['Ada', 'ADA', 'Can'][i]! })), 0));
      for (let step = 0; step < 25; step++) {
        const i = random(3);
        if (random(3) === 0) docs[i] = merge(docs[i]!, docs[random(3)]!);
        else {
          const now = toSnapshot(docs[i]!);
          const who = random(now.players.length);
          const id = puzzles[random(4)]!;
          docs[i] = capture(docs[i]!, {
            prints: random(4) ? now.prints : [print('p' + random(3), 'n' + random(5))],
            players: now.players.map((p, index) => {
              if (index !== who) return p;
              const { [id]: had, ...rest } = p.completions;
              return { ...p, completions: had ? rest : { ...rest, [id]: solve(id, random(2) === 0) } };
            }),
          }, random(40));
        }
      }
      const orders = [[0, 1, 2], [2, 1, 0], [1, 2, 0]].map(order =>
        [...order, ...order].map(i => docs[i]!).reduce((x, y) => merge(x, y)));
      const view = orders.map(doc => {
        const all = toEntries(toSnapshot(doc));
        return Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)));
      });
      expect(view[1]).toEqual(view[0]);
      expect(view[2]).toEqual(view[0]);
    }
  });
});
