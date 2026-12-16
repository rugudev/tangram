import SweepContext from 'poly2tri/src/sweepcontext.js';
import {
  cross,
  distance,
  distanceSq,
  dot,
  ensurePositiveWinding,
  length,
  signedArea,
  sub,
} from '../geometry/polygon';
import type { Polygon, SilhouetteContour, Vec2 } from '../geometry/types';

const EPS = 1e-6;
const VERTEX_MERGE_EPS = 1e-4;
const STRICT_INSIDE_EPS = 1e-5;

/**
 * Offsets a simple positive-wound (CCW in Y-up XY) polygon outward by `offsetMm`.
 * Positive `offsetMm` expands the polygon; negative values shrink it.
 * Sharp corners are cleanly beveled if the miter would exceed `miterLimit * |offsetMm|`.
 */
export function offsetSimplePolygon(
  rawPoly: Polygon,
  offsetMm: number,
  miterLimit = 4,
): Polygon {
  const poly = ensurePositiveWinding(rawPoly);
  if (Math.abs(offsetMm) <= 1e-7 || poly.length < 3) return poly;

  const n = poly.length;
  // Compute outward unit normal for each directed edge (a -> b):
  // In CCW winding (interior on algebraic left), outward normal is (dy, -dx) / len.
  const normals: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % n]!;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len <= EPS) {
      normals.push({ x: 0, y: 0 });
    } else {
      normals.push({ x: dy / len, y: -dx / len });
    }
  }

  const result: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const v = poly[i]!;
    const nPrev = normals[(i - 1 + n) % n]!;
    const nNext = normals[i]!;
    const denom = 1 + dot(nPrev, nNext);

    if (denom > 1e-5) {
      const miterX = (nPrev.x + nNext.x) / denom;
      const miterY = (nPrev.y + nNext.y) / denom;
      const miterFactor = Math.hypot(miterX, miterY);

      if (miterFactor <= miterLimit) {
        result.push({
          x: v.x + miterX * offsetMm,
          y: v.y + miterY * offsetMm,
        });
        continue;
      }
    }

    // Bevel fallback for extreme acute angles
    result.push({ x: v.x + nPrev.x * offsetMm, y: v.y + nPrev.y * offsetMm });
    result.push({ x: v.x + nNext.x * offsetMm, y: v.y + nNext.y * offsetMm });
  }

  return ensurePositiveWinding(result);
}

function distPointToSegment(pt: Vec2, a: Vec2, b: Vec2): number {
  const ab = sub(b, a);
  const lenSq = ab.x * ab.x + ab.y * ab.y;
  if (lenSq <= 1e-12) return distance(pt, a);
  const t = Math.max(0, Math.min(1, dot(sub(pt, a), ab) / lenSq));
  const proj = { x: a.x + ab.x * t, y: a.y + ab.y * t };
  return distance(pt, proj);
}

function pointStrictlyInsideSimplePolygon(
  point: Vec2,
  poly: Polygon,
  eps = STRICT_INSIDE_EPS,
): boolean {
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    if (distPointToSegment(point, poly[i]!, poly[(i + 1) % n]!) <= eps) {
      return false;
    }
  }

  // Non-zero winding number check (handles both simple polygons and slight pinch self-overlaps cleanly)
  let winding = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % n]!;
    if (a.y <= point.y) {
      if (b.y > point.y && cross(sub(b, a), sub(point, a)) > 0) {
        winding++;
      }
    } else if (b.y <= point.y && cross(sub(b, a), sub(point, a)) < 0) {
      winding--;
    }
  }
  return winding > 0;
}

interface RawSegment {
  readonly a: Vec2;
  readonly b: Vec2;
}

/**
 * Computes the exact 2D planar union of a set of (possibly overlapping or non-convex) simple polygons.
 * Returns clean, non-self-intersecting outer rings (CCW, signedArea > 0) and hole rings (CW, signedArea < 0).
 */
