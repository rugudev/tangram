import {
  cross,
  distanceSq,
  dot,
  ensurePositiveWinding,
  lengthSq,
  signedArea,
  sub,
} from './polygon';
import type { Polygon, SilhouetteContour, Vec2 } from './types';

const VERTEX_MERGE_EPS = 1e-5;
const COLLINEAR_EPS = 1e-5;

interface DirectedEdge {
  readonly from: number;
  readonly to: number;
}

/**
 * Extracts exact outer and hole silhouette rings from a set of pairwise interior-disjoint polygons
 * via planar collinear splitting and opposite-edge cancellation.
 */
export function extractSilhouetteContour(polygons: readonly Polygon[]): SilhouetteContour {
  const normalizedPolys = polygons
    .filter((p) => p.length >= 3)
    .map((p) => ensurePositiveWinding(p));

  if (normalizedPolys.length === 0) {
    return { outerRings: [], holeRings: [] };
  }

  // 1. Canonicalize vertices within VERTEX_MERGE_EPS so shared corners share exact integer IDs.
  const vertices: Vec2[] = [];
  const mergeEpsSq = VERTEX_MERGE_EPS * VERTEX_MERGE_EPS;

  const getOrAddVertex = (point: Vec2): number => {
    for (let i = 0; i < vertices.length; i++) {
      if (distanceSq(vertices[i]!, point) <= mergeEpsSq) {
        return i;
      }
    }
    vertices.push(point);
    return vertices.length - 1;
  };

  const rawEdges: DirectedEdge[] = [];
  for (const poly of normalizedPolys) {
    const ids = poly.map(getOrAddVertex);
    for (let i = 0; i < ids.length; i++) {
      const from = ids[i]!;
      const to = ids[(i + 1) % ids.length]!;
      if (from !== to) {
        rawEdges.push({ from, to });
      }
    }
  }

  // 2. Split every edge at any canonical vertex lying strictly on its interior (handles T-junctions).
  const splitEdges: DirectedEdge[] = [];
  for (const edge of rawEdges) {
    const a = vertices[edge.from]!;
    const b = vertices[edge.to]!;
    const ab = sub(b, a);
    const abLenSq = lengthSq(ab);
    if (abLenSq <= mergeEpsSq) continue;
    const abLen = Math.sqrt(abLenSq);

    const splits: { id: number; t: number }[] = [];
    for (let vid = 0; vid < vertices.length; vid++) {
      if (vid === edge.from || vid === edge.to) continue;
      const p = vertices[vid]!;
      const ap = sub(p, a);
      const t = dot(ap, ab) / abLenSq;
      if (t <= VERTEX_MERGE_EPS || t >= 1 - VERTEX_MERGE_EPS) continue;

      const perpDist = Math.abs(cross(ab, ap)) / abLen;
      if (perpDist <= VERTEX_MERGE_EPS) {
        splits.push({ id: vid, t });
      }
    }

    if (splits.length === 0) {
      splitEdges.push(edge);
    } else {
      splits.sort((s1, s2) => s1.t - s2.t);
      let current = edge.from;
      for (const s of splits) {
        if (s.id !== current) {
          splitEdges.push({ from: current, to: s.id });
          current = s.id;
        }
      }
      if (current !== edge.to) {
        splitEdges.push({ from: current, to: edge.to });
      }
    }
  }

  // 3. Cancel opposite directed edges (shared internal seams between adjacent pieces).
  const edgeCounts = new Map<string, number>();
  const edgeKey = (from: number, to: number) => `${from}->${to}`;

  for (const { from, to } of splitEdges) {
    const reverseKey = edgeKey(to, from);
    const reverseCount = edgeCounts.get(reverseKey) ?? 0;
    if (reverseCount > 0) {
      if (reverseCount === 1) {
        edgeCounts.delete(reverseKey);
      } else {
        edgeCounts.set(reverseKey, reverseCount - 1);
      }
    } else {
      const forwardKey = edgeKey(from, to);
      edgeCounts.set(forwardKey, (edgeCounts.get(forwardKey) ?? 0) + 1);
    }
  }

  // 4. Build remaining directed boundary graph.
  const adjacency = new Map<number, number[]>();
  const remainingEdges: DirectedEdge[] = [];
  for (const [key, count] of edgeCounts.entries()) {
    const [fromStr, toStr] = key.split('->');
    const from = Number(fromStr);
    const to = Number(toStr);
    for (let c = 0; c < count; c++) {
      remainingEdges.push({ from, to });
      const list = adjacency.get(from);
      if (list) {
        list.push(to);
      } else {
        adjacency.set(from, [to]);
      }
    }
  }

  // 5. Trace minimal simple closed loops (sweeping through the solid interior at pinch vertices).
  const usedEdgeCounts = new Map<string, number>();
  const isAvailable = (from: number, to: number): boolean => {
    const key = edgeKey(from, to);
    const total = edgeCounts.get(key) ?? 0;
    const used = usedEdgeCounts.get(key) ?? 0;
    return used < total;
  };
  const markUsed = (from: number, to: number): void => {
    const key = edgeKey(from, to);
    usedEdgeCounts.set(key, (usedEdgeCounts.get(key) ?? 0) + 1);
  };

  const outerRings: Polygon[] = [];
  const holeRings: Polygon[] = [];

  for (const startEdge of remainingEdges) {
    if (!isAvailable(startEdge.from, startEdge.to)) continue;

    const ringIds: number[] = [startEdge.from];
    markUsed(startEdge.from, startEdge.to);

    let prev = startEdge.from;
    let curr = startEdge.to;
    const maxSteps = remainingEdges.length + 1;
    let steps = 0;

    while (curr !== startEdge.from && steps < maxSteps) {
      ringIds.push(curr);
      const candidates = (adjacency.get(curr) ?? []).filter((next) => isAvailable(curr, next));
      if (candidates.length === 0) break;

      const next =
        candidates.length === 1
          ? candidates[0]!
          : pickTightestInteriorTurn(vertices, prev, curr, candidates);

      markUsed(curr, next);
      prev = curr;
      curr = next;
      steps++;
    }

    if (curr === startEdge.from && ringIds.length >= 3) {
      const simplified = mergeCollinearRingVertices(ringIds.map((id) => vertices[id]!));
      if (simplified.length >= 3) {
        const area = signedArea(simplified);
        if (area > COLLINEAR_EPS) {
          outerRings.push(simplified);
        } else if (area < -COLLINEAR_EPS) {
          holeRings.push(simplified);
        }
      }
    }
  }

  return { outerRings, holeRings };
}

