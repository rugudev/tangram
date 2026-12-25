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

// The first player's log. Other players' keys add their ID (see createPlayerStore).
export const PRINT_LOG_KEY = 'tangram-studio.print-log.v1';

export function parsePrintEntry(raw: unknown): PrintEntry {
  const item = raw as PrintEntry;
  if (!item || typeof item.id !== 'string' ||
      !getPuzzleById(item.puzzleId) || typeof item.note !== 'string' ||
      !item.parameters || typeof item.parameters !== 'object' ||
      (item.download !== undefined && (
        item.printedOn !== null || typeof item.download?.filename !== 'string' ||
        typeof item.download.at !== 'string' || !Number.isFinite(Date.parse(item.download.at))
      )) ||
      (item.printedOn !== null && !/^\d{4}-\d{2}-\d{2}$/.test(item.printedOn))) {
    throw new Error('Invalid print entry');
  }
  return {
    id: item.id, puzzleId: item.puzzleId, note: item.note,
    ...(item.download && { download: { filename: item.download.filename, at: item.download.at } }),
    printedOn: item.printedOn, parameters: sanitizeStlParameters(item.parameters),
  };
}

export function readPrintLog(storage: KeyValueStorage | null, key: string): PrintEntry[] {
  if (!storage) throw new Error('Storage unavailable');
  const raw: unknown = JSON.parse(storage.getItem(key) ?? '[]');
  if (!Array.isArray(raw)) throw new Error('Invalid print log');
  const ids = new Set<string>();
  return raw.map(item => {
    const entry = parsePrintEntry(item);
    if (ids.has(entry.id)) throw new Error('Duplicate print entry');
    ids.add(entry.id);
    return entry;
  });
}

export function updatePrintLog(storage: KeyValueStorage | null, key: string, id: string, entry: PrintEntry | null) {
  if (!storage) throw new Error('Storage unavailable');
  const entries = readPrintLog(storage, key).filter(item => item.id !== id);
  if (entry) entries.unshift(entry);
  storage.setItem(key, JSON.stringify(entries));
  return entries;
}

export function recordDownload(
  storage: KeyValueStorage | null, key: string, puzzleId: string, parameters: StlParameters, filename: string,
) {
  const id = Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
  return updatePrintLog(storage, key, id, {
    id, puzzleId, parameters, printedOn: null, note: '',
    download: { filename, at: new Date().toISOString() },
  });
}

export const PRINT_STATUSES = ['planned', 'downloaded', 'printed', 'unprinted'] as const;
export type PrintStatus = typeof PRINT_STATUSES[number];

function entryStatus(entry: PrintEntry) {
  return entry.download ? 'downloaded' : entry.printedOn ? 'printed' : 'planned';
}

// Each puzzle can have several versions in different states. Piece sets are shared.
export function puzzlePrintStatuses(entries: readonly PrintEntry[]) {
  const printed = new Set<string>();
  const statuses = { planned: new Set<string>(), downloaded: new Set<string>(), printed };
  for (const entry of entries) {
    if (entry.parameters.style !== 'pieces') statuses[entryStatus(entry)].add(entry.puzzleId);
  }
  const unprinted = new Set(PUZZLE_CATALOG.filter(p => !printed.has(p.id)).map(p => p.id));
  return { ...statuses, unprinted };
}

export function groupPrints(entries: readonly PrintEntry[]) {
  const printed = entries.filter(e => entryStatus(e) === 'printed').sort((a, b) => b.printedOn!.localeCompare(a.printedOn!));
  const downloaded = entries.filter(e => entryStatus(e) === 'downloaded');
  const planned = entries.filter(e => entryStatus(e) === 'planned');
  const statuses = puzzlePrintStatuses(entries);
  const unprinted = PUZZLE_CATALOG.filter(p => statuses.unprinted.has(p.id));
  return { planned, printed, downloaded, unprinted };
}
