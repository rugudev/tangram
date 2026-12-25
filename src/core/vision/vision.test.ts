import { describe, expect, it } from 'vitest';
import { cross, sub } from '../geometry/polygon';
import type { Polygon, Vec2 } from '../geometry/types';
import { getPuzzleById, PUZZLE_CATALOG } from '../puzzles/catalog';
import { getPieceWorldPolygon, type PiecePlacement } from '../tangram/pieces';
import { BUILT_IN_THEMES } from '../themes/themes';
import { computeHomography } from './homography';
import { scanPuzzlePhoto, verifyPuzzlePhoto } from './matcher';
import type { NormalizedQuad, RgbaImage } from './types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function pointInConvex(pt: Vec2, poly: Polygon): boolean {
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]!;
    const b = poly[(i + 1) % poly.length]!;
    if (cross(sub(b, a), sub(pt, a)) < 0) return false;
  }
  return true;
}

interface SyntheticPhotoOptions {
  readonly width?: number;
  readonly height?: number;
  readonly scalePxPerUnit?: number;
  readonly angleDeg?: number;
  readonly mirrored?: boolean;
  readonly offsetX?: number;
  readonly offsetY?: number;
  readonly themeIndex?: number;
  readonly tableBaseRgb?: [number, number, number];
  readonly lightingGradient?: number;
  readonly skipPieceIndex?: number;
}

/**
 * Renders a realistic synthetic tabletop photograph of a physical Tangram arrangement
 * with configurable rotation, mirror flip, colors, lighting gradient, and subtle sensor noise.
 */
function renderSyntheticTangramPhoto(
  placements: readonly PiecePlacement[],
  opts: SyntheticPhotoOptions = {},
): RgbaImage {
  const width = opts.width ?? 220;
  const height = opts.height ?? 180;
  const scale = opts.scalePxPerUnit ?? 18;
  const angleRad = ((opts.angleDeg ?? 0) * Math.PI) / 180;
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const mirrored = opts.mirrored ?? false;
  const cx = width / 2 + (opts.offsetX ?? 0);
  const cy = height / 2 + (opts.offsetY ?? 0);
  const theme = BUILT_IN_THEMES[opts.themeIndex ?? 2]!; // Default: Rainbow Set
  const [bgR, bgG, bgB] = opts.tableBaseRgb ?? [238, 233, 224];
  const gradient = opts.lightingGradient ?? 26;

  const pieceEntries = placements
    .filter((_, idx) => idx !== opts.skipPieceIndex)
    .map((p) => {
      const poly = getPieceWorldPolygon(p).map((v) => {
        const mx = mirrored ? -v.x : v.x;
        const rx = mx * cos - v.y * sin;
        const ry = mx * sin + v.y * cos;
        return { x: cx + rx * scale, y: cy + ry * scale };
      });
      // Ensure positive winding after optional mirror
      const signed =
        poly.reduce((acc, a, i) => {
          const b = poly[(i + 1) % poly.length]!;
          return acc + (a.x * b.y - b.x * a.y);
        }, 0) / 2;
      return {
        poly: signed < 0 ? [...poly].reverse() : poly,
        rgb: hexToRgb(theme.colors[p.pieceId]),
      };
    });

  const data = new Uint8ClampedArray(width * height * 4);
  let seed = 42;
  const nextNoise = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return ((seed & 0xff) / 255 - 0.5) * 6;
  };

  for (let y = 0; y < height; y++) {
    const ty = y / height;
    for (let x = 0; x < width; x++) {
      const tx = x / width;
      const shade = (tx * 0.6 + ty * 0.4 - 0.5) * gradient;
      const noise = nextNoise();

      let r = bgR + shade + noise;
      let g = bgG + shade + noise;
      let b = bgB + shade + noise;

      const pt = { x: x + 0.5, y: y + 0.5 };
      for (const piece of pieceEntries) {
        if (pointInConvex(pt, piece.poly)) {
          r = piece.rgb[0] + shade * 0.35 + noise;
          g = piece.rgb[1] + shade * 0.35 + noise;
          b = piece.rgb[2] + shade * 0.35 + noise;
          break;
        }
      }

      const off = (y * width + x) * 4;
      data[off] = Math.max(0, Math.min(255, Math.round(r)));
      data[off + 1] = Math.max(0, Math.min(255, Math.round(g)));
      data[off + 2] = Math.max(0, Math.min(255, Math.round(b)));
      data[off + 3] = 255;
    }
  }

  return { width, height, data };
}

