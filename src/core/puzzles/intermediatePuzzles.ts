import { createPlacementFromVertex } from '../tangram/pieces';
import { rotateSolutionAround, S2 } from './helpers';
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
      // Right flying buttress / drawbridge ramp? Wait: central skybridge & courtyard arch
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 0),
    ],
  },
  {
    id: 'pinwheel-windmill',
    code: 'TG-045',
    name: 'Pinwheel Windmill',
    difficulty: 'intermediate',
    description: 'Four sweeping geometric windmill sails swirling around a diamond hub.',
    referenceSolution: [
      // Center hub (0,-1)-(1,0)-(0,1)-(-1,0)
      createPlacementFromVertex('square', 0, { x: 0, y: -1 }, 0),
      // Top-right & bottom-left sweeping sails
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: -1 }, 90),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 1 }, 270),
      // Top-left upright sail
      createPlacementFromVertex('parallelogram', 0, { x: -1, y: 0 }, 180, false),
      // Bottom-right sweeping sail
      createPlacementFromVertex('small-triangle-1', 0, { x: 0, y: 1 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 2, y: 1 }, 270),
      createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 1 }, 90),
    ],
  },
  {
    id: 'valentine-heart',
    code: 'TG-046',
    name: 'Classic Heart',
    difficulty: 'intermediate',
    description: 'A perfectly symmetrical Tangram heart with twin rounded lobes.',
    referenceSolution: rotateSolutionAround(
      [
        // [0, 3u] x [0, 3u] minus top-left [0, u] x [0, u], rotated 45° CW so (3u,3u) points down
        createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: S2 }, 135),
        createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 3 * S2 }, 315),
        createPlacementFromVertex('square', 0, { x: 2 * S2, y: 0 }, 45),
        createPlacementFromVertex('medium-triangle', 1, { x: 3 * S2, y: S2 }, 315),
        createPlacementFromVertex('small-triangle-1', 1, { x: 3 * S2, y: 0 }, 45),
        createPlacementFromVertex('parallelogram', 0, { x: 3 * S2, y: S2 }, 45, true),
        createPlacementFromVertex('small-triangle-2', 1, { x: 3 * S2, y: 3 * S2 }, 135),
      ],
      1.5 * S2,
      1.5 * S2,
      45,
    ),
  },
  {
    id: 'viking-helmet',
    code: 'TG-047',
    name: 'Viking Helmet',
    difficulty: 'intermediate',
    description: 'A domed Norse helm crowned with twin upturned horns and a noseguard.',
    referenceSolution: [
      // Broad conical dome (-2u,u)-(2u,u)-(0,-u)
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: S2 }, 315),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: S2 }, 45),
      // Left upturned horn
      createPlacementFromVertex('small-triangle-1', 1, { x: -2 * S2, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: -3 * S2, y: -S2 }, 315, true),
      // Right upturned horn
      createPlacementFromVertex('small-triangle-2', 1, { x: 2 * S2, y: 0 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: -S2 }, 225),
      // Centered noseguard
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: S2 }, 45),
    ],
  },
  {
    id: 'potted-tulip',
    code: 'TG-048',
    name: 'Potted Tulip',
    difficulty: 'intermediate',
    description: 'A blooming three-petal tulip leaning gracefully out of a tapered clay pot.',
    referenceSolution: [
      // Three-petal tulip cup
      createPlacementFromVertex('large-triangle-1', 2, { x: -2 * S2, y: 0 }, 45),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 0 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 0 }, 45),
      // Slanted tulip stem
      createPlacementFromVertex('parallelogram', 0, { x: -S2 / 2, y: 0 }, 315, true),
      // Tapered flowerpot
      createPlacementFromVertex('small-triangle-1', 1, { x: S2 / 2, y: S2 }, 45),
      createPlacementFromVertex('square', 0, { x: 1.5 * S2, y: S2 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 1.5 * S2, y: S2 }, 315),
    ],
  },
  {
    id: 'ship-anchor',
    code: 'TG-049',
    name: 'Ship Anchor',
    difficulty: 'intermediate',
    description: 'A heavy maritime anchor with a flat stock, vertical shank, and upturned flukes.',
    referenceSolution: [
      // Top crossbar [-u, u] x [-u, 0]
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: -S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -S2 }, 45, false),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 0 }, 135),
      // Vertical shank
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: 0 }, 45),
      // Crown & upturned flukes
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 * S2 }, 45),
      createPlacementFromVertex('large-triangle-1', 2, { x: -2 * S2, y: 2 * S2 }, 45),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 2 * S2 }, 315),
    ],
  },
  {
    id: 'reef-shark',
    code: 'TG-050',
    name: 'Reef Shark',
    difficulty: 'intermediate',
    description: 'A sleek predator gliding right with tall dorsal fin, tail lobe, and snapping jaws.',
    referenceSolution: [
      // Streamlined shark torso
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 6, y: 2 }, 180),
      // Tall dorsal fin
      createPlacementFromVertex('medium-triangle', 1, { x: 2, y: 0 }, 90),
      // Upper snout & lower jaw
      createPlacementFromVertex('small-triangle-1', 0, { x: 6, y: 0 }, 180),
      createPlacementFromVertex('small-triangle-2', 0, { x: 7, y: 1 }, 180),
      // Tail root & sweeping upper caudal fin
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: -2 }, 0, false),
    ],
  },
  {
    id: 'steam-locomotive',
    code: 'TG-051',
    name: 'Steam Locomotive',
    difficulty: 'intermediate',
    description: 'An old-fashioned railway engine with tall cab, raked smokestack, and cowcatcher.',
    referenceSolution: [
      // Main boiler & chassis [-u, u] x [0, 2u]
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 2 * S2 }, 315),
      // Tall engineer's cab cupola
      createPlacementFromVertex('square', 0, { x: 0, y: -S2 }, 45),
      // Raked smokestack
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: -S2 }, 45, false),
      // Sloped front boiler & cowcatcher
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: S2 }, 225),
      createPlacementFromVertex('small-triangle-1', 1, { x: S2, y: S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: S2 }, 225),
    ],
  },
  {
    id: 'sea-turtle',
    code: 'TG-052',
    name: 'Sea Turtle',
    difficulty: 'intermediate',
    description: 'A top-down view of a sea turtle paddling along with outstretched flippers.',
    referenceSolution: [
      // Shell [-u, u] x [-u, u]
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: -S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: S2 }, 315),
      // Head extending right
      createPlacementFromVertex('square', 0, { x: 2 * S2, y: -S2 / 2 }, 45),
      // Sweeping front flippers
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: -2 * S2 }, 45, false),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 * S2 }, 45),
      // Rear flippers flanking the tail
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: -S2 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: -S2, y: S2 }, 135),
    ],
  },
  {
    id: 'blue-whale',
    code: 'TG-071',
    name: 'Blue Whale',
    difficulty: 'intermediate',
    description: 'A gentle ocean giant gliding left with a blocky head and upturned tail fluke.',
    referenceSolution: [
      // Massive blunt head [-2u, 0] x [0, 2u]
      createPlacementFromVertex('large-triangle-1', 2, { x: -2 * S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 2 * S2 }, 315),
      // Tapering body & tail stock
      createPlacementFromVertex('square', 0, { x: S2, y: S2 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: S2 }, 225),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: S2 }, 225),
      // Upturned tail fluke
      createPlacementFromVertex('parallelogram', 0, { x: 3 * S2, y: 2 * S2 }, 135, false),
    ],
  },
  {
    id: 'yellow-submarine',
    code: 'TG-072',
    name: 'Deep Submarine',
    difficulty: 'intermediate',
    description: 'A sleek underwater vessel with a rounded bow, stern cone, and conning tower.',
    referenceSolution: [
      // Main hull (y in [0, 2])
      createPlacementFromVertex('small-triangle-1', 0, { x: -2, y: 2 }, 270),
      createPlacementFromVertex('medium-triangle', 1, { x: -2, y: 0 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 2, y: 2 }, 180),
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: 2 }, 0),
      // Raked conning tower & bridge
      createPlacementFromVertex('parallelogram', 0, { x: 2, y: 0 }, 90, false),
      createPlacementFromVertex('square', 0, { x: 2, y: -2 }, 0),
    ],
  },
  {
    id: 'high-back-chair',
    code: 'TG-073',
    name: 'High-Back Chair',
    difficulty: 'intermediate',
    description: 'A stately dining chair with a tall upright backrest, cushion, and twin legs.',
    referenceSolution: [
      // Tall backrest [0, u] x [-3u, 0]
      createPlacementFromVertex('square', 0, { x: S2, y: -3 * S2 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: -2 * S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -2 * S2 }, 45, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 0 }, 135),
      // Seat cushion bridging rear & front legs
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: -S2 }, 225),
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 4 * S2, y: 0 }, 225),
    ],
  },
  {
    id: 'battle-axe',
    code: 'TG-074',
    name: 'Double Battle Axe',
    difficulty: 'intermediate',
    description: 'A symmetrical ceremonial halberd with twin flared blades and a top spear point.',
    referenceSolution: [
      // Center axe head & top spear point
      createPlacementFromVertex('square', 0, { x: S2, y: -S2 }, 45),
      createPlacementFromVertex('medium-triangle', 1, { x: S2 / 2, y: -2 * S2 }, 225),
      // Twin flared blades
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: -S2 }, 225),
      createPlacementFromVertex('large-triangle-1', 2, { x: S2, y: -S2 }, 135),
      // Vertical haft [0, u] x [0, 2u]
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: 0 }, 45, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 2 * S2 }, 135),
    ],
  },
  {
    id: 'desert-cactus',
    code: 'TG-075',
    name: 'Desert Cactus',
    difficulty: 'intermediate',
    description: 'A tall saguaro cactus raising two uneven arms toward the desert sun.',
    referenceSolution: [
      // Trunk [0, 2u] x [0, 2u] + rounded top
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 2 * S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: S2, y: -S2 }, 225),
      // Left upturned arm
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 225),
      // Right upturned arm
      createPlacementFromVertex('parallelogram', 0, { x: 3 * S2, y: -S2 }, 45, true),
      createPlacementFromVertex('small-triangle-2', 1, { x: 3 * S2, y: S2 }, 135),
    ],
  },
  {
    id: 'sky-helicopter',
    code: 'TG-076',
    name: 'Sky Helicopter',
    difficulty: 'intermediate',
    description: 'A rescue rotorcraft complete with overhead rotor blades, cockpit, and tail fin.',
    referenceSolution: [
      // Overhead main rotor & hub
      createPlacementFromVertex('parallelogram', 0, { x: 3, y: -1 }, 90, false),
      createPlacementFromVertex('small-triangle-1', 0, { x: -1, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 3, y: -1 }, 180),
      // Upper cabin mast, front cockpit & rear tail boom
      createPlacementFromVertex('square', 0, { x: 1, y: -1 }, 0),
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 2 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: -3, y: 1 }, 0),
      // Upright rear tail stabilizer
      createPlacementFromVertex('medium-triangle', 1, { x: -3, y: 1 }, 90),
    ],
  },
  {
    id: 'grand-piano',
    code: 'TG-077',
    name: 'Grand Piano',
    difficulty: 'intermediate',
    description: 'A concert grand piano in profile with propped lid, keyboard, and pedal lyre.',
    referenceSolution: [
      // Open propped lid & main body
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 45),
      createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 0 }, 135),
      // Rounded tail end
      createPlacementFromVertex('medium-triangle', 1, { x: -S2, y: 0 }, 135),
      // Keyboard deck, music stand & front leg
      createPlacementFromVertex('square', 0, { x: 3 * S2, y: 0 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 2 * S2, y: 0 }, 225),
      createPlacementFromVertex('small-triangle-1', 1, { x: 3 * S2, y: S2 }, 45),
      // Pedal lyre underneath
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: S2 }, 45, false),
    ],
  },
  {
    id: 'film-projector',
    code: 'TG-078',
    name: 'Film Projector',
    difficulty: 'intermediate',
    description: 'A classic cinema projector with twin film reels, front lens, and tripod legs.',
    referenceSolution: [
      // Projector body [0, 2u] x [0, 2u]
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 2 * S2 }, 315),
      // Twin top film reels
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: -S2 }, 225),
      createPlacementFromVertex('square', 0, { x: 2 * S2, y: -S2 }, 45),
      // Front lens & tripod legs
      createPlacementFromVertex('small-triangle-2', 1, { x: 2 * S2, y: 0 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: 2 * S2 }, 45, false),
      createPlacementFromVertex('small-triangle-1', 1, { x: 2 * S2, y: 2 * S2 }, 45),
    ],
  },
  {
    id: 'dragon-junk',
    code: 'TG-079',
    name: 'Dragon Junk',
    difficulty: 'intermediate',
    description: 'A traditional East Asian sailing junk with upturned hull, foresail, and tall lugsail.',
    referenceSolution: [
      // Upturned hull (-2u,u)-(2u,u)-(u,2u)-(-u,2u)
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: S2 }, 45),
      createPlacementFromVertex('square', 0, { x: 0, y: S2 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: 2 * S2, y: S2 }, 45, false),
      // Triangular foresail & tall square-rigged lugsail
      createPlacementFromVertex('medium-triangle', 1, { x: -S2, y: 0 }, 225),
      createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: -S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: S2 }, 315),
    ],
  },
  {
    id: 'hot-air-balloon',
    code: 'TG-080',
    name: 'Hot Air Balloon',
    difficulty: 'intermediate',
    description: 'A drifting festival balloon with a wide faceted globe, crown streamer, and wicker basket.',
    referenceSolution: [
      // Globe center [-u, u] x [-u, u]
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: -S2 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: S2 }, 315),
      // Left & right rounded cheeks
      createPlacementFromVertex('medium-triangle', 1, { x: -2 * S2, y: 0 }, 135),
      createPlacementFromVertex('small-triangle-1', 1, { x: S2, y: 0 }, 225),
      createPlacementFromVertex('small-triangle-2', 1, { x: S2, y: 0 }, 315),
      // Wind-swept crown streamer & hanging wicker basket
      createPlacementFromVertex('parallelogram', 0, { x: S2, y: -2 * S2 }, 45, false),
      createPlacementFromVertex('square', 0, { x: S2 / 2, y: S2 }, 45),
    ],
  },
];
