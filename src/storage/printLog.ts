import { getPuzzleById, PUZZLE_CATALOG, type StlParameters } from '../core';
import { sanitizeStlParameters, type KeyValueStorage } from './userDataStore';

export interface PrintEntry {
  readonly id: string;
  readonly puzzleId: string;
  readonly parameters: StlParameters;
  readonly note: string;
  /** Download events retain a snapshot independently of any planned or completed print. */
  readonly download?: { readonly filename: string; readonly at: string };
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
        (item.download !== undefined && (
          item.printedOn !== null || typeof item.download?.filename !== 'string' ||
          typeof item.download.at !== 'string' || !Number.isFinite(Date.parse(item.download.at))
        )) ||
        (item.printedOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(item.printedOn))) {
      throw new Error('Invalid print entry');
    }
    ids.add(item.id);
    return {
      id: item.id, puzzleId: item.puzzleId, note: item.note,
      ...(item.download && { download: item.download }),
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

export function recordDownload(
  storage: KeyValueStorage | null, puzzleId: string, parameters: StlParameters, filename: string,
) {
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  return updatePrintLog(storage, id, {
    id, puzzleId, parameters, printedOn: null, note: '',
    download: { filename, at: new Date().toISOString() },
  });
}

export function groupPrints(entries: readonly PrintEntry[]) {
  const printed = entries.filter(e => e.printedOn).sort((a, b) => b.printedOn!.localeCompare(a.printedOn!));
  const downloaded = entries.filter(e => e.download);
  const planned = entries.filter(e => !e.printedOn && !e.download);
  // A generic seven-piece set works with any puzzle and doesn't cover a specific silhouette.
  const completed = new Set(printed.filter(e => e.parameters.style !== 'pieces').map(e => e.puzzleId));
  const unprinted = PUZZLE_CATALOG.filter(p => !completed.has(p.id));
  return { planned, printed, downloaded, unprinted };
}
