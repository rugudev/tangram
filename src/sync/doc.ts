import { getPuzzleById, type PuzzleCompletionRecord } from '../core';
import { parsePrintEntry, type PrintEntry } from '../storage/printLog';
import {
  parsePersistedUserData, type PersistedUserData,
} from '../storage/userDataStore';

/** One player's synced data. Preferences stay on each device. */
export interface Snapshot extends Pick<PersistedUserData, 'completions' | 'boardProgress' | 'customThemes'> {
  readonly name: string;
  readonly prints: readonly PrintEntry[];
}

/** [edited at, value]. A null value marks a deletion, so other devices cannot bring the item back. */
export type Entry = readonly [stamp: number, value: unknown];
export type SyncDoc = Readonly<Record<string, Entry>>;

interface Solve { readonly at: string; readonly count: number }

const KEY = /^(profile|(digital|physical|board|theme|print)\/[A-Za-z0-9_-]+)$/;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

export function parseDoc(raw: unknown): SyncDoc {
  const doc: Record<string, Entry> = {};
  if (!raw || typeof raw !== 'object') return doc;
  for (const [key, entry] of Object.entries(raw)) {
    if (KEY.test(key) && Array.isArray(entry) && entry.length === 2 && Number.isSafeInteger(entry[0]) && entry[0] >= 0) {
      doc[key] = [entry[0], entry[1]];
    }
  }
  return doc;
}

function solves(record: PuzzleCompletionRecord) {
  const physical = record.physicalSolveCount ?? 0;
  // Records from before physical mode have no per-mode counts and were digital.
  const digital = record.digitalSolveCount ?? (physical ? 0 : record.solveCount);
  return { digital: digital || (physical ? 0 : 1), physical };
}

export function toEntries({ name, completions, boardProgress, customThemes, prints }: Snapshot): Record<string, unknown> {
  const out: Record<string, unknown> = { profile: { name } };
  for (const [puzzle, record] of Object.entries(completions)) {
    const { digital, physical } = solves(record);
    if (digital) out[`digital/${puzzle}`] = { at: record.completedAt, count: digital } satisfies Solve;
    if (physical) out[`physical/${puzzle}`] = { at: record.completedAt, count: physical } satisfies Solve;
  }
  for (const [puzzle, placements] of Object.entries(boardProgress)) out[`board/${puzzle}`] = placements;
  for (const theme of customThemes) out[`theme/${theme.id}`] = theme;
  for (const print of prints) out[`print/${print.id}`] = print;
  return out;
}

export function nameIn(doc: SyncDoc): string {
  const name = (doc.profile?.[1] as { name?: unknown } | null | undefined)?.name;
  return typeof name === 'string' ? Array.from(name).slice(0, 32).join('') : '';
}

/** Rebuilds app data. Anything this version cannot read is skipped here but stays in the document. */
export function toSnapshot(doc: SyncDoc): Snapshot {
  const found: Record<string, PuzzleCompletionRecord> = {};
  const boards: Record<string, unknown> = {};
  const themes: unknown[] = [];
  const prints: { stamp: number; print: PrintEntry }[] = [];

  for (const [key, [stamp, value]] of Object.entries(doc)) {
    if (value === null || typeof value !== 'object') continue;
    const [kind, item] = key.split('/') as [string, string];
    if (kind === 'print') {
      try {
        const print = parsePrintEntry(value);
        if (print.id === item) prints.push({ stamp, print });
      } catch { /* Written by a newer version. */ }
    } else if (kind === 'board') boards[item] = value;
    else if (kind === 'theme') themes.push(value);
    else if (kind !== 'profile' && getPuzzleById(item)) {
      const { at, count } = value as Solve;
      if (typeof at !== 'string' || !Number.isFinite(Date.parse(at)) || !(count >= 1)) continue;
      const other = found[item];
      const counts = {
        digitalSolveCount: kind === 'digital' ? Math.floor(count) : other?.digitalSolveCount ?? 0,
        physicalSolveCount: kind === 'physical' ? Math.floor(count) : other?.physicalSolveCount ?? 0,
      };
      found[item] = {
        puzzleId: item,
        completedAt: other && other.completedAt < at ? other.completedAt : at,
        solveCount: Math.max(counts.digitalSolveCount, counts.physicalSolveCount),
        ...counts,
      };
    }
  }

  prints.sort((a, b) => b.stamp - a.stamp);
  const { completions, boardProgress, customThemes } = parsePersistedUserData(
    JSON.stringify({ completions: found, boardProgress: boards, customThemes: themes }));
  return { name: nameIn(doc), completions, boardProgress, customThemes, prints: prints.map(p => p.print) };
}

