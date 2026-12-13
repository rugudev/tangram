import { convexIntersectionArea, normalizeAngleDeg, polygonArea } from '../geometry/polygon';
import type { Polygon } from '../geometry/types';
import {
  getPieceDefinition,
  getPieceWorldPolygon,
  type PiecePlacement,
} from '../tangram/pieces';
import { validateSolution } from '../validation/validator';

const DIHEDRAL_ROTATIONS = [0, 90, 180, 270] as const;

/**
 * Mirrors a solution across the vertical axis (x -> -x) in centered silhouette coordinates.
 */
export function mirrorSolutionAcrossY(
  placements: readonly PiecePlacement[],
): readonly PiecePlacement[] {
  return placements.map((p) => ({
    ...p,
    x: -p.x,
    y: p.y,
    rotationDeg: normalizeAngleDeg(-p.rotationDeg),
    flipped: !p.flipped,
  }));
}

/**
 * Rotates a solution around the origin (0, 0) by `angleDeg` degrees.
 */
export function rotateSolutionAroundOrigin(
  placements: readonly PiecePlacement[],
  angleDeg: number,
): readonly PiecePlacement[] {
  if (normalizeAngleDeg(angleDeg) === 0) return placements;
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return placements.map((p) => ({
    ...p,
    x: p.x * cos - p.y * sin,
    y: p.x * sin + p.y * cos,
    rotationDeg: normalizeAngleDeg(p.rotationDeg + angleDeg),
  }));
}

/**
 * Returns true if two solutions represent the exact same geometric partition of the silhouette
 * (ignoring labels of congruent pieces and piece-internal symmetries).
 */
export function areSolutionsGeometricallyEqual(
  solutionA: readonly PiecePlacement[],
  solutionB: readonly PiecePlacement[],
): boolean {
  if (solutionA.length !== solutionB.length) return false;

  const polysA = solutionA.map((p) => ({
    kind: getPieceDefinition(p.pieceId).kind,
    poly: getPieceWorldPolygon(p),
  }));
  const polysB = solutionB.map((p) => ({
    kind: getPieceDefinition(p.pieceId).kind,
    poly: getPieceWorldPolygon(p),
  }));

  const usedB = new Set<number>();

  for (const a of polysA) {
    const areaA = polygonArea(a.poly);
    let matchedIndex = -1;
    for (let j = 0; j < polysB.length; j++) {
      if (usedB.has(j)) continue;
      const b = polysB[j]!;
      if (b.kind !== a.kind) continue;
      const inter = convexIntersectionArea(a.poly, b.poly);
      if (inter / areaA >= 0.98) {
        matchedIndex = j;
        break;
      }
    }
    if (matchedIndex === -1) return false;
    usedB.add(matchedIndex);
  }

  return true;
}

/**
 * Expands a list of seed valid solutions by testing all 8 D4 dihedral symmetries
 * (4 rotations x mirror) against the target silhouette and deduplicating identical tilings.
 */
export function expandValidSolutions(
  seedSolutions: readonly (readonly PiecePlacement[])[],
  targetReferencePolygons: readonly Polygon[],
): readonly (readonly PiecePlacement[])[] {
  const uniqueSolutions: (readonly PiecePlacement[])[] = [];

  const tryAdd = (candidate: readonly PiecePlacement[]) => {
    const check = validateSolution(candidate, targetReferencePolygons, {
      minCoverageRatio: 0.998,
      maxPairOverlapArea: 1e-4,
      maxTotalOverlapArea: 1e-3,
      maxPieceOutsideArea: 1e-3,
    });
    if (!check.isSolved) return;

    const alreadyExists = uniqueSolutions.some((existing) =>
      areSolutionsGeometricallyEqual(existing, candidate),
    );
    if (!alreadyExists) {
      uniqueSolutions.push(candidate);
    }
  };

  for (const seed of seedSolutions) {
    const mirrored = mirrorSolutionAcrossY(seed);
    for (const rot of DIHEDRAL_ROTATIONS) {
      tryAdd(rotateSolutionAroundOrigin(seed, rot));
      tryAdd(rotateSolutionAroundOrigin(mirrored, rot));
    }
  }

  return uniqueSolutions;
}
