import { distance, signedArea } from '../geometry/polygon';
import type { Polygon } from '../geometry/types';

export interface PrintSection {
  readonly area: number;
  readonly perimeter: number;
  readonly height: number;
}

export function perimeter(rings: readonly Polygon[]) {
  return rings.reduce((sum, ring) => sum + ring.reduce((length, point, i) =>
    length + distance(point, ring[(i + 1) % ring.length]!), 0), 0);
}

export function pieceSection(piece: Polygon, height: number): PrintSection {
  return { area: signedArea(piece), perimeter: perimeter([piece]), height };
}

export function estimateFilament(sections: readonly PrintSection[]) {
  // Typical PLA profile, with two perimeter lines and four solid layers on each face.
  const wall = 2 * 0.4;
  const skins = 2 * 4 * 0.2;
  const infill = 0.15;
  const densityGPerCm3 = 1.24;
  const diameterMm = 1.75;
  let volumeMm3 = 0;
  for (const { area, perimeter, height } of sections) {
    // Approximate perimeter strips and cap their area when opposite walls overlap.
    const coreArea = Math.max(0, area - perimeter * wall);
    const coreHeight = Math.max(0, height - skins);
    volumeMm3 += area * height - coreArea * coreHeight * (1 - infill);
  }
  const grams = volumeMm3 * densityGPerCm3 / 1000;
  return {
    grams,
    meters: volumeMm3 / (Math.PI * (diameterMm / 2) ** 2) / 1000,
  };
}
