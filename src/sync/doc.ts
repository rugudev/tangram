import { getPuzzleById, type PuzzleCompletionRecord } from '../core';
import { parsePrintEntry, type PrintEntry } from '../storage/printLog';
import {
  parsePersistedUserData, type BoardProgressMap, type PersistedUserData,
} from '../storage/userDataStore';

/** Everything that syncs. Preferences and the active player stay on each device. */
export interface Snapshot {
  readonly players: readonly PlayerSnapshot[];
  readonly prints: readonly PrintEntry[];
}

export interface PlayerSnapshot extends Pick<PersistedUserData, 'completions' | 'boardProgress' | 'customThemes'> {
  readonly id: string;
  readonly name: string;
}

/** [edited at, value]. A null value marks a deletion, so other devices cannot bring the item back. */
export type Entry = readonly [stamp: number, value: unknown];
export type SyncDoc = Readonly<Record<string, Entry>>;

interface Solve { readonly at: string; readonly count: number }

const KEY = /^(player\/[a-z0-9-]+|(digital|physical|board|theme)\/[a-z0-9-]+\/[A-Za-z0-9_-]+|print\/[A-Za-z0-9_-]+)$/;
export const FIRST_PLAYER = 'original';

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

export function toEntries({ players, prints }: Snapshot): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const { id, name, completions, boardProgress, customThemes } of players) {
    out[`player/${id}`] = { name };
    for (const [puzzle, record] of Object.entries(completions)) {
      const { digital, physical } = solves(record);
      if (digital) out[`digital/${id}/${puzzle}`] = { at: record.completedAt, count: digital } satisfies Solve;
      if (physical) out[`physical/${id}/${puzzle}`] = { at: record.completedAt, count: physical } satisfies Solve;
    }
    for (const [puzzle, placements] of Object.entries(boardProgress)) out[`board/${id}/${puzzle}`] = placements;
    for (const theme of customThemes) out[`theme/${id}/${theme.id}`] = theme;
  }
  for (const print of prints) out[`print/${print.id}`] = print;
  return out;
}

/** Rebuilds app data. Anything this version cannot read is skipped here but stays in the document. */
export function toSnapshot(doc: SyncDoc): Snapshot {
  const names = new Map<string, string>();
  const parts = new Map<string, {
    completions: Record<string, PuzzleCompletionRecord>;
    boardProgress: Record<string, unknown>;
    customThemes: unknown[];
  }>();
  const prints: { stamp: number; print: PrintEntry }[] = [];

  for (const [key, [stamp, value]] of Object.entries(doc)) {
    if (value === null || typeof value !== 'object') continue;
    const [kind, id, item] = key.split('/') as [string, string, string];
    if (kind === 'print') {
      try {
        const print = parsePrintEntry(value);
        if (print.id === id) prints.push({ stamp, print });
      } catch { /* Written by a newer version. */ }
      continue;
    }
    if (kind === 'player') {
      const name = (value as { name?: unknown }).name;
      if (typeof name === 'string') names.set(id, Array.from(name).slice(0, 32).join(''));
      continue;
    }
    if (!parts.has(id)) parts.set(id, { completions: {}, boardProgress: {}, customThemes: [] });
    const part = parts.get(id)!;
    if (kind === 'board') part.boardProgress[item] = value;
    else if (kind === 'theme') part.customThemes.push(value);
    else if (getPuzzleById(item)) {
      const { at, count } = value as Solve;
      if (typeof at !== 'string' || !Number.isFinite(Date.parse(at)) || !(count >= 1)) continue;
      const other = part.completions[item];
      const counts = {
        digitalSolveCount: kind === 'digital' ? Math.floor(count) : other?.digitalSolveCount ?? 0,
        physicalSolveCount: kind === 'physical' ? Math.floor(count) : other?.physicalSolveCount ?? 0,
      };
      part.completions[item] = {
        puzzleId: item,
        completedAt: other && other.completedAt < at ? other.completedAt : at,
        solveCount: Math.max(counts.digitalSolveCount, counts.physicalSolveCount),
        ...counts,
      };
    }
  }

  prints.sort((a, b) => b.stamp - a.stamp);
  return {
    players: [...names].map(([id, name]) => {
      const { completions, boardProgress, customThemes } = parsePersistedUserData(JSON.stringify(parts.get(id) ?? {}));
      return { id, name, completions, boardProgress: boardProgress as BoardProgressMap, customThemes };
    }),
    prints: prints.map(p => p.print),
  };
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
  return joinPlayers(changed ? next : a);
}

