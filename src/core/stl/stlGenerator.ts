import { islandWindows, latticeOpenings, type BasePattern } from './lattice';
import {
  perimeter, pieceSection, type PrintSection,
} from './filament';
import { combinedBounds, signedArea, ensurePositiveWinding } from '../geometry/polygon';
import type { BoundingBox, Polygon, SilhouetteContour, Vec2 } from '../geometry/types';
import type { CompiledPuzzle } from '../puzzles/types';
import { PIECE_DEFINITIONS } from '../tangram/pieces';
import {
  offsetSimplePolygon,
  triangulatePolygonWithHoles,
  unionSimplePolygons,
} from './polygonOps';

export type StlExportStyle = 'tray' | 'stencil' | 'pieces';

export interface StlParameters {
  readonly basePattern: BasePattern;
  readonly outerShape: 'rectangular' | 'contour';
  readonly contourWidthMm: number;
  readonly style: StlExportStyle;
  /** Physical side length (mm) of the assembled 4x4 Tangram square (typical: 75–150 mm). */
  readonly baseSquareSizeMm: number;
  /** Depth of the puzzle pocket or thickness of printed pieces (mm). */
  readonly pocketDepthMm: number;
  /** Floor thickness underneath the pocket for 'tray' style (mm). */
  readonly baseThicknessMm: number;
  /** Rectangular rim width around the puzzle pocket (mm, typical: 6–15 mm). */
  readonly wallWidthMm: number;
  /** XY clearance offset added outward to puzzle pockets for easy physical fit (mm, typical: 0.25–0.5 mm). */
  readonly clearanceMm: number;
}

export const DEFAULT_STL_PARAMETERS: StlParameters = {
  basePattern: 'solid',
  outerShape: 'contour',
  contourWidthMm: 3,
  style: 'tray',
  baseSquareSizeMm: 75,
  pocketDepthMm: 2.0,
  baseThicknessMm: 2.0,
  wallWidthMm: 10.0,
  clearanceMm: 0.35,
};

/** Supported physical side length of the assembled square, shared by STL and paper exports. */
export const SQUARE_SIZE_RANGE_MM = { min: 40, max: 260 } as const;

export interface Vec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface Triangle3D {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly c: Vec3;
}

export interface StlExportResult {
  readonly sections: readonly PrintSection[];
  readonly frame?: {
    readonly volumeMm3: number;
    readonly parts: number;
  };
  /** Enclosed gaps an open stencil cannot reproduce, since nothing would hold their walls in place. */
  readonly unsupportedGaps: number;
  readonly buffer: ArrayBuffer;
  readonly triangleCount: number;
  readonly dimensionsMm: {
    readonly width: number;
    readonly height: number;
    readonly depth: number;
  };
  readonly pocketContourMm: SilhouetteContour;
  readonly outerRectMm: BoundingBox | null;
  readonly filename: string;
}

export function clampStlParameters(params: StlParameters): StlParameters {
  return {
    basePattern: params.basePattern,
    outerShape: params.outerShape,
    contourWidthMm: clamp(params.contourWidthMm, 1, 10),
    style: params.style,
    baseSquareSizeMm: clamp(params.baseSquareSizeMm, SQUARE_SIZE_RANGE_MM.min, SQUARE_SIZE_RANGE_MM.max),
    pocketDepthMm: clamp(params.pocketDepthMm, 1.5, 20),
    baseThicknessMm: clamp(params.baseThicknessMm, 0.8, 12),
    wallWidthMm: clamp(params.wallWidthMm, 4, 30),
    clearanceMm: clamp(params.clearanceMm, 0.05, 1.5),
  };
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, val));
}

/**
 * Converts a puzzle's SVG-space polygons (Y-down, canonical 4x4 square) into 3D-printer
 * build-plate coordinates in millimeters (Y-up, centered at origin) and expands each piece
 * outward by `clearanceMm` before planar union so pinch-point contacts become manifold openings.
 */
