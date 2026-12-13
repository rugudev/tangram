import {
  convexIntersectionArea,
  polygonArea,
  polygonBounds,
} from '../geometry/polygon';
import type { Polygon, Vec2 } from '../geometry/types';
import type { CompiledPuzzle } from '../puzzles/types';
import {
  getPieceDefinition,
  getPieceWorldPolygon,
  type PieceId,
  type PieceKind,
  type PiecePlacement,
} from '../tangram/pieces';

export type HintLevel = 1 | 2;

export interface PieceHint {
  readonly pieceId: PieceId;
  readonly pieceLabel: string;
  readonly level: HintLevel;
  readonly targetPlacement: PiecePlacement;
  readonly targetPolygon: Polygon;
  readonly regionCenter: Vec2;
  readonly regionRadius: number;
  /** True only when the piece is chiral (parallelogram) and currently flipped the wrong way. */
  readonly needsFlip: boolean;
  /** How many of the 7 pieces already align with the chosen compatible solution. */
  readonly matchedPieceCount: number;
  /** Index of the chosen solution in puzzle.validSolutions. */
  readonly solutionIndex: number;
}

export interface ComputeHintOptions {
  readonly level?: HintLevel;
  /** Keep hinting this specific piece (e.g., when escalating Level 1 -> Level 2) if still unplaced. */
  readonly lockedPieceId?: PieceId | null;
  /** Tie-breaker preference when multiple unplaced pieces have equal structural priority. */
  readonly selectedPieceId?: PieceId | null;
}

const PIECE_SATISFIED_IOU = 0.88;
const PIECE_INSIDE_SILHOUETTE_RATIO = 0.85;

const HINT_PRIORITY_BY_KIND: Readonly<Record<PieceKind, number>> = {
  'large-triangle': 5,
  'medium-triangle': 4,
  parallelogram: 3,
  square: 2,
  'small-triangle': 1,
};

/**
 * Computes geometric Intersection-over-Union (0..1) between two polygons of a piece.
 * Naturally invariant to piece-internal symmetries (square 90° turns, triangle flips, etc.).
 */
export function piecePolygonIoU(polyA: Polygon, polyB: Polygon): number {
  const areaA = polygonArea(polyA);
  const areaB = polygonArea(polyB);
  if (areaA <= 1e-9 || areaB <= 1e-9) return 0;

  const inter = convexIntersectionArea(polyA, polyB);
  const union = areaA + areaB - inter;
  return union <= 1e-9 ? 0 : Math.max(0, Math.min(1, inter / union));
}

function remapCongruentPieces(
  solution: readonly PiecePlacement[],
  swapLarge: boolean,
  swapSmall: boolean,
): Record<PieceId, PiecePlacement> {
  const mapped = {} as Record<PieceId, PiecePlacement>;

  for (const slot of solution) {
    let targetId: PieceId = slot.pieceId;
    if (swapLarge) {
      if (slot.pieceId === 'large-triangle-1') targetId = 'large-triangle-2';
      else if (slot.pieceId === 'large-triangle-2') targetId = 'large-triangle-1';
    }
    if (swapSmall) {
      if (slot.pieceId === 'small-triangle-1') targetId = 'small-triangle-2';
      else if (slot.pieceId === 'small-triangle-2') targetId = 'small-triangle-1';
    }
    mapped[targetId] = { ...slot, pieceId: targetId };
  }

  return mapped;
}

function computePieceInsideRatio(
  piecePoly: Polygon,
  referencePolygons: readonly Polygon[],
): number {
  const area = polygonArea(piecePoly);
  if (area <= 1e-9) return 0;
  let inside = 0;
  for (const ref of referencePolygons) {
    inside += convexIntersectionArea(piecePoly, ref);
  }
  return Math.min(1, inside / area);
}

interface ScoredCandidate {
  readonly solutionIndex: number;
  readonly mapped: Record<PieceId, PiecePlacement>;
  readonly ious: Record<PieceId, number>;
  readonly satisfiedCount: number;
  readonly score: number;
}

/**
 * Finds the best single-piece progressive hint compatible with the player's current board
 * across all valid solutions (reference, explicit alternatives, silhouette symmetries, and
 * congruent piece swaps). Returns null if all 7 pieces already satisfy a valid solution.
 */
