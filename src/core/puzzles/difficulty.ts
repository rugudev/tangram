import { cross, distance, dot, sub } from '../geometry/polygon';
import type { Polygon, SilhouetteContour, Vec2 } from '../geometry/types';
import type { PiecePlacement } from '../tangram/pieces';
import type { Difficulty, DifficultyRating } from './types';

export const DIFFICULTY_RATINGS: readonly DifficultyRating[] = [
  1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5,
];

/**
 * Formats a 1.0–5.0 half-step difficulty rating with a consistent single decimal (e.g. "3.0", "3.5").
 */
export function formatDifficultyRating(rating: DifficultyRating): string {
  return rating.toFixed(1);
}

/**
 * Maps a 1.0–5.0 difficulty rating cleanly to the three broad catalog tiers:
 * - 1.0 – 2.0: Beginner
 * - 2.5 – 3.5: Intermediate
 * - 4.0 – 5.0: Advanced
 */
export function ratingToDifficultyTier(rating: DifficultyRating): Difficulty {
  if (rating <= 2) return 'beginner';
  if (rating <= 3.5) return 'intermediate';
  return 'advanced';
}

/**
 * Quantizes any raw numeric score to the nearest 0.5 increment clamped to [1.0, 5.0].
 */
export function quantizeDifficultyRating(raw: number): DifficultyRating {
  const clamped = Math.max(1, Math.min(5, raw));
  const stepped = Math.round(clamped * 2) / 2;
  return stepped as DifficultyRating;
}

interface Segment {
  readonly a: Vec2;
  readonly b: Vec2;
}

function collectContourSegments(contour: SilhouetteContour): Segment[] {
  const segs: Segment[] = [];
  for (const ring of [...contour.outerRings, ...contour.holeRings]) {
    for (let i = 0; i < ring.length; i++) {
      segs.push({ a: ring[i]!, b: ring[(i + 1) % ring.length]! });
    }
  }
  return segs;
}

/**
 * Computes the length of segment [p1, p2] that overlaps collinearly with a list of contour segments.
 */
function sharedEdgeLengthWithContour(p1: Vec2, p2: Vec2, contourSegs: readonly Segment[]): number {
  const d = sub(p2, p1);
  const len = Math.hypot(d.x, d.y);
  if (len <= 1e-6) return 0;
  const ux = d.x / len;
  const uy = d.y / len;

  const intervals: [number, number][] = [];

  for (const seg of contourSegs) {
    const sd = sub(seg.b, seg.a);
    const sLen = Math.hypot(sd.x, sd.y);
    if (sLen <= 1e-6) continue;

    // Must be collinear
    const crossDir = Math.abs(ux * (sd.y / sLen) - uy * (sd.x / sLen));
    if (crossDir > 1e-3) continue;

    const toA = sub(seg.a, p1);
    const perpDist = Math.abs(ux * toA.y - uy * toA.x);
    if (perpDist > 1e-3) continue;

    const tA = toA.x * ux + toA.y * uy;
    const toB = sub(seg.b, p1);
    const tB = toB.x * ux + toB.y * uy;

    const lo = Math.max(0, Math.min(tA, tB));
    const hi = Math.min(len, Math.max(tA, tB));
    if (hi - lo > 1e-5) {
      intervals.push([lo, hi]);
    }
  }

  if (intervals.length === 0) return 0;
  intervals.sort((a, b) => a[0] - b[0]);

  let total = 0;
  let [curLo, curHi] = intervals[0]!;
  for (let i = 1; i < intervals.length; i++) {
    const [lo, hi] = intervals[i]!;
    if (lo <= curHi + 1e-5) {
      curHi = Math.max(curHi, hi);
    } else {
      total += curHi - curLo;
      curLo = lo;
      curHi = hi;
    }
  }
  total += curHi - curLo;
  return total;
}

function countReflexVertices(ring: Polygon): number {
  let reflex = 0;
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const prev = ring[(i - 1 + n) % n]!;
    const curr = ring[i]!;
    const next = ring[(i + 1) % n]!;
    const turn = cross(sub(curr, prev), sub(next, curr));
    if (turn < -1e-4) reflex++;
  }
  return reflex;
}

function pointStrictlyOnSegment(pt: Vec2, a: Vec2, b: Vec2): boolean {
  const ab = sub(b, a);
  const lenSq = ab.x * ab.x + ab.y * ab.y;
  if (lenSq <= 1e-8) return false;
  const ap = sub(pt, a);
  const t = dot(ap, ab) / lenSq;
  if (t <= 0.05 || t >= 0.95) return false;
  const proj = { x: a.x + ab.x * t, y: a.y + ab.y * t };
  return distance(pt, proj) <= 1e-3;
}