export function computePhysicalPocketContour(
  puzzle: CompiledPuzzle,
  baseSquareSizeMm: number,
  clearanceMm: number,
): SilhouetteContour {
  const scaleMmPerUnit = baseSquareSizeMm / 4;
  // Minimum micro-clearance of 0.05 mm ensures pinch-point contacts fuse cleanly into 2-manifold walls.
  const effectiveClearance = Math.max(clearanceMm, 0.05);

  const offsetRing = (ring: Polygon, offsetMm: number): Polygon =>
    offsetSimplePolygon(
      ensurePositiveWinding(
        ring.map((v) => ({
          x: v.x * scaleMmPerUnit,
          y: -v.y * scaleMmPerUnit, // Flip Y so the printed tray matches screen orientation
        })),
      ),
      offsetMm,
    );

  const pocket = unionSimplePolygons(
    puzzle.silhouetteContour.outerRings.map((ring) => offsetRing(ring, effectiveClearance)),
  );
  // Fully enclosed voids become raised islands, shrunk so the surrounding pieces keep their clearance.
  const islands = puzzle.silhouetteContour.holeRings.map((ring) => [
    ...offsetRing(ring, -effectiveClearance),
  ].reverse());
  return { outerRings: pocket.outerRings, holeRings: [...pocket.holeRings, ...islands] };
}

/**
 * Adds a vertical wall strip along a directed 2D ring between zBottom and zTop.
 * For a CCW ring, normals face OUTWARD (right of edge a->b).
 * For a CW ring (hole or pocket inner wall), normals face INWARD (right of edge a->b).
 */
function appendVerticalWalls(
  triangles: Triangle3D[],
  ring: Polygon,
  zBottom: number,
  zTop: number,
): void {
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % n]!;
    const aBot: Vec3 = { x: a.x, y: a.y, z: zBottom };
    const bBot: Vec3 = { x: b.x, y: b.y, z: zBottom };
    const bTop: Vec3 = { x: b.x, y: b.y, z: zTop };
    const aTop: Vec3 = { x: a.x, y: a.y, z: zTop };

    // Outward normal = (b - a) x (0, 0, 1) = (dy, -dx, 0)
    triangles.push({ a: aBot, b: bBot, c: bTop });
    triangles.push({ a: aBot, b: bTop, c: aTop });
  }
}

/**
 * Appends a horizontal triangulated cap at height `z`.
 * When `facingUp` is true, normal is (0, 0, +1) (CCW); when false, normal is (0, 0, -1) (CW).
 */
function appendHorizontalCap(
  triangles: Triangle3D[],
  outerCCW: Polygon,
  holesCW: readonly Polygon[],
  z: number,
  facingUp: boolean,
  grid = false,
): void {
  const { vertices, triangles: tris } = triangulatePolygonWithHoles(outerCCW, holesCW, grid);
  for (const [i0, i1, i2] of tris) {
    const p0 = vertices[i0]!;
    const p1 = vertices[i1]!;
    const p2 = vertices[i2]!;
    const v0: Vec3 = { x: p0.x, y: p0.y, z };
    const v1: Vec3 = { x: p1.x, y: p1.y, z };
    const v2: Vec3 = { x: p2.x, y: p2.y, z };

    if (facingUp) {
      triangles.push({ a: v0, b: v1, c: v2 });
    } else {
      triangles.push({ a: v0, b: v2, c: v1 });
    }
  }
}

