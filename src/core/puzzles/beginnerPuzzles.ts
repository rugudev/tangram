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
    difficultyRating: 1,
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
    difficultyRating: 1.5,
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
    difficultyRating: 2,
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
  {
    id: 'right-trapezoid',
    code: 'TG-037',
    name: 'Right Trapezoid',
    difficulty: 'beginner',
    description: 'A clean right-angled convex trapezoid—one of the 13 classic convex Tangrams.',
    referenceSolution: [
      // [0, 3u] x [0, 2u] + right triangle (3u,0)-(5u,2u)-(3u,2u)
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 135),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: S2 }, 45, false),
      createPlacementFromVertex('small-triangle-1', 1, { x: 2 * S2, y: 2 * S2 }, 135),
      createPlacementFromVertex('square', 0, { x: 3 * S2, y: S2 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: 0 }, 225),
      createPlacementFromVertex('small-triangle-2', 1, { x: 3 * S2, y: 0 }, 45),
      createPlacementFromVertex('large-triangle-2', 2, { x: 3 * S2, y: 2 * S2 }, 45),
    ],
  },
  {
    id: 'home-plate',
    code: 'TG-038',
    name: 'Home Plate',
    difficulty: 'beginner',
    description: 'A symmetric convex pentagon with a pitched roof over a broad base.',
    referenceSolution: [
      // Peaked roof (0,0)-(4u,0)-(2u,-2u)
      createPlacementFromVertex('large-triangle-1', 2, { x: 2 * S2, y: 0 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 0 }, 45),
      // Base strip [0, 4u] x [0, u]
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: S2, y: 0 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: 0 }, 315, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: 3 * S2, y: 0 }, 45),
      createPlacementFromVertex('square', 0, { x: 4 * S2, y: 0 }, 45),
    ],
  },
  {
    id: 'gem-hexagon',
    code: 'TG-039',
    name: 'Gem Hexagon',
    difficulty: 'beginner',
    description: 'A balanced six-sided convex lozenge—another classic convex Tangram.',
    referenceSolution: [
      // Left nose (-u,0)-(0,-u)-(0,u)
      createPlacementFromVertex('medium-triangle', 1, { x: -S2, y: 0 }, 135),
      // Center [0, 2u] x [-u, u]
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: -S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: S2 }, 315),
      // Right section + nose
      createPlacementFromVertex('square', 0, { x: 3 * S2, y: -S2 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: 2 * S2, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: 4 * S2, y: 0 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: 3 * S2, y: 0 }, 225),
    ],
  },
  {
    id: 'ribbon-pennant',
    code: 'TG-040',
    name: 'Ribbon Pennant',
    difficulty: 'beginner',
    description: 'A ceremonial swallowtail banner with a pointed crest and notched base.',
    referenceSolution: [
      // Upper diamond (-2,0)-(0,-2)-(2,0)-(0,2) via rotated 5-piece 2u x 2u square
      ...rotateSolutionAround(
        [
          createPlacementFromVertex('medium-triangle', 1, { x: S2, y: S2 }, 45),
          createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: S2 }, 225),
          createPlacementFromVertex('square', 0, { x: S2, y: S2 }, 45),
          createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: 0 }, 45, true),
          createPlacementFromVertex('small-triangle-2', 1, { x: 2 * S2, y: 2 * S2 }, 135),
        ],
        S2,
        S2,
        45,
      ),
      // Left & right swallowtail pendants
      createPlacementFromVertex('large-triangle-1', 2, { x: S2, y: S2 + 2 }, 270),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: S2 + 2 }, 90),
    ],
  },
  {
    id: 'stone-bridge',
    code: 'TG-041',
    name: 'Stone Bridge',
    difficulty: 'beginner',
    description: 'A symmetrical bridge spanning a central arch with sloping approaches.',
    referenceSolution: [
      // Center bridge span [-u, u] x [-2u, 0]
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -S2 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: -S2 }, 225),
      createPlacementFromVertex('square', 0, { x: 0, y: -S2 }, 45),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -2 * S2 }, 45, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 0 }, 135),
      // Sloping left & right bridge abutments
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: S2 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: S2 }, 45),
    ],
  },
  {
    id: 'twin-cliffs',
    code: 'TG-042',
    name: 'Twin Cliffs',
    difficulty: 'beginner',
    description: 'Two steep canyon cliffs facing each other across a deep central valley.',
    referenceSolution: [
      // Left & right rising cliff faces
      createPlacementFromVertex('large-triangle-1', 2, { x: -2 * S2, y: 0 }, 45),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 0 }, 315),
      // Flat valley floor [-2u, 2u] x [0, u]
      createPlacementFromVertex('small-triangle-1', 1, { x: -2 * S2, y: 0 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: -S2, y: 0 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: -S2, y: 0 }, 315, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 0 }, 45),
      createPlacementFromVertex('square', 0, { x: 2 * S2, y: 0 }, 45),
    ],
  },
  {
    id: 'winter-boot',
    code: 'TG-043',
    name: 'Winter Boot',
    difficulty: 'beginner',
    description: 'A sturdy tall boot with a heel tab and slanted toe.',
    referenceSolution: [
      // Vertical shaft [0, 2u] x [-2u, 0]
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: -2 * S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 0 }, 315),
      // Pull-tab peak at top-left
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: -2 * S2 }, 225),
      // Heel, instep, mid-foot & sloping toe
      createPlacementFromVertex('square', 0, { x: S2, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: S2, y: 0 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: 0 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: 0 }, 315, true),
    ],
  },
  {
    id: 'ice-cream-cone',
    code: 'TG-044',
    name: 'Ice Cream Cone',
    difficulty: 'beginner',
    description: 'A pointed wafer cone topped with a generous scoop and soft-serve swirl.',
    referenceSolution: [
      // Pointed wafer cone (-2u,0)-(2u,0)-(0,2u)
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 225),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 0 }, 135),
      // Scoop trapezoid (-2u,0)-(2u,0)-(u,-u)-(-u,-u)
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('square', 0, { x: 0, y: -S2 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: -S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: S2, y: -S2 }, 225),
      // Soft-serve swirl perched on top
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -2 * S2 }, 45, false),
    ],
  },
  {
    id: 'top-hat',
    code: 'TG-061',
    name: 'Top Hat',
    difficulty: 'beginner',
    description: 'A formal tall top hat with a wide symmetrical brim.',
    referenceSolution: [
      // Tall crown [u, 3u] x [-2u, 0]
      createPlacementFromVertex('large-triangle-1', 2, { x: S2, y: -2 * S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 3 * S2, y: 0 }, 315),
      // Wide brim [0, 4u] x [0, u]
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: S2, y: 0 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: 0 }, 315, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: 3 * S2, y: 0 }, 45),
      createPlacementFromVertex('square', 0, { x: 4 * S2, y: 0 }, 45),
    ],
  },
  {
    id: 'slanted-hexagon',
    code: 'TG-062',
    name: 'Slanted Hexagon',
    difficulty: 'beginner',
    description: 'An asymmetric six-sided convex hexagon—one of the 13 classic convex Tangrams.',
    referenceSolution: [
      // (0,2u)-(2u,0)-(4u,0)-(4u,u)-(2u,3u)-(0,3u)
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 3 * S2 }, 315),
      createPlacementFromVertex('large-triangle-1', 2, { x: 2 * S2, y: S2 }, 135),
      createPlacementFromVertex('square', 0, { x: 4 * S2, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: 3 * S2, y: 0 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: 0 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: S2 }, 45, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: S2 }, 315),
    ],
  },
  {
    id: 'tea-cup',
    code: 'TG-063',
    name: 'Tea Cup',
    difficulty: 'beginner',
    description: 'A cozy café cup with side handle resting on a wide saucer.',
    referenceSolution: [
      // Cup body [0, 2u] x [0, 2u]
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 2 * S2 }, 315),
      // Flared left rim
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 0 }, 45),
      // Right cup handle
      createPlacementFromVertex('square', 0, { x: 3 * S2, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 2 * S2, y: S2 }, 315),
      // Saucer base
      createPlacementFromVertex('medium-triangle', 1, { x: S2, y: 2 * S2 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: 2 * S2 }, 45, false),
    ],
  },
  {
    id: 'blacksmith-anvil',
    code: 'TG-064',
    name: 'Blacksmith Anvil',
    difficulty: 'beginner',
    description: 'A heavy forged anvil with a pointed horn, flat face, and arched base.',
    referenceSolution: [
      // Top horn & flat anvil face (y in [0, u])
      createPlacementFromVertex('medium-triangle', 1, { x: -S2, y: S2 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: S2 }, 135),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: 0 }, 45, false),
      // Waist & heavy flaring feet (y in [u, 3u])
      createPlacementFromVertex('square', 0, { x: S2, y: S2 }, 45),
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 3 * S2 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 3 * S2 }, 45),
    ],
  },
  {
    id: 'liberty-bell',
    code: 'TG-065',
    name: 'Festival Bell',
    difficulty: 'beginner',
    description: 'A symmetrical temple bell with a domed crown and wide flared bronze rim.',
    referenceSolution: [
      // Domed crown (-u,-u)-(u,-u)-(0,-2u)
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -2 * S2 }, 225),
      // Main bell barrel [-u, u] x [-u, u]
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: -S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: S2 }, 315),
      // Wide flared bottom rim (-2u,2u)-(2u,2u)-(u,u)-(-u,u)
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 2 * S2 }, 135),
      createPlacementFromVertex('square', 0, { x: 0, y: S2 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 2 * S2 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: S2 }, 315, true),
    ],
  },
  {
    id: 'skeleton-key',
    code: 'TG-066',
    name: 'Skeleton Key',
    difficulty: 'beginner',
    description: 'An antique key with a heavy square bow, long blade, and notched tooth.',
    referenceSolution: [
      // Heavy square key bow [-2u, 0] x [-u, u]
      createPlacementFromVertex('large-triangle-1', 2, { x: -2 * S2, y: -S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: S2 }, 315),
      // Long horizontal key blade [0, 3u] x [-u, 0]
      createPlacementFromVertex('square', 0, { x: S2, y: -S2 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: S2, y: 0 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -S2 }, 315, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: 3 * S2, y: -S2 }, 45),
      // Notched key bit hanging under tip
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: S2 }, 45),
    ],
  },
  {
    id: 'stepped-terrace',
    code: 'TG-067',
    name: 'Stepped Terrace',
    difficulty: 'beginner',
    description: 'An ascending three-level terrace rising to a peaked pavilion.',
    referenceSolution: [
      // Step 1 [0, u] x [2u, 3u]
      createPlacementFromVertex('square', 0, { x: S2, y: 2 * S2 }, 45),
      // Step 2 [u, 2u] x [u, 3u]
      createPlacementFromVertex('small-triangle-1', 1, { x: S2, y: S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: S2 }, 45, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: 2 * S2, y: 3 * S2 }, 135),
      // Tall pavilion [2u, 4u] x [u, 3u] + pitched roof
      createPlacementFromVertex('large-triangle-1', 2, { x: 2 * S2, y: S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 4 * S2, y: 3 * S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 3 * S2, y: 0 }, 225),
    ],
  },
  {
    id: 'regatta-flag',
    code: 'TG-068',
    name: 'Regatta Flag',
    difficulty: 'beginner',
    description: 'A wide triangular pennant flying proudly from a standing flagpole.',
    referenceSolution: [
      // Symmetric pedestal base (-u,3u)-(2u,3u)-(u,2u)-(0,2u)
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 * S2 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 2 * S2 }, 315, true),
      // Upright flagpole [0, u] x [0, 2u]
      createPlacementFromVertex('square', 0, { x: S2, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: S2 }, 315),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 2 * S2 }, 135),
      // Sweeping triangular pennant streaming right
      createPlacementFromVertex('large-triangle-1', 2, { x: S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 0 }, 45),
    ],
  },
  {
    id: 'spinning-top',
    code: 'TG-069',
    name: 'Spinning Top',
    difficulty: 'beginner',
    description: 'A balanced wooden toy top tapering down to a sharp spinning point.',
    referenceSolution: [
      // Wide upper flywheel (-2.5u,-2u)-(2.5u,-2u)-(0.5u,0)-(-0.5u,0)
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2 / 2, y: -2 * S2 }, 225),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2 / 2, y: -2 * S2 }, 135),
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2 / 2, y: -2 * S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2 / 2, y: -2 * S2 }, 45, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2 / 2, y: 0 }, 135),
      // Collar & sharp spinning tip
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: 0 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 * S2 }, 45),
    ],
  },
  {
    id: 'country-barn',
    code: 'TG-070',
    name: 'Country Barn',
    difficulty: 'beginner',
    description: 'A classic pitched-roof farmhouse flanked by a tall grain silo.',
    referenceSolution: [
      // Barn main hall [-u, u] x [0, 2u] + pitched roof
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 2 * S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -S2 }, 225),
      // Tall grain silo [u, 2u] x [-u, 2u]
      createPlacementFromVertex('square', 0, { x: 2 * S2, y: S2 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: S2, y: -S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: -S2 }, 45, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: 2 * S2, y: S2 }, 135),
    ],
  },
];
