import { describe, expect, it } from 'vitest';
import { getPuzzleById } from '../puzzles/catalog';
import { estimateFilament } from './filament';
import { DEFAULT_STL_PARAMETERS, generatePuzzleStl } from './stlGenerator';

describe('default PLA estimates', () => {
  it('counts solid skins and narrow walls without double counting overlaps', () => {
    const estimate = estimateFilament([
      { area: 1000, perimeter: 0, height: 1 },
      { area: 100, perimeter: 202, height: 10 },
    ]);
    expect(estimate.grams).toBeCloseTo(2.48);
    expect(estimate.meters).toBeCloseTo(2 / (Math.PI * 0.875 ** 2));
  });

  it('applies 15% infill only inside the walls and skins', () => {
    const estimate = estimateFilament([{ area: 10000, perimeter: 400, height: 4 }]);
    const core = (10000 - 400 * 0.8) * (4 - 1.6);
    expect(estimate.grams).toBeCloseTo((40000 - core * 0.85) * 1.24 / 1000);
  });

  it('estimates usage for trays, stencils and pieces', () => {
    const square = getPuzzleById('classic-square')!;
    const usage = (style: 'tray' | 'stencil' | 'pieces') =>
      estimateFilament(generatePuzzleStl(square, { ...DEFAULT_STL_PARAMETERS, style }).sections);
    expect(usage('tray').grams).toBeGreaterThan(usage('stencil').grams);
    expect(usage('stencil').grams).toBeGreaterThan(0);
    expect(usage('pieces').meters).toBeGreaterThan(0);
  });
});