export function unionSimplePolygons(rawPolygons: readonly Polygon[]): SilhouetteContour {
  const polys = rawPolygons
    .filter((p) => p.length >= 3)
    .map((p) => ensurePositiveWinding(p));

  if (polys.length === 0) {
    return { outerRings: [], holeRings: [] };
  }

  // 1. Collect all directed edges from all input polygons.
  const allEdges: RawSegment[] = [];
  for (const poly of polys) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      if (distance(a, b) > EPS) {
        allEdges.push({ a, b });
      }
    }
  }

  // 2. Split every edge at all proper intersections and collinear endpoints of other edges.
  const atomicEdges: RawSegment[] = [];
  for (let i = 0; i < allEdges.length; i++) {
    const e1 = allEdges[i]!;
    const d1 = sub(e1.b, e1.a);
    const len1Sq = d1.x * d1.x + d1.y * d1.y;
    const len1 = Math.sqrt(len1Sq);
    const ts: number[] = [0, 1];

    for (let j = 0; j < allEdges.length; j++) {
      if (i === j) continue;
      const e2 = allEdges[j]!;
      const d2 = sub(e2.b, e2.a);
      const denom = cross(d1, d2);

      if (Math.abs(denom) > 1e-8) {
        const diff = sub(e2.a, e1.a);
        const t = cross(diff, d2) / denom;
        const u = cross(diff, d1) / denom;
        if (t > 1e-6 && t < 1 - 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) {
          ts.push(t);
        }
      } else {
        // Collinear overlap check: project endpoints of e2 onto e1
        for (const pt of [e2.a, e2.b]) {
          const ap = sub(pt, e1.a);
          const perp = Math.abs(cross(d1, ap)) / len1;
          if (perp <= VERTEX_MERGE_EPS) {
            const t = dot(ap, d1) / len1Sq;
            if (t > 1e-6 && t < 1 - 1e-6) {
              ts.push(t);
            }
          }
        }
      }
    }

    ts.sort((a, b) => a - b);
    const uniqueTs: number[] = [ts[0]!];
    for (let k = 1; k < ts.length; k++) {
      if (ts[k]! - uniqueTs[uniqueTs.length - 1]! > 1e-5) {
        uniqueTs.push(ts[k]!);
      }
    }

    for (let k = 0; k < uniqueTs.length - 1; k++) {
      const t0 = uniqueTs[k]!;
      const t1 = uniqueTs[k + 1]!;
      const a = { x: e1.a.x + d1.x * t0, y: e1.a.y + d1.y * t0 };
      const b = { x: e1.a.x + d1.x * t1, y: e1.a.y + d1.y * t1 };
      if (distance(a, b) > VERTEX_MERGE_EPS) {
        atomicEdges.push({ a, b });
      }
    }
  }

  // 3. Keep only sub-edges NOT strictly inside any input polygon, and canonicalize vertices.
  const vertices: Vec2[] = [];
  const mergeEpsSq = VERTEX_MERGE_EPS * VERTEX_MERGE_EPS;

  const getOrAddVertex = (pt: Vec2): number => {
    for (let i = 0; i < vertices.length; i++) {
      if (distanceSq(vertices[i]!, pt) <= mergeEpsSq) {
        return i;
      }
    }
    vertices.push(pt);
    return vertices.length - 1;
  };

  // Deduplicate identical boundary edges and cancel opposite shared seams.
  const edgeSet = new Set<string>();
  const edgeKey = (u: number, v: number) => `${u}->${v}`;

  for (const seg of atomicEdges) {
    const mid: Vec2 = { x: (seg.a.x + seg.b.x) / 2, y: (seg.a.y + seg.b.y) / 2 };
    const dx = seg.b.x - seg.a.x;
    const dy = seg.b.y - seg.a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen <= VERTEX_MERGE_EPS) continue;

    // Probe slightly on the outward (algebraic right) side of the directed edge.
    // A true union boundary edge has exterior (winding === 0) on its outward side;
    // any buried or self-overlapped edge has interior (winding > 0) on its outward side.
    const probeDist = 1e-3;
    const outwardProbe: Vec2 = {
      x: mid.x + (dy / segLen) * probeDist,
      y: mid.y - (dx / segLen) * probeDist,
    };

    let buriedInside = false;
    for (const poly of polys) {
      if (pointStrictlyInsideSimplePolygon(outwardProbe, poly, 1e-6)) {
        buriedInside = true;
        break;
      }
    }
    if (buriedInside) continue;

    const u = getOrAddVertex(seg.a);
    const v = getOrAddVertex(seg.b);
    if (u === v) continue;

    const revKey = edgeKey(v, u);
    if (edgeSet.has(revKey)) {
      edgeSet.delete(revKey);
    } else {
      edgeSet.add(edgeKey(u, v));
    }
  }

  // 4. Trace simple closed loops from surviving boundary edges.
  const adjacency = new Map<number, number[]>();
  const remaining: { from: number; to: number }[] = [];

  for (const key of edgeSet) {
    const [fromStr, toStr] = key.split('->');
    const from = Number(fromStr);
    const to = Number(toStr);
    remaining.push({ from, to });
    const list = adjacency.get(from);
    if (list) list.push(to);
    else adjacency.set(from, [to]);
  }

  const used = new Set<string>();
  const outerRings: Polygon[] = [];
  const holeRings: Polygon[] = [];

  for (const start of remaining) {
    const startKey = edgeKey(start.from, start.to);
    if (used.has(startKey)) continue;

    const ringIds: number[] = [start.from];
    used.add(startKey);
    let prev = start.from;
    let curr = start.to;
    let guard = 0;

    while (curr !== start.from && guard <= remaining.length + 2) {
      ringIds.push(curr);
      const candidates = (adjacency.get(curr) ?? []).filter((n) => !used.has(edgeKey(curr, n)));
      if (candidates.length === 0) break;

      const next =
        candidates.length === 1
          ? candidates[0]!
          : pickTightestInteriorTurn(vertices, prev, curr, candidates);

      used.add(edgeKey(curr, next));
      prev = curr;
      curr = next;
      guard++;
    }

    if (curr === start.from && ringIds.length >= 3) {
      const simplified = simplifyCollinearRing(ringIds.map((id) => vertices[id]!));
      if (simplified.length >= 3) {
        const area = signedArea(simplified);
        if (area > 1e-4) {
          outerRings.push(simplified);
        } else if (area < -1e-4) {
          holeRings.push(simplified);
        }
      }
    }
  }

  return { outerRings, holeRings };
}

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

  let best = candidates[0]!;
  let bestCwSweep = Infinity;

  for (const nextId of candidates) {
    const out = sub(vertices[nextId]!, curr);
    const outAngle = Math.atan2(out.y, out.x);
    let cwSweep = (backAngle - outAngle) % (Math.PI * 2);
    if (cwSweep <= 1e-9) cwSweep += Math.PI * 2;
    if (cwSweep < bestCwSweep) {
      bestCwSweep = cwSweep;
      best = nextId;
    }
  }

  return best;
}

