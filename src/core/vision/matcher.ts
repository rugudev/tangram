import {
  cross,
  polygonArea,
  polygonCentroid,
  sub,
} from '../geometry/polygon';
import type { Polygon, Vec2 } from '../geometry/types';
import type { CompiledPuzzle } from '../puzzles/types';
import { TANGRAM_TOTAL_AREA } from '../tangram/pieces';
import { rectifyAndResizeImage } from './homography';
import { segmentTangramSilhouette } from './segmentation';
import {
  FULL_FRAME_QUAD,
  type PhotoGuidanceCode,
  type PhotoVerificationOptions,
  type PhotoVerificationResult,
  type RgbaImage,
} from './types';

const RASTER_GRID_SIZE = 96;
const DEFAULT_PASS_IOU = 0.82;
const CLOSE_IOU = 0.68;

/**
 * Computes the exact area-weighted centroid of a puzzle's silhouette across its 7 reference polygons.
 */
function computePuzzleSilhouetteCentroid(puzzle: CompiledPuzzle): Vec2 {
  let sx = 0;
  let sy = 0;
  let totalArea = 0;

  for (const poly of puzzle.referencePolygons) {
    const area = polygonArea(poly);
    const c = polygonCentroid(poly);
    sx += c.x * area;
    sy += c.y * area;
    totalArea += area;
  }

  return totalArea > 1e-9 ? { x: sx / totalArea, y: sy / totalArea } : { x: 0, y: 0 };
}

function pointInConvexPositive(pt: Vec2, poly: Polygon): boolean {
  const n = poly.length;
  for (let i = 0; i < n; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % n]!;
    if (cross(sub(b, a), sub(pt, a)) < -1e-6) return false;
  }
  return true;
}

/**
 * Rasterizes the target puzzle centered at its exact silhouette centroid into a binary N x N grid
 * spanning canonical coordinates [-extent, +extent] x [-extent, +extent].
 */
function rasterizeTargetPuzzle(
  puzzle: CompiledPuzzle,
  centroid: Vec2,
  extent: number,
  gridSize: number,
): { grid: Uint8Array; pixelCount: number } {
  const grid = new Uint8Array(gridSize * gridSize);
  const centeredPolys = puzzle.referencePolygons.map((poly) =>
    poly.map((v) => ({ x: v.x - centroid.x, y: v.y - centroid.y })),
  );

  let pixelCount = 0;
  const step = (extent * 2) / gridSize;

  for (let gy = 0; gy < gridSize; gy++) {
    const wy = -extent + (gy + 0.5) * step;
    for (let gx = 0; gx < gridSize; gx++) {
      const wx = -extent + (gx + 0.5) * step;
      const pt: Vec2 = { x: wx, y: wy };
      for (const poly of centeredPolys) {
        if (pointInConvexPositive(pt, poly)) {
          grid[gy * gridSize + gx] = 1;
          pixelCount++;
          break;
        }
      }
    }
  }

  return { grid, pixelCount };
}

interface AlignmentScore {
  readonly iou: number;
  readonly precision: number;
  readonly recall: number;
  readonly angleDeg: number;
  readonly mirrored: boolean;
  readonly dx: number;
  readonly dy: number;
  readonly scaleAdjust: number;
}

/**
 * Evaluates a candidate alignment mapping detected silhouette points (normalized around centroid
 * in canonical units) onto the target N x N raster grid.
 */
function countAlignedSamples(
  pointsX: Float32Array,
  pointsY: Float32Array,
  stride: number,
  targetGrid: Uint8Array,
  extent: number,
  angleDeg: number,
  mirrored: boolean,
): number {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const invStep = RASTER_GRID_SIZE / (extent * 2);

  // Every angle uses the same equal-area samples. Deduplicating raster cells
  // biases the ranking against angles where samples land in the same cell.
  let hits = 0;
  for (let i = 0; i < pointsX.length; i += stride) {
    const px = mirrored ? -pointsX[i]! : pointsX[i]!;
    const py = pointsY[i]!;
    const gx = Math.floor((px * cos - py * sin + extent) * invStep);
    const gy = Math.floor((px * sin + py * cos + extent) * invStep);
    if (gx >= 0 && gx < RASTER_GRID_SIZE && gy >= 0 && gy < RASTER_GRID_SIZE) {
      hits += targetGrid[gy * RASTER_GRID_SIZE + gx]!;
    }
  }
  return hits;
}

/**
 * Verifies whether a photograph contains a valid physical assembly of `puzzle`.
 * Works across arbitrary piece colors, camera positions, rotations, scales, and alternative tilings.
 */
