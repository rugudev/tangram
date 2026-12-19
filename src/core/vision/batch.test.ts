import { describe, expect, it } from 'vitest';
import { summarizeScans, type PhotoMatch } from './batch';

function match(index: number, selected: string | null): PhotoMatch {
  return { index, selected, preview: '', candidates: [{ id: selected ?? 'cat', iou: 0.9 }] };
}

describe('batch scan summary', () => {
  it('counts each photo once and gives physical credit for digital-only solves', () => {
    const rows = [
      match(0, 'cat'), match(1, 'dog'), match(2, 'cat'), match(3, null),
      { ...match(4, null), candidates: [] },
      { ...match(5, null), candidates: [], error: 'read' as const },
      match(6, 'house'),
    ];
    const groups = summarizeScans(rows, {
      cat: { puzzleId: 'cat', completedAt: '', solveCount: 1, digitalSolveCount: 1 },
      dog: { puzzleId: 'dog', completedAt: '', solveCount: 1, physicalSolveCount: 1 },
    });
    expect(groups.saved).toEqual([rows[0], rows[6]]);
    expect(groups.already).toEqual([rows[1]]);
    expect(groups.duplicate).toEqual([rows[2]]);
    expect(groups.review).toEqual([rows[3]]);
    expect(groups.unrecognized).toEqual([rows[4], rows[5]]);
  });

  it('keeps repeated confirmations out of the saved count', () => {
    const rows = [match(0, 'cat'), match(1, 'cat')];
    expect(summarizeScans(rows, {}).saved).toHaveLength(1);
    const undone = rows.map(row => ({ ...row, selected: null }));
    expect(summarizeScans(undone, {}).review).toHaveLength(2);
  });
});