/**
 * Applies a forward perspective tilt to a synthetic image so we can test 4-corner rectification.
 */
function warpImageIntoQuad(src: RgbaImage, quad: NormalizedQuad): RgbaImage {
  const { width, height } = src;
  const dstCorners: [Vec2, Vec2, Vec2, Vec2] = [
    { x: quad[0].x * (width - 1), y: quad[0].y * (height - 1) },
    { x: quad[1].x * (width - 1), y: quad[1].y * (height - 1) },
    { x: quad[2].x * (width - 1), y: quad[2].y * (height - 1) },
    { x: quad[3].x * (width - 1), y: quad[3].y * (height - 1) },
  ];
  const srcCorners: [Vec2, Vec2, Vec2, Vec2] = [
    { x: 0, y: 0 },
    { x: width - 1, y: 0 },
    { x: width - 1, y: height - 1 },
    { x: 0, y: height - 1 },
  ];
  const invH = computeHomography(dstCorners, srcCorners)!;
  const out = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const denom = invH[6] * x + invH[7] * y + invH[8];
      const sx = Math.round((invH[0] * x + invH[1] * y + invH[2]) / denom);
      const sy = Math.round((invH[3] * x + invH[4] * y + invH[5]) / denom);
      const outIdx = (y * width + x) * 4;
      if (sx >= 0 && sx < width && sy >= 0 && sy < height) {
        const srcIdx = (sy * width + sx) * 4;
        out[outIdx] = src.data[srcIdx]!;
        out[outIdx + 1] = src.data[srcIdx + 1]!;
        out[outIdx + 2] = src.data[srcIdx + 2]!;
        out[outIdx + 3] = 255;
      } else {
        out[outIdx] = 232;
        out[outIdx + 1] = 228;
        out[outIdx + 2] = 220;
        out[outIdx + 3] = 255;
      }
    }
  }
  return { width, height, data: out };
}