/**
 * Given incoming edge (prev -> curr) with solid interior on the algebraic left,
 * sweeps clockwise from the reverse incoming ray (curr -> prev) to pick the first outgoing
 * boundary edge bounding the same face without crossing at a pinch vertex.
 */
function pickTightestInteriorTurn(
  vertices: readonly Vec2[],
  prevId: number,
  currId: number,
  candidates: readonly number[],
): number {
  const prev = vertices[prevId]!;
  const curr = vertices[currId]!;
  const back = sub(prev, curr);
  const backAngle = Math.atan2(back.y, back.x);

  let bestCandidate = candidates[0]!;
  let bestCwSweep = Infinity;

  for (const nextId of candidates) {
    const next = vertices[nextId]!;
    const out = sub(next, curr);
    const outAngle = Math.atan2(out.y, out.x);

    // Clockwise sweep angle from backAngle to outAngle in (0, 2*PI]
    let cwSweep = (backAngle - outAngle) % (Math.PI * 2);
    if (cwSweep <= 1e-9) cwSweep += Math.PI * 2;

    if (cwSweep < bestCwSweep) {
      bestCwSweep = cwSweep;
      bestCandidate = nextId;
    }
  }

  return bestCandidate;
}

function mergeCollinearRingVertices(ring: readonly Vec2[]): Polygon {
  let current = [...ring];
  let changed = true;

  while (changed && current.length >= 3) {
    changed = false;
    const next: Vec2[] = [];
    const n = current.length;

    for (let i = 0; i < n; i++) {
      const prev = current[(i - 1 + n) % n]!;
      const curr = current[i]!;
      const after = current[(i + 1) % n]!;

      const v1 = sub(curr, prev);
      const v2 = sub(after, curr);
      const len1 = Math.hypot(v1.x, v1.y);
      const len2 = Math.hypot(v2.x, v2.y);

      if (len1 <= COLLINEAR_EPS || len2 <= COLLINEAR_EPS) {
        changed = true;
        continue;
      }

      const sinAngle = Math.abs(cross(v1, v2)) / (len1 * len2);
      const isForward = dot(v1, v2) > 0;

      if (sinAngle <= COLLINEAR_EPS && isForward) {
        changed = true;
        continue;
      }

      next.push(curr);
    }

    current = next;
  }

  return current;
}

/**
 * Converts a SilhouetteContour into an SVG path data string using even-odd fill rules.
 */
export function contourToSvgPath(contour: SilhouetteContour): string {
  const allRings = [...contour.outerRings, ...contour.holeRings];
  return allRings
    .map((ring) => {
      if (ring.length < 3) return '';
      const commands = ring.map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${v.x.toFixed(4)} ${v.y.toFixed(4)}`);
      return `${commands.join(' ')} Z`;
    })
    .filter(Boolean)
    .join(' ');
}