export function verifyPuzzlePhoto(
  rawImage: RgbaImage,
  puzzle: CompiledPuzzle,
  options: PhotoVerificationOptions = {},
): PhotoVerificationResult {
  const prepared = preparePhoto(rawImage, options);
  return prepared.status === 'no-shape' ? prepared : matchPreparedPhoto(prepared, puzzle);
}

export interface ScanCandidate {
  readonly id: string;
  readonly iou: number;
}

export interface ScanResult {
  readonly candidates: ScanCandidate[];
  readonly autoSave: boolean;
}

/** Rank by silhouette overlap. A passing verification alone cannot disambiguate similar puzzles. */
export function scanPuzzlePhoto(image: RgbaImage, catalog: readonly CompiledPuzzle[]): ScanResult {
  const prepared = preparePhoto(image, {});
  if (prepared.status === 'no-shape') return { candidates: [], autoSave: false };

  const ranked = catalog.map((puzzle) => ({
    id: puzzle.id,
    iou: matchPreparedPhoto(prepared, puzzle).iou,
  })).sort((a, b) => b.iou - a.iou);

  const best = ranked[0]?.iou ?? 0;
  const lead = best - (ranked[1]?.iou ?? 0);
  return {
    // Always offer the closest matches: a tray rim or shadow can push a correct match below the pass mark.
    candidates: ranked.slice(0, 3),
    autoSave: best >= 0.90 && lead >= 0.06,
  };
}

function preparePhoto(rawImage: RgbaImage, options: PhotoVerificationOptions) {
  const quad = options.quad ?? FULL_FRAME_QUAD;
  const sensitivity = options.sensitivity ?? 0;
  const allowMirror = options.allowMirror ?? true;
  const passThreshold = options.passThresholdIoU ?? DEFAULT_PASS_IOU;
  const maxDim = options.workingMaxDimension ?? 180;

  const workingImage = rectifyAndResizeImage(rawImage, quad, maxDim);
  const seg = segmentTangramSilhouette(workingImage, sensitivity);
  const { width: w, height: h, mask, foregroundPixels, thresholdUsed } = seg;

  // Reject empty or degenerate masks (e.g., blank table or completely flooded frame)
  const minPixels = Math.max(40, Math.floor(w * h * 0.015));
  const maxPixels = Math.floor(w * h * 0.88);
  if (foregroundPixels < minPixels || foregroundPixels > maxPixels) {
    const tooSmall = foregroundPixels < minPixels;
    return {
      isValid: false,
      status: 'no-shape',
      iou: 0,
      precision: 0,
      recall: 0,
      matchedAngleDeg: 0,
      matchedMirrored: false,
      workingWidth: w,
      workingHeight: h,
      detectedMask: mask,
      alignedTargetPolygons: [],
      thresholdUsed,
      guidanceCode: tooSmall ? 'no-shape-too-small' : 'no-shape-too-large',
      guidance: tooSmall
        ? 'No Tangram shape detected clearly. Try a higher-contrast table surface or increase Sensitivity.'
        : 'Too much of the background was detected. Keep a clean border around the puzzle or lower Sensitivity.',
    } satisfies PhotoVerificationResult;
  }

  // Compute centroid and exact rotation-invariant scale factor: sqrt(16) / sqrt(foregroundPixels)
  let sumX = 0;
  let sumY = 0;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (mask[row + x] === 1) {
        sumX += x + 0.5;
        sumY += y + 0.5;
      }
    }
  }
  const detCx = sumX / foregroundPixels;
  const detCy = sumY / foregroundPixels;
  const canonicalUnitsPerPx = Math.sqrt(TANGRAM_TOTAL_AREA / foregroundPixels);

  // Extract normalized detected foreground points in canonical units centered at (0, 0)
  const pointsX = new Float32Array(foregroundPixels);
  const pointsY = new Float32Array(foregroundPixels);
  let pIdx = 0;
  let maxRadius = 2.5;

  for (let y = 0; y < h; y++) {
    const row = y * w;
    const ny = (y + 0.5 - detCy) * canonicalUnitsPerPx;
    for (let x = 0; x < w; x++) {
      if (mask[row + x] === 1) {
        const nx = (x + 0.5 - detCx) * canonicalUnitsPerPx;
        pointsX[pIdx] = nx;
        pointsY[pIdx] = ny;
        const r = Math.hypot(nx, ny);
        if (r > maxRadius) maxRadius = r;
        pIdx++;
      }
    }
  }

  return {
    seg, detCx, detCy, canonicalUnitsPerPx, pointsX, pointsY, maxRadius, allowMirror, passThreshold,
  };
}

