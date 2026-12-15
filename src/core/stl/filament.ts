import { distance, signedArea } from '../geometry/polygon';
import type { Polygon } from '../geometry/types';

// Nominal densities in g/cm³. Blends and additives vary by manufacturer.
export const DENSITIES = { PLA: 1.24, PETG: 1.27, ABS: 1.04 } as const;

export interface FilamentSettings {
  readonly material: keyof typeof DENSITIES;
  readonly diameter: number;
  readonly infill: number;
  readonly loops: number;
  readonly layerHeight: number;
  readonly pricePerKg: number;
  readonly currency: 'USD' | 'EUR' | 'TRY';
}

export const DEFAULT_FILAMENT: FilamentSettings = {
  material: 'PLA', diameter: 1.75, infill: 15, loops: 2,
  layerHeight: 0.2, pricePerKg: 0, currency: 'USD',
};

export function sanitizeFilament(raw: unknown): FilamentSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_FILAMENT;
  const values = raw as Record<string, unknown>;
  function number(key: keyof FilamentSettings, min: number, max: number) {
    const value = values[key];
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.min(max, Math.max(min, value))
      : Number(DEFAULT_FILAMENT[key]);
  }
  return {
    material: values.material === 'PETG' || values.material === 'ABS' ? values.material : 'PLA',
    diameter: values.diameter === 2.85 ? 2.85 : 1.75,
    infill: number('infill', 0, 100),
    loops: Math.round(number('loops', 1, 8)),
    layerHeight: number('layerHeight', 0.08, 0.4),
    pricePerKg: number('pricePerKg', 0, 1e7),
    currency: values.currency === 'TRY' || values.currency === 'EUR' ? values.currency : 'USD',
  };
}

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

export function estimateFilament(sections: readonly PrintSection[], settings: FilamentSettings) {
  const wall = settings.loops * 0.4;
  const skins = 2 * 4 * settings.layerHeight;
  let volumeMm3 = 0;
  for (const { area, perimeter, height } of sections) {
    // Approximate perimeter strips and cap their area when opposite walls overlap.
    const coreArea = Math.max(0, area - perimeter * wall);
    const coreHeight = Math.max(0, height - skins);
    volumeMm3 += area * height - coreArea * coreHeight * (1 - settings.infill / 100);
  }
  const grams = volumeMm3 * DENSITIES[settings.material] / 1000;
  return {
    grams,
    meters: volumeMm3 / (Math.PI * (settings.diameter / 2) ** 2) / 1000,
    cost: grams * settings.pricePerKg / 1000,
  };
}
