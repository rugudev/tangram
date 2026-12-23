import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_THEMES,
  createCustomTheme,
  DEFAULT_THEME,
  filterPuzzles,
  PIECE_IDS,
  PUZZLE_CATALOG,
} from '../core';
import {
  detectBrowserLocale,
  formatTemplate,
  getLocalizedPieceLabel,
  getLocalizedPuzzleText,
  getLocalizedThemeName,
  getTranslations,
  isSupportedLocale,
  SUPPORTED_LOCALES,
  TR_PUZZLES,
} from './index';

describe('i18n system and Turkish localization', () => {
  it('detects Turkish and English browser locales with safe fallback', () => {
    expect(detectBrowserLocale(['tr-TR', 'en-US'])).toBe('tr');
    expect(detectBrowserLocale(['tr'])).toBe('tr');
    expect(detectBrowserLocale(['fr-FR', 'tr-CY'])).toBe('tr');
    expect(detectBrowserLocale(['en-GB', 'tr-TR'])).toBe('en');
    expect(detectBrowserLocale(['de-DE', 'ja-JP'])).toBe('en');
    expect(detectBrowserLocale([])).toBe('en');

    expect(isSupportedLocale('en')).toBe(true);
    expect(isSupportedLocale('tr')).toBe(true);
    expect(isSupportedLocale('fr')).toBe(false);
    expect(isSupportedLocale(null)).toBe(false);
  });

  it('interpolates template placeholders cleanly', () => {
    expect(
      formatTemplate('{code} {name} (%{percent})', {
        code: 'TG-001',
        name: 'Klasik Kare',
        percent: 94,
      }),
    ).toBe('TG-001 Klasik Kare (%94)');
    expect(formatTemplate('Hello {missing}', {})).toBe('Hello {missing}');
  });

  it('provides non-empty Turkish and English translations for every piece and built-in theme', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const catalog = getTranslations(locale);
      for (const pieceId of PIECE_IDS) {
        expect(getLocalizedPieceLabel(locale, pieceId).trim().length).toBeGreaterThan(0);
      }
      for (const theme of BUILT_IN_THEMES) {
        expect(getLocalizedThemeName(locale, theme).trim().length).toBeGreaterThan(0);
      }
      expect(catalog.difficulties.beginner.label.length).toBeGreaterThan(0);
      expect(catalog.difficulties.intermediate.label.length).toBeGreaterThan(0);
      expect(catalog.difficulties.advanced.label.length).toBeGreaterThan(0);
    }

    // Custom user-named themes are preserved as-is regardless of locale
    const custom = createCustomTheme('Benim Ahşap Setim', DEFAULT_THEME.colors, 'custom-wood');
    expect(getLocalizedThemeName('en', custom)).toBe('Benim Ahşap Setim');
    expect(getLocalizedThemeName('tr', custom)).toBe('Benim Ahşap Setim');
  });

  it('translates all 180 puzzles in PUZZLE_CATALOG to Turkish with no missing or orphaned entries', () => {
    const catalogIds = new Set(PUZZLE_CATALOG.map((p) => p.id));
    const trIds = new Set(Object.keys(TR_PUZZLES));

    for (const puzzle of PUZZLE_CATALOG) {
      const localized = getLocalizedPuzzleText('tr', puzzle);
      expect(trIds.has(puzzle.id), `Missing Turkish translation for ${puzzle.id}`).toBe(true);
      expect(localized.name.trim().length).toBeGreaterThan(0);
      expect(localized.description.trim().length).toBeGreaterThan(0);
    }

    for (const id of trIds) {
      expect(catalogIds.has(id), `Orphaned Turkish translation key: ${id}`).toBe(true);
    }
  });

  it('supports Turkish localized search and Turkish dotted/dotless I case folding', () => {
    const resultsKedi = filterPuzzles(
      PUZZLE_CATALOG,
      {
        difficulty: 'all',
        completion: 'all',
        query: 'Kedi',
        locale: 'tr',
        getLocalizedSearchText: (p) => {
          const loc = getLocalizedPuzzleText('tr', p);
          return `${loc.name} ${loc.description}`;
        },
      },
      {},
    );
    expect(resultsKedi.some((p) => p.id === 'sitting-cat')).toBe(true);

    // Turkish uppercase İ should fold to lowercase i (e.g. "İKİZ" matches "İkiz Kuleler" & "İkiz Uçurumlar")
    const resultsIkiz = filterPuzzles(
      PUZZLE_CATALOG,
      {
        difficulty: 'all',
        completion: 'all',
        query: 'İKİZ',
        locale: 'tr',
        getLocalizedSearchText: (p) => {
          const loc = getLocalizedPuzzleText('tr', p);
          return `${loc.name} ${loc.description}`;
        },
      },
      {},
    );
    expect(resultsIkiz.some((p) => p.id === 'twin-towers')).toBe(true);
    expect(resultsIkiz.some((p) => p.id === 'twin-cliffs')).toBe(true);
  });
});