/**
 * Stamps whatever changed since `previous`. A first capture uses stamp 0, meaning "edited at an unknown time".
 * Comparing with what the previous document looks like in this version keeps unreadable items from
 * being mistaken for deletions.
 */
export function capture(previous: SyncDoc | null, current: Snapshot, now: number): SyncDoc {
  const entries = toEntries(current);
  if (!previous) return Object.fromEntries(Object.entries(entries).map(([key, value]) => [key, [0, value]]));
  const before = toEntries(toSnapshot(previous));
  const next: Record<string, Entry> = { ...previous };
  let changed = false;
  for (const key of new Set([...Object.keys(before), ...Object.keys(entries)])) {
    const value = entries[key] ?? null;
    if (same(value, before[key] ?? null)) continue;
    next[key] = [Math.max(now, (previous[key]?.[0] ?? 0) + 1), value];
    changed = true;
  }
  return changed ? next : previous;
}

/** Order-independent choice, so every device settles on the same value. */
function newer(a: Entry | undefined, b: Entry | undefined): Entry {
  if (!a || !b) return (a ?? b)!;
  if (a[0] !== b[0]) return a[0] > b[0] ? a : b;
  if (a[1] === null || b[1] === null) return a[1] === null ? b : a;
  return JSON.stringify(a[1]) >= JSON.stringify(b[1]) ? a : b;
}

/** A last-writer-wins map: the same documents give the same result in any order and grouping. */
export function merge(a: SyncDoc, b: SyncDoc): SyncDoc {
  const next: Record<string, Entry> = { ...a };
  let changed = false;
  for (const [key, entry] of Object.entries(b)) {
    const winner = newer(a[key], entry);
    if (winner !== a[key] && !same(winner, a[key])) {
      next[key] = winner;
      changed = true;
    }
  }
  return changed ? next : a;
}

/** Merges so that nothing in `kept` is lost to a deletion in `other`. */
function mergeKeeping(kept: SyncDoc, other: SyncDoc): SyncDoc {
  return merge(Object.fromEntries(Object.entries(kept).map(([key, entry]): [string, Entry] => {
    const rival = other[key];
    return [key, rival && rival[1] === null && entry[1] !== null ? [rival[0] + 1, entry[1]] : entry];
  })), other);
}

/**
 * Joins a group this player has no history with. `mine` must be a first capture, so that neither
 * side's earlier deletions reach the other's items. The group's name wins.
 */
export function join(mine: SyncDoc, theirs: SyncDoc): SyncDoc {
  const { profile, ...rest } = mine;
  return mergeKeeping(profile && !nameIn(theirs) ? mine : rest, theirs);
}

/** Brings back what a backup holds, even if deleted since. It never deletes, and newer edits still win. */
export function restore(mine: SyncDoc, backup: SyncDoc): SyncDoc {
  return mergeKeeping(Object.fromEntries(Object.entries(backup).filter(([key, [, value]]) =>
    value !== null && !(key === 'profile' && nameIn(mine)))), mine);
}

export interface MergeSummary {
  readonly solves: number;
  readonly prints: number;
  readonly boards: number;
  readonly themes: number;
  readonly removed: number;
}

export function summarize(before: SyncDoc, after: SyncDoc): MergeSummary {
  const counts = { solves: 0, prints: 0, boards: 0, themes: 0, removed: 0 };
  const field = { digital: 'solves', physical: 'solves', board: 'boards', theme: 'themes', print: 'prints' } as const;
  const old = toEntries(toSnapshot(before));
  const next = toEntries(toSnapshot(after));
  for (const key of Object.keys(next)) {
    const name = field[key.split('/')[0] as keyof typeof field];
    // A replaced board counts too: it changes what the player sees.
    if (name && (!(key in old) || (name === 'boards' && !same(old[key], next[key])))) counts[name]++;
  }
  for (const key of Object.keys(old)) if (!(key in next)) counts.removed++;
  return counts;
}