// Each scan compares a photo with the whole catalog, which can take over 5 s on GitHub's slower runners.
describe('photo-based physical solution verification', { timeout: 20_000 }, () => {
  it('verifies a multicolored arbitrarily rotated photo under uneven lighting and rejects wrong puzzles', () => {
    const square = getPuzzleById('classic-square')!;
    const photo = renderSyntheticTangramPhoto(square.referenceSolution, {
      angleDeg: 37,
      offsetX: 12,
      offsetY: -8,
      scalePxPerUnit: 20,
      themeIndex: 2, // Rainbow Set
      lightingGradient: 34,
    });

    const scan = scanPuzzlePhoto(photo, PUZZLE_CATALOG);
    expect(scan.candidates[0]?.id).toBe(square.id);
    expect(scan.autoSave).toBe(true);

    const match = verifyPuzzlePhoto(photo, square);
    expect(match.isValid).toBe(true);
    expect(match.status).toBe('verified');
    expect(match.iou).toBeGreaterThan(0.88);
    expect(match.alignedTargetPolygons.length).toBeGreaterThanOrEqual(1);

    // Must clearly reject unrelated puzzles
    for (const wrongId of ['golden-rectangle', 'grand-triangle', 'sailing-boat', 'sitting-cat']) {
      const wrong = getPuzzleById(wrongId)!;
      const wrongRes = verifyPuzzlePhoto(photo, wrong);
      expect(wrongRes.isValid).toBe(false);
    }
  });

  it('verifies a monochrome natural-wood mirrored photo rotated 127° (Sitting Cat)', () => {
    const cat = getPuzzleById('sitting-cat')!;
    const photo = renderSyntheticTangramPhoto(cat.referenceSolution, {
      angleDeg: 127,
      mirrored: true,
      scalePxPerUnit: 13,
      themeIndex: 1, // Natural Wood
      tableBaseRgb: [244, 241, 236],
      lightingGradient: 24,
    });

    const scan = scanPuzzlePhoto(photo, PUZZLE_CATALOG);
    expect(scan.candidates[0]?.id).toBe(cat.id);
    expect(scan.autoSave).toBe(true);

    const res = verifyPuzzlePhoto(photo, cat);
    expect(res.isValid).toBe(true);
    expect(res.matchedMirrored).toBe(true);
    expect(res.iou).toBeGreaterThan(0.84);

    // Rejects similar animal silhouettes
    expect(verifyPuzzlePhoto(photo, getPuzzleById('graceful-swan')!).isValid).toBe(false);
    expect(verifyPuzzlePhoto(photo, getPuzzleById('running-fox')!).isValid).toBe(false);
  });

  it('accepts an alternative valid tiling (Cozy House alternate wall diagonal)', () => {
    const house = getPuzzleById('cozy-house')!;
    const altSolution = house.alternativeSolutions![0]!;
    const photo = renderSyntheticTangramPhoto(altSolution, {
      angleDeg: 22,
      scalePxPerUnit: 16,
      themeIndex: 4, // Monochrome Slate
    });

    const scan = scanPuzzlePhoto(photo, PUZZLE_CATALOG);
    expect(scan.candidates[0]?.id).toBe(house.id);
    expect(scan.autoSave).toBe(true);

    const res = verifyPuzzlePhoto(photo, house);
    expect(res.isValid).toBe(true);
    expect(res.iou).toBeGreaterThan(0.86);
  });

  it('rejects an incomplete physical assembly with a missing large piece', () => {
    const boat = getPuzzleById('sailing-boat')!;
    // Omit large-triangle-1 (index 4 in sailing-boat)
    const incompletePhoto = renderSyntheticTangramPhoto(boat.referenceSolution, {
      angleDeg: 10,
      scalePxPerUnit: 15,
      skipPieceIndex: 4,
    });

    // Low-scoring matches are offered for confirmation but never saved automatically.
    const scan = scanPuzzlePhoto(incompletePhoto, PUZZLE_CATALOG);
    expect(scan.candidates).toHaveLength(3);
    expect(scan.candidates[0]!.iou).toBeLessThan(0.82);
    expect(scan.autoSave).toBe(false);
    const res = verifyPuzzlePhoto(incompletePhoto, boat);
    expect(res.isValid).toBe(false);
    expect(res.iou).toBeLessThan(0.82);
  });

  it('rectifies a perspective-tilted tabletop photo via 4-corner homography', () => {
    const rocket = getPuzzleById('space-rocket')!;
    const overhead = renderSyntheticTangramPhoto(rocket.referenceSolution, {
      width: 240,
      height: 220,
      scalePxPerUnit: 15,
      angleDeg: 15,
    });

    const tiltedQuad: NormalizedQuad = [
      { x: 0.16, y: 0.12 },
      { x: 0.84, y: 0.12 },
      { x: 0.96, y: 0.92 },
      { x: 0.04, y: 0.92 },
    ];
    const tiltedPhoto = warpImageIntoQuad(overhead, tiltedQuad);

    const rectifiedResult = verifyPuzzlePhoto(tiltedPhoto, rocket, { quad: tiltedQuad });
    expect(rectifiedResult.isValid).toBe(true);
    expect(rectifiedResult.iou).toBeGreaterThan(0.85);
  });

  it('ranks an upright square ahead of similar rotated silhouettes', () => {
    const data = new Uint8ClampedArray(400 * 400 * 4).fill(255);
    for (let y = 90; y < 310; y++) {
      for (let x = 90; x < 310; x++) data.set([49, 130, 133, 255], 4 * (400 * y + x));
    }
    const scan = scanPuzzlePhoto({ width: 400, height: 400, data }, PUZZLE_CATALOG);
    expect(scan.candidates[0]?.id).toBe('classic-square');
  });

  it('requires confirmation for indistinguishable silhouettes and limits choices to three', () => {
    const square = getPuzzleById('classic-square')!;
    const photo = renderSyntheticTangramPhoto(square.referenceSolution, { angleDeg: 12 });
    const duplicates = ['a', 'b', 'c', 'd'].map(id => ({ ...square, id }));
    const scan = scanPuzzlePhoto(photo, duplicates);
    expect(scan.autoSave).toBe(false);
    expect(scan.candidates).toHaveLength(3);
  });

  it('handles blank tabletop images gracefully without false positives', () => {
    const square = getPuzzleById('classic-square')!;
    const blank = renderSyntheticTangramPhoto([], {
      width: 160,
      height: 160,
      lightingGradient: 10,
    });

    expect(scanPuzzlePhoto(blank, PUZZLE_CATALOG)).toEqual({ candidates: [], autoSave: false });
    const res = verifyPuzzlePhoto(blank, square);
    expect(res.isValid).toBe(false);
    expect(res.status).toBe('no-shape');
  });
});
