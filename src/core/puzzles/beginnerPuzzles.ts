import { createPlacementFromVertex, type PiecePlacement } from '../tangram/pieces';
import { CLASSIC_FIVE_HALF, rotateSolutionAround, S2 } from './helpers';
import type { PuzzleDefinition } from './types';

function buildGoldenRectangleSolution(): readonly PiecePlacement[] {
  const centerTri = rotateSolutionAround(CLASSIC_FIVE_HALF, 0, 4, 45);
  return [
    ...centerTri,
    createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 4 + 2 * S2 }, 45),
    createPlacementFromVertex('large-triangle-2', 2, { x: 4 * S2, y: 4 + 2 * S2 }, 315),
  ];
}

function buildClassicTrapezoidSolution(): readonly PiecePlacement[] {
  // Rotate CLASSIC_FIVE_HALF so hypotenuse sits on top y = 4 from 0..4*S2, apex at (2*S2, 4+2*S2).
  // Flank right side with LT2 + LT1 to form exact symmetric trapezoid, then rotate 180° so wide base is on bottom!
  const centerTri = rotateSolutionAround(CLASSIC_FIVE_HALF, 0, 4, 45);
  const upsideDown: PiecePlacement[] = [
    ...centerTri,
    createPlacementFromVertex('large-triangle-2', 2, { x: 4 * S2, y: 4 + 2 * S2 }, 315),
    createPlacementFromVertex('large-triangle-1', 2, { x: 4 * S2, y: 4 }, 135),
  ];
  return rotateSolutionAround(upsideDown, 3 * S2, 4 + S2, 180);
}

export const BEGINNER_PUZZLES: readonly PuzzleDefinition[] = [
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
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 90),
      createPlacementFromVertex('parallelogram', 0, { x: 4, y: 0 }, 0, true),
      createPlacementFromVertex('small-triangle-1', 1, { x: 6, y: 2 }, 90),
      createPlacementFromVertex('square', 0, { x: 6, y: 2 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 6, y: 4 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 90),
    ],
  },
  {
    id: 'classic-trapezoid',
    code: 'TG-016',
    name: 'Classic Trapezoid',
    difficulty: 'beginner',
    description: 'A wide symmetric convex trapezoid—one of the 13 classic convex Tangrams.',
    referenceSolution: buildClassicTrapezoidSolution(),
  },
  {
    id: 'pointing-arrow',
    code: 'TG-017',
    name: 'Pointing Arrow',
    difficulty: 'beginner',
    description: 'A bold horizontal arrow with a wide head and squared shaft.',
    referenceSolution: rotateSolutionAround(
      [
        // Upright arrow (pointing up), then rotated +90° to point right!
        createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 315),
        createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 0 }, 45),
        createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 315),
        createPlacementFromVertex('parallelogram', 0, { x: S2, y: 0 }, 45, false),
        createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: S2 }, 135),
        createPlacementFromVertex('square', 0, { x: S2 / 2, y: S2 }, 45),
        // Inverted medium triangle forms notched arrow fletching? Use flat square + MT at base:
        createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 3 * S2 }, 45),
      ],
      0,
      0,
      90,
    ),
  },
  {
    id: 'alpine-peak',
    code: 'TG-018',
    name: 'Alpine Mountain',
    difficulty: 'beginner',
    description: 'A broad mountain summit flanked by two lower ridges.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 4 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 8, y: 4 }, 180),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 4 }, 90),
      createPlacementFromVertex('square', 0, { x: 2, y: 2 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 2, y: 4 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 3, y: 1 }, 0, true),
      createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 2 }, 0),
    ],
  },
  {
    id: 'tall-lighthouse',
    code: 'TG-019',
    name: 'Tall Lighthouse',
    difficulty: 'beginner',
    description: 'A sturdy coastal beacon rising from a wide stone foundation.',
    referenceSolution: [
      // Wide foundation base: (-2*S2, 2*S2) -> (2*S2, 2*S2) -> (0, 0)
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 2 * S2 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 2 * S2 }, 45),
      // Tower body: [-S2, S2] x [-S2, 0]
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: -S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -S2 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 0 }, 135),
      // Lantern room & conical beacon roof
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: -2 * S2 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -3 * S2 }, 225),
    ],
  },
  {
    id: 'paper-glider',
    code: 'TG-020',
    name: 'Paper Glider',
    difficulty: 'beginner',
    description: 'A sleek folded paper airplane banking toward the right.',
    referenceSolution: [
      // Top swept delta wing
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 0 }, 180),
      // Lower fuselage wing
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 0 }, 0),
      // Nose tip extension
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 0 }, 180),
      // Stabilizer fins & folded keel
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 0 }, 90, true),
      createPlacementFromVertex('square', 0, { x: 1, y: 1 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: -2, y: 0 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: 2 }, 0),
    ],
  },
  {
    id: 'heraldic-shield',
    code: 'TG-021',
    name: 'Heraldic Shield',
    difficulty: 'beginner',
    description: 'A symmetrical medieval kite shield with a flat top crest.',
    referenceSolution: [
      // Top rectangular crest: [-S2, S2] x [-S2, 0] (area 4)
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: -S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -S2 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 0 }, 135),
      // Upper shield body: [-S2, S2] x [0, 2*S2] (area 8)
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 2 * S2 }, 315),
      // Tapered bottom point (area 4: Square + MT? Use MT centered on bottom + Square above!)
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 3 * S2 }, 45),
      // Crest jewel diamond perched on top center
      createPlacementFromVertex('square', 0, { x: 0, y: -S2 - 2 }, 0),
    ],
  },
  {
    id: 'classic-candle',
    code: 'TG-022',
    name: 'Taper Candle',
    difficulty: 'beginner',
    description: 'A glowing candle resting in a wide saucer holder.',
    referenceSolution: [
      // Wide saucer holder: (-2*S2, 0)-(2*S2, 0)-(S2, S2)-(-S2, S2) (area 6)
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 45),
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: 0 }, 45, false),
      // Tall wax pillar: [-S2, S2] x [-2*S2, 0] (area 8)
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: -2 * S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 0 }, 315),
      // Flickering flame on top of the pillar
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -3 * S2 }, 225),
    ],
  },
];
