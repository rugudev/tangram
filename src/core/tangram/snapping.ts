import { add, cross, distance, dot, length, scale, sub } from '../geometry/polygon';
import type { Polygon, SilhouetteContour, Vec2 } from '../geometry/types';
import { getPieceWorldPolygon, type PiecePlacement } from './pieces';

export interface SnapOptions {
  readonly vertexSnapRadius?: number;
  readonly edgeSnapRadius?: number;
  readonly parallelAngleToleranceDeg?: number;
}

export interface SnapResult {
  readonly placement: PiecePlacement;
  readonly snapped: boolean;
  readonly snapType: 'vertex' | 'edge' | 'none';
  readonly snapPoint: Vec2 | null;
}

const DEFAULT_VERTEX_SNAP_RADIUS = 0.24;
const DEFAULT_EDGE_SNAP_RADIUS = 0.14;
const DEFAULT_PARALLEL_TOLERANCE_DEG = 3;

interface EdgeSegment {
  readonly a: Vec2;
  readonly b: Vec2;
  readonly dir: Vec2;
  readonly len: number;
}

function polygonEdges(poly: Polygon): EdgeSegment[] {
  const edges: EdgeSegment[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    const d = sub(b, a);
    const len = length(d);
    if (len > 1e-6) {
      edges.push({ a, b, dir: scale(d, 1 / len), len });
    }
  }
  return edges;
}

/**
 * Computes a non-spoiling magnetic snap adjustment for a moving piece against:
 *  1) all other pieces currently on the board, and
 *  2) the visible outer/hole boundary rings of the puzzle silhouette.
 *
 * Internal reference solution geometry is never used for snapping.
 */
export function findSnapAdjustment(
  movingPlacement: PiecePlacement,
  otherPlacements: readonly PiecePlacement[],
  silhouetteContour: SilhouetteContour,
  options: SnapOptions = {},
): SnapResult {
  const vertexRadius = options.vertexSnapRadius ?? DEFAULT_VERTEX_SNAP_RADIUS;
  const edgeRadius = options.edgeSnapRadius ?? DEFAULT_EDGE_SNAP_RADIUS;
  const parallelSinTol = Math.sin(
    ((options.parallelAngleToleranceDeg ?? DEFAULT_PARALLEL_TOLERANCE_DEG) * Math.PI) / 180,
  );

  const movingPoly = getPieceWorldPolygon(movingPlacement);

  const targetPolygons: Polygon[] = [
    ...otherPlacements.map(getPieceWorldPolygon),
    ...silhouetteContour.outerRings,
    ...silhouetteContour.holeRings,
  ];

  // 1. Prefer crisp vertex-to-vertex snapping.
  let bestVertexDist = vertexRadius;
  let bestVertexDelta: Vec2 | null = null;
  let bestSnapPoint: Vec2 | null = null;

  for (const mv of movingPoly) {
    for (const targetPoly of targetPolygons) {
      for (const tv of targetPoly) {
        const d = distance(mv, tv);
        if (d < bestVertexDist) {
          bestVertexDist = d;
          bestVertexDelta = sub(tv, mv);
          bestSnapPoint = tv;
        }
      }
    }
  }

  if (bestVertexDelta) {
    return {
      placement: {
        ...movingPlacement,
        x: movingPlacement.x + bestVertexDelta.x,
        y: movingPlacement.y + bestVertexDelta.y,
      },
      snapped: true,
      snapType: 'vertex',
      snapPoint: bestSnapPoint,
    };
  }

  // 2. Fall back to flush parallel edge-to-edge alignment.
  const movingEdges = polygonEdges(movingPoly);
  const targetEdges = targetPolygons.flatMap(polygonEdges);

  let bestEdgeDist = edgeRadius;
  let bestEdgeDelta: Vec2 | null = null;
  let bestEdgePoint: Vec2 | null = null;

  for (const me of movingEdges) {
    for (const te of targetEdges) {
      const sinAngle = Math.abs(cross(me.dir, te.dir));
      if (sinAngle > parallelSinTol) continue;

      // Check projection overlap along target edge direction so distant collinear edges don't snap.
      const projA = dot(sub(me.a, te.a), te.dir);
      const projB = dot(sub(me.b, te.a), te.dir);
      const minProj = Math.min(projA, projB);
      const maxProj = Math.max(projA, projB);
      const overlapStart = Math.max(0, minProj);
      const overlapEnd = Math.min(te.len, maxProj);
      if (overlapEnd - overlapStart < 0.15) continue;

      // Perpendicular distance from moving edge midpoint to target edge line.
      const mid = scale(add(me.a, me.b), 0.5);
      const relMid = sub(mid, te.a);
      const normal: Vec2 = { x: -te.dir.y, y: te.dir.x };
      const signedPerp = dot(relMid, normal);
      const absPerp = Math.abs(signedPerp);

      if (absPerp < bestEdgeDist) {
        bestEdgeDist = absPerp;
        bestEdgeDelta = scale(normal, -signedPerp);
        const midProj = (overlapStart + overlapEnd) / 2;
        bestEdgePoint = add(te.a, scale(te.dir, midProj));
      }
    }
  }

  if (bestEdgeDelta) {
    return {
      placement: {
        ...movingPlacement,
        x: movingPlacement.x + bestEdgeDelta.x,
        y: movingPlacement.y + bestEdgeDelta.y,
      },
      snapped: true,
      snapType: 'edge',
      snapPoint: bestEdgePoint,
    };
  }

  return {
    placement: movingPlacement,
    snapped: false,
    snapType: 'none',
    snapPoint: null,
  };
}
