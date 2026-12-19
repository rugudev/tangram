import { getPuzzleById, PUZZLE_CATALOG, type StlParameters } from '../core';
import { sanitizeStlParameters, type KeyValueStorage } from './userDataStore';

export interface PrintEntry {
  readonly id: string;
  readonly puzzleId: string;
  readonly parameters: StlParameters;
  readonly note: string;
  /** Local calendar date. A null date means the print is still planned. */
  readonly printedOn: string | null;
}

// Physical prints belong to the collection, independently of player progress.
const KEY = 'tangram-studio.print-log.v1';

export function readPrintLog(storage: KeyValueStorage | null): PrintEntry[] {
  if (!storage) throw new Error('Storage unavailable');
  const raw: unknown = JSON.parse(storage.getItem(KEY) ?? '[]');
  if (!Array.isArray(raw)) throw new Error('Invalid print log');
  const ids = new Set<string>();
  return raw.map(item => {
    if (!item || typeof item.id !== 'string' || ids.has(item.id) ||
        !getPuzzleById(item.puzzleId) || typeof item.note !== 'string' ||
        !item.parameters || typeof item.parameters !== 'object' ||
        (item.printedOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(item.printedOn))) {
      throw new Error('Invalid print entry');
    }
    ids.add(item.id);
    return {
      id: item.id, puzzleId: item.puzzleId, note: item.note,
      printedOn: item.printedOn, parameters: sanitizeStlParameters(item.parameters),
    };
  });
}

export function updatePrintLog(storage: KeyValueStorage | null, id: string, entry: PrintEntry | null) {
  if (!storage) throw new Error('Storage unavailable');
  const entries = readPrintLog(storage).filter(item => item.id !== id);
  if (entry) entries.unshift(entry);
  storage.setItem(KEY, JSON.stringify(entries));
  return entries;
}

export function groupPrints(entries: readonly PrintEntry[]) {
  const printed = entries.filter(e => e.printedOn).sort((a, b) => b.printedOn!.localeCompare(a.printedOn!));
  const planned = entries.filter(e => !e.printedOn);
  // A generic seven-piece set works with any puzzle and doesn't cover a specific silhouette.
  const completed = new Set(printed.filter(e => e.parameters.style !== 'pieces').map(e => e.puzzleId));
  const unprinted = PUZZLE_CATALOG.filter(p => !completed.has(p.id));
  return { planned, printed, unprinted };
}
