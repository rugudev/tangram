import type { RgbaImage, SegmentationResult } from './types';

interface LabColor {
  readonly l: number;
  readonly a: number;
  readonly b: number;
}

function srgbToLinear(channel255: number): number {
  const c = channel255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function labF(t: number): number {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

/**
 * Converts sRGB [0..255] to perceptual CIE L*a*b* (D65 illuminant).
 */
export function rgbToLab(r: number, g: number, b: number): LabColor {
  const rl = srgbToLinear(r);
  const gl = srgbToLinear(g);
  const bl = srgbToLinear(b);

  // sRGB -> XYZ (D65 normalized by reference white Xn=0.95047, Yn=1.0, Zn=1.08883)
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = rl * 0.2126729 + gl * 0.7151522 + bl * 0.072175;
  const z = (rl * 0.0193339 + gl * 0.119192 + bl * 0.9503041) / 1.08883;

  const fx = labF(x);
  const fy = labF(y);
  const fz = labF(z);

  return {
    l: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

function medianOf(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1]! + sorted[mid]!) / 2
    : sorted[mid]!;
}

/**
 * Computes Otsu's optimal binary threshold on a non-negative float score array quantized to [0..120].
 */
function computeOtsuThreshold(scores: Float32Array): number {
  const bins = 121;
  const hist = new Uint32Array(bins);
  const total = scores.length;

  for (let i = 0; i < total; i++) {
    const bin = Math.max(0, Math.min(bins - 1, Math.round(scores[i]!)));
    hist[bin] = hist[bin]! + 1;
  }

  let sumAll = 0;
  for (let t = 0; t < bins; t++) sumAll += t * hist[t]!;

  let sumBg = 0;
  let weightBg = 0;
  let bestVariance = -1;
  let bestThreshold = 18;

  for (let t = 0; t < bins; t++) {
    weightBg += hist[t]!;
    if (weightBg === 0) continue;
    const weightFg = total - weightBg;
    if (weightFg === 0) break;

    sumBg += t * hist[t]!;
    const meanBg = sumBg / weightBg;
    const meanFg = (sumAll - sumBg) / weightFg;
    const diff = meanBg - meanFg;
    const variance = weightBg * weightFg * diff * diff;

    if (variance > bestVariance) {
      bestVariance = variance;
      bestThreshold = t;
    }
  }

  return Math.max(11, Math.min(50, bestThreshold));
}

function dilate(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const yMin = Math.max(0, y - radius);
    const yMax = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const xMin = Math.max(0, x - radius);
      const xMax = Math.min(w - 1, x + radius);
      let found = 0;
      for (let ny = yMin; ny <= yMax && !found; ny++) {
        const rowOff = ny * w;
        for (let nx = xMin; nx <= xMax; nx++) {
          if (mask[rowOff + nx] === 1) {
            found = 1;
            break;
          }
        }
      }
      out[y * w + x] = found;
    }
  }
  return out;
}

function erode(mask: Uint8Array, w: number, h: number, radius: number): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const yMin = Math.max(0, y - radius);
    const yMax = Math.min(h - 1, y + radius);
    for (let x = 0; x < w; x++) {
      const xMin = Math.max(0, x - radius);
      const xMax = Math.min(w - 1, x + radius);
      let allSet = 1;
      for (let ny = yMin; ny <= yMax && allSet; ny++) {
        const rowOff = ny * w;
        for (let nx = xMin; nx <= xMax; nx++) {
          if (mask[rowOff + nx] === 0) {
            allSet = 0;
            break;
          }
        }
      }
      out[y * w + x] = allSet;
    }
  }
  return out;
}

interface ComponentStats {
  readonly id: number;
  readonly pixels: number;
  readonly touchesBorder: boolean;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
}

/**
 * Retains the main assembled puzzle component(s) while discarding tiny specks and unrelated border clutter.
 */
