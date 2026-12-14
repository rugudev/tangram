import { describe, expect, it } from 'vitest';
import { isConvex, polygonArea } from '../geometry/polygon';
import { extractSilhouetteContour } from '../geometry/silhouette';
import {
  createPlacementFromVertex,
  getPieceWorldPolygon,
  PIECE_DEFINITIONS,
  TANGRAM_TOTAL_AREA,
  type PiecePlacement,
} from '../tangram/pieces';
import { findSnapAdjustment } from '../tangram/snapping';
import { validateSolution } from './validator';

function buildClassicSquareSolution(): PiecePlacement[] {
  return [
    createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
    createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 4 }, 270),
    createPlacementFromVertex('parallelogram', 0, { x: 4, y: 0 }, 0, false),
    createPlacementFromVertex('small-triangle-1', 1, { x: 2, y: 2 }, 270),
    createPlacementFromVertex('square', 0, { x: 2, y: 2 }, 0),
    createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 4 }, 0),
    createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 0),
  ];
}

describe('tangram pieces & geometric validation', () => {
  it('defines 7 convex pieces whose areas sum exactly to 16', () => {
    expect(PIECE_DEFINITIONS).toHaveLength(7);
    let total = 0;
    for (const def of PIECE_DEFINITIONS) {
      expect(isConvex(def.localVertices)).toBe(true);
      total += polygonArea(def.localVertices);
    }
    expect(total).toBeCloseTo(TANGRAM_TOTAL_AREA, 10);
  });

  it('validates the exact classic square solution with 100% coverage and 0 overlap', () => {
    const solution = buildClassicSquareSolution();
    const targetPolys = solution.map(getPieceWorldPolygon);

    const result = validateSolution(solution, targetPolys);
    expect(result.isSolved).toBe(true);
    expect(result.coverageRatio).toBeCloseTo(1, 6);
    expect(result.totalOverlapArea).toBeCloseTo(0, 6);
    expect(result.overlappingPairs).toHaveLength(0);
    expect(result.outOfBoundsPieces).toHaveLength(0);
  });

  it('accepts swapped congruent pieces and rotated symmetric pieces', () => {
    const solution = buildClassicSquareSolution();
    const targetPolys = solution.map(getPieceWorldPolygon);

    // Swap large-triangle-1 and large-triangle-2, swap small-triangle-1 and small-triangle-2,
    // rotate the square by 90 degrees, and rotate parallelogram by 180 degrees.
    const swapped: PiecePlacement[] = solution.map((p) => {
      if (p.pieceId === 'large-triangle-1') {
        const other = solution.find((x) => x.pieceId === 'large-triangle-2')!;
        return { ...other, pieceId: 'large-triangle-1' };
      }
      if (p.pieceId === 'large-triangle-2') {
        const other = solution.find((x) => x.pieceId === 'large-triangle-1')!;
        return { ...other, pieceId: 'large-triangle-2' };
      }
      if (p.pieceId === 'small-triangle-1') {
        const other = solution.find((x) => x.pieceId === 'small-triangle-2')!;
        return { ...other, pieceId: 'small-triangle-1' };
      }
      if (p.pieceId === 'small-triangle-2') {
        const other = solution.find((x) => x.pieceId === 'small-triangle-1')!;
        return { ...other, pieceId: 'small-triangle-2' };
      }
      if (p.pieceId === 'square') {
        return { ...p, rotationDeg: p.rotationDeg + 90 };
      }
      if (p.pieceId === 'parallelogram') {
        return { ...p, rotationDeg: p.rotationDeg + 180 };
      }
      return p;
    });

    const result = validateSolution(swapped, targetPolys);
    expect(result.isSolved).toBe(true);
    expect(result.coverageRatio).toBeCloseTo(1, 6);
  });

  it('accepts a genuinely different valid tiling of the classic square (rotated 90° overall)', () => {
    const solution = buildClassicSquareSolution();
    const targetPolys = solution.map(getPieceWorldPolygon);

    // Rotate the entire assembled square 90° around its center (2, 2)
    // This produces a completely different tiling inside the same [0,4]x[0,4] silhouette!
    const rotatedTiling: PiecePlacement[] = solution.map((p) => {
      const dx = p.x - 2;
      const dy = p.y - 2;
      return {
        ...p,
        x: 2 - dy,
        y: 2 + dx,
        rotationDeg: (p.rotationDeg + 90) % 360,
      };
    });

    const result = validateSolution(rotatedTiling, targetPolys);
    expect(result.isSolved).toBe(true);
    expect(result.coverageRatio).toBeCloseTo(1, 6);
  });

  it('rejects solutions with overlapping pieces or pieces shifted outside', () => {
    const solution = buildClassicSquareSolution();
    const targetPolys = solution.map(getPieceWorldPolygon);

    // Shift one small triangle right on top of the square
    const overlapping = solution.map((p) =>
      p.pieceId === 'small-triangle-2' ? { ...p, x: p.x + 1, y: p.y - 0.5 } : p,
    );
    const overlapRes = validateSolution(overlapping, targetPolys);
    expect(overlapRes.isSolved).toBe(false);
    expect(overlapRes.overlappingPairs.length).toBeGreaterThan(0);
    expect(overlapRes.overlapRegions).toHaveLength(overlapRes.overlappingPairs.length);
    const firstRegion = overlapRes.overlapRegions[0]!;
    expect(firstRegion.polygon.length).toBeGreaterThanOrEqual(3);
    expect(firstRegion.area).toBeCloseTo(polygonArea(firstRegion.polygon), 6);
    expect(firstRegion.upperPieceId).toBe('small-triangle-2');
    expect(Number.isFinite(firstRegion.centroid.x)).toBe(true);
    expect(Number.isFinite(firstRegion.centroid.y)).toBe(true);

    // Move one small triangle outside the target
    const outside = solution.map((p) =>
      p.pieceId === 'small-triangle-2' ? { ...p, x: p.x + 6 } : p,
    );
    const outsideRes = validateSolution(outside, targetPolys);
    expect(outsideRes.isSolved).toBe(false);
    expect(outsideRes.outOfBoundsPieces).toContain('small-triangle-2');
  });

  it('snaps a nearly-aligned piece crisply to another piece or outer silhouette vertex', () => {
    const solution = buildClassicSquareSolution();
    const contour = extractSilhouetteContour(solution.map(getPieceWorldPolygon));

    const moving = solution[0]!;
    const others = solution.slice(1);
    const nudged: PiecePlacement = { ...moving, x: moving.x + 0.12, y: moving.y - 0.08 };

    const snap = findSnapAdjustment(nudged, others, contour);
    expect(snap.snapped).toBe(true);
    expect(snap.snapType).toBe('vertex');
    expect(snap.placement.x).toBeCloseTo(moving.x, 6);
    expect(snap.placement.y).toBeCloseTo(moving.y, 6);
  });
});
