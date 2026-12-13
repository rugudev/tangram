import type { BoundingBox, Polygon, Transform2D, Vec2 } from './types';

export const GEOMETRY_EPSILON = 1e-7;

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(v: Vec2, factor: number): Vec2 {
  return { x: v.x * factor, y: v.y * factor };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function cross(a: Vec2, b: Vec2): number {
  return a.x * b.y - a.y * b.x;
}

export function lengthSq(v: Vec2): number {
  return v.x * v.x + v.y * v.y;
}

export function length(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function distanceSq(a: Vec2, b: Vec2): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return dx * dx + dy * dy;
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function vecEquals(a: Vec2, b: Vec2, eps = GEOMETRY_EPSILON): boolean {
  return Math.abs(a.x - b.x) <= eps && Math.abs(a.y - b.y) <= eps;
}

export function normalizeAngleDeg(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod === 0 ? 0 : mod;
}

/**
 * Computes signed area via the shoelace formula.
 * Positive values indicate standard algebraic counter-clockwise winding
 * (which renders visually clockwise in SVG's Y-down coordinate system).
 */
export function signedArea(polygon: Polygon): number {
  const n = polygon.length;
  if (n < 3) return 0;

  let sum = 0;
  for (let i = 0; i < n; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % n]!;
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

export function polygonArea(polygon: Polygon): number {
  return Math.abs(signedArea(polygon));
}

export function ensurePositiveWinding(polygon: Polygon): Polygon {
  if (signedArea(polygon) < 0) {
    return [...polygon].reverse();
  }
  return polygon;
}

export function polygonCentroid(polygon: Polygon): Vec2 {
  const n = polygon.length;
  if (n === 0) return { x: 0, y: 0 };

  const area2 = signedArea(polygon) * 2;
  if (Math.abs(area2) <= GEOMETRY_EPSILON) {
    let sx = 0;
    let sy = 0;
    for (const v of polygon) {
      sx += v.x;
      sy += v.y;
    }
    return { x: sx / n, y: sy / n };
  }

  let cx = 0;
  let cy = 0;
  for (let i = 0; i < n; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % n]!;
    const factor = a.x * b.y - b.x * a.y;
    cx += (a.x + b.x) * factor;
    cy += (a.y + b.y) * factor;
  }
  const denom = 3 * area2;
  return { x: cx / denom, y: cy / denom };
}

export function polygonBounds(polygon: Polygon): BoundingBox {
  if (polygon.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const v of polygon) {
    if (v.x < minX) minX = v.x;
    if (v.y < minY) minY = v.y;
    if (v.x > maxX) maxX = v.x;
    if (v.y > maxY) maxY = v.y;
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function combinedBounds(polygons: readonly Polygon[]): BoundingBox {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const poly of polygons) {
    for (const v of poly) {
      if (v.x < minX) minX = v.x;
      if (v.y < minY) minY = v.y;
      if (v.x > maxX) maxX = v.x;
      if (v.y > maxY) maxY = v.y;
    }
  }

  if (!Number.isFinite(minX)) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }

  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

export function boundsOverlap(a: BoundingBox, b: BoundingBox, eps = GEOMETRY_EPSILON): boolean {
  return (
    a.maxX >= b.minX - eps &&
    b.maxX >= a.minX - eps &&
    a.maxY >= b.minY - eps &&
    b.maxY >= a.minY - eps
  );
}

export function isConvex(polygon: Polygon, eps = GEOMETRY_EPSILON): boolean {
  const n = polygon.length;
  if (n < 3) return false;

  let sign = 0;
  for (let i = 0; i < n; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % n]!;
    const c = polygon[(i + 2) % n]!;
    const cp = cross(sub(b, a), sub(c, b));
    if (Math.abs(cp) > eps) {
      const currentSign = cp > 0 ? 1 : -1;
      if (sign === 0) {
        sign = currentSign;
      } else if (sign !== currentSign) {
        return false;
      }
    }
  }
  return sign !== 0;
}

/**
 * Applies a 2D rigid transform (optional horizontal flip, then rotation, then translation)
 * to a local vertex.
 */
export function transformPoint(point: Vec2, transform: Transform2D): Vec2 {
  const px = transform.flipped ? -point.x : point.x;
  const py = point.y;
  const rad = (transform.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return {
    x: px * cos - py * sin + transform.x,
    y: px * sin + py * cos + transform.y,
  };
}

/**
 * Transforms a local polygon into world coordinates and normalizes winding
 * so flipped polygons remain positive-wound for geometric algorithms.
 */
export function transformPolygon(localPolygon: Polygon, transform: Transform2D): Polygon {
  const transformed = localPolygon.map((v) => transformPoint(v, transform));
  return ensurePositiveWinding(transformed);
}

/**
 * Exact intersection of two convex polygons using Sutherland-Hodgman half-plane clipping.
 * Both polygons may have either winding; they are normalized internally.
 */
export function intersectConvexPolygons(subjectRaw: Polygon, clipRaw: Polygon): Polygon {
  if (subjectRaw.length < 3 || clipRaw.length < 3) return [];

  const subjectBounds = polygonBounds(subjectRaw);
  const clipBounds = polygonBounds(clipRaw);
  if (!boundsOverlap(subjectBounds, clipBounds)) return [];

  let output: Vec2[] = [...ensurePositiveWinding(subjectRaw)];
  const clip = ensurePositiveWinding(clipRaw);

  for (let i = 0; i < clip.length; i++) {
    const clipStart = clip[i]!;
    const clipEnd = clip[(i + 1) % clip.length]!;
    const clipEdge = sub(clipEnd, clipStart);

    const input = output;
    output = [];
    if (input.length === 0) break;

    let prev = input[input.length - 1]!;
    let prevDist = cross(clipEdge, sub(prev, clipStart));
    let prevInside = prevDist >= -GEOMETRY_EPSILON;

    for (let j = 0; j < input.length; j++) {
      const curr = input[j]!;
      const currDist = cross(clipEdge, sub(curr, clipStart));
      const currInside = currDist >= -GEOMETRY_EPSILON;

      if (currInside) {
        if (!prevInside) {
          const intersection = segmentLineIntersection(prev, curr, prevDist, currDist);
          if (intersection) output.push(intersection);
        }
        output.push(curr);
      } else if (prevInside) {
        const intersection = segmentLineIntersection(prev, curr, prevDist, currDist);
        if (intersection) output.push(intersection);
      }

      prev = curr;
      prevDist = currDist;
      prevInside = currInside;
    }
  }

  return deduplicateAdjacentVertices(output);
}

function segmentLineIntersection(
  a: Vec2,
  b: Vec2,
  distA: number,
  distB: number,
): Vec2 | null {
  const denom = distA - distB;
  if (Math.abs(denom) <= GEOMETRY_EPSILON) return null;
  const t = distA / denom;
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function deduplicateAdjacentVertices(vertices: Vec2[]): Vec2[] {
  const cleaned: Vec2[] = [];
  for (const v of vertices) {
    const prev = cleaned[cleaned.length - 1];
    if (!prev || !vecEquals(prev, v, GEOMETRY_EPSILON)) {
      cleaned.push(v);
    }
  }
  while (cleaned.length > 1 && vecEquals(cleaned[0]!, cleaned[cleaned.length - 1]!, GEOMETRY_EPSILON)) {
    cleaned.pop();
  }
  return cleaned.length >= 3 ? cleaned : [];
}

export function convexIntersectionArea(polyA: Polygon, polyB: Polygon): number {
  const intersection = intersectConvexPolygons(polyA, polyB);
  return polygonArea(intersection);
}
