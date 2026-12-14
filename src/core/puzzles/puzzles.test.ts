import { describe, expect, it } from 'vitest';
import { convexIntersectionArea, distance, dot, polygonArea, sub } from '../geometry/polygon';
import type { Polygon, Vec2 } from '../geometry/types';
import { PIECE_IDS, TANGRAM_TOTAL_AREA, getPieceWorldPolygon } from '../tangram/pieces';
import { validateSolution } from '../validation/validator';
import {
  createInitialBoardPlacements,
  inferPuzzleRotationStep,
  PUZZLE_CATALOG,
} from './catalog';
import { computeProgressSummary, filterPuzzles } from './library';
import { DIFFICULTIES, type CompletionMap } from './types';

function distPointToSeg(pt: Vec2, a: Vec2, b: Vec2): number {
  const ab = sub(b, a);
  const lenSq = ab.x * ab.x + ab.y * ab.y;
  if (lenSq <= 1e-12) return distance(pt, a);
  const t = Math.max(0, Math.min(1, dot(sub(pt, a), ab) / lenSq));
  return distance(pt, { x: a.x + ab.x * t, y: a.y + ab.y * t });
}

function polygonsTouch(polyA: Polygon, polyB: Polygon, eps = 1e-3): boolean {
  for (const a of polyA) {
    for (let j = 0; j < polyB.length; j++) {
      if (distPointToSeg(a, polyB[j]!, polyB[(j + 1) % polyB.length]!) <= eps) return true;
    }
  }
  for (const b of polyB) {
    for (let i = 0; i < polyA.length; i++) {
      if (distPointToSeg(b, polyA[i]!, polyA[(i + 1) % polyA.length]!) <= eps) return true;
    }
  }
  return false;
}

