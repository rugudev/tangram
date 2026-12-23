import ClipperLib from 'clipper-lib';
import { combinedBounds, ensurePositiveWinding, signedArea } from '../geometry/polygon';
import type { Polygon, Vec2 } from '../geometry/types';
import { perimeter } from './filament';

// Clipper operates on integer paths. Keep the same precision on shared STL edges.
const scale = 10000;
const toPath = (ring: Polygon) => ring.map(({ x, y }) => ({
  X: Math.round(x * scale), Y: Math.round(y * scale),
}));

export const BASE_PATTERNS = ['solid', 'honeycomb', 'square', 'diagonal', 'triangular'] as const;
export type BasePattern = typeof BASE_PATTERNS[number];

function cellGeometry(pattern: Exclude<BasePattern, 'solid'>, radius: number, rib: number) {
  const half = radius / Math.SQRT2;
  const pitch = 2 * half + rib;
  switch (pattern) {
    case 'square':
      return {
        stepX: pitch, stepY: pitch, stagger: false,
        vertices: [[-half, -half], [-half, half], [half, half], [half, -half]],
      } as const;
    case 'diagonal':
      return {
        stepX: pitch / Math.SQRT2, stepY: pitch * Math.SQRT2, stagger: true,
        vertices: [[-radius, 0], [0, radius], [radius, 0], [0, -radius]],
      } as const;
    case 'triangular': {
      // Inset an equilateral tile by half a rib on all three edges.
      // The apex moves a full rib, while the base moves only half a rib.
      const height = Math.sqrt(3) * radius;
      const stepY = height + 1.5 * rib;
      const base = -height / 2 - rib / 4;
      return {
        stepX: stepY / Math.sqrt(3), stepY, stagger: false,
        vertices: [[-radius, base], [0, base + height], [radius, base]],
      } as const;
    }
    case 'honeycomb': {
      const h = Math.sqrt(3) * radius / 2;
      const stepY = 2 * h + rib;
      return {
        stepX: stepY * Math.sqrt(3) / 2, stepY, stagger: true,
        vertices: [
          [-radius, 0], [-radius / 2, h], [radius / 2, h],
          [radius, 0], [radius / 2, -h], [-radius / 2, -h],
        ],
      } as const;
    }
  }
}

/** Ignores slivers that would mostly add extrusion around their perimeter. */
function isWorthOpening(ring: Polygon): boolean {
  return ring.length >= 3 && Math.abs(signedArea(ring)) >= Math.max(4, 0.5 * perimeter([ring]));
}

/**
 * Cuts a see-through window into a raised island (counter-clockwise ring), leaving a wall of
 * `wallMm` around it. Returns nothing when the island is too small to fit walls on both sides.
 */
export function islandWindows(island: Polygon, wallMm: number): Polygon[] {
  const inset = new ClipperLib.ClipperOffset();
  inset.AddPath(toPath(island), ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
  const paths: ClipperLib.Paths = [];
  inset.Execute(paths, -wallMm * scale);
  return paths
    .map((path) => ensurePositiveWinding(path.map(({ X, Y }) => ({ x: X / scale, y: Y / scale }))))
    .filter(isWorthOpening);
}

export function latticeOpenings(
  pockets: readonly Polygon[],
  islands: readonly Polygon[],
  size: number,
  pattern: BasePattern,
): Polygon[] {
  if (pattern === 'solid') return [];
  // Even a whole cell spans less than the smallest triangle's altitude (size / 4).
  const rib = Math.max(1.6, size * 0.018);
  const { stepX, stepY, stagger, vertices } = cellGeometry(pattern, size * 0.1, rib);
  const bounds = combinedBounds(pockets);
  const cols = Math.ceil(bounds.width / (2 * stepX));
  const rows = Math.ceil(bounds.height / (2 * stepY));
  const clip = new ClipperLib.Clipper();
  clip.StrictlySimple = true;

  // One continuous pattern across the whole tray, including split pockets.
  for (let col = -cols; col <= cols; col++) {
    for (let row = -rows; row <= rows; row++) {
      const x = bounds.minX + bounds.width / 2 + col * stepX;
      const y = bounds.minY + bounds.height / 2 + (row + (stagger ? (col % 2) / 2 : 0)) * stepY;
      const flip = pattern === 'triangular' && (col + row) % 2 !== 0;
      const cell = vertices.map(([dx, dy]) => ({ x: x + dx, y: y + (flip ? -dy : dy) }));
      clip.AddPath(toPath(cell), ClipperLib.PolyType.ptSubject, true);
    }
  }

  // Opposite winding expands interior islands while shrinking the outer rings.
  const inset = new ClipperLib.ClipperOffset();
  inset.AddPaths([...pockets, ...islands].map(toPath),
    ClipperLib.JoinType.jtMiter, ClipperLib.EndType.etClosedPolygon);
  const mask: ClipperLib.Paths = [];
  inset.Execute(mask, -rib * scale);
  clip.AddPaths(mask, ClipperLib.PolyType.ptClip, true);
  const result = new ClipperLib.PolyTree();
  clip.Execute(ClipperLib.ClipType.ctIntersection, result);

  const holes: Polygon[] = [];
  for (const node of result.Childs()) {
    // Leave cells enclosing an island solid so the island stays attached.
    if (node.ChildCount()) continue;
    const path = ClipperLib.Clipper.CleanPolygon(node.Contour(), 0.02 * scale);
    const ring: Vec2[] = path.map(({ X, Y }) => ({ x: X / scale, y: Y / scale }));
    if (!isWorthOpening(ring)) continue;
    holes.push(signedArea(ring) > 0 ? ring.reverse() : ring);
  }
  return holes;
}
