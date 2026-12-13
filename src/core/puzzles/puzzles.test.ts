import { describe, expect, it } from 'vitest';
import { convexIntersectionArea, polygonArea } from '../geometry/polygon';
import { PIECE_IDS, TANGRAM_TOTAL_AREA, getPieceWorldPolygon } from '../tangram/pieces';
import { validateSolution } from '../validation/validator';
import { createInitialBoardPlacements, PUZZLE_CATALOG } from './catalog';
import { computeProgressSummary, filterPuzzles } from './library';
import { DIFFICULTIES, type CompletionMap } from './types';

const EXPECTED_CONTOURS: Readonly<Record<string, { outer: number; holes: number }>> = {
  'classic-square': { outer: 1, holes: 0 },
  'grand-triangle': { outer: 1, holes: 0 },
  'golden-rectangle': { outer: 1, holes: 0 },
  'cozy-house': { outer: 1, holes: 0 },
  'slanted-parallelogram': { outer: 1, holes: 0 },
  'sailing-boat': { outer: 1, holes: 0 },
  'space-rocket': { outer: 2, holes: 0 },
  'royal-crown': { outer: 1, holes: 0 },
  'tropical-fish': { outer: 3, holes: 0 },
  'golden-chalice': { outer: 3, holes: 0 },
  'sitting-cat': { outer: 2, holes: 0 },
  'graceful-swan': { outer: 1, holes: 0 },
  'running-fox': { outer: 4, holes: 0 },
  'soaring-dove': { outer: 2, holes: 0 },
  'diamond-window': { outer: 1, holes: 0 },
};

describe('puzzle catalog integrity', () => {
  it('contains 15 puzzles with unique IDs, human-readable codes, and balanced difficulty tiers', () => {
    expect(PUZZLE_CATALOG).toHaveLength(15);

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
      expect(count).toBe(5);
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
      });

      it('extracts the expected clean silhouette contour whose net area equals 16', () => {
        const expected = EXPECTED_CONTOURS[puzzle.id] ?? { outer: 1, holes: 0 };
        expect(puzzle.silhouetteContour.outerRings).toHaveLength(expected.outer);
        expect(puzzle.silhouetteContour.holeRings).toHaveLength(expected.holes);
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
    expect(summary.totalPuzzles).toBe(15);
    expect(summary.totalSolved).toBe(3);
    expect(summary.completionRatio).toBeCloseTo(0.2, 6);
    expect(summary.byDifficulty).toEqual([
      { difficulty: 'beginner', solved: 1, total: 5 },
      { difficulty: 'intermediate', solved: 1, total: 5 },
      { difficulty: 'advanced', solved: 1, total: 5 },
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
    expect(unsolvedAdvanced).toHaveLength(4);
    expect(unsolvedAdvanced.every((p) => p.difficulty === 'advanced')).toBe(true);
  });
});
