import { describe, expect, it } from 'vitest';
import { convexIntersectionArea, polygonArea } from '../geometry/polygon';
import { PIECE_IDS, TANGRAM_TOTAL_AREA, getPieceWorldPolygon } from '../tangram/pieces';
import { validateSolution } from '../validation/validator';
import { createInitialBoardPlacements, PHASE1_PUZZLES } from './catalog';

const EXPECTED_OUTER_RINGS: Readonly<Record<string, number>> = {
  'classic-square': 1,
  'cozy-house': 1,
  'sailing-boat': 1,
  'sitting-cat': 2, // Intentional vertex-pinch contact at the cat's chin
  'graceful-swan': 1,
  'space-rocket': 2, // Intentional vertex-pinch contact at the thruster nozzle
  'royal-crown': 1,
};

describe('Phase 1 puzzle catalog integrity', () => {
  it('contains 7 puzzles with unique human-readable IDs', () => {
    expect(PHASE1_PUZZLES).toHaveLength(7);
    const ids = new Set(PHASE1_PUZZLES.map((p) => p.id));
    expect(ids.size).toBe(PHASE1_PUZZLES.length);
  });

  for (const puzzle of PHASE1_PUZZLES) {
    describe(`puzzle: ${puzzle.name} (${puzzle.id})`, () => {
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
        expect(puzzle.silhouetteContour.outerRings).toHaveLength(
          EXPECTED_OUTER_RINGS[puzzle.id] ?? 1,
        );
        expect(puzzle.silhouetteContour.holeRings).toHaveLength(0);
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

        const initial = createInitialBoardPlacements(puzzle);
        const initialPolys = initial.map(getPieceWorldPolygon);
        // Ensure initial tray pieces do not overlap each other
        for (let i = 0; i < initialPolys.length; i++) {
          for (let j = i + 1; j < initialPolys.length; j++) {
            expect(convexIntersectionArea(initialPolys[i]!, initialPolys[j]!)).toBeLessThan(1e-4);
          }
        }
        const initialValidation = validateSolution(initial, puzzle.referencePolygons);
        expect(initialValidation.isSolved).toBe(false);
      });
    });
  }
});
