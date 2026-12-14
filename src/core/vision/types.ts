import type { Polygon, Vec2 } from '../geometry/types';

export interface RgbaImage {
  readonly width: number;
  readonly height: number;
  /** Row-major RGBA bytes (length = width * height * 4). */
  readonly data: Uint8ClampedArray;
}

/**
 * Four normalized corner coordinates in [0, 1] x [0, 1] ordered [topLeft, topRight, bottomRight, bottomLeft].
 */
export type NormalizedQuad = readonly [Vec2, Vec2, Vec2, Vec2];

export const FULL_FRAME_QUAD: NormalizedQuad = [
  { x: 0, y: 0 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
];

export interface SegmentationResult {
  readonly width: number;
  readonly height: number;
  /** Binary foreground mask (0 = background, 1 = detected Tangram silhouette). */
  readonly mask: Uint8Array;
  readonly foregroundPixels: number;
  readonly thresholdUsed: number;
}

export interface PhotoVerificationOptions {
  /** Normalized 4-corner tabletop quad for optional perspective rectification. */
  readonly quad?: NormalizedQuad;
  /** Sensitivity adjustment in [-1, +1] (0 = automatic Otsu threshold; positive captures fainter pieces, negative trims shadows). */
  readonly sensitivity?: number;
  /** Whether to also accept mirror-reflected physical solutions (default true). */
  readonly allowMirror?: boolean;
  /** Minimum IoU score (0..1) required to pass verification (default 0.82). */
  readonly passThresholdIoU?: number;
  /** Max dimension (px) for working analysis image (default 180). */
  readonly workingMaxDimension?: number;
}

export type PhotoGuidanceCode =
  | 'no-shape-too-small'
  | 'no-shape-too-large'
  | 'verified-mirrored'
  | 'verified'
  | 'close'
  | 'mismatch';

export interface PhotoVerificationResult {
  readonly isValid: boolean;
  readonly status: 'verified' | 'close' | 'mismatch' | 'no-shape';
  /** Best geometric Intersection-over-Union score in [0, 1]. */
  readonly iou: number;
  readonly precision: number;
  readonly recall: number;
  readonly matchedAngleDeg: number;
  readonly matchedMirrored: boolean;
  readonly workingWidth: number;
  readonly workingHeight: number;
  /** Detected foreground mask in working-image coordinates (for visual overlay). */
  readonly detectedMask: Uint8Array;
  /** Aligned target puzzle outer/hole polygons mapped into working-image pixel coordinates for overlay rendering. */
  readonly alignedTargetPolygons: readonly Polygon[];
  readonly thresholdUsed: number;
  readonly guidanceCode: PhotoGuidanceCode;
  readonly guidance: string;
}
