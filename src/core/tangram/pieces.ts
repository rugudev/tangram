import {
  ensurePositiveWinding,
  normalizeAngleDeg,
  polygonArea,
  polygonCentroid,
  sub,
  transformPoint,
  transformPolygon,
} from '../geometry/polygon';
import type { Polygon, Vec2 } from '../geometry/types';

export const PIECE_IDS = [
  'large-triangle-1',
  'large-triangle-2',
  'medium-triangle',
  'small-triangle-1',
  'small-triangle-2',
  'square',
  'parallelogram',
] as const;

export type PieceId = (typeof PIECE_IDS)[number];

export type PieceKind =
  | 'large-triangle'
  | 'medium-triangle'
  | 'small-triangle'
  | 'square'
  | 'parallelogram';

export interface PieceDefinition {
  readonly id: PieceId;
  readonly kind: PieceKind;
  readonly label: string;
  readonly area: number;
  /** Only the parallelogram is chiral in 2D, though all pieces support flip in UI/domain. */
  readonly isChiral: boolean;
  readonly defaultColor: string;
  /** Local vertices centered at the polygon centroid, positive-wound. */
  readonly localVertices: Polygon;
}

export interface PiecePlacement {
  readonly pieceId: PieceId;
  readonly x: number;
  readonly y: number;
  readonly rotationDeg: number;
  readonly flipped: boolean;
}

/** Total area of the 7 standard Tangram pieces in canonical 4x4 square units. */
export const TANGRAM_TOTAL_AREA = 16;

function centerAtCentroid(rawVertices: readonly Vec2[]): Polygon {
  const positive = ensurePositiveWinding(rawVertices);
  const centroid = polygonCentroid(positive);
  return positive.map((v) => sub(v, centroid));
}

// Base shapes matching their classic 4x4 square proportions:
// Large triangle: hypotenuse 4 (v0-v1), right angle at v2, legs 2*sqrt(2), area 4
const LARGE_TRIANGLE_LOCAL = centerAtCentroid([
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 2, y: 2 },
]);

// Medium triangle: legs 2 (v0-v1 and v1-v2), right angle at v1, hypotenuse 2*sqrt(2), area 2
const MEDIUM_TRIANGLE_LOCAL = centerAtCentroid([
  { x: 2, y: 0 },
  { x: 2, y: 2 },
  { x: 0, y: 2 },
]);

// Small triangle: hypotenuse 2 (v0-v2), right angle at v1, legs sqrt(2), area 1
const SMALL_TRIANGLE_LOCAL = centerAtCentroid([
  { x: 0, y: 1 },
  { x: 1, y: 0 },
  { x: 2, y: 1 },
]);

// Square: diagonal 2 (rotated 45 deg at 0deg), side sqrt(2), area 2
const SQUARE_LOCAL = centerAtCentroid([
  { x: 0, y: -1 },
  { x: 1, y: 0 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
]);

// Parallelogram: vertical side 2 (v0-v1), slanted side sqrt(2) at 45 deg, height 1, area 2
const PARALLELOGRAM_LOCAL = centerAtCentroid([
  { x: 1, y: 0 },
  { x: 1, y: 2 },
  { x: 0, y: 3 },
  { x: 0, y: 1 },
]);

export const PIECE_DEFINITIONS: readonly PieceDefinition[] = [
  {
    id: 'large-triangle-1',
    kind: 'large-triangle',
    label: 'Large Triangle A',
    area: polygonArea(LARGE_TRIANGLE_LOCAL),
    isChiral: false,
    defaultColor: '#D95D39',
    localVertices: LARGE_TRIANGLE_LOCAL,
  },
  {
    id: 'large-triangle-2',
    kind: 'large-triangle',
    label: 'Large Triangle B',
    area: polygonArea(LARGE_TRIANGLE_LOCAL),
    isChiral: false,
    defaultColor: '#2E6F95',
    localVertices: LARGE_TRIANGLE_LOCAL,
  },
  {
    id: 'medium-triangle',
    kind: 'medium-triangle',
    label: 'Medium Triangle',
    area: polygonArea(MEDIUM_TRIANGLE_LOCAL),
    isChiral: false,
    defaultColor: '#E8A838',
    localVertices: MEDIUM_TRIANGLE_LOCAL,
  },
  {
    id: 'small-triangle-1',
    kind: 'small-triangle',
    label: 'Small Triangle A',
    area: polygonArea(SMALL_TRIANGLE_LOCAL),
    isChiral: false,
    defaultColor: '#4A8B6F',
    localVertices: SMALL_TRIANGLE_LOCAL,
  },
  {
    id: 'small-triangle-2',
    kind: 'small-triangle',
    label: 'Small Triangle B',
    area: polygonArea(SMALL_TRIANGLE_LOCAL),
    isChiral: false,
    defaultColor: '#8B5E83',
    localVertices: SMALL_TRIANGLE_LOCAL,
  },
  {
    id: 'square',
    kind: 'square',
    label: 'Square',
    area: polygonArea(SQUARE_LOCAL),
    isChiral: false,
    defaultColor: '#C97B63',
    localVertices: SQUARE_LOCAL,
  },
  {
    id: 'parallelogram',
    kind: 'parallelogram',
    label: 'Parallelogram',
    area: polygonArea(PARALLELOGRAM_LOCAL),
    isChiral: true,
    defaultColor: '#3D9991',
    localVertices: PARALLELOGRAM_LOCAL,
  },
] as const;

const PIECE_DEFINITION_MAP: Readonly<Record<PieceId, PieceDefinition>> = PIECE_DEFINITIONS.reduce(
  (acc, def) => {
    acc[def.id] = def;
    return acc;
  },
  {} as Record<PieceId, PieceDefinition>,
);

export function getPieceDefinition(pieceId: PieceId): PieceDefinition {
  return PIECE_DEFINITION_MAP[pieceId];
}

/**
 * Returns the world-space vertices in positive winding order, suitable for rendering
 * and geometric intersection calculations.
 */
export function getPieceWorldPolygon(placement: PiecePlacement): Polygon {
  const def = getPieceDefinition(placement.pieceId);
  return transformPolygon(def.localVertices, placement);
}

/**
 * Returns the world-space vertices preserving local vertex indices (even when flipped).
 * Useful when chaining vertex-aligned placements during puzzle authoring.
 */
export function getPieceIndexedWorldVertices(placement: PiecePlacement): readonly Vec2[] {
  const def = getPieceDefinition(placement.pieceId);
  return def.localVertices.map((v) => transformPoint(v, placement));
}

/**
 * Creates a placement whose specified local vertex lands exactly on `worldAnchor`.
 */
export function createPlacementFromVertex(
  pieceId: PieceId,
  localVertexIndex: number,
  worldAnchor: Vec2,
  rotationDeg: number,
  flipped = false,
): PiecePlacement {
  const def = getPieceDefinition(pieceId);
  const localVertex = def.localVertices[localVertexIndex];
  if (!localVertex) {
    throw new Error(`Invalid localVertexIndex ${localVertexIndex} for piece ${pieceId}`);
  }

  const normalizedRot = normalizeAngleDeg(rotationDeg);
  const offset = transformPoint(localVertex, {
    x: 0,
    y: 0,
    rotationDeg: normalizedRot,
    flipped,
  });

  return {
    pieceId,
    x: worldAnchor.x - offset.x,
    y: worldAnchor.y - offset.y,
    rotationDeg: normalizedRot,
    flipped,
  };
}