function pointInsidePolygon(pt: Vec2, poly: Polygon): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i]!.x;
    const yi = poly[i]!.y;
    const xj = poly[j]!.x;
    const yj = poly[j]!.y;
    const intersect =
      yi > pt.y !== yj > pt.y &&
      pt.x < ((xj - xi) * (pt.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Generates a watertight, slicer-ready binary STL mesh for a puzzle (tray or stencil)
 * or for the matching 7-piece physical Tangram set.
 */
export function generatePuzzleStl(
  puzzle: CompiledPuzzle,
  rawParams: StlParameters,
): StlExportResult {
  const params = clampStlParameters(rawParams);

  if (params.style === 'pieces') {
    return generateSevenPiecesSetStl(params);
  }

  const pocketContour = computePhysicalPocketContour(
    puzzle,
    params.baseSquareSizeMm,
    params.clearanceMm,
  );
  const pocketBounds = combinedBounds(pocketContour.outerRings);

  const rectangle: BoundingBox = {
    minX: pocketBounds.minX - params.wallWidthMm,
    minY: pocketBounds.minY - params.wallWidthMm,
    maxX: pocketBounds.maxX + params.wallWidthMm,
    maxY: pocketBounds.maxY + params.wallWidthMm,
    width: pocketBounds.width + params.wallWidthMm * 2,
    height: pocketBounds.height + params.wallWidthMm * 2,
  };

  const footprint = params.outerShape === 'contour'
    ? unionSimplePolygons(pocketContour.outerRings.map((ring) =>
        offsetSimplePolygon(ring, params.contourWidthMm),
      )).outerRings
    : [[
        { x: rectangle.minX, y: rectangle.minY },
        { x: rectangle.maxX, y: rectangle.minY },
        { x: rectangle.maxX, y: rectangle.maxY },
        { x: rectangle.minX, y: rectangle.maxY },
      ]];

  const outerRectBounds = combinedBounds(footprint);
  const shiftRing = (ring: Polygon): Polygon =>
    ring.map(({ x, y }) => ({ x: x - outerRectBounds.minX, y: y - outerRectBounds.minY }));

  const shiftedOuterPockets = pocketContour.outerRings.map(shiftRing);
  const shiftedHoleIslands = pocketContour.holeRings.map(shiftRing);

  // Reversed outer pocket rings (CW) serve as holes in the top rim and as inward-facing pocket walls.
  const pocketHolesCW: Polygon[] = shiftedOuterPockets.map((ring) => [...ring].reverse());
  // Reversed island rings (CCW) serve as solid raised island caps and outward-facing island walls.
  const islandOuterCCW: Polygon[] = shiftedHoleIslands.map((ring) => [...ring].reverse());

  // Contour trays outline each gap with a wall and leave its middle open right through the base.
  const windowsCW: Polygon[] = params.style === 'tray' && params.outerShape === 'contour'
    ? islandOuterCCW
        .flatMap((island) => islandWindows(island, params.contourWidthMm))
        .map((ring) => [...ring].reverse())
    : [];

  const triangles: Triangle3D[] = [];
  const totalHeightMm =
    params.style === 'tray'
      ? params.baseThicknessMm + params.pocketDepthMm
      : params.pocketDepthMm;

  const grid = params.style === 'tray' && params.basePattern !== 'solid';
  const holes = grid
    ? latticeOpenings(shiftedOuterPockets, shiftedHoleIslands, params.baseSquareSizeMm, params.basePattern)
    : [];
  for (const hole of holes) appendVerticalWalls(triangles, hole, 0, params.baseThicknessMm);
  for (const window of windowsCW) appendVerticalWalls(triangles, window, 0, totalHeightMm);

  for (const ring of footprint) {
    const outer = shiftRing(ring);
    const openings = pocketHolesCW.filter((hole) => pointInsidePolygon(hole[0]!, outer));
    const bottom = params.style === 'tray'
      ? [...holes, ...windowsCW].filter((hole) => pointInsidePolygon(hole[0]!, outer)) : openings;
    appendHorizontalCap(triangles, outer, bottom, 0, false, grid);
    appendVerticalWalls(triangles, outer, 0, totalHeightMm);
    appendHorizontalCap(triangles, outer, openings, totalHeightMm, true);
  }

  if (params.style === 'tray') {
    const zBase = params.baseThicknessMm;

    // 4. Pocket floor at z = zBase & pocket inner walls
    for (let i = 0; i < shiftedOuterPockets.length; i++) {
      const pocketCCW = shiftedOuterPockets[i]!;
      const pocketCW = pocketHolesCW[i]!;
      // Find any island holes strictly inside this pocket ring
      const floorHoles = [...shiftedHoleIslands, ...holes].filter(
        (hole) => hole.length > 0 && pointInsidePolygon(hole[0]!, pocketCCW),
      );

      appendHorizontalCap(triangles, pocketCCW, floorHoles, zBase, true, grid);
      appendVerticalWalls(triangles, pocketCW, zBase, totalHeightMm);
    }

    // 5. Raised interior islands (e.g., for puzzles with enclosed holes)
    for (const islandCCW of islandOuterCCW) {
      const windows = windowsCW.filter((window) => pointInsidePolygon(window[0]!, islandCCW));
      appendHorizontalCap(triangles, islandCCW, windows, totalHeightMm, true);
      appendVerticalWalls(triangles, islandCCW, zBase, totalHeightMm);
    }
  } else {
    for (const pocketCW of pocketHolesCW) {
      appendVerticalWalls(triangles, pocketCW, 0, totalHeightMm);
    }
  }

  const headerText = `Tangram ${puzzle.code} ${puzzle.id} (${params.style}) ${params.baseSquareSizeMm}mm`;
  const buffer = encodeBinaryStl(triangles, headerText);
  const slug = `${puzzle.code.toLowerCase()}-${puzzle.id}-${params.style}-${params.outerShape}${grid ? '-' + params.basePattern : ''}-${Math.round(params.baseSquareSizeMm)}mm.stl`;

  const area = (rings: readonly Polygon[]) =>
    rings.reduce((sum, ring) => sum + signedArea(ring), 0);
  const opening = area(shiftedOuterPockets);
  const trayPocket = opening + area(shiftedHoleIslands);
  const cutout = params.style === 'tray' ? trayPocket : opening;

  // Split the model vertically into the full-height rim and the exposed floor.
  const removedArea = -area(holes); // Clockwise holes have negative signed area.
  const outerArea = area(footprint) + area(windowsCW);
  const rimLength = perimeter(footprint) + perimeter(shiftedOuterPockets)
    + (params.style === 'tray' ? perimeter(shiftedHoleIslands) + perimeter(windowsCW) : 0);

  return {
    sections: [
      { area: outerArea - cutout, perimeter: rimLength, height: totalHeightMm },
      { area: cutout - removedArea, perimeter: perimeter(holes), height: totalHeightMm - params.pocketDepthMm },
    ],
    frame: {
      volumeMm3: outerArea * totalHeightMm - cutout * params.pocketDepthMm - removedArea * params.baseThicknessMm,
      parts: footprint.length,
    },
    unsupportedGaps: params.style === 'stencil' ? shiftedHoleIslands.length : 0,
    buffer,
    triangleCount: triangles.length,
    dimensionsMm: {
      width: round2(outerRectBounds.width),
      height: round2(outerRectBounds.height),
      depth: round2(totalHeightMm),
    },
    pocketContourMm: pocketContour,
    outerRectMm: outerRectBounds,
    filename: slug,
  };
}

/**
 * Generates a watertight binary STL plate containing all 7 standard Tangram pieces
 * laid out cleanly side-by-side with printing gaps.
 */
function generateSevenPiecesSetStl(params: StlParameters): StlExportResult {
  const scaleMmPerUnit = params.baseSquareSizeMm / 4;
  const gapMm = 4;
  const triangles: Triangle3D[] = [];
  const placedPolys: Polygon[] = [];

  let cursorX = 0;
  let cursorY = 0;
  let rowHeight = 0;
  const maxRowWidth = params.baseSquareSizeMm * 1.45;

  for (const def of PIECE_DEFINITIONS) {
    const mmPoly = ensurePositiveWinding(
      def.localVertices.map((v) => ({
        x: v.x * scaleMmPerUnit,
        y: -v.y * scaleMmPerUnit,
      })),
    );
    const bounds = combinedBounds([mmPoly]);

    if (cursorX > 0 && cursorX + bounds.width > maxRowWidth) {
      cursorX = 0;
      cursorY += rowHeight + gapMm;
      rowHeight = 0;
    }

    const shifted: Polygon = mmPoly.map((v) => ({
      x: v.x - bounds.minX + cursorX,
      y: v.y - bounds.minY + cursorY,
    }));

    placedPolys.push(shifted);
    appendHorizontalCap(triangles, shifted, [], 0, false);
    appendHorizontalCap(triangles, shifted, [], params.pocketDepthMm, true);
    appendVerticalWalls(triangles, shifted, 0, params.pocketDepthMm);

    cursorX += bounds.width + gapMm;
    rowHeight = Math.max(rowHeight, bounds.height);
  }

  const totalBounds = combinedBounds(placedPolys);
  const headerText = `Tangram 7-Piece Set ${params.baseSquareSizeMm}mm x ${params.pocketDepthMm}mm`;
  const buffer = encodeBinaryStl(triangles, headerText);

  return {
    sections: placedPolys.map((piece) => pieceSection(piece, params.pocketDepthMm)),
    unsupportedGaps: 0,
    buffer,
    triangleCount: triangles.length,
    dimensionsMm: {
      width: round2(totalBounds.width),
      height: round2(totalBounds.height),
      depth: round2(params.pocketDepthMm),
    },
    pocketContourMm: { outerRings: placedPolys, holeRings: [] },
    outerRectMm: totalBounds,
    filename: `tangram-7-piece-set-${Math.round(params.baseSquareSizeMm)}mm.stl`,
  };
}

/**
 * Encodes a list of 3D triangles into the standard little-endian Binary STL format
 * (80-byte ASCII header + 4-byte uint32 count + 50 bytes per facet).
 */
export function encodeBinaryStl(
  triangles: readonly Triangle3D[],
  headerText = 'Tangram Binary STL',
): ArrayBuffer {
  const byteLength = 84 + triangles.length * 50;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // Write 80-byte header (must not start with "solid " so slicers treat it strictly as binary STL)
  const safeHeader = headerText.startsWith('solid') ? `TS ${headerText}` : headerText;
  for (let i = 0; i < Math.min(80, safeHeader.length); i++) {
    bytes[i] = safeHeader.charCodeAt(i) & 0x7f;
  }

  view.setUint32(80, triangles.length, true);

  let offset = 84;
  for (const tri of triangles) {
    const ux = tri.b.x - tri.a.x;
    const uy = tri.b.y - tri.a.y;
    const uz = tri.b.z - tri.a.z;
    const vx = tri.c.x - tri.a.x;
    const vy = tri.c.y - tri.a.y;
    const vz = tri.c.z - tri.a.z;

    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen > 1e-12) {
      nx /= nLen;
      ny /= nLen;
      nz /= nLen;
    }

    // Facet normal
    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);
    // Vertex 1
    view.setFloat32(offset + 12, tri.a.x, true);
    view.setFloat32(offset + 16, tri.a.y, true);
    view.setFloat32(offset + 20, tri.a.z, true);
    // Vertex 2
    view.setFloat32(offset + 24, tri.b.x, true);
    view.setFloat32(offset + 28, tri.b.y, true);
    view.setFloat32(offset + 32, tri.b.z, true);
    // Vertex 3
    view.setFloat32(offset + 36, tri.c.x, true);
    view.setFloat32(offset + 40, tri.c.y, true);
    view.setFloat32(offset + 44, tri.c.z, true);
    // Attribute byte count
    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  return buffer;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