function matchPreparedPhoto(
  prepared: Exclude<ReturnType<typeof preparePhoto>, PhotoVerificationResult>,
  puzzle: CompiledPuzzle,
): PhotoVerificationResult {
  const {
    seg, detCx, detCy, canonicalUnitsPerPx, pointsX, pointsY, maxRadius, allowMirror, passThreshold,
  } = prepared;
  const { width: w, height: h, mask, foregroundPixels, thresholdUsed } = seg;
  const targetCentroid = computePuzzleSilhouetteCentroid(puzzle);
  const targetMaxExtent = Math.max(
    Math.abs(puzzle.bounds.minX - targetCentroid.x),
    Math.abs(puzzle.bounds.maxX - targetCentroid.x),
    Math.abs(puzzle.bounds.minY - targetCentroid.y),
    Math.abs(puzzle.bounds.maxY - targetCentroid.y),
  );
  const extent = Math.max(targetMaxExtent, maxRadius) * 1.25;

  const { grid: targetGrid, pixelCount: targetPixelCount } = rasterizeTargetPuzzle(
    puzzle,
    targetCentroid,
    extent,
    RASTER_GRID_SIZE,
  );

  // Stage 1: Coarse angular scan every 6° across [0, 360) x [normal, mirrored]
  const mirrorModes = allowMirror ? [false, true] : [false];
  const coarseCandidates: { hits: number; angleDeg: number; mirrored: boolean }[] = [];
  const coarseStride = Math.max(1, Math.floor(foregroundPixels / 650));

  for (const mirrored of mirrorModes) {
    for (let deg = 0; deg < 360; deg += 6) {
      const hits = countAlignedSamples(
        pointsX, pointsY, coarseStride, targetGrid, extent, deg, mirrored,
      );
      coarseCandidates.push({ hits, angleDeg: deg, mirrored });
    }
  }

  // Keep top 5 angular peaks for exact full-grid refinement
  coarseCandidates.sort((a, b) => b.hits - a.hits);
  const topPeaks = coarseCandidates.slice(0, 5);

  // Stage 2: Exact pixel-level inverse rasterization refinement around top peaks
  let best = evaluateExactGridIoU(
    mask,
    w,
    h,
    detCx,
    detCy,
    canonicalUnitsPerPx,
    targetGrid,
    targetPixelCount,
    extent,
    RASTER_GRID_SIZE,
    topPeaks[0]!.angleDeg,
    topPeaks[0]!.mirrored,
    0,
    0,
    1.0,
  );

  for (const peak of topPeaks) {
    for (let dAngle = -5; dAngle <= 5; dAngle += 1) {
      const cand = evaluateExactGridIoU(
        mask,
        w,
        h,
        detCx,
        detCy,
        canonicalUnitsPerPx,
        targetGrid,
        targetPixelCount,
        extent,
        RASTER_GRID_SIZE,
        (peak.angleDeg + dAngle + 360) % 360,
        peak.mirrored,
        0,
        0,
        1.0,
      );
      if (cand.iou > best.iou) best = cand;
    }
  }

  // Stage 3: Micro-refinement of translation (dx, dy) and scale around the winning angle
  const bestAngle = best.angleDeg;
  const bestMirrored = best.mirrored;
  for (const scaleAdj of [0.96, 1.0, 1.04]) {
    for (const dx of [-0.14, 0, 0.14]) {
      for (const dy of [-0.14, 0, 0.14]) {
        const cand = evaluateExactGridIoU(
          mask,
          w,
          h,
          detCx,
          detCy,
          canonicalUnitsPerPx,
          targetGrid,
          targetPixelCount,
          extent,
          RASTER_GRID_SIZE,
          bestAngle,
          bestMirrored,
          dx,
          dy,
          scaleAdj,
        );
        if (cand.iou > best.iou) best = cand;
      }
    }
  }

  // Map target silhouette outer/hole rings back into working-image pixel coordinates for visual overlay
  const alignedTargetPolygons = mapTargetSilhouetteToImageSpace(
    puzzle,
    targetCentroid,
    detCx,
    detCy,
    canonicalUnitsPerPx,
    best,
  );

  const isValid = best.iou >= passThreshold;
  const status = isValid ? 'verified' : best.iou >= CLOSE_IOU ? 'close' : 'mismatch';
  const pct = Math.round(best.iou * 100);

  let guidanceCode: PhotoGuidanceCode;
  let guidance: string;
  if (isValid) {
    guidanceCode = best.mirrored ? 'verified-mirrored' : 'verified';
    guidance = best.mirrored
      ? `Verified (${pct}% match, mirrored orientation)! Great work.`
      : `Verified (${pct}% match)! Your physical Tangram matches ${puzzle.code} ${puzzle.name}.`;
  } else if (status === 'close') {
    guidanceCode = 'close';
    guidance = `Close match (${pct}%). Check piece alignment, straighten corners if shot at an angle, or nudge Sensitivity.`;
  } else {
    guidanceCode = 'mismatch';
    guidance = `Shape does not match ${puzzle.name} (${pct}%). Ensure all 7 pieces are placed clearly against a plain surface.`;
  }

  return {
    isValid,
    status,
    iou: best.iou,
    precision: best.precision,
    recall: best.recall,
    matchedAngleDeg: best.angleDeg,
    matchedMirrored: best.mirrored,
    workingWidth: w,
    workingHeight: h,
    detectedMask: mask,
    alignedTargetPolygons,
    thresholdUsed,
    guidanceCode,
    guidance,
  };
}

