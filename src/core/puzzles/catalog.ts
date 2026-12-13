import { combinedBounds } from '../geometry/polygon';
import { contourToSvgPath, extractSilhouetteContour } from '../geometry/silhouette';
import {
  createPlacementFromVertex,
  getPieceWorldPolygon,
  type PiecePlacement,
} from '../tangram/pieces';
import type { CompiledPuzzle, PuzzleDefinition } from './types';

const S2 = Math.SQRT2;

function centerSolution(placements: readonly PiecePlacement[]): readonly PiecePlacement[] {
  const polys = placements.map(getPieceWorldPolygon);
  const bounds = combinedBounds(polys);
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;

  return placements.map((p) => ({
    ...p,
    x: p.x - cx,
    y: p.y - cy,
  }));
}

function compilePuzzle(def: PuzzleDefinition): CompiledPuzzle {
  const centeredSolution = centerSolution(def.referenceSolution);
  const referencePolygons = centeredSolution.map(getPieceWorldPolygon);
  const silhouetteContour = extractSilhouetteContour(referencePolygons);
  const silhouettePath = contourToSvgPath(silhouetteContour);
  const bounds = combinedBounds(referencePolygons);

  return {
    ...def,
    referenceSolution: centeredSolution,
    referencePolygons,
    silhouetteContour,
    silhouettePath,
    bounds,
  };
}

/**
 * Curated Phase 1 puzzle definitions.
 * Every puzzle's reference solution is constructed with exact vertex alignment
 * and verified by automated geometric integrity tests (zero overlap, exact area 16).
 */
const RAW_PUZZLES: readonly PuzzleDefinition[] = [
  {
    id: 'classic-square',
    name: 'Classic Square',
    description: 'The timeless 4×4 Tangram square—an ideal warm-up.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 4 }, 270),
      createPlacementFromVertex('parallelogram', 0, { x: 4, y: 0 }, 0, false),
      createPlacementFromVertex('small-triangle-1', 1, { x: 2, y: 2 }, 270),
      createPlacementFromVertex('square', 0, { x: 2, y: 2 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 4 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 0),
    ],
  },
  {
    id: 'cozy-house',
    name: 'Cozy House',
    description: 'A symmetrical cottage with overhanging eaves and a chimney.',
    referenceSolution: [
      // House walls: [-S2, S2] x [0, 2*S2]
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 2 * S2 }, 315),
      // Pitched trapezoidal roof: (-2*S2, 0) -> (2*S2, 0) -> (S2, -S2) -> (-S2, -S2)
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('small-triangle-2', 1, { x: -S2, y: -S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -S2 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: -S2 }, 315, true),
      // Square chimney sitting on top of the roof: [0, S2] x [-2*S2, -S2]
      createPlacementFromVertex('square', 0, { x: S2, y: -2 * S2 }, 45),
    ],
  },
  {
    id: 'sailing-boat',
    name: 'Sailing Boat',
    description: 'A three-sail yacht gliding smoothly across the water.',
    referenceSolution: [
      // Symmetric boat hull below y = 0: deck [-2*S2, 2*S2], keel [-S2, S2] at y = S2
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 45),
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: 0 }, 45, false),
      // Three sails above y = 0
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 0 }, 270),
      createPlacementFromVertex('medium-triangle', 1, { x: S2, y: -S2 }, 225),
    ],
  },
  {
    id: 'sitting-cat',
    name: 'Sitting Cat',
    description: 'An alert feline with pointed ears and an upright tail.',
    referenceSolution: [
      // Pointed ears & diamond head (chin touches shoulder at (0, 2))
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 0 }, 270),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 0 }, 90),
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 0),
      // Shoulders (flush along (0,2)-(2,4)), torso, haunches, and upright tail
      createPlacementFromVertex('medium-triangle', 1, { x: 2, y: 2 }, 270),
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 6 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 6 }, 180),
      createPlacementFromVertex('parallelogram', 0, { x: 3, y: 3 }, 0, true),
    ],
  },
  {
    id: 'graceful-swan',
    name: 'Graceful Swan',
    description: 'A swan with a raised wing, arched neck, and pointed beak.',
    referenceSolution: [
      // Body & raised wing on water y = 4
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 4 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 90),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 }, 180),
      // Neck, head, and beak
      createPlacementFromVertex('parallelogram', 0, { x: -1, y: 1 }, 0, true),
      createPlacementFromVertex('small-triangle-1', 1, { x: -1, y: 1 }, 270),
      createPlacementFromVertex('square', 0, { x: -1, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-2', 1, { x: -2, y: 0 }, 180),
    ],
  },
  {
    id: 'space-rocket',
    name: 'Space Rocket',
    description: 'A symmetrical rocket standing upright on its flared fins.',
    referenceSolution: [
      // Wide nose cone: (-2*S2, 0) -> (2*S2, 0) -> (0, -2*S2)
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 0 }, 45),
      // Upper shaft: [-S2, S2] x [0, S2]
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: 0 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: S2 }, 135),
      // Waist & flared thruster fins
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: S2 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 * S2 }, 225),
    ],
  },
  {
    id: 'royal-crown',
    name: 'Royal Crown',
    description: 'A three-spired crown resting on a wide horizontal base.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 4 }, 270),
      createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 4 }, 0),
      createPlacementFromVertex('square', 0, { x: 2, y: 2 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 2, y: 4 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 3, y: 1 }, 0, true),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 90),
      createPlacementFromVertex('large-triangle-2', 0, { x: 6, y: 0 }, 90),
    ],
  },
];

export const PHASE1_PUZZLES: readonly CompiledPuzzle[] = RAW_PUZZLES.map(compilePuzzle);

export function getPuzzleById(id: string): CompiledPuzzle | undefined {
  return PHASE1_PUZZLES.find((puzzle) => puzzle.id === id);
}

/**
 * Generates a neat, non-overlapping starting layout of the 7 pieces arranged
 * around the left and right staging margins beside the puzzle silhouette.
 */
export function createInitialBoardPlacements(puzzle: CompiledPuzzle): PiecePlacement[] {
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
