import { combinedBounds, normalizeAngleDeg } from '../geometry/polygon';
import { contourToSvgPath, extractSilhouetteContour } from '../geometry/silhouette';
import {
  createPlacementFromVertex,
  getPieceWorldPolygon,
  type PiecePlacement,
} from '../tangram/pieces';
import { expandValidSolutions } from './solutions';
import type { CompiledPuzzle, PuzzleDefinition } from './types';

const S2 = Math.SQRT2;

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

function rotateSolutionAround(
  placements: readonly PiecePlacement[],
  pivotX: number,
  pivotY: number,
  angleDeg: number,
): PiecePlacement[] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return placements.map((p) => {
    const dx = p.x - pivotX;
    const dy = p.y - pivotY;
    return {
      ...p,
      x: pivotX + dx * cos - dy * sin,
      y: pivotY + dx * sin + dy * cos,
      rotationDeg: normalizeAngleDeg(p.rotationDeg + angleDeg),
    };
  });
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

  return {
    ...def,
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
 * The 5 smaller pieces tiling the bottom-right right-triangle (0,4)-(4,0)-(4,4)
 * of the classic 4x4 square (legs 4, 4; hypotenuse 4*sqrt(2); area 8).
 */
const CLASSIC_FIVE_HALF: readonly PiecePlacement[] = [
  createPlacementFromVertex('parallelogram', 0, { x: 4, y: 0 }, 0, false),
  createPlacementFromVertex('small-triangle-1', 1, { x: 2, y: 2 }, 270),
  createPlacementFromVertex('square', 0, { x: 2, y: 2 }, 0),
  createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 4 }, 0),
  createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 0),
];

/**
 * Builds the 2:1 Golden Rectangle (4*sqrt(2) x 2*sqrt(2), area 16) by rotating
 * the 5-piece half-triangle so its hypotenuse sits along the bottom edge, flanked
 * by the two large triangles in the top corners.
 */
function buildGoldenRectangleSolution(): readonly PiecePlacement[] {
  // Rotate CLASSIC_FIVE_HALF by +45° around (0, 4) -> hypotenuse (0,4)-(4,0) becomes (0,4)-(4*S2, 4),
  // right angle (4,4) moves to (2*S2, 4 + 2*S2). Instead rotate -135° around (4, 4) or +45° around (0, 4)
  // and flip? Check: vector (4,0)-(0,4) = (4,-4) at -45°. Rotating +45° puts it horizontal (+4*S2, 0)!
  // Vector (4,4)-(0,4) = (4,0) at 0°. Rotating +45° puts it at (+2*S2, +2*S2) -> pointing DOWN!
  // So rotate +225° around (2, 2): hypotenuse (4,0)->(0,4) becomes horizontal on bottom, apex on top!
  // Let's compute directly: rotate +45° around (0,4) puts hypotenuse on y=4 from x=0 to 4*S2, apex at (2*S2, 4+2*S2).
  // Then put LT1 in bottom-left (0,4)-(2*S2, 4+2*S2)-(0, 4+2*S2) and LT2 in bottom-right (4*S2,4)-(4*S2, 4+2*S2)-(2*S2, 4+2*S2)!
  const centerTri = rotateSolutionAround(CLASSIC_FIVE_HALF, 0, 4, 45);
  return [
    ...centerTri,
    createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 4 + 2 * S2 }, 45),
    createPlacementFromVertex('large-triangle-2', 2, { x: 4 * S2, y: 4 + 2 * S2 }, 315),
  ];
}

/**
 * Curated puzzle catalog across Beginner, Intermediate, and Advanced difficulties.
 * Every puzzle is verified by automated geometric integrity tests (zero overlap, exact area 16).
 */