/**
 * Computes exact pixel-to-pixel IoU by mapping every cell of the canonical target grid
 * back into the detected binary mask (eliminates forward-splatting holes completely).
 */
function evaluateExactGridIoU(
  detMask: Uint8Array,
  detW: number,
  detH: number,
  detCx: number,
  detCy: number,
  canonicalUnitsPerPx: number,
  targetGrid: Uint8Array,
  targetPixelCount: number,
  extent: number,
  gridSize: number,
  angleDeg: number,
  mirrored: boolean,
  dx: number,
  dy: number,
  scaleAdjust: number,
): AlignmentScore {
  // Forward transform was: target = R(angle) * scaleAdjust * mirror(detNorm) + (dx, dy)
  // Inverse transform: detNorm = mirror(R(-angle) * (target - (dx, dy)) / scaleAdjust)
  const rad = (-angleDeg * Math.PI) / 180;
  const invScale = 1 / (scaleAdjust * canonicalUnitsPerPx);
  const cos = Math.cos(rad) * invScale;
  const sin = Math.sin(rad) * invScale;
  const step = (extent * 2) / gridSize;

  let detCount = 0;
  let interCount = 0;

  for (let gy = 0; gy < gridSize; gy++) {
    const ty = -extent + (gy + 0.5) * step - dy;
    const rowOff = gy * gridSize;
    for (let gx = 0; gx < gridSize; gx++) {
      const tx = -extent + (gx + 0.5) * step - dx;

      let sx = tx * cos - ty * sin;
      const sy = tx * sin + ty * cos;
      if (mirrored) sx = -sx;

      const ix = Math.floor(detCx + sx);
      const iy = Math.floor(detCy + sy);

      const isDet =
        ix >= 0 && ix < detW && iy >= 0 && iy < detH && detMask[iy * detW + ix] === 1;

      if (isDet) {
        detCount++;
        if (targetGrid[rowOff + gx] === 1) {
          interCount++;
        }
      }
    }
  }

  const union = detCount + targetPixelCount - interCount;
  const iou = union > 0 ? interCount / union : 0;
  const precision = detCount > 0 ? interCount / detCount : 0;
  const recall = targetPixelCount > 0 ? interCount / targetPixelCount : 0;

  return {
    iou,
    precision,
    recall,
    angleDeg,
    mirrored,
    dx,
    dy,
    scaleAdjust,
  };
}

function mapTargetSilhouetteToImageSpace(
  puzzle: CompiledPuzzle,
  targetCentroid: Vec2,
  detCx: number,
  detCy: number,
  canonicalUnitsPerPx: number,
  alignment: AlignmentScore,
): Polygon[] {
  const rad = (-alignment.angleDeg * Math.PI) / 180;
  const invScale = 1 / (alignment.scaleAdjust * canonicalUnitsPerPx);
  const cos = Math.cos(rad) * invScale;
  const sin = Math.sin(rad) * invScale;

  const allRings = [
    ...puzzle.silhouetteContour.outerRings,
    ...puzzle.silhouetteContour.holeRings,
  ];

  return allRings.map((ring) =>
    ring.map((v) => {
      const tx = v.x - targetCentroid.x - alignment.dx;
      const ty = v.y - targetCentroid.y - alignment.dy;
      let sx = tx * cos - ty * sin;
      const sy = tx * sin + ty * cos;
      if (alignment.mirrored) sx = -sx;
      return {
        x: detCx + sx,
        y: detCy + sy,
      };
    }),
  );
}
