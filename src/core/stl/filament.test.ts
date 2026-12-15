import { describe, expect, it } from 'vitest';
import { getPuzzleById } from '../puzzles/catalog';
import { DEFAULT_FILAMENT, estimateFilament, sanitizeFilament } from './filament';
import { DEFAULT_STL_PARAMETERS, generatePuzzleStl } from './stlGenerator';

describe('filament estimates', () => {
  const square = getPuzzleById('classic-square')!;
  const pieces = generatePuzzleStl(square, { ...DEFAULT_STL_PARAMETERS, style: 'pieces' });

  it('converts 40 cm³ of solid PLA into mass, filament length and cost', () => {
    const settings = { ...DEFAULT_FILAMENT, infill: 100, pricePerKg: 20 };
    const result = estimateFilament(pieces.sections, settings);
    expect(result.grams).toBeCloseTo(49.6);
    expect(result.meters).toBeCloseTo(40 / (Math.PI * 0.875 ** 2));
    expect(result.cost).toBeCloseTo(0.992, 3);
    const thick = estimateFilament(pieces.sections, { ...settings, diameter: 2.85 });
    expect(thick.grams).toBe(result.grams);
    expect(thick.meters).toBeLessThan(result.meters);
    const petg = estimateFilament(pieces.sections, { ...settings, material: 'PETG' });
    expect(petg.grams).toBeCloseTo(50.8);
    expect(petg.meters).toBe(result.meters);
  });

  it('keeps walls and skins solid even at zero infill', () => {
    const empty = { ...DEFAULT_FILAMENT, infill: 0 };
    const stencil = generatePuzzleStl(square, {
      ...DEFAULT_STL_PARAMETERS, style: 'stencil', contourWidthMm: 1,
    });
    expect(estimateFilament(stencil.sections, empty).grams)
      .toBeCloseTo(stencil.frame!.volumeMm3 * 1.24 / 1000);
    const thin = [{ area: 1000, perimeter: 0, height: 1 }];
    expect(estimateFilament(thin, empty).grams).toBeCloseTo(1.24);
    const hollow = estimateFilament(pieces.sections, empty).grams;
    for (const patch of [{ loops: 3 }, { layerHeight: 0.25 }, { infill: 20 }]) {
      expect(estimateFilament(pieces.sections, { ...empty, ...patch }).grams).toBeGreaterThan(hollow);
    }
  });

  it('estimates less filament for a contour stencil than a rectangular tray', () => {
    const tray = generatePuzzleStl(square, { ...DEFAULT_STL_PARAMETERS, outerShape: 'rectangular' });
    const stencil = generatePuzzleStl(square, { ...DEFAULT_STL_PARAMETERS, style: 'stencil' });
    expect(estimateFilament(stencil.sections, DEFAULT_FILAMENT).grams)
      .toBeLessThan(estimateFilament(tray.sections, DEFAULT_FILAMENT).grams);
  });

  it('handles old and invalid saved preferences', () => {
    expect(sanitizeFilament(undefined)).toEqual(DEFAULT_FILAMENT);
    expect(sanitizeFilament({ material: 'unknown', diameter: 0, pricePerKg: -2, loops: NaN }))
      .toEqual(DEFAULT_FILAMENT);
  });
});