function simplifyCollinearRing(ring: readonly Vec2[]): Polygon {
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
      const len1 = length(v1);
      const len2 = length(v2);

      if (len1 <= VERTEX_MERGE_EPS || len2 <= VERTEX_MERGE_EPS) {
        changed = true;
        continue;
      }

      const sinAngle = Math.abs(cross(v1, v2)) / (len1 * len2);
      if (sinAngle <= 1e-4 && dot(v1, v2) > 0) {
        changed = true;
        continue;
      }
      next.push(curr);
    }

    current = next;
  }

  return current;
}

export interface Triangulation2D {
  readonly vertices: readonly Vec2[];
  /** Flat list of index triples [a0, b0, c0, a1, b1, c1, ...], all CCW (positive signed area). */
  readonly triangles: readonly [number, number, number][];
}

/**
 * Triangulates a simple CCW outer polygon with zero or more CW hole polygons
 * via hole bridging and ear clipping, or constrained triangulation for perforated caps.
 * Preserves exact input vertex coordinates so extruded caps share bit-identical edges with side walls.
 */
export function triangulatePolygonWithHoles(
  rawOuter: Polygon,
  rawHoles: readonly Polygon[] = [],
  constrained = false,
): Triangulation2D {
  const outer = ensurePositiveWinding(rawOuter);
  const holes = rawHoles
    .filter((h) => h.length >= 3)
    .map((h) => (signedArea(h) > 0 ? [...h].reverse() : [...h]));

  // Shared vertex table so every emitted triangle references exact input points.
  const vertices: Vec2[] = [...outer];
  if (constrained) {
    // Grid cells require every boundary edge to survive triangulation.
    // SweepContext mutates its input, so index copies and emit original points.
    // Integer coordinates avoid numerical drift along collinear rows.
    const indexed = (ring: Polygon, offset: number) =>
      ring.map(({ x, y }, i) => ({
        x: Math.round(x * 100000),
        y: Math.round(y * 100000),
        index: offset + i,
      }));
    const sweep = new SweepContext(indexed(outer, 0));
    for (const hole of holes) {
      sweep.addHole(indexed(hole, vertices.length));
      vertices.push(...hole);
    }
    const triangles = sweep.triangulate().getTriangles().map((triangle) =>
      triangle.getPoints().map((point) => (point as Vec2 & { index: number }).index) as [number, number, number],
    );
    return { vertices, triangles };
  }
  let mergedRing: number[] = outer.map((_, idx) => idx);

  // Process holes from rightmost max-X to leftmost so horizontal +X bridge rays never cross another hole.
  const indexedHoles = holes
    .map((hole) => {
      const startOffset = vertices.length;
      for (const v of hole) vertices.push(v);
      const indices = hole.map((_, i) => startOffset + i);

      let maxIdx = 0;
      for (let i = 1; i < hole.length; i++) {
        const curr = hole[i]!;
        const best = hole[maxIdx]!;
        if (curr.x > best.x + EPS || (Math.abs(curr.x - best.x) <= EPS && curr.y < best.y)) {
          maxIdx = i;
        }
      }
      return {
        indices,
        rightmostLocalIdx: maxIdx,
        maxX: hole[maxIdx]!.x,
      };
    })
    .sort((a, b) => b.maxX - a.maxX);

  for (const hole of indexedHoles) {
    const mGlobalIdx = hole.indices[hole.rightmostLocalIdx]!;
    const bridgeRingPos = findBridgeVertexPosition(vertices, mergedRing, mGlobalIdx);

    // Reorder hole indices starting at mGlobalIdx
    const orderedHole: number[] = [];
    for (let i = 0; i < hole.indices.length; i++) {
      orderedHole.push(hole.indices[(hole.rightmostLocalIdx + i) % hole.indices.length]!);
    }

    const pGlobalIdx = mergedRing[bridgeRingPos]!;
    mergedRing = [
      ...mergedRing.slice(0, bridgeRingPos + 1),
      ...orderedHole,
      mGlobalIdx,
      pGlobalIdx,
      ...mergedRing.slice(bridgeRingPos + 1),
    ];
  }

  const triangles = earClip(vertices, mergedRing);
  return { vertices, triangles };
}

