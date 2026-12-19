import type { CompletionMap } from '../puzzles/types';
import type { ScanCandidate } from './matcher';

export interface PhotoMatch {
  readonly index: number;
  readonly preview: string;
  readonly candidates: readonly ScanCandidate[];
  readonly selected: string | null;
  readonly error?: 'read' | 'scan';
}

// Each photo belongs to one bucket. Only the first occurrence of a newly
// solved puzzle owns the save, even if another photo resolves to it later.
export function summarizeScans(rows: readonly PhotoMatch[], before: CompletionMap) {
  const groups = {
    review: [] as PhotoMatch[],
    unrecognized: [] as PhotoMatch[],
    saved: [] as PhotoMatch[],
    already: [] as PhotoMatch[],
    duplicate: [] as PhotoMatch[],
  };
  const seen = new Set<string>();
  for (const row of rows) {
    const id = row.selected;
    if (!id) {
      groups[row.candidates.length ? 'review' : 'unrecognized'].push(row);
    } else {
      if (seen.has(id)) groups.duplicate.push(row);
      else if (before[id]?.physicalSolveCount) groups.already.push(row);
      else groups.saved.push(row);
      seen.add(id);
    }
  }
  return groups;
}
