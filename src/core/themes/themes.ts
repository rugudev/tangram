import {
  getPieceDefinition,
  PIECE_IDS,
  type PieceId,
} from '../tangram/pieces';

export type PieceColorMap = Readonly<Record<PieceId, string>>;

export interface TangramTheme {
  readonly id: string;
  readonly name: string;
  readonly builtIn: boolean;
  readonly colors: PieceColorMap;
}

const HEX_COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;

export function isValidHexColor(color: string): boolean {
  return HEX_COLOR_PATTERN.test(color.trim());
}

export function normalizeHexColor(color: string, fallback: string): string {
  const trimmed = color.trim();
  return HEX_COLOR_PATTERN.test(trimmed) ? trimmed.toUpperCase() : fallback.toUpperCase();
}

export const BUILT_IN_THEMES: readonly TangramTheme[] = [
  {
    id: 'studio-classic',
    name: 'Studio Classic',
    builtIn: true,
    colors: {
      'large-triangle-1': '#D95D39',
      'large-triangle-2': '#2E6F95',
      'medium-triangle': '#E8A838',
      'small-triangle-1': '#4A8B6F',
      'small-triangle-2': '#8B5E83',
      square: '#C97B63',
      parallelogram: '#3D9991',
    },
  },
  {
    id: 'natural-wood',
    name: 'Natural Wood',
    builtIn: true,
    colors: {
      'large-triangle-1': '#C9965B',
      'large-triangle-2': '#A46F3E',
      'medium-triangle': '#DDB886',
      'small-triangle-1': '#8A5630',
      'small-triangle-2': '#B88450',
      square: '#704427',
      parallelogram: '#CFA26E',
    },
  },
  {
    id: 'rainbow-acrylic',
    name: 'Rainbow Set',
    builtIn: true,
    colors: {
      'large-triangle-1': '#E63946',
      'large-triangle-2': '#2563EB',
      'medium-triangle': '#F59E0B',
      'small-triangle-1': '#10B981',
      'small-triangle-2': '#8B5CF6',
      square: '#F97316',
      parallelogram: '#06B6D4',
    },
  },
  {
    id: 'nordic-pastel',
    name: 'Nordic Pastel',
    builtIn: true,
    colors: {
      'large-triangle-1': '#E5989B',
      'large-triangle-2': '#89B0AE',
      'medium-triangle': '#F4D35E',
      'small-triangle-1': '#A3B18A',
      'small-triangle-2': '#B8A9C9',
      square: '#F2B880',
      parallelogram: '#7FA8C9',
    },
  },
  {
    id: 'monochrome-slate',
    name: 'Monochrome Slate',
    builtIn: true,
    colors: {
      'large-triangle-1': '#334155',
      'large-triangle-2': '#475569',
      'medium-triangle': '#64748B',
      'small-triangle-1': '#3F4E63',
      'small-triangle-2': '#526277',
      square: '#1E293B',
      parallelogram: '#708096',
    },
  },
] as const;

export const DEFAULT_THEME: TangramTheme = BUILT_IN_THEMES[0]!;

export function getAllThemes(customThemes: readonly TangramTheme[]): readonly TangramTheme[] {
  return [...BUILT_IN_THEMES, ...customThemes];
}

export function resolveActiveTheme(
  activeThemeId: string,
  customThemes: readonly TangramTheme[],
): TangramTheme {
  const all = getAllThemes(customThemes);
  return all.find((theme) => theme.id === activeThemeId) ?? DEFAULT_THEME;
}

export function createCustomTheme(
  name: string,
  baseColors: PieceColorMap,
  id?: string,
): TangramTheme {
  const trimmedName = name.trim() || 'My Physical Set';
  const safeId =
    id ??
    `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  const colors = {} as Record<PieceId, string>;
  for (const pieceId of PIECE_IDS) {
    const fallback = getPieceDefinition(pieceId).defaultColor;
    colors[pieceId] = normalizeHexColor(baseColors[pieceId] ?? fallback, fallback);
  }

  return {
    id: safeId,
    name: trimmedName,
    builtIn: false,
    colors,
  };
}

export function updateThemePieceColor(
  theme: TangramTheme,
  pieceId: PieceId,
  nextColor: string,
): TangramTheme {
  const fallback = theme.colors[pieceId] ?? getPieceDefinition(pieceId).defaultColor;
  const normalized = normalizeHexColor(nextColor, fallback);
  return {
    ...theme,
    colors: {
      ...theme.colors,
      [pieceId]: normalized,
    },
  };
}

export function renameTheme(theme: TangramTheme, nextName: string): TangramTheme {
  const trimmed = nextName.trim();
  if (!trimmed) return theme;
  return {
    ...theme,
    name: trimmed,
  };
}

export function applyUniformColor(theme: TangramTheme, color: string): TangramTheme {
  const normalized = normalizeHexColor(color, '#334155');
  const colors = {} as Record<PieceId, string>;
  for (const pieceId of PIECE_IDS) {
    colors[pieceId] = normalized;
  }
  return { ...theme, colors };
}

/**
 * Validates and sanitizes an untrusted persisted custom theme object.
 * Returns null if the object is malformed or conflicts with a built-in theme ID.
 */
export function sanitizeCustomTheme(candidate: unknown): TangramTheme | null {
  if (!candidate || typeof candidate !== 'object') return null;
  const raw = candidate as Record<string, unknown>;

  if (typeof raw.id !== 'string' || !raw.id.trim()) return null;
  if (BUILT_IN_THEMES.some((t) => t.id === raw.id)) return null;
  if (typeof raw.name !== 'string' || !raw.name.trim()) return null;
  if (!raw.colors || typeof raw.colors !== 'object') return null;

  const rawColors = raw.colors as Record<string, unknown>;
  const colors = {} as Record<PieceId, string>;
  for (const pieceId of PIECE_IDS) {
    const fallback = getPieceDefinition(pieceId).defaultColor;
    const rawVal = rawColors[pieceId];
    colors[pieceId] =
      typeof rawVal === 'string' ? normalizeHexColor(rawVal, fallback) : fallback;
  }

  return {
    id: raw.id.trim(),
    name: raw.name.trim(),
    builtIn: false,
    colors,
  };
}