export function computeNextHint(
  currentPlacements: readonly PiecePlacement[],
  puzzle: CompiledPuzzle,
  options: ComputeHintOptions = {},
): PieceHint | null {
  const level: HintLevel = options.level ?? 1;
  const solutions =
    puzzle.validSolutions.length > 0 ? puzzle.validSolutions : [puzzle.referenceSolution];

  const currentById = {} as Record<PieceId, PiecePlacement>;
  const currentPolyById = {} as Record<PieceId, Polygon>;
  const insideSilhouette = new Set<PieceId>();

  for (const p of currentPlacements) {
    currentById[p.pieceId] = p;
    const poly = getPieceWorldPolygon(p);
    currentPolyById[p.pieceId] = poly;
    if (
      computePieceInsideRatio(poly, puzzle.referencePolygons) >= PIECE_INSIDE_SILHOUETTE_RATIO
    ) {
      insideSilhouette.add(p.pieceId);
    }
  }

  // Evaluate every valid solution and congruent-piece bijection to respect the player's work.
  let best: ScoredCandidate | null = null;

  for (let solIdx = 0; solIdx < solutions.length; solIdx++) {
    const sol = solutions[solIdx]!;
    for (const swapLarge of [false, true]) {
      for (const swapSmall of [false, true]) {
        const mapped = remapCongruentPieces(sol, swapLarge, swapSmall);
        const ious = {} as Record<PieceId, number>;
        let satisfiedCount = 0;
        let totalIoU = 0;
        let contradictedInside = 0;

        for (const p of currentPlacements) {
          const targetSlot = mapped[p.pieceId];
          const targetPoly = getPieceWorldPolygon(targetSlot);
          const iou = piecePolygonIoU(currentPolyById[p.pieceId]!, targetPoly);
          ious[p.pieceId] = iou;
          totalIoU += iou;

          if (iou >= PIECE_SATISFIED_IOU) {
            satisfiedCount++;
          } else if (insideSilhouette.has(p.pieceId)) {
            contradictedInside++;
          }
        }

        const score = satisfiedCount * 10 + totalIoU * 2 - contradictedInside * 1.5;

        if (!best || score > best.score + 1e-6) {
          best = {
            solutionIndex: solIdx,
            mapped,
            ious,
            satisfiedCount,
            score,
          };
        }
      }
    }
  }

  if (!best) return null;

  const unplacedIds = currentPlacements
    .map((p) => p.pieceId)
    .filter((id) => (best.ious[id] ?? 0) < PIECE_SATISFIED_IOU);

  if (unplacedIds.length === 0) {
    return null;
  }

  // Choose which unplaced piece to guide next.
  let chosenPieceId: PieceId;
  if (options.lockedPieceId && unplacedIds.includes(options.lockedPieceId)) {
    chosenPieceId = options.lockedPieceId;
  } else {
    chosenPieceId = [...unplacedIds].sort((a, b) => {
      const defA = getPieceDefinition(a);
      const defB = getPieceDefinition(b);
      const prioDiff = HINT_PRIORITY_BY_KIND[defB.kind] - HINT_PRIORITY_BY_KIND[defA.kind];
      if (prioDiff !== 0) return prioDiff;

      // Prefer user's currently selected piece if tied in structural size.
      if (options.selectedPieceId === a) return -1;
      if (options.selectedPieceId === b) return 1;

      return a.localeCompare(b);
    })[0]!;
  }

  const targetPlacement = best.mapped[chosenPieceId];
  const targetPolygon = getPieceWorldPolygon(targetPlacement);
  const bounds = polygonBounds(targetPolygon);
  const def = getPieceDefinition(chosenPieceId);
  const current = currentById[chosenPieceId];

  return {
    pieceId: chosenPieceId,
    pieceLabel: def.label,
    level,
    targetPlacement,
    targetPolygon,
    regionCenter: { x: targetPlacement.x, y: targetPlacement.y },
    regionRadius: Math.max(bounds.width, bounds.height) * 0.42,
    needsFlip: def.isChiral && current.flipped !== targetPlacement.flipped,
    matchedPieceCount: best.satisfiedCount,
    solutionIndex: best.solutionIndex,
  };
}

/**
 * Checks whether the player has now placed the currently hinted piece cleanly into its target slot.
 */
export function isHintSatisfied(
  placements: readonly PiecePlacement[],
  hint: PieceHint,
): boolean {
  const placed = placements.find((p) => p.pieceId === hint.pieceId);
  if (!placed) return false;
  const placedPoly = getPieceWorldPolygon(placed);
  return piecePolygonIoU(placedPoly, hint.targetPolygon) >= PIECE_SATISFIED_IOU;
}
