import { describe, expect, it } from 'vitest';
import { DEFAULT_STL_PARAMETERS, PUZZLE_CATALOG } from '../core';
import { groupPrints, PRINT_LOG_KEY, puzzlePrintStatuses, readPrintLog, recordDownload, updatePrintLog, type PrintEntry } from './printLog';

function memory() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { data.set(key, value); },
    removeItem: (key: string) => { data.delete(key); },
  };
}

const entry: PrintEntry = {
  id: 'first', puzzleId: 'classic-square', printedOn: null,
  parameters: DEFAULT_STL_PARAMETERS, note: 'Blue PLA',
};

describe('print log', () => {
  it('keeps planned puzzles unprinted until a tray or stencil is completed', () => {
    const store = memory();
    expect(readPrintLog(store, PRINT_LOG_KEY)).toEqual([]);
    const queue = groupPrints(updatePrintLog(store, PRINT_LOG_KEY, entry.id, entry));
    expect(queue.planned).toEqual([entry]);
    expect(queue.unprinted).toEqual(PUZZLE_CATALOG);
    const done = { ...entry, printedOn: '2026-12-15' };
    updatePrintLog(store, PRINT_LOG_KEY, done.id, done);
    const groups = groupPrints(readPrintLog(store, PRINT_LOG_KEY));
    expect(groups.planned).toEqual([]);
    expect(groups.printed).toEqual([done]);
    expect(groups.unprinted.some(p => p.id === entry.puzzleId)).toBe(false);
    expect(groupPrints(updatePrintLog(store, PRINT_LOG_KEY, entry.id, null)).unprinted).toEqual(PUZZLE_CATALOG);
  });

  it('preserves different settings and dates for multiple versions of one puzzle', () => {
    const store = memory();
    const tray = { ...entry, printedOn: '2026-12-15' };
    const stencil: PrintEntry = {
      ...entry, id: 'second', note: 'Wood',
      parameters: { ...entry.parameters, style: 'stencil', baseSquareSizeMm: 150, clearanceMm: 0.5 },
    };
    updatePrintLog(store, PRINT_LOG_KEY, tray.id, tray);
    updatePrintLog(store, PRINT_LOG_KEY, stencil.id, stencil);
    const mixed = groupPrints(readPrintLog(store, PRINT_LOG_KEY));
    expect(mixed.printed).toEqual([tray]);
    expect(mixed.planned).toEqual([stencil]);
    const earlier = { ...stencil, printedOn: '2026-12-12' };
    updatePrintLog(store, PRINT_LOG_KEY, earlier.id, earlier);
    const finished = groupPrints(readPrintLog(store, PRINT_LOG_KEY));
    expect(finished.printed).toEqual([tray, earlier]);
    expect(finished.unprinted).toHaveLength(PUZZLE_CATALOG.length - 1);
    expect(updatePrintLog(store, PRINT_LOG_KEY, tray.id, null)).toEqual([earlier]);
  });

  it('counts shared pieces in print history without assigning a silhouette', () => {
    const groups = groupPrints([{
      ...entry, printedOn: '2026-12-19', parameters: { ...entry.parameters, style: 'pieces' },
    }]);
    expect(groups.printed).toHaveLength(1);
    expect(groups.unprinted).toEqual(PUZZLE_CATALOG);
  });

  it('records each download with its own settings without changing print status', () => {
    const store = memory();
    updatePrintLog(store, PRINT_LOG_KEY, entry.id, entry);
    const changed = { ...entry.parameters, clearanceMm: 0.7 };
    recordDownload(store, PRINT_LOG_KEY, entry.puzzleId, entry.parameters, 'tray.stl');
    recordDownload(store, PRINT_LOG_KEY, entry.puzzleId, changed, 'tray.stl');
    const { downloaded, planned, printed, unprinted } = groupPrints(readPrintLog(store, PRINT_LOG_KEY));
    expect(downloaded.map(e => e.parameters)).toEqual([changed, entry.parameters]);
    expect(downloaded[0]?.download).toEqual({ filename: 'tray.stl', at: expect.any(String) });
    expect(downloaded[0]?.id).not.toBe(downloaded[1]?.id);
    expect(planned).toEqual([entry]);
    expect(printed).toEqual([]);
    expect(unprinted).toEqual(PUZZLE_CATALOG);
  });

  it('counts each silhouette once per matching status and ignores shared sets', () => {
    const download = { filename: 'tray.stl', at: '2026-12-19T12:00:00Z' };
    const printedOn = '2026-12-19';
    const pieces: PrintEntry = {
      ...entry, puzzleId: 'sitting-cat', parameters: { ...entry.parameters, style: 'pieces' },
    };
    const statuses = puzzlePrintStatuses([
      entry, { ...entry, printedOn }, { ...entry, download }, { ...entry, download },
      { ...entry, puzzleId: 'cozy-house', download },
      pieces, { ...pieces, printedOn }, { ...pieces, download },
    ]);
    expect(statuses.planned).toEqual(new Set([entry.puzzleId]));
    expect(statuses.printed).toEqual(new Set([entry.puzzleId]));
    expect(statuses.downloaded).toEqual(new Set([entry.puzzleId, 'cozy-house']));
    expect(statuses.unprinted.size).toBe(PUZZLE_CATALOG.length - 1);
    expect(statuses.unprinted.has(entry.puzzleId)).toBe(false);
    expect(statuses.unprinted.has('cozy-house')).toBe(true);
    expect(statuses.unprinted.has(pieces.puzzleId)).toBe(true);
  });

  it('does not overwrite unreadable data or report success when storage is unavailable', () => {
    const store = { ...memory(), getItem: () => '[{}]', setItem: () => { throw new Error('overwritten'); } };
    expect(() => updatePrintLog(store, PRINT_LOG_KEY, entry.id, entry)).toThrow('Invalid print entry');
    expect(() => updatePrintLog(null, PRINT_LOG_KEY, entry.id, entry)).toThrow('Storage unavailable');
  });
});