function filterConnectedComponents(mask: Uint8Array, w: number, h: number): {
  mask: Uint8Array;
  foregroundPixels: number;
} {
  const labels = new Int32Array(w * h);
  const queue = new Int32Array(w * h);
  const components: ComponentStats[] = [];
  let nextLabel = 1;

  for (let i = 0; i < w * h; i++) {
    if (mask[i] !== 1 || labels[i] !== 0) continue;

    const label = nextLabel++;
    let head = 0;
    let tail = 0;
    queue[tail++] = i;
    labels[i] = label;

    let pixels = 0;
    let touchesBorder = false;
    let minX = w;
    let maxX = 0;
    let minY = h;
    let maxY = 0;

    while (head < tail) {
      const idx = queue[head++]!;
      const x = idx % w;
      const y = (idx - x) / w;
      pixels++;

      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touchesBorder = true;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      // 4-connected neighbors
      if (x > 0 && mask[idx - 1] === 1 && labels[idx - 1] === 0) {
        labels[idx - 1] = label;
        queue[tail++] = idx - 1;
      }
      if (x + 1 < w && mask[idx + 1] === 1 && labels[idx + 1] === 0) {
        labels[idx + 1] = label;
        queue[tail++] = idx + 1;
      }
      if (y > 0 && mask[idx - w] === 1 && labels[idx - w] === 0) {
        labels[idx - w] = label;
        queue[tail++] = idx - w;
      }
      if (y + 1 < h && mask[idx + w] === 1 && labels[idx + w] === 0) {
        labels[idx + w] = label;
        queue[tail++] = idx + w;
      }
    }

    components.push({ id: label, pixels, touchesBorder, minX, maxX, minY, maxY });
  }

  if (components.length === 0) {
    return { mask: new Uint8Array(w * h), foregroundPixels: 0 };
  }

  // Prefer interior components (not touching image border) as the primary puzzle subject if a substantial one exists.
  const interior = components.filter((c) => !c.touchesBorder);
  const pool =
    interior.length > 0 &&
    Math.max(...interior.map((c) => c.pixels)) >= w * h * 0.015
      ? interior
      : components;

  const sorted = [...pool].sort((a, b) => b.pixels - a.pixels);
  const primary = sorted[0]!;

  // Keep primary component + any nearby non-border secondary components >= 5% of primary
  // (preserves pinch-point puzzles like Sitting Cat head or Rocket nozzle if separated by a hairline gap).
  const keepIds = new Set<number>([primary.id]);
  const margin = Math.max(w, h) * 0.12;

  for (const comp of pool) {
    if (comp.id === primary.id) continue;
    if (comp.pixels < primary.pixels * 0.05) continue;
    const nearX = comp.maxX >= primary.minX - margin && comp.minX <= primary.maxX + margin;
    const nearY = comp.maxY >= primary.minY - margin && comp.minY <= primary.maxY + margin;
    if (nearX && nearY) {
      keepIds.add(comp.id);
    }
  }

  const cleaned = new Uint8Array(w * h);
  let foregroundPixels = 0;
  for (let i = 0; i < w * h; i++) {
    if (keepIds.has(labels[i]!)) {
      cleaned[i] = 1;
      foregroundPixels++;
    }
  }

  return { mask: cleaned, foregroundPixels };
}

/**
 * Segments a physical Tangram silhouette from a tabletop photograph using a spatially-varying
 * 4-corner bilinear CIE Lab background model (resistant to uneven lighting gradients and soft shadows).
 */