function findBridgeVertexPosition(
  vertices: readonly Vec2[],
  outerRing: readonly number[],
  mIdx: number,
): number {
  const m = vertices[mIdx]!;
  const n = outerRing.length;

  let bestEdgePos = -1;
  let bestHitX = Infinity;

  for (let i = 0; i < n; i++) {
    const a = vertices[outerRing[i]!]!;
    const b = vertices[outerRing[(i + 1) % n]!]!;

    // Ray y = m.y, x >= m.x intersecting segment [a, b]
    const minY = Math.min(a.y, b.y);
    const maxY = Math.max(a.y, b.y);
    if (m.y < minY - EPS || m.y > maxY + EPS) continue;

    // Skip horizontal edges unless m.y matches and the edge is to the right
    if (Math.abs(a.y - b.y) <= EPS) {
      const rightX = Math.min(a.x, b.x);
      if (rightX >= m.x - EPS && rightX < bestHitX) {
        bestHitX = rightX;
        bestEdgePos = a.x <= b.x ? i : (i + 1) % n;
      }
      continue;
    }

    // Half-open upper check avoids double counting shared vertices, while exact hits are caught
    if (m.y === maxY && a.y !== b.y) {
      // Allow top endpoint only if strictly to the right
      const topPos = a.y > b.y ? i : (i + 1) % n;
      const topV = vertices[outerRing[topPos]!]!;
      if (topV.x >= m.x - EPS && topV.x < bestHitX) {
        bestHitX = topV.x;
        bestEdgePos = i;
      }
      continue;
    }

    const t = (m.y - a.y) / (b.y - a.y);
    if (t < -EPS || t > 1 + EPS) continue;
    const hitX = a.x + t * (b.x - a.x);

    if (hitX >= m.x - EPS && hitX < bestHitX) {
      bestHitX = hitX;
      bestEdgePos = i;
    }
  }

  if (bestEdgePos === -1) {
    // Fallback: closest vertex to the right (or globally closest)
    let fallbackPos = 0;
    let fallbackDist = Infinity;
    for (let i = 0; i < n; i++) {
      const d = distanceSq(m, vertices[outerRing[i]!]!);
      if (d < fallbackDist) {
        fallbackDist = d;
        fallbackPos = i;
      }
    }
    return fallbackPos;
  }

  const iStart = bestEdgePos;
  const iEnd = (bestEdgePos + 1) % n;
  const vStart = vertices[outerRing[iStart]!]!;
  const vEnd = vertices[outerRing[iEnd]!]!;
  const hitPt: Vec2 = { x: bestHitX, y: m.y };

  // If ray hit a vertex directly, that vertex is immediately visible
  if (distance(hitPt, vStart) <= 1e-5) return iStart;
  if (distance(hitPt, vEnd) <= 1e-5) return iEnd;

  // Candidate visible vertex P is the endpoint of the intersected edge with larger X
  const pPos = vStart.x >= vEnd.x ? iStart : iEnd;
  const p = vertices[outerRing[pPos]!]!;

  // Check if any reflex vertex of outerRing lies strictly inside triangle (m, hitPt, p)
  let bestReflexPos = -1;
  let bestAngle = Infinity;
  let bestDistSq = Infinity;

  for (let i = 0; i < n; i++) {
    if (i === pPos) continue;
    const vIdx = outerRing[i]!;
    if (vIdx === mIdx) continue;

    const prev = vertices[outerRing[(i - 1 + n) % n]!]!;
    const curr = vertices[vIdx]!;
    const next = vertices[outerRing[(i + 1) % n]!]!;

    // Only reflex vertices (turn right in CCW polygon) can block visibility
    if (cross(sub(curr, prev), sub(next, curr)) >= -EPS) continue;
    if (!pointInTriangleInclusive(curr, m, hitPt, p)) continue;

    const dx = curr.x - m.x;
    const dy = Math.abs(curr.y - m.y);
    const angle = Math.atan2(dy, Math.max(dx, 1e-9));
    const dSq = distanceSq(m, curr);

    if (angle < bestAngle - 1e-7 || (Math.abs(angle - bestAngle) <= 1e-7 && dSq < bestDistSq)) {
      bestAngle = angle;
      bestDistSq = dSq;
      bestReflexPos = i;
    }
  }

  return bestReflexPos !== -1 ? bestReflexPos : pPos;
}