const RAW_PUZZLES: readonly PuzzleDefinition[] = [
  // =========================================================================
  // BEGINNER (TG-001 .. TG-005)
  // =========================================================================
  {
    id: 'classic-square',
    code: 'TG-001',
    name: 'Classic Square',
    difficulty: 'beginner',
    description: 'The timeless 4×4 Tangram square—an ideal warm-up.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 4 }, 270),
      ...CLASSIC_FIVE_HALF,
    ],
  },
  {
    id: 'grand-triangle',
    code: 'TG-002',
    name: 'Grand Triangle',
    difficulty: 'beginner',
    description: 'A single sweeping isosceles right triangle using all seven pieces.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 4 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 90),
      // Right half (4,0)-(4,4)-(8,4) tiled by the 5 smaller pieces (mirrored across x = 4)
      createPlacementFromVertex('parallelogram', 0, { x: 4, y: 0 }, 0, true),
      createPlacementFromVertex('small-triangle-1', 1, { x: 6, y: 2 }, 90),
      createPlacementFromVertex('square', 0, { x: 6, y: 2 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 6, y: 4 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 90),
    ],
  },
  {
    id: 'golden-rectangle',
    code: 'TG-003',
    name: 'Wide Rectangle',
    difficulty: 'beginner',
    description: 'A clean 2:1 rectangle—one of the 13 classic convex Tangram shapes.',
    referenceSolution: buildGoldenRectangleSolution(),
  },
  {
    id: 'cozy-house',
    code: 'TG-004',
    name: 'Cozy House',
    difficulty: 'beginner',
    description: 'A symmetrical cottage with overhanging eaves and a chimney.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 2 * S2 }, 315),
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('small-triangle-2', 1, { x: -S2, y: -S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -S2 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: -S2 }, 315, true),
      createPlacementFromVertex('square', 0, { x: S2, y: -2 * S2 }, 45),
    ],
    // Distinct internal tiling: split the 2*sqrt(2) square house walls along the opposite diagonal
    alternativeSolutions: [
      [
        createPlacementFromVertex('large-triangle-1', 2, { x: S2, y: 0 }, 225),
        createPlacementFromVertex('large-triangle-2', 2, { x: -S2, y: 2 * S2 }, 45),
        createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 135),
        createPlacementFromVertex('small-triangle-2', 1, { x: -S2, y: -S2 }, 315),
        createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -S2 }, 225),
        createPlacementFromVertex('parallelogram', 0, { x: 0, y: -S2 }, 315, true),
        createPlacementFromVertex('square', 0, { x: S2, y: -2 * S2 }, 45),
      ],
    ],
  },
  {
    id: 'slanted-parallelogram',
    code: 'TG-005',
    name: 'Grand Parallelogram',
    difficulty: 'beginner',
    description: 'A bold slanted parallelogram formed from two complementary halves.',
    referenceSolution: [
      // Left-top half: (0,0)-(4,0)-(4,4)? Use (0,0)-(4,0)-(0,4) shifted right -> (4,0)-(8,4)-(4,4) + (0,0)-(4,0)-(4,4)
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 90),
      // Bottom-right triangle (4,0)-(4,4)-(8,4)
      createPlacementFromVertex('parallelogram', 0, { x: 4, y: 0 }, 0, true),
      createPlacementFromVertex('small-triangle-1', 1, { x: 6, y: 2 }, 90),
      createPlacementFromVertex('square', 0, { x: 6, y: 2 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 6, y: 4 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 90),
    ],
  },

  // =========================================================================
  // INTERMEDIATE (TG-006 .. TG-010)
  // =========================================================================
  {
    id: 'sailing-boat',
    code: 'TG-006',
    name: 'Sailing Boat',
    difficulty: 'intermediate',
    description: 'A three-sail yacht gliding smoothly across the water.',
    referenceSolution: [
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 45),
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: 0 }, 45, false),
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 0 }, 270),
      createPlacementFromVertex('medium-triangle', 1, { x: S2, y: -S2 }, 225),
    ],
  },
  {
    id: 'space-rocket',
    code: 'TG-007',
    name: 'Space Rocket',
    difficulty: 'intermediate',
    description: 'A symmetrical rocket standing upright on its flared fins.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: 0 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: S2 }, 135),
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: S2 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 * S2 }, 225),
    ],
  },
  {
    id: 'royal-crown',
    code: 'TG-008',
    name: 'Royal Crown',
    difficulty: 'intermediate',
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
  {
    id: 'tropical-fish',
    code: 'TG-009',
    name: 'Tropical Fish',
    difficulty: 'intermediate',
    description: 'A diamond-bodied reef fish with dorsal, pelvic, and forked tail fins.',
    referenceSolution: [
      // Diamond body: (0,0)-(2,-2)-(4,0)-(2,2)
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 0 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 0 }, 0),
      // Top dorsal & bottom pelvic fins
      createPlacementFromVertex('small-triangle-1', 0, { x: 4, y: -2 }, 180),
      createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: 2 }, 0),
      // Tail stem & forked lobes
      createPlacementFromVertex('square', 0, { x: 5, y: -1 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 5, y: -3 }, 0, true),
      createPlacementFromVertex('medium-triangle', 1, { x: 6, y: 0 }, 180),
    ],
  },
  {
    id: 'golden-chalice',
    code: 'TG-010',
    name: 'Golden Chalice',
    difficulty: 'intermediate',
    description: 'A ceremonial goblet with a wide rim, tapered bowl, and pedestal foot.',
    referenceSolution: [
      // Upper rim: [-S2, S2] x [-3*S2, -2*S2]
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: -3 * S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -3 * S2 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: -2 * S2 }, 135),
      // Tapered deep bowl: (-2*S2, -2*S2)-(2*S2, -2*S2)-(0, 0)
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: -2 * S2 }, 225),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: -2 * S2 }, 135),
      // Stem & flared pedestal
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: 0 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: S2 }, 225),
    ],
  },

  // =========================================================================
  // ADVANCED (TG-011 .. TG-015)
  // =========================================================================
  {
    id: 'sitting-cat',
    code: 'TG-011',
    name: 'Sitting Cat',
    difficulty: 'advanced',
    description: 'An alert feline with pointed ears and an upright tail.',
    referenceSolution: [
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 0 }, 270),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 0 }, 90),
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 2, y: 2 }, 270),
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 6 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 6 }, 180),
      createPlacementFromVertex('parallelogram', 0, { x: 3, y: 3 }, 0, true),
    ],
  },
  {
    id: 'graceful-swan',
    code: 'TG-012',
    name: 'Graceful Swan',
    difficulty: 'advanced',
    description: 'A swan with a raised wing, arched neck, and pointed beak.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 4 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 90),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 }, 180),
      createPlacementFromVertex('parallelogram', 0, { x: -1, y: 1 }, 0, true),
      createPlacementFromVertex('small-triangle-1', 1, { x: -1, y: 1 }, 270),
      createPlacementFromVertex('square', 0, { x: -1, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-2', 1, { x: -2, y: 0 }, 180),
    ],
  },
  {
    id: 'running-fox',
    code: 'TG-013',
    name: 'Running Fox',
    difficulty: 'advanced',
    description: 'A swift fox mid-stride with perked ear, pointed snout, and sweeping tail.',
    referenceSolution: [
      // Head & perked ear
      createPlacementFromVertex('square', 0, { x: -2, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-1', 1, { x: -2, y: -1 }, 90),
      // Chest, front leg, torso, hind leg, and sweeping tail
      createPlacementFromVertex('medium-triangle', 1, { x: -1, y: 2 }, 90),
      createPlacementFromVertex('small-triangle-2', 1, { x: -2, y: 3 }, 270),
      createPlacementFromVertex('large-triangle-1', 0, { x: -1, y: 0 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 3, y: 0 }, 90),
      createPlacementFromVertex('parallelogram', 0, { x: 6, y: -1 }, 90, true),
    ],
  },
  {
    id: 'soaring-dove',
    code: 'TG-014',
    name: 'Soaring Dove',
    difficulty: 'advanced',
    description: 'A dove in flight with outstretched wings and swept tail feathers.',
    referenceSolution: [
      // Upper and lower outstretched wings
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: -4 }, 90),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 0 }, 90),
      // Wing root & swept tail
      createPlacementFromVertex('medium-triangle', 1, { x: -2, y: 0 }, 90),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 0 }, 90, true),
      createPlacementFromVertex('small-triangle-2', 0, { x: -1, y: 1 }, 180),
      // Body & beak pointing right
      createPlacementFromVertex('square', 0, { x: 1, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 3, y: -1 }, 180),
    ],
  },
  {
    id: 'diamond-window',
    code: 'TG-015',
    name: 'Diamond Window',
    difficulty: 'advanced',
    description: 'An architectural puzzle framing a hollow diamond courtyard in its center.',
    referenceSolution: [
      // Top & bottom gables framing the central diamond hole (0,-1)-(1,0)-(0,1)-(-1,0)
      createPlacementFromVertex('large-triangle-1', 0, { x: -2, y: -3 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 2, y: 3 }, 180),
      // Right wall bridging ST1 and ST2 across (1, 0)
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: -1 }, 270),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 1 }, 270),
      createPlacementFromVertex('parallelogram', 0, { x: 2, y: -2 }, 0, false),
      // Left wall
      createPlacementFromVertex('square', 0, { x: -1, y: -2 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: -2, y: 1 }, 90),
    ],
  },
];

export const PUZZLE_CATALOG: readonly CompiledPuzzle[] = RAW_PUZZLES.map(compilePuzzle);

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
      // Row 1: Two large triangles side-by-side
      { pieceId: 'large-triangle-1', x: -2.45, y: baseY + 1.15, rotationDeg: 0, flipped: false },
      { pieceId: 'large-triangle-2', x: 2.45, y: baseY + 1.85, rotationDeg: 180, flipped: false },
      // Row 2: Five smaller pieces neatly spaced across the width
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
