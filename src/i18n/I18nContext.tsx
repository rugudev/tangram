import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import type { PieceId, TangramTheme } from '../core';
import {
  formatTemplate,
  getLocalizedPieceLabel,
  getLocalizedPuzzleText,
  getLocalizedThemeName,
  getTranslations,
} from './i18n';
import type { Locale, PuzzleTranslation, TranslationCatalog } from './types';

export interface I18nContextValue {
  readonly locale: Locale;
  readonly setLocale: (locale: Locale) => void;
  readonly t: TranslationCatalog;
  readonly format: (template: string, params: Readonly<Record<string, string | number>>) => string;
  readonly pieceLabel: (pieceId: PieceId) => string;
  readonly themeName: (theme: Pick<TangramTheme, 'id' | 'name' | 'builtIn'>) => string;
  readonly puzzleText: (puzzle: {
    readonly id: string;
    readonly name: string;
    readonly description: string;
  }) => PuzzleTranslation;
}

const I18nContext = createContext<I18nContextValue | null>(null);

interface I18nProviderProps {
  readonly locale: Locale;
  readonly onChangeLocale: (locale: Locale) => void;
  readonly children: ReactNode;
}

export function I18nProvider({ locale, onChangeLocale, children }: I18nProviderProps) {
  const value = useMemo<I18nContextValue>(() => {
    const t = getTranslations(locale);
    return {
      locale,
      setLocale: onChangeLocale,
      t,
      format: formatTemplate,
      pieceLabel: (pieceId) => getLocalizedPieceLabel(locale, pieceId),
      themeName: (theme) => getLocalizedThemeName(locale, theme),
      puzzleText: (puzzle) => getLocalizedPuzzleText(locale, puzzle),
    };
  }, [locale, onChangeLocale]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
      document.title = value.t.app.documentTitle;
    }
  }, [locale, value.t.app.documentTitle]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return ctx;
}
