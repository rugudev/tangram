import { combinedBounds } from '../geometry/polygon';
import { contourToSvgPath, extractSilhouetteContour } from '../geometry/silhouette';
import { getPieceWorldPolygon, type PiecePlacement } from '../tangram/pieces';
import { ADVANCED_PUZZLES } from './advancedPuzzles';
import { BEGINNER_PUZZLES } from './beginnerPuzzles';
import { computePuzzleDifficultyRating, ratingToDifficultyTier } from './difficulty';
import { INTERMEDIATE_PUZZLES } from './intermediatePuzzles';
import { expandValidSolutions } from './solutions';
import type { CompiledPuzzle, PuzzleDefinition } from './types';

function shiftSolution(
  placements: readonly PiecePlacement[],
  dx: number,
  dy: number,
): readonly PiecePlacement[] {
  return placements.map((p) => ({
    ...p,
    x: p.x + dx,
    y: p.y + dy,
  }));
}

/**
 * Determines whether a puzzle's reference solution requires 15° rotation steps
 * (true if any piece is rotated to an angle that is not a multiple of 45°).
 */
export function inferPuzzleRotationStep(
  placements: readonly PiecePlacement[],
): 15 | 45 {
  for (const p of placements) {
    const mod45 = ((p.rotationDeg % 45) + 45) % 45;
    const distToMultiple45 = Math.min(mod45, 45 - mod45);
    if (distToMultiple45 > 1e-4) {
      return 15;
    }
  }
  return 45;
}

function compilePuzzle(def: PuzzleDefinition): CompiledPuzzle {
  const rawPolys = def.referenceSolution.map(getPieceWorldPolygon);
  const rawBounds = combinedBounds(rawPolys);
  const cx = (rawBounds.minX + rawBounds.maxX) / 2;
  const cy = (rawBounds.minY + rawBounds.maxY) / 2;

  const centeredSolution = shiftSolution(def.referenceSolution, -cx, -cy);
  const centeredAlternatives = (def.alternativeSolutions ?? []).map((alt) =>
    shiftSolution(alt, -cx, -cy),
  );
  const referencePolygons = centeredSolution.map(getPieceWorldPolygon);
  const validSolutions = expandValidSolutions(
    [centeredSolution, ...centeredAlternatives],
    referencePolygons,
  );
  const silhouetteContour = extractSilhouetteContour(referencePolygons);
  const silhouettePath = contourToSvgPath(silhouetteContour);
  const bounds = combinedBounds(referencePolygons);
  const rotationStepDeg =
    def.rotationStepDeg ?? inferPuzzleRotationStep(centeredSolution);
  const difficultyRating =
    def.difficultyRating ??
    computePuzzleDifficultyRating({
      referencePolygons,
      validSolutions,
      silhouetteContour,
      rotationStepDeg,
      authoredTier: def.difficulty,
    });
  const difficulty = ratingToDifficultyTier(difficultyRating);

  return {
    ...def,
    difficulty,
    difficultyRating,
    rotationStepDeg,
    referenceSolution: centeredSolution,
    alternativeSolutions: centeredAlternatives,
    referencePolygons,
    validSolutions,
    silhouetteContour,
    silhouettePath,
    bounds,
  };
}

/**
 * Curated 300-puzzle catalog, authored as 100 Beginner, 100 Intermediate, and 100 Advanced puzzles.
 * Existing codes TG-001..TG-300 remain permanently stable to preserve saved local progress.
 */
const RAW_PUZZLES: readonly PuzzleDefinition[] = [
  ...BEGINNER_PUZZLES,
  ...INTERMEDIATE_PUZZLES,
  ...ADVANCED_PUZZLES,
];

export const PUZZLE_CATALOG: readonly CompiledPuzzle[] = RAW_PUZZLES.map(compilePuzzle).sort(
  (a, b) => a.difficultyRating - b.difficultyRating || a.code.localeCompare(b.code),
);

/** @deprecated Prefer PUZZLE_CATALOG. Kept as alias for Phase 1 compatibility. */
export const PHASE1_PUZZLES: readonly CompiledPuzzle[] = PUZZLE_CATALOG;

export function getPuzzleById(id: string): CompiledPuzzle | undefined {
  return PUZZLE_CATALOG.find((puzzle) => puzzle.id === id);
}

export type BoardLayoutMode = 'landscape' | 'portrait';

/**
 * Generates a neat, non-overlapping starting layout of the 7 pieces arranged
 * either in left/right staging margins (desktop landscape) or in a compact
 * two-row tray directly below the silhouette (mobile portrait) for larger touch targets.
 */
export function createInitialBoardPlacements(
  puzzle: CompiledPuzzle,
  layout: BoardLayoutMode = 'landscape',
): PiecePlacement[] {
  if (layout === 'portrait') {
    const baseY = Math.max(puzzle.bounds.maxY, 2.2) + 0.7;
    return [
      { pieceId: 'large-triangle-1', x: -2.45, y: baseY + 1.15, rotationDeg: 0, flipped: false },
      { pieceId: 'large-triangle-2', x: 2.45, y: baseY + 1.85, rotationDeg: 180, flipped: false },
      { pieceId: 'medium-triangle', x: -3.2, y: baseY + 4.15, rotationDeg: 0, flipped: false },
      { pieceId: 'square', x: -1.45, y: baseY + 3.9, rotationDeg: 45, flipped: false },
      { pieceId: 'parallelogram', x: 0.95, y: baseY + 3.65, rotationDeg: 90, flipped: false },
      { pieceId: 'small-triangle-1', x: 3.55, y: baseY + 3.5, rotationDeg: 0, flipped: false },
      { pieceId: 'small-triangle-2', x: 3.55, y: baseY + 4.6, rotationDeg: 180, flipped: false },
    ];
  }

  const halfW = Math.max(puzzle.bounds.width / 2, 2.5);
  const leftX = -halfW - 2.6;
  const rightX = halfW + 2.6;

  return [
    { pieceId: 'large-triangle-1', x: leftX - 0.3, y: -2.4, rotationDeg: 0, flipped: false },
    { pieceId: 'large-triangle-2', x: leftX - 0.3, y: 0.9, rotationDeg: 180, flipped: false },
    { pieceId: 'medium-triangle', x: leftX - 0.2, y: 3.3, rotationDeg: 45, flipped: false },
    { pieceId: 'square', x: rightX + 0.1, y: -2.6, rotationDeg: 45, flipped: false },
    { pieceId: 'parallelogram', x: rightX + 0.3, y: -0.1, rotationDeg: 90, flipped: false },
    { pieceId: 'small-triangle-1', x: rightX - 0.1, y: 1.9, rotationDeg: 0, flipped: false },
    { pieceId: 'small-triangle-2', x: rightX + 0.3, y: 3.6, rotationDeg: 180, flipped: false },
  ];
}
