import { afterEach, describe, expect, it } from 'vitest';
import { getPuzzleById, PUZZLE_CATALOG } from '../puzzles/catalog';
import { estimateFilament } from './filament';
import { DEFAULT_STL_PARAMETERS, generatePuzzleStl } from './stlGenerator';

interface ParsedFacet {
  readonly normal: [number, number, number];
  readonly a: [number, number, number];
  readonly b: [number, number, number];
  readonly c: [number, number, number];
}

function parseBinaryStl(buffer: ArrayBuffer): { header: string; facets: ParsedFacet[] } {
  const bytes = new Uint8Array(buffer);
  const header = new TextDecoder().decode(bytes.slice(0, 80));
  const view = new DataView(buffer);
  const count = view.getUint32(80, true);
  expect(buffer.byteLength).toBe(84 + count * 50);

  const facets: ParsedFacet[] = [];
  let offset = 84;
  for (let i = 0; i < count; i++) {
    const readVec = (o: number): [number, number, number] => [
      view.getFloat32(o, true),
      view.getFloat32(o + 4, true),
      view.getFloat32(o + 8, true),
    ];
    facets.push({
      normal: readVec(offset),
      a: readVec(offset + 12),
      b: readVec(offset + 24),
      c: readVec(offset + 36),
    });
    offset += 50;
  }

  return { header, facets };
}

function assertWatertightManifoldMesh(buffer: ArrayBuffer): {
  triangleCount: number;
  volumeMm3: number;
} {
  const { header, facets } = parseBinaryStl(buffer);
  expect(header.startsWith('solid')).toBe(false);
  expect(facets.length).toBeGreaterThan(0);

  const keyOf = (v: [number, number, number]) =>
    `${Math.round(v[0] * 1000)},${Math.round(v[1] * 1000)},${Math.round(v[2] * 1000)}`;

  const directedEdgeCounts = new Map<string, number>();
  let signedVolume6 = 0;

  for (const facet of facets) {
    const [nx, ny, nz] = facet.normal;
    expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1, 3);

    const ka = keyOf(facet.a);
    const kb = keyOf(facet.b);
    const kc = keyOf(facet.c);
    expect(ka).not.toBe(kb);
    expect(kb).not.toBe(kc);
    expect(kc).not.toBe(ka);

    for (const [u, v] of [
      [ka, kb],
      [kb, kc],
      [kc, ka],
    ] as const) {
      const k = `${u}|${v}`;
      directedEdgeCounts.set(k, (directedEdgeCounts.get(k) ?? 0) + 1);
    }

    // Signed volume contribution: dot(a, cross(b, c))
    const cx = facet.b[1] * facet.c[2] - facet.b[2] * facet.c[1];
    const cy = facet.b[2] * facet.c[0] - facet.b[0] * facet.c[2];
    const cz = facet.b[0] * facet.c[1] - facet.b[1] * facet.c[0];
    signedVolume6 += facet.a[0] * cx + facet.a[1] * cy + facet.a[2] * cz;
  }

  // Strict 2-manifold watertightness: every directed half-edge occurs once and has exactly one opposite twin
  let unmatchedEdges = 0;
  let duplicateEdges = 0;
  for (const [edge, count] of directedEdgeCounts.entries()) {
    if (count !== 1) duplicateEdges++;
    const [u, v] = edge.split('|');
    if (directedEdgeCounts.get(`${v}|${u}`) !== 1) {
      unmatchedEdges++;
    }
  }

  expect(duplicateEdges).toBe(0);
  expect(unmatchedEdges).toBe(0);

  const volumeMm3 = signedVolume6 / 6;
  expect(volumeMm3).toBeGreaterThan(0);

  return { triangleCount: facets.length, volumeMm3 };
}