function isConnectedSilhouette(polys: readonly Polygon[]): boolean {
  const visited = new Set<number>([0]);
  const queue = [0];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (let next = 0; next < polys.length; next++) {
      if (visited.has(next)) continue;
      if (polygonsTouch(polys[curr]!, polys[next]!)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited.size === polys.length;
}

describe('puzzle catalog integrity', () => {
  it('contains 36 puzzles with unique IDs, human-readable codes, and balanced difficulty tiers', () => {
    expect(PUZZLE_CATALOG).toHaveLength(36);

    const ids = new Set(PUZZLE_CATALOG.map((p) => p.id));
    const codes = new Set(PUZZLE_CATALOG.map((p) => p.code));
    expect(ids.size).toBe(PUZZLE_CATALOG.length);
    expect(codes.size).toBe(PUZZLE_CATALOG.length);

    for (const puzzle of PUZZLE_CATALOG) {
      expect(puzzle.code).toMatch(/^TG-\d{3}$/);
      expect(DIFFICULTIES).toContain(puzzle.difficulty);
    }

    for (const diff of DIFFICULTIES) {
      const count = PUZZLE_CATALOG.filter((p) => p.difficulty === diff).length;
      expect(count).toBe(12);
    }
  });

  for (const puzzle of PUZZLE_CATALOG) {
    describe(`puzzle: ${puzzle.code} ${puzzle.name} (${puzzle.difficulty})`, () => {
      it('uses all 7 standard pieces exactly once with zero pairwise overlap and exact total area 16', () => {
        expect(puzzle.referenceSolution).toHaveLength(7);
        const ids = new Set(puzzle.referenceSolution.map((p) => p.pieceId));
        for (const pieceId of PIECE_IDS) {
          expect(ids.has(pieceId)).toBe(true);
        }

        const polys = puzzle.referencePolygons;
        const totalArea = polys.reduce((sum, poly) => sum + polygonArea(poly), 0);
        expect(totalArea).toBeCloseTo(TANGRAM_TOTAL_AREA, 8);

        for (let i = 0; i < polys.length; i++) {
          for (let j = i + 1; j < polys.length; j++) {
            const overlap = convexIntersectionArea(polys[i]!, polys[j]!);
            expect(overlap).toBeLessThan(1e-6);
          }
        }
        expect(isConnectedSilhouette(polys)).toBe(true);
      });

      it('extracts a clean silhouette contour whose net area equals 16', () => {
        expect(puzzle.silhouetteContour.outerRings.length).toBeGreaterThanOrEqual(1);
        expect(puzzle.silhouettePath.length).toBeGreaterThan(0);

        const outerArea = puzzle.silhouetteContour.outerRings.reduce(
          (sum, ring) => sum + polygonArea(ring),
          0,
        );
        const holeArea = puzzle.silhouetteContour.holeRings.reduce(
          (sum, ring) => sum + polygonArea(ring),
          0,
        );
        expect(outerArea - holeArea).toBeCloseTo(TANGRAM_TOTAL_AREA, 6);
      });

      it('validates its own reference solution with 100% coverage and rejects its initial tray layout', () => {
        const solved = validateSolution(puzzle.referenceSolution, puzzle.referencePolygons);
        expect(solved.isSolved).toBe(true);
        expect(solved.coverageRatio).toBeCloseTo(1, 6);
        expect(solved.totalOverlapArea).toBeLessThan(1e-6);

        for (const layout of ['landscape', 'portrait'] as const) {
          const initial = createInitialBoardPlacements(puzzle, layout);
          const initialPolys = initial.map(getPieceWorldPolygon);
          for (let i = 0; i < initialPolys.length; i++) {
            for (let j = i + 1; j < initialPolys.length; j++) {
              expect(convexIntersectionArea(initialPolys[i]!, initialPolys[j]!)).toBeLessThan(1e-4);
            }
          }
          const initialValidation = validateSolution(initial, puzzle.referencePolygons);
          expect(initialValidation.isSolved).toBe(false);
        }
      });
    });
  }
});

describe('puzzle library filtering and progress summary', () => {
  const completions: CompletionMap = {
    'classic-square': {
      puzzleId: 'classic-square',
      completedAt: '2026-12-14T00:00:00.000Z',
      solveCount: 2,
    },
    'sailing-boat': {
      puzzleId: 'sailing-boat',
      completedAt: '2026-12-14T00:05:00.000Z',
      solveCount: 1,
    },
    'diamond-window': {
      puzzleId: 'diamond-window',
      completedAt: '2026-12-14T00:10:00.000Z',
      solveCount: 1,
    },
  };

  it('computes accurate overall and per-difficulty progress summary', () => {
    const summary = computeProgressSummary(PUZZLE_CATALOG, completions);
    expect(summary.totalPuzzles).toBe(36);
    expect(summary.totalSolved).toBe(3);
    expect(summary.completionRatio).toBeCloseTo(3 / 36, 6);
    expect(summary.byDifficulty).toEqual([
      { difficulty: 'beginner', solved: 1, total: 12 },
      { difficulty: 'intermediate', solved: 1, total: 12 },
      { difficulty: 'advanced', solved: 1, total: 12 },
    ]);
  });

  it('filters puzzles by difficulty, completion status, and search query (including code)', () => {
    const solvedOnly = filterPuzzles(
      PUZZLE_CATALOG,
      { difficulty: 'all', completion: 'solved', query: '' },
      completions,
    );
    expect(solvedOnly.map((p) => p.id)).toEqual([
      'classic-square',
      'sailing-boat',
      'diamond-window',
    ]);

    const byCode = filterPuzzles(
      PUZZLE_CATALOG,
      { difficulty: 'all', completion: 'all', query: 'tg-015' },
      completions,
    );
    expect(byCode.map((p) => p.id)).toEqual(['diamond-window']);

    const unsolvedAdvanced = filterPuzzles(
      PUZZLE_CATALOG,
      { difficulty: 'advanced', completion: 'unsolved', query: '' },
      completions,
    );
    expect(unsolvedAdvanced).toHaveLength(11);
    expect(unsolvedAdvanced.every((p) => p.difficulty === 'advanced')).toBe(true);
  });

  it('infers 45° default rotation for standard puzzles and 15° when any piece requires non-45° rotation', () => {
    const standard = PUZZLE_CATALOG[0]!;
    expect(standard.rotationStepDeg).toBe(45);
    expect(inferPuzzleRotationStep(standard.referenceSolution)).toBe(45);

    const tilted = standard.referenceSolution.map((p, idx) =>
      idx === 0 ? { ...p, rotationDeg: p.rotationDeg + 15 } : p,
    );
    expect(inferPuzzleRotationStep(tilted)).toBe(15);
  });
});
