import { describe, expect, it } from 'vitest';
import { PIECE_IDS } from '../tangram/pieces';
import {
  applyUniformColor,
  BUILT_IN_THEMES,
  createCustomTheme,
  DEFAULT_THEME,
  isValidHexColor,
  renameTheme,
  resolveActiveTheme,
  sanitizeCustomTheme,
  updateThemePieceColor,
} from './themes';

describe('tangram theme domain model', () => {
  it('provides built-in themes with valid hex colors for all 7 pieces', () => {
    expect(BUILT_IN_THEMES.length).toBeGreaterThanOrEqual(4);
    for (const theme of BUILT_IN_THEMES) {
      expect(theme.builtIn).toBe(true);
      for (const pieceId of PIECE_IDS) {
        expect(isValidHexColor(theme.colors[pieceId])).toBe(true);
      }
    }
  });

  it('creates, updates, renames, and resolves custom physical-set themes', () => {
    const custom = createCustomTheme('My Wooden Travel Set', DEFAULT_THEME.colors, 'custom-wood');
    expect(custom.builtIn).toBe(false);
    expect(custom.name).toBe('My Wooden Travel Set');

    const recolored = updateThemePieceColor(custom, 'parallelogram', '#12ab34');
    expect(recolored.colors.parallelogram).toBe('#12AB34');
    expect(recolored.colors.square).toBe(custom.colors.square);

    const renamed = renameTheme(recolored, 'Travel Maple Set');
    expect(renamed.name).toBe('Travel Maple Set');

    const uniform = applyUniformColor(renamed, '#222222');
    for (const pieceId of PIECE_IDS) {
      expect(uniform.colors[pieceId]).toBe('#222222');
    }

    expect(resolveActiveTheme('custom-wood', [renamed])).toEqual(renamed);
    expect(resolveActiveTheme('non-existent', [renamed])).toEqual(DEFAULT_THEME);
  });

  it('sanitizes persisted custom themes and rejects malformed or built-in collisions', () => {
    expect(sanitizeCustomTheme(null)).toBeNull();
    expect(
      sanitizeCustomTheme({
        id: 'studio-classic',
        name: 'Collision',
        colors: DEFAULT_THEME.colors,
      }),
    ).toBeNull();

    const recovered = sanitizeCustomTheme({
      id: 'custom-1',
      name: '  Blue Acrylic  ',
      colors: {
        square: '#00aaff',
        parallelogram: 'not-a-color',
      },
    });
    expect(recovered).not.toBeNull();
    expect(recovered!.name).toBe('Blue Acrylic');
    expect(recovered!.colors.square).toBe('#00AAFF');
    // Invalid or missing colors safely fall back to canonical defaults
    expect(isValidHexColor(recovered!.colors.parallelogram)).toBe(true);
    expect(isValidHexColor(recovered!.colors['large-triangle-1'])).toBe(true);
  });
});
