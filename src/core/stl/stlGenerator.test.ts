import { describe, expect, it } from 'vitest';
import { getPuzzleById, PUZZLE_CATALOG } from '../puzzles/catalog';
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

  for (const puzzle of PUZZLE_CATALOG) {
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
          expect(result.frame?.rectangularTrayMm3).toBeCloseTo(baseline, 1);
          if (outerShape === 'contour') expect(volumeMm3).toBeLessThan(baseline);
        }
      }
    });
  }
});
