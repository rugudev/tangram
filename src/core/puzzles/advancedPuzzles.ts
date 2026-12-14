import { createPlacementFromVertex } from '../tangram/pieces';
import { rotateSolutionAround, S2 } from './helpers';
import type { PuzzleDefinition } from './types';

export const ADVANCED_PUZZLES: readonly PuzzleDefinition[] = [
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
      createPlacementFromVertex('square', 0, { x: -2, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-1', 1, { x: -2, y: -1 }, 90),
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
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: -4 }, 90),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 0 }, 90),
      createPlacementFromVertex('medium-triangle', 1, { x: -2, y: 0 }, 90),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 0 }, 90, true),
      createPlacementFromVertex('small-triangle-2', 0, { x: -1, y: 1 }, 180),
      createPlacementFromVertex('square', 0, { x: 1, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 3, y: -1 }, 180),
    ],
  },
  {
    id: 'diamond-window',
    code: 'TG-015',
    name: 'Diamond Window',
    difficulty: 'advanced',
    difficultyRating: 4,
    description: 'An architectural puzzle framing a hollow diamond courtyard in its center.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: -2, y: -3 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 2, y: 3 }, 180),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: -1 }, 270),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 1 }, 270),
      createPlacementFromVertex('parallelogram', 0, { x: 2, y: -2 }, 0, false),
      createPlacementFromVertex('square', 0, { x: -1, y: -2 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: -2, y: 1 }, 90),
    ],
  },
  {
    id: 'hopping-rabbit',
    code: 'TG-030',
    name: 'Sitting Rabbit',
    difficulty: 'advanced',
    description: 'A classic Tangram hare with long upright ears and a tucked tail.',
    referenceSolution: [
      // Long upright ear (Parallelogram) & diamond head
      createPlacementFromVertex('parallelogram', 0, { x: 1, y: -5 }, 0, false),
      createPlacementFromVertex('square', 0, { x: 0, y: -2 }, 0),
      // Round hunched back & chest
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 4 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 4 }, 180),
      // Tucked front paws & hind foot
      createPlacementFromVertex('small-triangle-1', 0, { x: -2, y: 2 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 2, y: 0 }, 270),
      // Fluffy cotton tail at rear
      createPlacementFromVertex('small-triangle-2', 0, { x: 4, y: 4 }, 0),
    ],
  },
  {
    id: 'swimming-duck',
    code: 'TG-031',
    name: 'Swimming Duck',
    difficulty: 'advanced',
    description: 'A plump pond duck paddling forward with a raised tail.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 4 }, 180),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 2 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 4 }, 270),
      createPlacementFromVertex('parallelogram', 0, { x: 5, y: 1 }, 0, false),
      createPlacementFromVertex('square', 0, { x: -1, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: -2, y: 0 }, 180),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 2 }, 90),
    ],
  },
  {
    id: 'desert-camel',
    code: 'TG-032',
    name: 'Desert Camel',
    difficulty: 'advanced',
    description: 'A proud camel crossing the dunes with tall hump and raised head.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 2 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 2 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 0, y: 2 }, 90),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: -1, y: -1 }, 0, true),
      createPlacementFromVertex('square', 0, { x: -1, y: -3 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: -2, y: -2 }, 180),
    ],
  },
  {
    id: 'standing-crane',
    code: 'TG-033',
    name: 'Standing Crane',
    difficulty: 'advanced',
    description: 'A tall wading crane poised on slender legs with swept tail plumes.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 90),
      createPlacementFromVertex('medium-triangle', 1, { x: 2, y: 4 }, 90),
      createPlacementFromVertex('parallelogram', 0, { x: 1, y: -3 }, 0, false),
      createPlacementFromVertex('square', 0, { x: 0, y: -4 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: -1, y: -3 }, 180),
      createPlacementFromVertex('small-triangle-2', 0, { x: 4, y: 2 }, 90),
    ],
  },
  {
    id: 'prowling-bear',
    code: 'TG-034',
    name: 'Prowling Bear',
    difficulty: 'advanced',
    description: 'A heavy-shouldered forest bear lumbering forward.',
    referenceSolution: [
      createPlacementFromVertex('large-triangle-1', 0, { x: 4, y: 2 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 2 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 4 }, 90),
      createPlacementFromVertex('parallelogram', 0, { x: 4, y: 2 }, 0, false),
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 0 }, 90),
      createPlacementFromVertex('small-triangle-2', 0, { x: 3, y: 5 }, 0),
    ],
  },
  {
    id: 'sprint-runner',
    code: 'TG-035',
    name: 'Sprint Runner',
    difficulty: 'advanced',
    description: 'A dynamic human figure leaning forward in mid-stride.',
    referenceSolution: [
      createPlacementFromVertex('square', 0, { x: 0, y: -3 }, 0),
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 3 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 3 }, 180),
      createPlacementFromVertex('small-triangle-1', 0, { x: -2, y: 3 }, 180),
      createPlacementFromVertex('medium-triangle', 1, { x: 2, y: 1 }, 180),
      createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: 3 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 4, y: -1 }, 90, true),
    ],
  },
  {
    id: 'castle-gate',
    code: 'TG-036',
    name: 'Castle Gatehouse',
    difficulty: 'advanced',
    description: 'A fortified medieval gatehouse with twin battlements and a central archway.',
    referenceSolution: [
      // Left & right massive rampart towers
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 4 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 6, y: 0 }, 90),
      // Upper gatehouse parapet spanning across the archway
      createPlacementFromVertex('square', 0, { x: 2, y: 0 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 2 }, 0),
      // Left & right parapet crenellations
      createPlacementFromVertex('small-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 4, y: 0 }, 0),
      // Right flying buttress / drawbridge ramp
      createPlacementFromVertex('parallelogram', 0, { x: 7, y: 2 }, 0, false),
    ],
  },
  {
    id: 'playful-puppy',
    code: 'TG-053',
    name: 'Playful Puppy',
    difficulty: 'advanced',
    description: 'An eager puppy with a raised head, tucked paws, and wagging tail.',
    referenceSolution: [
      // Head & neck
      createPlacementFromVertex('square', 0, { x: -2, y: -3 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: -2, y: -1 }, 0),
      // Flat back, chest & front paw
      createPlacementFromVertex('large-triangle-1', 0, { x: -2, y: -1 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: -2, y: 1 }, 90),
      createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 1 }, 180),
      // Hindquarters, back leg & wagging tail
      createPlacementFromVertex('large-triangle-2', 0, { x: 2, y: -1 }, 90),
      createPlacementFromVertex('parallelogram', 0, { x: 3, y: -2 }, 0, false),
    ],
  },
  {
    id: 'square-courtyard',
    code: 'TG-054',
    name: 'Square Courtyard',
    difficulty: 'advanced',
    description: 'A geometric fortress enclosing a crisp square courtyard right in the center.',
    referenceSolution: [
      // Top & right outer ramparts
      createPlacementFromVertex('large-triangle-1', 2, { x: S2, y: 0 }, 315),
      createPlacementFromVertex('square', 0, { x: 2 * S2, y: -S2 }, 45),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 0 }, 135),
      // Bottom-right corner & bottom wall
      createPlacementFromVertex('small-triangle-1', 1, { x: S2, y: 2 * S2 }, 135),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 * S2 }, 45),
      // Left inner & outer walls enclosing [0, u] x [0, u]
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: S2 }, 135),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 0 }, 45, false),
    ],
  },
  {
    id: 'leaping-kangaroo',
    code: 'TG-055',
    name: 'Leaping Kangaroo',
    difficulty: 'advanced',
    description: 'A kangaroo mid-bound with perked snout, tucked front paw, and long balancing tail.',
    referenceSolution: [
      // Head & snout facing left
      createPlacementFromVertex('square', 0, { x: 0, y: -3 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 0, y: -3 }, 180),
      // Upright chest, tucked paw & heavy haunch
      createPlacementFromVertex('large-triangle-1', 0, { x: -1, y: 2 }, 270),
      createPlacementFromVertex('small-triangle-2', 0, { x: -1, y: 2 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 1, y: 0 }, 90),
      // Long sweeping tail extending right
      createPlacementFromVertex('medium-triangle', 1, { x: 1, y: 2 }, 180),
      createPlacementFromVertex('parallelogram', 0, { x: 4, y: 1 }, 90, true),
    ],
  },
  {
    id: 'proud-rooster',
    code: 'TG-056',
    name: 'Proud Rooster',
    difficulty: 'advanced',
    description: 'A strutting farmyard rooster with pointed beak, puffed chest, and sweeping tail.',
    referenceSolution: [
      // Plump body & puffed chest
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 }, 90),
      createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: 2 }, 180),
      // Upright neck, head & pointed beak
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 2 }, 180, true),
      createPlacementFromVertex('square', 0, { x: 0, y: -2 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 0, y: -2 }, 180),
      // Sweeping tail feathers
      createPlacementFromVertex('large-triangle-2', 0, { x: 6, y: 0 }, 180),
    ],
  },
  {
    id: 'rockhopper-penguin',
    code: 'TG-057',
    name: 'Rockhopper Penguin',
    difficulty: 'advanced',
    description: 'A standing penguin with tufted crown crest, pointed beak, and swept wing.',
    referenceSolution: [
      // Upright torso [-u, u] x [0, 2u]
      createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: S2, y: 2 * S2 }, 315),
      // Rounded belly & swept flipper
      createPlacementFromVertex('medium-triangle', 1, { x: 2 * S2, y: S2 }, 315),
      createPlacementFromVertex('parallelogram', 0, { x: -S2, y: 0 }, 45, true),
      // Head, beak & crown tuft
      createPlacementFromVertex('square', 0, { x: 0, y: -S2 }, 45),
      createPlacementFromVertex('small-triangle-1', 1, { x: 0, y: 0 }, 225),
      createPlacementFromVertex('small-triangle-2', 1, { x: -S2, y: -S2 }, 225),
    ],
  },
  {
    id: 'galloping-horse',
    code: 'TG-058',
    name: 'Galloping Horse',
    difficulty: 'advanced',
    description: 'A proud horse striding forward with raised head, long foreleg, and flowing tail.',
    referenceSolution: [
      // Barrel torso & hindquarters
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 }, 90),
      createPlacementFromVertex('small-triangle-1', 0, { x: 2, y: 2 }, 180),
      // Flowing tail sweeping behind
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 0 }, 0, false),
      // Foreleg, arched neck & raised head
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 90),
      createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: 0 }, 0),
      createPlacementFromVertex('square', 0, { x: 4, y: -2 }, 0),
    ],
  },
  {
    id: 'climbing-jet',
    code: 'TG-059',
    name: 'Climbing Jet',
    difficulty: 'advanced',
    description: 'A supersonic delta jet climbing at a steep 30° angle—uses 15° rotation steps.',
    referenceSolution: rotateSolutionAround(
      [
        // Symmetric delta wings (0,-2u)-(2u,0)-(0,2u)
        createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 45),
        createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: 0 }, 135),
        // Rear engine housing [-u, 0] x [-u, u]
        createPlacementFromVertex('square', 0, { x: 0, y: -S2 }, 45),
        createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 315),
        createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: S2 }, 135),
        // Exhaust cone & swept tail stabilizer
        createPlacementFromVertex('medium-triangle', 1, { x: -2 * S2, y: 0 }, 135),
        createPlacementFromVertex('parallelogram', 0, { x: -2 * S2, y: -2 * S2 }, 315, true),
      ],
      0,
      0,
      -30,
    ),
  },
  {
    id: 'downhill-skier',
    code: 'TG-060',
    name: 'Downhill Skier',
    difficulty: 'advanced',
    description: 'An alpine racer carving down a 15° slope in a full aerodynamic tuck.',
    referenceSolution: rotateSolutionAround(
      [
        // Ski & upturned front tip
        createPlacementFromVertex('parallelogram', 0, { x: 3, y: 1 }, 90, true),
        createPlacementFromVertex('small-triangle-1', 0, { x: 2, y: 2 }, 0),
        // Crouched legs, racing pack & forward-leaning torso
        createPlacementFromVertex('large-triangle-1', 0, { x: 3, y: 1 }, 180),
        createPlacementFromVertex('medium-triangle', 1, { x: -1, y: -1 }, 180),
        createPlacementFromVertex('large-triangle-2', 0, { x: 1, y: -1 }, 0),
        // Collar & tucked racing helmet
        createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: -1 }, 0),
        createPlacementFromVertex('square', 0, { x: 4, y: -3 }, 0),
      ],
      0,
      0,
      15,
    ),
  },
  {
    id: 'diving-dolphin',
    code: 'TG-081',
    name: 'Diving Dolphin',
    difficulty: 'advanced',
    description: 'A playful dolphin arching gracefully downward with pointed snout and fluke.',
    referenceSolution: [
      // Arched dorsal back & chest
      createPlacementFromVertex('large-triangle-1', 0, { x: 2, y: 0 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: 0 }, 0),
      // Diving forehead, pointed snout & pectoral fin
      createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 2 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: 4, y: 0 }, 90),
      createPlacementFromVertex('small-triangle-2', 0, { x: 4, y: 2 }, 180),
      // Tail stock & sweeping caudal fluke
      createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 2 }, 90, false),
    ],
  },
  {
    id: 'perched-owl',
    code: 'TG-082',
    name: 'Great Horned Owl',
    difficulty: 'advanced',
    description: 'A symmetrical horned owl perched watchfully with twin ear tufts and folded wings.',
    referenceSolution: [
      // Head & twin pointed ear tufts
      createPlacementFromVertex('square', 0, { x: 0, y: -2 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: -1, y: -3 }, 90),
      createPlacementFromVertex('small-triangle-2', 0, { x: 1, y: -1 }, 270),
      // Folded left & right wings
      createPlacementFromVertex('large-triangle-1', 0, { x: -2, y: 2 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 2, y: -2 }, 90),
      // Belly & perched tail feathers
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 2 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 0 }, 0, true),
    ],
  },
  {
    id: 'soaring-eagle',
    code: 'TG-083',
    name: 'Soaring Eagle',
    difficulty: 'advanced',
    description: 'A majestic eagle spreading its full wingspan symmetrically in flight.',
    referenceSolution: [
      // Head & broad shoulders
      createPlacementFromVertex('square', 0, { x: 0, y: -3 }, 0),
      createPlacementFromVertex('small-triangle-1', 0, { x: -2, y: -1 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: -1 }, 0),
      // Wide outstretched wings
      createPlacementFromVertex('large-triangle-1', 0, { x: -4, y: -1 }, 0),
      createPlacementFromVertex('large-triangle-2', 0, { x: 0, y: -1 }, 0),
      // Body & fanned tail feathers
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 1 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: -1 }, 0, true),
    ],
  },
  {
    id: 'gothic-arch',
    code: 'TG-084',
    name: 'Gothic Arch',
    difficulty: 'advanced',
    description: 'An architectural archway framing a hollow triangular window at its heart.',
    referenceSolution: [
      // Left & right steep arch walls framing the triangular window
      createPlacementFromVertex('large-triangle-1', 2, { x: -2 * S2, y: 0 }, 135),
      createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 0 }, 225),
      // Top spire bridging the apex cleanly
      createPlacementFromVertex('parallelogram', 0, { x: 1.5 * S2, y: -S2 }, 45, false),
      // Solid sill floor closing the base of the hollow triangle
      createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 2 * S2 }, 135),
      createPlacementFromVertex('square', 0, { x: 0, y: S2 }, 45),
      createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: S2 }, 315),
      createPlacementFromVertex('medium-triangle', 1, { x: S2, y: S2 }, 225),
    ],
  },
  {
    id: 'meditating-yogi',
    code: 'TG-085',
    name: 'Meditating Yogi',
    difficulty: 'advanced',
    description: 'A calm seated figure resting cross-legged with open hands poised on both knees.',
    referenceSolution: [
      // Crossed legs base
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 3 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 3 }, 180),
      // Upright torso
      createPlacementFromVertex('medium-triangle', 1, { x: 0, y: 1 }, 270),
      createPlacementFromVertex('parallelogram', 0, { x: 0, y: 3 }, 180, false),
      // Open hands poised on left & right knees
      createPlacementFromVertex('small-triangle-1', 0, { x: 4, y: 1 }, 180),
      createPlacementFromVertex('small-triangle-2', 0, { x: -2, y: 1 }, 180),
      // Centered serene head
      createPlacementFromVertex('square', 0, { x: 0, y: -1 }, 0),
    ],
  },
  {
    id: 'tall-giraffe',
    code: 'TG-086',
    name: 'Tall Giraffe',
    difficulty: 'advanced',
    description: 'A long-necked savanna giraffe standing tall on slender legs.',
    referenceSolution: [
      // Slender hind leg, foreleg & sloping back
      createPlacementFromVertex('large-triangle-1', 0, { x: 0, y: 4 }, 270),
      createPlacementFromVertex('large-triangle-2', 0, { x: 4, y: 0 }, 90),
      createPlacementFromVertex('medium-triangle', 1, { x: 2, y: 0 }, 270),
      createPlacementFromVertex('small-triangle-1', 0, { x: 2, y: 0 }, 90),
      // Towering neck, head & muzzle
      createPlacementFromVertex('parallelogram', 0, { x: 4, y: -2 }, 0, false),
      createPlacementFromVertex('square', 0, { x: 3, y: -3 }, 0),
      createPlacementFromVertex('small-triangle-2', 0, { x: 5, y: -3 }, 180),
    ],
  },
  {
    id: 'king-crab',
    code: 'TG-087',
    name: 'King Crab',
    difficulty: 'advanced',
    description: 'A coastal fiddler crab brandishing one oversized crusher claw and raised pincer.',
    referenceSolution: [
      // Armored diamond carapace
      createPlacementFromVertex('large-triangle-1', 0, { x: 2, y: 0 }, 180),
      createPlacementFromVertex('large-triangle-2', 0, { x: -2, y: 0 }, 0),
      // Oversized left crusher claw
      createPlacementFromVertex('medium-triangle', 1, { x: -2, y: -2 }, 180),
      createPlacementFromVertex('small-triangle-1', 0, { x: -2, y: -2 }, 0),
      // Right raised claw & walking legs
      createPlacementFromVertex('square', 0, { x: 2, y: -2 }, 0),
      createPlacementFromVertex('parallelogram', 0, { x: -2, y: 0 }, 0, true),
      createPlacementFromVertex('small-triangle-2', 0, { x: 2, y: 2 }, 270),
    ],
  },
  {
    id: 'racing-sloop',
    code: 'TG-088',
    name: 'Racing Sloop',
    difficulty: 'advanced',
    description: 'A regatta yacht heeling at 15° with deep fin keel and billowing sails.',
    referenceSolution: rotateSolutionAround(
      [
        // Sleek hull & deep fin keel
        createPlacementFromVertex('small-triangle-1', 1, { x: -S2, y: 0 }, 45),
        createPlacementFromVertex('square', 0, { x: 0, y: 0 }, 45),
        createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 0 }, 315),
        createPlacementFromVertex('parallelogram', 0, { x: 0, y: S2 }, 45, false),
        // Fore jib & sweeping mainsail
        createPlacementFromVertex('medium-triangle', 1, { x: -S2, y: -S2 }, 225),
        createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 45),
        createPlacementFromVertex('large-triangle-2', 2, { x: 0, y: -2 * S2 }, 225),
      ],
      0,
      0,
      15,
    ),
  },
  {
    id: 'swooping-falcon',
    code: 'TG-089',
    name: 'Swooping Falcon',
    difficulty: 'advanced',
    description: 'A peregrine falcon diving at a steep 30° stoop—uses 15° rotation steps.',
    referenceSolution: rotateSolutionAround(
      [
        // Chest & pointed diving beak
        createPlacementFromVertex('square', 0, { x: S2, y: 0 }, 45),
        createPlacementFromVertex('small-triangle-1', 1, { x: S2, y: S2 }, 225),
        // Raked-back upper & lower wings
        createPlacementFromVertex('large-triangle-1', 2, { x: -S2, y: 0 }, 45),
        createPlacementFromVertex('large-triangle-2', 2, { x: -S2, y: S2 }, 135),
        // Tail root & forked tail feathers
        createPlacementFromVertex('small-triangle-2', 1, { x: 0, y: 0 }, 45),
        createPlacementFromVertex('parallelogram', 0, { x: -2 * S2, y: 0 }, 315, true),
        createPlacementFromVertex('medium-triangle', 1, { x: -S2, y: S2 }, 315),
      ],
      0,
      0,
      30,
    ),
  },
  {
    id: 'summit-climber',
    code: 'TG-090',
    name: 'Summit Climber',
    difficulty: 'advanced',
    description: 'A backpacker striding uphill along a 15° alpine ridge—uses 15° rotation steps.',
    referenceSolution: rotateSolutionAround(
      [
        // Head, heavy expedition pack & torso
        createPlacementFromVertex('square', 0, { x: S2, y: -S2 }, 45),
        createPlacementFromVertex('medium-triangle', 1, { x: -S2, y: S2 }, 135),
        createPlacementFromVertex('large-triangle-1', 2, { x: 0, y: 0 }, 135),
        // Trailing leg, hip, lunging front leg & raised arm
        createPlacementFromVertex('parallelogram', 0, { x: S2, y: S2 }, 45, true),
        createPlacementFromVertex('small-triangle-1', 1, { x: 2 * S2, y: S2 }, 135),
        createPlacementFromVertex('large-triangle-2', 2, { x: 2 * S2, y: 2 * S2 }, 45),
        createPlacementFromVertex('small-triangle-2', 1, { x: 2 * S2, y: 0 }, 225),
      ],
      0,
      0,
      -15,
    ),
  },
];
