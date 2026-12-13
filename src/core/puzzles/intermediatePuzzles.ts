import { createPlacementFromVertex } from '../tangram/pieces';
import { S2 } from './helpers';
import type { PuzzleDefinition } from './types';

export const INTERMEDIATE_PUZZLES: readonly PuzzleDefinition[] = [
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
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 0 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 4, y: -2 }, 180),
      createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: 2 }, 0),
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
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: -3 * S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -3 * S2 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: -2 * S2 }, 135),
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: -2 * S2 }, 225),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: -2 * S2 }, 135),
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: 0 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: S2 }, 225),
    ],
  },
  {
    id: 'steam-tugboat',
    code: 'TG-023',
    name: 'Steam Tugboat',
    difficulty: 'intermediate',
    description: 'A stout harbor tugboat with wheelhouse and raked smokestack.',
    referenceSolution: [
      // Heavy hull below y = 0: [-2*S2, 2*S2] tapering to [-S2, S2] (area 8 + 2 = 10? Use LT1+LT2+ST1+ST2!)
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 2 * S2 }, 315),
      // Bow & stern tapered ends
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 0 }, 315),
      // Deckhouse cabin, bridge, and raked smokestack above y = 0
      createPlacementFromVertex('square', 0, { x: 0, y: -S2 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 0 }, 90),
      createPlacementFromVertex('parallelogram', 2, { x: -S2, y: -S2 }, 0, false),
    ],
  },
  {
    id: 'pine-tree',
    code: 'TG-024',
    name: 'Evergreen Pine',
    difficulty: 'intermediate',
    description: 'A tall layered evergreen tree standing on a centered trunk.',
    referenceSolution: [
      // Top foliage crown: (-S2, -2*S2)-(S2, -2*S2)-(0, -3*S2)
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -3 * S2 }, 225),
      // Upper-mid tier: [-S2, S2] x [-2*S2, -S2]
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: -2 * S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -2 * S2 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: -S2 }, 135),
      // Wide bottom pine boughs: (-2*S2, S2)-(2*S2, S2)-(0, -S2)
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: S2 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: S2 }, 45),
      // Centered square trunk: [-S2/2, S2/2] x [S2, 2*S2]
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: S2 }, 45),
    ],
  },
  {
    id: 'table-lamp',
    code: 'TG-025',
    name: 'Desk Lamp',
    difficulty: 'intermediate',
    description: 'A mid-century bedside lamp with a flared shade and weighted base.',
    referenceSolution: [
      // Flared trapezoidal lampshade: bottom [-2*S2, 2*S2] at y = 0, top [-S2, S2] at y = -S2 (area 6)
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('small-triangle-2', 1, { x: -S2, y: -S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -S2 }, 225),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: -S2 }, 315, true),
      // Square stem under shade: [-S2/2, S2/2] x [0, S2] (area 2)
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: 0 }, 45),
      // Wide conical weighted base: (-2*S2, 3*S2)-(2*S2, 3*S2)-(0, S2) (area 8)
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 3 * S2 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 3 * S2 }, 45),
    ],
  },
  {
    id: 'monarch-butterfly',
    code: 'TG-026',
    name: 'Monarch Butterfly',
    difficulty: 'intermediate',
    description: 'A wide-winged butterfly caught mid-flutter.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 180),
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: -1, y: 1 }, 270),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 2 }, 270),
      createPlacementFromVertex('small-triangle-2', 0, { x: 3, y: 1 }, 180),
      createPlacementFromVertex('parallelogram', 0, { x: 3, y: 1 }, 0, false),
    ],
  },
  {
    id: 'lantern-pagoda',
    code: 'TG-027',
    name: 'Lantern Pagoda',
    difficulty: 'intermediate',
    description: 'A multi-tiered pavilion with sweeping roof eaves and a spire.',
    referenceSolution: [
      createPlacementFromVertex('small-triangle-1', 0, { x: -1, y: -3 }, 0),
      createPlacementFromVertex('square', 0, { x: 0, y: -3 }, 0),
      createPlacementFromVertex('large-triangle-1', 0, { x: 2, y: 1 }, 180),
      createPlacementFromVertex('medium-triangle', 1, { x: -2, y: 3 }, 90),
      createPlacementFromVertex('parallelogram', 0, { x: 3, y: 2 }, 90, false),
      createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 3 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 2, y: 5 }, 180),
    ],
  },
  {
    id: 'classic-teapot',
    code: 'TG-028',
    name: 'Classic Teapot',
    difficulty: 'intermediate',
    description: 'A cozy ceramic teapot complete with lid knob, pouring spout, and handle.',
    referenceSolution: [
      // Main rounded-octagonal pot body: [-S2, S2] x [0, 2*S2] (area 8)
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 2 * S2 }, 315),
      // Domed lid + knob on top
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -S2 }, 225),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: -S2 }, 180),
      // Angled pouring spout on the left!
      createPlacementFromVertex('parallelogram', 0, { x: -S2, y: S2 }, 45, false),
      // Sturdy handle on the right!
      createPlacementFromVertex('square', 0, { x: 2 * S2, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: S2 }, 315),
    ],
  },
  {
    id: 'twin-towers',
    code: 'TG-029',
    name: 'Twin Towers',
    difficulty: 'intermediate',
    description: 'Two soaring geometric spires connected by an elevated skybridge.',
    referenceSolution: [
      // Left tall spire
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 4 }, 270),
      // Right tall spire
      createPlacementFromVertex('large-triangle-2', 0, { x: 6, y: 0 }, 90),
      // Left & right foundation wings
      createPlacementFromVertex('small-triangle-1', 0, { x: 0, y: 4 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 4, y: 4 }, 0),
      // Central skybridge & courtyard arch
      createPlacementFromVertex('square', 0, { x: 2, y: 2 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 5, y: 1 }, 90, true),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 0),
    ],
  },
];