function pointInTriangleInclusive(pt: Vec2, a: Vec2, b: Vec2, c: Vec2): boolean {
  const area = cross(sub(b, a), sub(c, a));
  if (Math.abs(area) <= 1e-10) return false;
  const sign = area > 0 ? 1 : -1;
  const c1 = cross(sub(b, a), sub(pt, a)) * sign;
  const c2 = cross(sub(c, b), sub(pt, b)) * sign;
  const c3 = cross(sub(a, c), sub(pt, c)) * sign;
  return c1 >= -1e-7 && c2 >= -1e-7 && c3 >= -1e-7;
}

function earClip(vertices: readonly Vec2[], initialRing: readonly number[]): [number, number, number][] {
  const ring = [...initialRing];
  const triangles: [number, number, number][] = [];

  // Remove immediate duplicate consecutive indices
  for (let i = ring.length - 1; i >= 0; i--) {
    if (ring.length > 3 && ring[i] === ring[(i + 1) % ring.length]) {
      ring.splice(i, 1);
    }
  }

  let guard = 0;
  const maxIterations = ring.length * ring.length + 100;

  while (ring.length > 3 && guard < maxIterations) {
    guard++;
    let earFound = false;
    const n = ring.length;

    for (let i = 0; i < n; i++) {
      const prevIdx = ring[(i - 1 + n) % n]!;
      const currIdx = ring[i]!;
      const nextIdx = ring[(i + 1) % n]!;

      const a = vertices[prevIdx]!;
      const b = vertices[currIdx]!;
      const c = vertices[nextIdx]!;

      const area2 = cross(sub(b, a), sub(c, a));
      if (area2 <= 1e-8) continue;

      let containsOther = false;
      for (let j = 0; j < n; j++) {
        const testIdx = ring[j]!;
        if (testIdx === prevIdx || testIdx === currIdx || testIdx === nextIdx) continue;
        const pt = vertices[testIdx]!;
        if (
          distanceSq(pt, a) <= 1e-10 ||
          distanceSq(pt, b) <= 1e-10 ||
          distanceSq(pt, c) <= 1e-10
        ) {
          continue;
        }
        if (pointInTriangleInclusive(pt, a, b, c)) {
          containsOther = true;
          break;
        }
      }

      if (!containsOther) {
        triangles.push([prevIdx, currIdx, nextIdx]);
        ring.splice(i, 1);
        earFound = true;
        break;
      }
    }

    if (!earFound) {
      // Remove any zero-area collinear or foldback vertex (e.g. collapsed bridge edge)
      let removedDegenerate = false;
      for (let i = 0; i < ring.length; i++) {
        const prevIdx = ring[(i - 1 + ring.length) % ring.length]!;
        const currIdx = ring[i]!;
        const nextIdx = ring[(i + 1) % ring.length]!;
        const a = vertices[prevIdx]!;
        const b = vertices[currIdx]!;
        const c = vertices[nextIdx]!;
        if (Math.abs(cross(sub(b, a), sub(c, a))) <= 1e-7) {
          ring.splice(i, 1);
          removedDegenerate = true;
          break;
        }
      }
      if (!removedDegenerate) break;
    }
  }

  if (ring.length === 3) {
    const a = vertices[ring[0]!]!;
    const b = vertices[ring[1]!]!;
    const c = vertices[ring[2]!]!;
    if (cross(sub(b, a), sub(c, a)) > 1e-8) {
      triangles.push([ring[0]!, ring[1]!, ring[2]!]);
    }
  }

  return triangles;
}