export function segmentTangramSilhouette(
  image: RgbaImage,
  sensitivity = 0,
): SegmentationResult {
  const { width: w, height: h, data } = image;
  const total = w * h;

  const labL = new Float32Array(total);
  const labA = new Float32Array(total);
  const labB = new Float32Array(total);

  for (let i = 0; i < total; i++) {
    const off = i * 4;
    const lab = rgbToLab(data[off]!, data[off + 1]!, data[off + 2]!);
    labL[i] = lab.l;
    labA[i] = lab.a;
    labB[i] = lab.b;
  }

  // Sample border margins in 4 corner quadrants to build a lighting-gradient-aware tabletop model.
  const borderX = Math.max(2, Math.floor(w * 0.08));
  const borderY = Math.max(2, Math.floor(h * 0.08));
  const halfW = w / 2;
  const halfH = h / 2;

  const quadSamples: { l: number[]; a: number[]; b: number[] }[] = [
    { l: [], a: [], b: [] }, // TL
    { l: [], a: [], b: [] }, // TR
    { l: [], a: [], b: [] }, // BL
    { l: [], a: [], b: [] }, // BR
  ];

  for (let y = 0; y < h; y++) {
    const isBorderY = y < borderY || y >= h - borderY;
    for (let x = 0; x < w; x++) {
      const isBorderX = x < borderX || x >= w - borderX;
      if (!isBorderX && !isBorderY) continue;

      const idx = y * w + x;
      const qIdx = (y >= halfH ? 2 : 0) + (x >= halfW ? 1 : 0);
      const q = quadSamples[qIdx]!;
      q.l.push(labL[idx]!);
      q.a.push(labA[idx]!);
      q.b.push(labB[idx]!);
    }
  }

  const cornerBg: LabColor[] = quadSamples.map((q) => ({
    l: medianOf(q.l),
    a: medianOf(q.a),
    b: medianOf(q.b),
  }));

  const tl = cornerBg[0]!;
  const tr = cornerBg[1]!;
  const bl = cornerBg[2]!;
  const br = cornerBg[3]!;

  // Shadow-tolerant perceptual distance map (weights luminance slightly below chroma)
  const scores = new Float32Array(total);
  const lumWeight = 0.72;

  for (let y = 0; y < h; y++) {
    const ty = h > 1 ? y / (h - 1) : 0;
    const oneMinusTy = 1 - ty;
    for (let x = 0; x < w; x++) {
      const tx = w > 1 ? x / (w - 1) : 0;
      const oneMinusTx = 1 - tx;

      const bgL =
        (tl.l * oneMinusTx + tr.l * tx) * oneMinusTy +
        (bl.l * oneMinusTx + br.l * tx) * ty;
      const bgA =
        (tl.a * oneMinusTx + tr.a * tx) * oneMinusTy +
        (bl.a * oneMinusTx + br.a * tx) * ty;
      const bgB =
        (tl.b * oneMinusTx + tr.b * tx) * oneMinusTy +
        (bl.b * oneMinusTx + br.b * tx) * ty;

      const idx = y * w + x;
      const dl = (labL[idx]! - bgL) * lumWeight;
      const da = labA[idx]! - bgA;
      const db = labB[idx]! - bgB;
      scores[idx] = Math.hypot(dl, da, db);
    }
  }

  const autoThreshold = computeOtsuThreshold(scores);
  // Sensitivity in [-1, +1]: positive lowers threshold (more inclusive), negative raises it (stricter).
  const clampedSens = Math.max(-1, Math.min(1, sensitivity));
  const threshold = Math.max(6, autoThreshold - clampedSens * 16);

  const rawMask = new Uint8Array(total);
  for (let i = 0; i < total; i++) {
    rawMask[i] = scores[i]! >= threshold ? 1 : 0;
  }

  // Seal narrow inter-piece gaps (morphological close) and remove tiny table specks (morphological open).
  const closed = erode(dilate(rawMask, w, h, 2), w, h, 2);
  const opened = dilate(erode(closed, w, h, 1), w, h, 1);

  const { mask, foregroundPixels } = filterConnectedComponents(opened, w, h);

  return {
    width: w,
    height: h,
    mask,
    foregroundPixels,
    thresholdUsed: Math.round(threshold * 10) / 10,
  };
}
