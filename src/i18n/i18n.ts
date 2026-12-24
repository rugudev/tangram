import {
  formatDifficultyRating,
  type PaperFormat,
  type PaperLabels,
  type PieceId,
  type TangramTheme,
} from '../core';
import type { AppInfo } from '../appInfo';
import { en } from './locales/en';
import { tr } from './locales/tr';
import { TR_PUZZLES } from './puzzles/tr';
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  type BuiltInThemeId,
  type Locale,
  type PuzzleTranslation,
  type TranslationCatalog,
} from './types';

const TRANSLATIONS: Readonly<Record<Locale, TranslationCatalog>> = {
  en,
  tr,
};

const PUZZLE_TRANSLATIONS: Readonly<Partial<Record<Locale, Readonly<Record<string, PuzzleTranslation>>>>> = {
  tr: TR_PUZZLES,
};

export function isSupportedLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

/**
 * Resolves the best supported locale from a list of BCP-47 language tags
 * (defaults to reading browser `navigator.languages` / `navigator.language`).
 */
export function detectBrowserLocale(languageTags?: readonly string[]): Locale {
  let tags: readonly string[] = [];
  if (languageTags) {
    tags = languageTags;
  } else if (typeof navigator !== 'undefined') {
    if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
      tags = navigator.languages;
    } else if (typeof navigator.language === 'string' && navigator.language.length > 0) {
      tags = [navigator.language];
    }
  }

  for (const tag of tags) {
    const normalized = tag.trim().toLowerCase();
    const primary = normalized.split(/[-_]/)[0];
    if (isSupportedLocale(primary)) {
      return primary;
    }
  }

  return DEFAULT_LOCALE;
}

export function getTranslations(locale: Locale): TranslationCatalog {
  return TRANSLATIONS[locale] ?? TRANSLATIONS[DEFAULT_LOCALE];
}

export function formatTemplate(
  template: string,
  params: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = params[key];
    return value !== undefined ? String(value) : match;
  });
}

export function getLocalizedPieceLabel(locale: Locale, pieceId: PieceId): string {
  return getTranslations(locale).pieces[pieceId];
}

export function getLocalizedThemeName(locale: Locale, theme: Pick<TangramTheme, 'id' | 'name' | 'builtIn'>): string {
  if (!theme.builtIn) return theme.name;
  const map = getTranslations(locale).builtInThemes;
  return map[theme.id as BuiltInThemeId] ?? theme.name;
}

export function getLocalizedPuzzleText(
  locale: Locale,
  puzzle: { readonly id: string; readonly name: string; readonly description: string },
): PuzzleTranslation {
  const localized = PUZZLE_TRANSLATIONS[locale]?.[puzzle.id];
  if (localized) return localized;
  return {
    name: puzzle.name,
    description: puzzle.description,
  };
}

/** Localized text printed in paper exports. */
export function getPaperLabels(
  locale: Locale, { squareSizeMm, book }: PaperFormat, { url, version }: AppInfo,
): PaperLabels {
  const { app, paperPrint: { page: copy } } = getTranslations(locale);
  const site = { url, text: url.replace(/^https?:\/\//, '').replace(/\/$/, '') };
  const setSize = formatTemplate(copy.squareSize, { size: squareSizeMm });
  return {
    language: locale,
    documentTitle: book ? copy.bookTitle : app.brandTitle,
    site,
    cover: {
      title: app.brandTitle,
      count: (count) => (count === 1 ? copy.onePuzzle : formatTemplate(copy.puzzleCount, { count })),
      setSize,
      version: formatTemplate(copy.version, { version }),
    },
    pieces: {
      title: copy.piecesTitle,
      size: `${squareSizeMm} mm`,
      help: [copy.piecesCut, copy.piecesAlone],
    },
    reference: [copy.referenceScale, copy.referenceSize],
    puzzleName: (puzzle) => getLocalizedPuzzleText(locale, puzzle).name,
    difficulty: (puzzle) =>
      formatTemplate(copy.difficulty, { rating: formatDifficultyRating(puzzle.difficultyRating) }),
    turned: copy.turned,
    pageNumber: (page, total) => formatTemplate(copy.pageNumber, { page, total }),
  };
}
