import { DEFAULT_FILAMENT } from '../core/stl/filament';
import { describe, expect, it } from 'vitest';
import { createCustomTheme, DEFAULT_THEME, PUZZLE_CATALOG } from '../core';
import {
  createDefaultUserData,
  createLocalUserDataRepository,
  parsePersistedUserData,
  type KeyValueStorage,
  type PersistedUserData,
} from './userDataStore';

function createMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

describe('local user data repository', () => {
  it('returns sensible defaults when storage is empty or unavailable', () => {
    const emptyRepo = createLocalUserDataRepository(createMemoryStorage());
    expect(emptyRepo.load()).toEqual(createDefaultUserData());

    const nullRepo = createLocalUserDataRepository(null);
    expect(nullRepo.load()).toEqual(createDefaultUserData());
  });

  it('persists and reloads completions, custom themes, active theme, and preferences', () => {
    const storage = createMemoryStorage();
    const repo = createLocalUserDataRepository(storage);
    const customTheme = createCustomTheme('My Maple Set', DEFAULT_THEME.colors, 'custom-maple');

    const toSave: PersistedUserData = {
      version: 1,
      completions: {
        'classic-square': {
          puzzleId: 'classic-square',
          completedAt: '2026-12-14T00:00:00.000Z',
          solveCount: 3,
          digitalSolveCount: 2,
          physicalSolveCount: 1,
        },
      },
      boardProgress: {
        'sailing-boat': PUZZLE_CATALOG.find((p) => p.id === 'sailing-boat')!.referenceSolution.map(
          (p) => ({ ...p, x: Number(p.x.toFixed(2)), y: Number(p.y.toFixed(2)) }),
        ),
      },
      activeThemeId: customTheme.id,
      customThemes: [customTheme],
      preferences: {
        snapEnabled: false,
        rotationStepDeg: 15,
        lastPuzzleId: 'sailing-boat',
        solveMode: 'physical',
        stlParameters: {
          filament: { ...DEFAULT_FILAMENT, material: 'PETG', infill: 25, pricePerKg: 23 },
          style: 'stencil',
          outerShape: 'rectangular',
          contourWidthMm: 2,
          baseSquareSizeMm: 120,
          pocketDepthMm: 5,
          baseThicknessMm: 2.5,
          wallWidthMm: 12,
          clearanceMm: 0.4,
        },
      },
    };

    repo.save(toSave);
    expect(repo.load()).toEqual(toSave);

    repo.clear();
    expect(repo.load()).toEqual(createDefaultUserData());
  });

  it('recovers gracefully from corrupted JSON or unknown puzzle IDs', () => {
    expect(parsePersistedUserData('{not valid json')).toEqual(createDefaultUserData());

    const partial = parsePersistedUserData(
      JSON.stringify({
        version: 1,
        completions: {
          'classic-square': { puzzleId: 'classic-square', completedAt: '2026-12-14T01:00:00Z', solveCount: 1 },
          'deleted-puzzle-id': { puzzleId: 'deleted-puzzle-id', completedAt: '2026-12-14T01:00:00Z', solveCount: 1 },
        },
        boardProgress: {
          'classic-square': [{ pieceId: 'square', x: 1, y: 1, rotationDeg: 0, flipped: false }],
          'deleted-puzzle-id': [],
        },
        customThemes: [
          { id: 'studio-classic', name: 'Bad BuiltIn Override', colors: {} },
          { id: 'custom-ok', name: 'My Acrylic Set', colors: { square: '#ff00aa' } },
        ],
        preferences: {
          snapEnabled: true,
          rotationStepDeg: 99,
          lastPuzzleId: 'nonexistent',
        },
      }),
    );

    expect(Object.keys(partial.completions)).toEqual(['classic-square']);
    expect(partial.boardProgress).toEqual({});
    expect(partial.customThemes).toHaveLength(1);
    expect(partial.customThemes[0]!.id).toBe('custom-ok');
    expect(partial.customThemes[0]!.colors.square).toBe('#FF00AA');
    expect(partial.preferences.rotationStepDeg).toBe(45);
    expect(partial.preferences.lastPuzzleId).toBe('classic-square');
    expect(partial.preferences.locale).toBeUndefined();
  });

  it('persists valid locale preferences and ignores unsupported locale values', () => {
    const storage = createMemoryStorage();
    const repo = createLocalUserDataRepository(storage);
    const data = createDefaultUserData();
    const withTurkish: PersistedUserData = {
      ...data,
      preferences: {
        ...data.preferences,
        locale: 'tr',
      },
    };

    repo.save(withTurkish);
    expect(repo.load().preferences.locale).toBe('tr');

    const invalidLocale = parsePersistedUserData(
      JSON.stringify({
        version: 1,
        preferences: { locale: 'xx' },
      }),
    );
    expect(invalidLocale.preferences.locale).toBeUndefined();
  });
});