/** A device joining for the first time keeps its own items even if they were deleted elsewhere earlier. */
export function firstMerge(mine: SyncDoc, theirs: SyncDoc): SyncDoc {
  const kept = Object.fromEntries(Object.entries(mine).map(([key, entry]): [string, Entry] => {
    const other = theirs[key];
    return [key, other && other[1] === null && entry[1] !== null ? [other[0] + 1, entry[1]] : entry];
  }));
  return merge(kept, theirs);
}

/** Added players get a random ID on each device, so the same name means the same player. */
function joinPlayers(doc: SyncDoc): SyncDoc {
  const target = new Map<string, string>();
  const byName = new Map<string, string[]>();
  for (const [key, [, value]] of Object.entries(doc)) {
    if (!key.startsWith('player/') || !value) continue;
    const id = key.slice(7);
    const { name, to } = value as { name?: string; to?: string };
    if (typeof to === 'string') target.set(id, to);
    else if (name) {
      const folded = name.normalize('NFC').toLowerCase();
      byName.set(folded, [...(byName.get(folded) ?? []), id]);
    }
  }
  for (const ids of byName.values()) {
    ids.sort((a, b) => Number(b === FIRST_PLAYER) - Number(a === FIRST_PLAYER) || (a < b ? -1 : 1));
    for (const id of ids.slice(1)) target.set(id, ids[0]!);
  }
  if (!target.size) return doc;

  const resolve = (id: string) => {
    for (let hops = 0; target.has(id) && hops < 20; hops++) id = target.get(id)!;
    return id;
  };
  const next: Record<string, Entry> = { ...doc };
  let changed = false;
  for (const [key, entry] of Object.entries(doc)) {
    const [kind, id, item] = key.split('/') as [string, string, string?];
    if (kind === 'print' || !target.has(id)) continue;
    if (kind === 'player') {
      const value = { to: resolve(id) };
      if (same(entry[1], value)) continue;
      next[key] = [entry[0] + 1, value];
    } else {
      const moved = `${kind}/${resolve(id)}/${item}`;
      next[moved] = newer(next[moved], entry);
      delete next[key];
    }
    changed = true;
  }
  return changed ? next : doc;
}

/** Where a player's data lives now, after any same-name players were joined. */
export function currentPlayerId(doc: SyncDoc, id: string): string {
  for (let hops = 0; hops < 20; hops++) {
    const to = (doc[`player/${id}`]?.[1] as { to?: string } | null | undefined)?.to;
    if (!to) return id;
    id = to;
  }
  return FIRST_PLAYER;
}

export interface MergeSummary {
  readonly solves: number;
  readonly prints: number;
  readonly boards: number;
  readonly themes: number;
  readonly players: number;
  readonly removed: number;
}

export function summarize(before: SyncDoc, after: SyncDoc): MergeSummary {
  const counts = { solves: 0, prints: 0, boards: 0, themes: 0, players: 0, removed: 0 };
  const field = {
    digital: 'solves', physical: 'solves', board: 'boards', theme: 'themes', print: 'prints', player: 'players',
  } as const;
  const old = toEntries(toSnapshot(before));
  const next = toEntries(toSnapshot(after));
  const movedTo = (key: string) => {
    const [kind, id, item] = key.split('/') as [string, string, string?];
    return kind === 'print' ? key : [kind, currentPlayerId(after, id), item].filter(Boolean).join('/');
  };
  const kept = new Set(Object.keys(old).map(movedTo));
  for (const key of Object.keys(next)) {
    const name = field[key.split('/')[0] as keyof typeof field];
    // A replaced board counts too: it changes what the player sees.
    if (!kept.has(key) || (name === 'boards' && key in old && !same(old[key], next[key]))) counts[name]++;
  }
  for (const key of kept) if (!(key in next)) counts.removed++;
  return counts;
}