function countTJunctions(polys: readonly Polygon[]): number {
  let count = 0;
  for (let i = 0; i < polys.length; i++) {
    for (const v of polys[i]!) {
      for (let j = 0; j < polys.length; j++) {
        if (i === j) continue;
        const other = polys[j]!;
        for (let k = 0; k < other.length; k++) {
          if (pointStrictlyOnSegment(v, other[k]!, other[(k + 1) % other.length]!)) {
            count++;
          }
        }
      }
    }
  }
  return count;
}

function hasSelfPinch(contour: SilhouetteContour): boolean {
  for (const ring of contour.outerRings) {
    for (let i = 0; i < ring.length; i++) {
      for (let j = i + 2; j < ring.length; j++) {
        if (i === 0 && j === ring.length - 1) continue;
        if (distance(ring[i]!, ring[j]!) <= 1e-3) {
          return true;
        }
      }
    }
  }
  return false;
}

export interface DifficultyAnalysisInput {
  readonly referencePolygons: readonly Polygon[];
  readonly validSolutions: readonly (readonly PiecePlacement[])[];
  readonly silhouetteContour: SilhouetteContour;
  readonly rotationStepDeg: 15 | 45;
  /** Author tier hint used only as a gentle tie-breaking prior (±0.35). */
  readonly authoredTier?: Difficulty;
}

/**
 * Computes an objective, repeatable 1.0–5.0 (in 0.5 increments) difficulty rating
 * from a puzzle's compiled geometry:
 * - Hidden/buried pieces vs. exposed "giveaway" boundary pieces
 * - Number of valid solutions (symmetries & alternative tilings)
 * - Mandatory chiral Parallelogram flip
 * - Smooth convex clue scarcity vs. T-junction offset seams
 * - Hollow interior windows / self-pinched voids
 * - Non-45° (15°/30°) rotation requirement
 */
export function computePuzzleDifficultyRating(input: DifficultyAnalysisInput): DifficultyRating {
  const {
    referencePolygons,
    validSolutions,
    silhouetteContour,
    rotationStepDeg,
    authoredTier,
  } = input;

  const contourSegs = collectContourSegments(silhouetteContour);

  let buriedPieces = 0;
  let giveawayPieces = 0;
  let totalExposure = 0;

  for (const poly of referencePolygons) {
    let perim = 0;
    let exposed = 0;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!;
      const b = poly[(i + 1) % poly.length]!;
      perim += distance(a, b);
      exposed += sharedEdgeLengthWithContour(a, b, contourSegs);
    }
    const ratio = perim > 1e-6 ? exposed / perim : 0;
    totalExposure += ratio;
    if (ratio < 0.28) buriedPieces++;
    if (ratio >= 0.52) giveawayPieces++;
  }

  const avgExposure = referencePolygons.length > 0 ? totalExposure / referencePolygons.length : 0.4;

  // Symmetry / flexibility bonus (more distinct solutions = more forgiving)
  const solCount = validSolutions.length;
  let symmetryAdj = 0;
  if (solCount >= 8) symmetryAdj = -1.25;
  else if (solCount >= 4) symmetryAdj = -0.65;
  else if (solCount >= 2) symmetryAdj = -0.35;
  else symmetryAdj = 0.25;

  // Mandatory chiral flip: true if EVERY valid solution requires the Parallelogram flipped
  const requiresFlip =
    validSolutions.length > 0 &&
    validSolutions.every((sol) => {
      const para = sol.find((p) => p.pieceId === 'parallelogram');
      return Boolean(para?.flipped);
    });
  const flipAdj = requiresFlip ? 0.55 : 0;

  // Silhouette concavity & offset T-junction seams
  const reflexCount = silhouetteContour.outerRings.reduce(
    (sum, ring) => sum + countReflexVertices(ring),
    0,
  );
  const tJunctions = countTJunctions(referencePolygons);

  // Smooth convex polygons with low symmetry hide internal seams; high T-junctions add offset trickiness
  const convexScarcityAdj = reflexCount === 0 && solCount <= 2 ? 0.45 : 0;
  const seamAdj = Math.min(0.8, tJunctions * 0.1);
  const exposureAdj = buriedPieces * 0.36 - giveawayPieces * 0.18 + (0.43 - avgExposure) * 1.6;

  // Hollow interior / courtyard window (either explicit hole ring or self-pinched void)
  const hasHollow = silhouetteContour.holeRings.length > 0 || hasSelfPinch(silhouetteContour);
  const hollowAdj = hasHollow ? 1.0 : 0;

  // Fine 15°/30° rotation requirement
  const angleAdj = rotationStepDeg === 15 ? 1.15 : 0;

  // Gentle authored tier prior keeps human visual-complexity intuition aligned
  const tierPrior =
    authoredTier === 'beginner' ? -0.65 : authoredTier === 'advanced' ? 0.65 : 0;

  const rawScore =
    2.6 +
    symmetryAdj +
    flipAdj +
    convexScarcityAdj +
    seamAdj +
    exposureAdj +
    hollowAdj +
    angleAdj +
    tierPrior;

  return quantizeDifficultyRating(rawScore);
}
