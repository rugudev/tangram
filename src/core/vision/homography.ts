import type { Vec2 } from '../geometry/types';
import { FULL_FRAME_QUAD, type NormalizedQuad, type RgbaImage } from './types';

type Matrix3x3 = readonly [
  number, number, number,
  number, number, number,
  number, number, number,
];

/**
 * Solves an 8x8 linear system A * x = b using Gaussian elimination with partial pivoting.
 */
function solveLinear8(A: number[][], b: number[]): number[] | null {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]!]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(M[col]![col]!);
    for (let r = col + 1; r < n; r++) {
      const val = Math.abs(M[r]![col]!);
      if (val > maxVal) {
        maxVal = val;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-12) return null;

    if (pivotRow !== col) {
      const tmp = M[col]!;
      M[col] = M[pivotRow]!;
      M[pivotRow] = tmp;
    }

    const pivot = M[col]![col]!;
    for (let j = col; j <= n; j++) {
      M[col]![j] = M[col]![j]! / pivot;
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r]![col]!;
      if (Math.abs(factor) < 1e-12) continue;
      for (let j = col; j <= n; j++) {
        M[r]![j] = M[r]![j]! - factor * M[col]![j]!;
      }
    }
  }

  return M.map((row) => row[n]!);
}

/**
 * Computes the 3x3 projective homography mapping 4 source points `src` -> 4 destination points `dst`.
 */
export function computeHomography(
  src: readonly [Vec2, Vec2, Vec2, Vec2],
  dst: readonly [Vec2, Vec2, Vec2, Vec2],
): Matrix3x3 | null {
  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const s = src[i]!;
    const d = dst[i]!;
    A.push([s.x, s.y, 1, 0, 0, 0, -d.x * s.x, -d.x * s.y]);
    b.push(d.x);
    A.push([0, 0, 0, s.x, s.y, 1, -d.y * s.x, -d.y * s.y]);
    b.push(d.y);
  }

  const h = solveLinear8(A, b);
  if (!h) return null;

  return [h[0]!, h[1]!, h[2]!, h[3]!, h[4]!, h[5]!, h[6]!, h[7]!, 1];
}

export function isIdentityQuad(quad: NormalizedQuad): boolean {
  const eps = 1e-3;
  for (let i = 0; i < 4; i++) {
    if (
      Math.abs(quad[i]!.x - FULL_FRAME_QUAD[i]!.x) > eps ||
      Math.abs(quad[i]!.y - FULL_FRAME_QUAD[i]!.y) > eps
    ) {
      return false;
    }
  }
  return true;
}

/**
 * Rectifies and resamples an RGBA image from a normalized 4-corner quadrilateral
 * into an axis-aligned working image bounded by `maxDimension` px using bilinear interpolation.
 */
export function rectifyAndResizeImage(
  image: RgbaImage,
  quad: NormalizedQuad = FULL_FRAME_QUAD,
  maxDimension = 180,
): RgbaImage {
  const srcCorners: [Vec2, Vec2, Vec2, Vec2] = [
    { x: quad[0].x * (image.width - 1), y: quad[0].y * (image.height - 1) },
    { x: quad[1].x * (image.width - 1), y: quad[1].y * (image.height - 1) },
    { x: quad[2].x * (image.width - 1), y: quad[2].y * (image.height - 1) },
    { x: quad[3].x * (image.width - 1), y: quad[3].y * (image.height - 1) },
  ];

  // Estimate natural aspect ratio of the selected quad
  const topW = Math.hypot(srcCorners[1].x - srcCorners[0].x, srcCorners[1].y - srcCorners[0].y);
  const botW = Math.hypot(srcCorners[2].x - srcCorners[3].x, srcCorners[2].y - srcCorners[3].y);
  const leftH = Math.hypot(srcCorners[3].x - srcCorners[0].x, srcCorners[3].y - srcCorners[0].y);
  const rightH = Math.hypot(srcCorners[2].x - srcCorners[1].x, srcCorners[2].y - srcCorners[1].y);

  const avgW = Math.max(1, (topW + botW) / 2);
  const avgH = Math.max(1, (leftH + rightH) / 2);

  let outW: number;
  let outH: number;
  if (avgW >= avgH) {
    outW = Math.max(32, Math.round(maxDimension));
    outH = Math.max(32, Math.round((maxDimension * avgH) / avgW));
  } else {
    outH = Math.max(32, Math.round(maxDimension));
    outW = Math.max(32, Math.round((maxDimension * avgW) / avgH));
  }

  const dstCorners: [Vec2, Vec2, Vec2, Vec2] = [
    { x: 0, y: 0 },
    { x: outW - 1, y: 0 },
    { x: outW - 1, y: outH - 1 },
    { x: 0, y: outH - 1 },
  ];

  // Compute inverse homography: dst pixel -> src pixel for clean backward bilinear sampling
  const H = computeHomography(dstCorners, srcCorners);
  const outData = new Uint8ClampedArray(outW * outH * 4);

  if (!H) {
    return { width: outW, height: outH, data: outData };
  }

  const [h0, h1, h2, h3, h4, h5, h6, h7, h8] = H;
  const srcW = image.width;
  const srcH = image.height;
  const srcData = image.data;

  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const denom = h6 * x + h7 * y + h8;
      if (Math.abs(denom) < 1e-9) continue;
      const sx = (h0 * x + h1 * y + h2) / denom;
      const sy = (h3 * x + h4 * y + h5) / denom;

      const clampedX = Math.max(0, Math.min(srcW - 1.001, sx));
      const clampedY = Math.max(0, Math.min(srcH - 1.001, sy));

      const x0 = Math.floor(clampedX);
      const y0 = Math.floor(clampedY);
      const x1 = Math.min(srcW - 1, x0 + 1);
      const y1 = Math.min(srcH - 1, y0 + 1);
      const fx = clampedX - x0;
      const fy = clampedY - y0;

      const i00 = (y0 * srcW + x0) * 4;
      const i10 = (y0 * srcW + x1) * 4;
      const i01 = (y1 * srcW + x0) * 4;
      const i11 = (y1 * srcW + x1) * 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      const outIdx = (y * outW + x) * 4;
      outData[outIdx] =
        srcData[i00]! * w00 +
        srcData[i10]! * w10 +
        srcData[i01]! * w01 +
        srcData[i11]! * w11;
      outData[outIdx + 1] =
        srcData[i00 + 1]! * w00 +
        srcData[i10 + 1]! * w10 +
        srcData[i01 + 1]! * w01 +
        srcData[i11 + 1]! * w11;
      outData[outIdx + 2] =
        srcData[i00 + 2]! * w00 +
        srcData[i10 + 2]! * w10 +
        srcData[i01 + 2]! * w01 +
        srcData[i11 + 2]! * w11;
      outData[outIdx + 3] = 255;
    }
  }

  return { width: outW, height: outH, data: outData };
}
