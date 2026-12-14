import {
  convexIntersectionArea,
  intersectConvexPolygons,
  polygonArea,
  polygonCentroid,
} from '../geometry/polygon';
import type { Polygon, Vec2 } from '../geometry/types';
import {
  getPieceWorldPolygon,
  PIECE_IDS,
  TANGRAM_TOTAL_AREA,
  type PieceId,
  type PiecePlacement,
} from '../tangram/pieces';

export interface ValidationOptions {
  /** Minimum fraction of the target silhouette area (16) that must be covered (0..1). */
  readonly minCoverageRatio?: number;
  /** Maximum allowed pairwise intersection area between any two placed pieces. */
  readonly maxPairOverlapArea?: number;
  /** Maximum allowed sum of all pairwise overlaps across the 7 pieces. */
  readonly maxTotalOverlapArea?: number;
  /** Maximum allowed area of any individual piece sticking outside the silhouette. */
  readonly maxPieceOutsideArea?: number;
}

export interface OverlapRegion {
  readonly lowerPieceId: PieceId;
  readonly upperPieceId: PieceId;
  readonly polygon: Polygon;
  readonly area: number;
  readonly centroid: Vec2;
}

export interface ValidationResult {
  readonly isSolved: boolean;
  readonly coverageRatio: number;
  readonly coveredArea: number;
  readonly totalOverlapArea: number;
  readonly maxPairOverlapArea: number;
  readonly overlappingPairs: readonly [PieceId, PieceId][];
  readonly overlapRegions: readonly OverlapRegion[];
  readonly outOfBoundsPieces: readonly PieceId[];
  readonly hasAllPieces: boolean;
}

export const DEFAULT_VALIDATION_OPTIONS: Required<ValidationOptions> = {
  minCoverageRatio: 0.975,
  maxPairOverlapArea: 0.05,
  maxTotalOverlapArea: 0.12,
  maxPieceOutsideArea: 0.14,
};

/**
 * Validates whether a set of 7 Tangram piece placements forms a valid geometric solution
 * for a target silhouette represented by its pairwise interior-disjoint reference polygons.
 *
 * Because the reference polygons R_1..R_7 are interior-disjoint and their union is the target
 * silhouette T, Area(P_i ∩ T) = Σ_k Area(P_i ∩ R_k) holds exactly regardless of which valid
 * tiling, piece swap, or symmetry the player used.
 */
export function validateSolution(
  placements: readonly PiecePlacement[],
  targetReferencePolygons: readonly Polygon[],
  options: ValidationOptions = {},
): ValidationResult {
  const opts = { ...DEFAULT_VALIDATION_OPTIONS, ...options };

  const seenIds = new Set<PieceId>();
  for (const p of placements) {
    seenIds.add(p.pieceId);
  }
  const hasAllPieces =
    placements.length === PIECE_IDS.length &&
    PIECE_IDS.every((id) => seenIds.has(id));

  const worldPolys = placements.map((p) => ({
    pieceId: p.pieceId,
    polygon: getPieceWorldPolygon(p),
  }));

  // 1. Check pairwise overlap between placed pieces.
  let totalOverlapArea = 0;
  let maxPairOverlapArea = 0;
  const overlappingPairs: [PieceId, PieceId][] = [];
  const overlapRegions: OverlapRegion[] = [];

  for (let i = 0; i < worldPolys.length; i++) {
    for (let j = i + 1; j < worldPolys.length; j++) {
      const a = worldPolys[i]!;
      const b = worldPolys[j]!;
      const intersection = intersectConvexPolygons(a.polygon, b.polygon);
      const overlap = polygonArea(intersection);
      if (overlap > 1e-6) {
        totalOverlapArea += overlap;
        if (overlap > maxPairOverlapArea) {
          maxPairOverlapArea = overlap;
        }
        if (overlap > opts.maxPairOverlapArea && intersection.length >= 3) {
          overlappingPairs.push([a.pieceId, b.pieceId]);
          overlapRegions.push({
            lowerPieceId: a.pieceId,
            upperPieceId: b.pieceId,
            polygon: intersection,
            area: overlap,
            centroid: polygonCentroid(intersection),
          });
        }
      }
    }
  }

  // 2. Measure exact area of each placed piece inside the target silhouette T = ⋃ R_k.
  let sumPieceInsideTarget = 0;
  const outOfBoundsPieces: PieceId[] = [];

  for (const placed of worldPolys) {
    const pieceArea = polygonArea(placed.polygon);
    let insideArea = 0;
    for (const refPoly of targetReferencePolygons) {
      insideArea += convexIntersectionArea(placed.polygon, refPoly);
    }
    // Clamp minor floating-point overshoot against exact piece area.
    const clampedInside = Math.min(pieceArea, insideArea);
    sumPieceInsideTarget += clampedInside;

    const outsideArea = Math.max(0, pieceArea - clampedInside);
    if (outsideArea > opts.maxPieceOutsideArea) {
      outOfBoundsPieces.push(placed.pieceId);
    }
  }

  // Approximate net covered area (exact when overlaps are ~0).
  const coveredArea = Math.max(0, Math.min(TANGRAM_TOTAL_AREA, sumPieceInsideTarget - totalOverlapArea));
  const coverageRatio = coveredArea / TANGRAM_TOTAL_AREA;

  const isSolved =
    hasAllPieces &&
    overlappingPairs.length === 0 &&
    totalOverlapArea <= opts.maxTotalOverlapArea &&
    outOfBoundsPieces.length === 0 &&
    coverageRatio >= opts.minCoverageRatio;

  return {
    isSolved,
    coverageRatio,
    coveredArea,
    totalOverlapArea,
    maxPairOverlapArea,
    overlappingPairs,
    overlapRegions,
    outOfBoundsPieces,
    hasAllPieces,
  };
}