describe('parametric binary STL generator', () => {
  // These tests are synchronous and can exceed a minute in total on CI. Yield between them so the
  // worker can answer Vitest, which otherwise fails the run with an "onTaskUpdate" timeout.
  afterEach(() => new Promise<void>((resolve) => setTimeout(resolve)));

  it('defaults to a 75 mm square with 2 mm pieces and a 2 mm tray floor', () => {
    const square = getPuzzleById('classic-square')!;
    for (const style of ['pieces', 'stencil', 'tray'] as const) {
      const result = generatePuzzleStl(square, { ...DEFAULT_STL_PARAMETERS, style });
      if (style === 'pieces') {
        expect(assertWatertightManifoldMesh(result.buffer).volumeMm3).toBeCloseTo(75 * 75 * 2, 1);
      }
      const heights = parseBinaryStl(result.buffer).facets.flatMap(({ a, b, c }) => [a[2], b[2], c[2]]);
      expect([...new Set(heights)].sort()).toEqual(style === 'tray' ? [0, 2, 4] : [0, 2]);
    }
  });

  it('generates exact dimensions and volume for Classic Square 100mm recessed tray', () => {
    const square = getPuzzleById('classic-square')!;
    const result = generatePuzzleStl(square, {
      ...DEFAULT_STL_PARAMETERS,
      outerShape: 'rectangular',
      style: 'tray',
      baseSquareSizeMm: 100,
      pocketDepthMm: 4,
      baseThicknessMm: 2,
      wallWidthMm: 10,
      clearanceMm: 0.35,
    });

    // Pocket is 100 + 2 * 0.35 = 100.7 mm; outer box adds 2 * 10 = 120.7 mm; total depth = 6 mm
    expect(result.dimensionsMm.width).toBeCloseTo(120.7, 1);
    expect(result.dimensionsMm.height).toBeCloseTo(120.7, 1);
    expect(result.dimensionsMm.depth).toBeCloseTo(6.0, 1);

    const { volumeMm3 } = assertWatertightManifoldMesh(result.buffer);
    const expectedVol = 120.7 * 120.7 * 6 - 100.7 * 100.7 * 4;
    expect(volumeMm3).toBeCloseTo(expectedVol, -1);
  });

  it('generates a watertight printable 7-piece Tangram set with exact total volume', () => {
    const square = getPuzzleById('classic-square')!;
    const result = generatePuzzleStl(square, {
      ...DEFAULT_STL_PARAMETERS,
      style: 'pieces',
      baseSquareSizeMm: 100,
      pocketDepthMm: 4,
    });

    const { volumeMm3 } = assertWatertightManifoldMesh(result.buffer);
    // 7 pieces tile a 100 x 100 mm square of thickness 4 mm => exact volume 40,000 mm^3!
    expect(volumeMm3).toBeCloseTo(40000, -1);
  });

  it('opens up the narrow butterfly wings while retaining a supporting lattice', () => {
    const butterfly = getPuzzleById('monarch-butterfly')!;
    for (const baseSquareSizeMm of [50, 100, 200]) {
      const params = { ...DEFAULT_STL_PARAMETERS, baseSquareSizeMm };
      const solid = generatePuzzleStl(butterfly, params);
      const light = generatePuzzleStl(butterfly, { ...params, basePattern: 'honeycomb' });
      const remaining = light.sections[1]!.area / solid.sections[1]!.area;
      expect(remaining).toBeGreaterThan(0.15);
      expect(remaining).toBeLessThan(baseSquareSizeMm === 50 ? 0.55 : 0.4);
      assertWatertightManifoldMesh(light.buffer);
    }
  });

  it('ignores the saved grid preference for open stencils and pieces', () => {
    const puzzle = getPuzzleById('classic-square')!;
    for (const style of ['stencil', 'pieces'] as const) {
      const params = { ...DEFAULT_STL_PARAMETERS, style };
      const standard = generatePuzzleStl(puzzle, params);
      const grid = generatePuzzleStl(puzzle, { ...params, basePattern: 'honeycomb' });
      expect(grid.buffer).toEqual(standard.buffer);
      expect(grid.filename).toBe(standard.filename);
    }
  });

  it('walls off every enclosed gap so pieces cannot be placed there', () => {
    const hollow = PUZZLE_CATALOG.filter((p) => p.silhouetteContour.holeRings.length > 0);
    expect(hollow.map((p) => p.id)).toEqual(
      expect.arrayContaining(['square-courtyard', 'gothic-arch', 'school-backpack']),
    );
    for (const puzzle of hollow) {
      for (const [baseSquareSizeMm, clearanceMm] of [[40, 1.5], [75, 0.35], [260, 0.05]] as const) {
        const params = { ...DEFAULT_STL_PARAMETERS, baseSquareSizeMm, clearanceMm };
        const tray = generatePuzzleStl(puzzle, params);
        const top = tray.dimensionsMm.depth;
        const { volumeMm3 } = assertWatertightManifoldMesh(tray.buffer);
        expect(tray.frame?.volumeMm3 ?? 0).toBeCloseTo(volumeMm3, 0);

        // The only full-height surface away from the rim is the wall filling the gap.
        const scale = baseSquareSizeMm / 4;
        const ring = puzzle.silhouetteContour.holeRings[0]!;
        const xs = ring.map((v) => v.x * scale - tray.outerRectMm!.minX);
        const ys = ring.map((v) => -v.y * scale - tray.outerRectMm!.minY);
        const raised = parseBinaryStl(tray.buffer).facets.filter((f) =>
          [f.a, f.b, f.c].every(([x, y, z]) =>
            Math.abs(z - top) < 1e-3 &&
            x > Math.min(...xs) && x < Math.max(...xs) &&
            y > Math.min(...ys) && y < Math.max(...ys)));
        expect(raised.length, puzzle.code).toBeGreaterThan(0);
      }
    }
  });

  for (const puzzle of PUZZLE_CATALOG) {
    it.each(['honeycomb', 'square', 'diagonal', 'triangular'] as const)(`exports watertight %s bases for ${puzzle.code}`, (basePattern) => {
      for (const outerShape of ['rectangular', 'contour'] as const) {
        const params = { ...DEFAULT_STL_PARAMETERS, outerShape };
        const solid = generatePuzzleStl(puzzle, params);
        const result = generatePuzzleStl(puzzle, { ...params, basePattern });
        expect(result.dimensionsMm).toEqual(solid.dimensionsMm);
        expect(estimateFilament(result.sections).grams).toBeLessThan(estimateFilament(solid.sections).grams);
        const { volumeMm3 } = assertWatertightManifoldMesh(result.buffer);
        expect(result.frame?.volumeMm3).toBeCloseTo(volumeMm3, 1);
        expect(result.sections[1]!.perimeter).toBeGreaterThan(0);
      }
    });

    it(`exports watertight frames with accurate volumes for ${puzzle.code} ${puzzle.name}`, () => {
      const rectangle = generatePuzzleStl(puzzle, {
        ...DEFAULT_STL_PARAMETERS,
        outerShape: 'rectangular',
      });
      const baseline = assertWatertightManifoldMesh(rectangle.buffer).volumeMm3;
      for (const style of ['tray', 'stencil'] as const) {
        for (const outerShape of ['rectangular', 'contour'] as const) {
          const result = generatePuzzleStl(puzzle, { ...DEFAULT_STL_PARAMETERS, style, outerShape });
          const { volumeMm3 } = assertWatertightManifoldMesh(result.buffer);
          expect(result.frame?.volumeMm3).toBeCloseTo(volumeMm3, 1);
          if (outerShape === 'contour') expect(volumeMm3).toBeLessThan(baseline);
        }
      }
    });
  }
});
