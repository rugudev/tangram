import {
  BASE_PATTERNS,
  clampStlParameters,
  DEFAULT_STL_PARAMETERS,
  DEFAULT_THEME,
  getPuzzleById,
  normalizeAngleDeg,
  PIECE_IDS,
  PUZZLE_CATALOG,
  sanitizeCustomTheme,
  type CompletionMap,
  type PieceId,
  type PiecePlacement,
  type PuzzleCompletionRecord,
  type SolveMode,
  type StlExportStyle,
  type StlParameters,
  type TangramTheme,
} from '../core';

import { isSupportedLocale, type Locale } from '../i18n';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface UserPreferences {
  readonly snapEnabled: boolean;
  readonly rotationStepDeg: 15 | 45;
  readonly lastPuzzleId: string;
  readonly solveMode: SolveMode;
  readonly stlParameters: StlParameters;
  readonly locale?: Locale;
}

export type BoardProgressMap = Readonly<Record<string, readonly PiecePlacement[]>>;

export interface PersistedUserData {
  readonly version: 1;
  readonly completions: CompletionMap;
  readonly boardProgress: BoardProgressMap;
  readonly activeThemeId: string;
  readonly customThemes: readonly TangramTheme[];
  readonly preferences: UserPreferences;
}

export interface UserDataRepository {
  load(): PersistedUserData;
  save(data: PersistedUserData): void;
  clear(): void;
}

export const USER_DATA_STORAGE_KEY = 'tangram-studio.user-data.v1';

export function createDefaultUserData(): PersistedUserData {
  return {
    version: 1,
    completions: {},
    boardProgress: {},
    activeThemeId: DEFAULT_THEME.id,
    customThemes: [],
    preferences: {
      snapEnabled: true,
      rotationStepDeg: 45,
      lastPuzzleId: PUZZLE_CATALOG[0]!.id,
      solveMode: 'digital',
      stlParameters: DEFAULT_STL_PARAMETERS,
    },
  };
}

const VALID_PIECE_ID_SET: ReadonlySet<string> = new Set(PIECE_IDS);

function sanitizeBoardProgress(raw: unknown): BoardProgressMap {
  if (!raw || typeof raw !== 'object') return {};

  const result: Record<string, readonly PiecePlacement[]> = {};
  for (const [puzzleId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!getPuzzleById(puzzleId) || !Array.isArray(value) || value.length !== PIECE_IDS.length) {
      continue;
    }

    const seen = new Set<PieceId>();
    const placements: PiecePlacement[] = [];
    let valid = true;

    for (const item of value) {
      if (!item || typeof item !== 'object') {
        valid = false;
        break;
      }
      const p = item as Record<string, unknown>;
      if (
        typeof p.pieceId !== 'string' ||
        !VALID_PIECE_ID_SET.has(p.pieceId) ||
        seen.has(p.pieceId as PieceId) ||
        typeof p.x !== 'number' ||
        !Number.isFinite(p.x) ||
        typeof p.y !== 'number' ||
        !Number.isFinite(p.y) ||
        typeof p.rotationDeg !== 'number' ||
        !Number.isFinite(p.rotationDeg) ||
        typeof p.flipped !== 'boolean'
      ) {
        valid = false;
        break;
      }
      const pieceId = p.pieceId as PieceId;
      seen.add(pieceId);
      placements.push({
        pieceId,
        x: Math.max(-30, Math.min(30, p.x)),
        y: Math.max(-30, Math.min(30, p.y)),
        rotationDeg: normalizeAngleDeg(p.rotationDeg),
        flipped: p.flipped,
      });
    }

    if (valid && seen.size === PIECE_IDS.length) {
      result[puzzleId] = placements;
    }
  }

  return result;
}

function sanitizeCompletions(raw: unknown): CompletionMap {
  if (!raw || typeof raw !== 'object') return {};

  const result: Record<string, PuzzleCompletionRecord> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!getPuzzleById(key)) continue;
    if (!value || typeof value !== 'object') continue;

    const record = value as Record<string, unknown>;
    const completedAt =
      typeof record.completedAt === 'string' && record.completedAt.length > 0
        ? record.completedAt
        : new Date().toISOString();
    const solveCount =
      typeof record.solveCount === 'number' && Number.isFinite(record.solveCount) && record.solveCount >= 1
        ? Math.floor(record.solveCount)
        : 1;
    const digitalSolveCount =
      typeof record.digitalSolveCount === 'number' && Number.isFinite(record.digitalSolveCount) && record.digitalSolveCount >= 0
        ? Math.floor(record.digitalSolveCount)
        : undefined;
    const physicalSolveCount =
      typeof record.physicalSolveCount === 'number' && Number.isFinite(record.physicalSolveCount) && record.physicalSolveCount >= 0
        ? Math.floor(record.physicalSolveCount)
        : undefined;

    result[key] = {
      puzzleId: key,
      completedAt,
      solveCount,
      ...(digitalSolveCount !== undefined ? { digitalSolveCount } : {}),
      ...(physicalSolveCount !== undefined ? { physicalSolveCount } : {}),
    };
  }
  return result;
}

function sanitizeStlParameters(raw: unknown): StlParameters {
  if (!raw || typeof raw !== 'object') return DEFAULT_STL_PARAMETERS;
  const obj = raw as Record<string, unknown>;
  const style: StlExportStyle =
    obj.style === 'tray' || obj.style === 'stencil' || obj.style === 'pieces'
      ? obj.style
      : DEFAULT_STL_PARAMETERS.style;

  return clampStlParameters({
    style,
    basePattern: BASE_PATTERNS.find((pattern) => pattern === obj.basePattern)
      ?? (obj.gridBase === true ? 'honeycomb' : 'solid'),
    outerShape: obj.outerShape === 'rectangular' ? 'rectangular' : 'contour',
    contourWidthMm: typeof obj.contourWidthMm === 'number'
      ? obj.contourWidthMm : DEFAULT_STL_PARAMETERS.contourWidthMm,
    baseSquareSizeMm:
      typeof obj.baseSquareSizeMm === 'number'
        ? obj.baseSquareSizeMm
        : DEFAULT_STL_PARAMETERS.baseSquareSizeMm,
    pocketDepthMm:
      typeof obj.pocketDepthMm === 'number'
        ? obj.pocketDepthMm
        : DEFAULT_STL_PARAMETERS.pocketDepthMm,
    baseThicknessMm:
      typeof obj.baseThicknessMm === 'number'
        ? obj.baseThicknessMm
        : DEFAULT_STL_PARAMETERS.baseThicknessMm,
    wallWidthMm:
      typeof obj.wallWidthMm === 'number'
        ? obj.wallWidthMm
        : DEFAULT_STL_PARAMETERS.wallWidthMm,
    clearanceMm:
      typeof obj.clearanceMm === 'number'
        ? obj.clearanceMm
        : DEFAULT_STL_PARAMETERS.clearanceMm,
  });
}

function sanitizePreferences(raw: unknown): UserPreferences {
  const defaults = createDefaultUserData().preferences;
  if (!raw || typeof raw !== 'object') return defaults;

  const obj = raw as Record<string, unknown>;
  const snapEnabled = typeof obj.snapEnabled === 'boolean' ? obj.snapEnabled : defaults.snapEnabled;
  const rotationStepDeg: 15 | 45 =
    obj.rotationStepDeg === 15 || obj.rotationStepDeg === 45
      ? obj.rotationStepDeg
      : defaults.rotationStepDeg;
  const lastPuzzleId =
    typeof obj.lastPuzzleId === 'string' && getPuzzleById(obj.lastPuzzleId)
      ? obj.lastPuzzleId
      : defaults.lastPuzzleId;
  const solveMode: SolveMode =
    obj.solveMode === 'physical' || obj.solveMode === 'digital'
      ? obj.solveMode
      : defaults.solveMode;
  const stlParameters = sanitizeStlParameters(obj.stlParameters);
  const locale = isSupportedLocale(obj.locale) ? obj.locale : undefined;

  return {
    snapEnabled,
    rotationStepDeg,
    lastPuzzleId,
    solveMode,
    stlParameters,
    ...(locale !== undefined ? { locale } : {}),
  };
}

export function parsePersistedUserData(rawJson: string | null): PersistedUserData {
  const defaults = createDefaultUserData();
  if (!rawJson) return defaults;

  try {
    const parsed = JSON.parse(rawJson) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return defaults;

    const customThemes: TangramTheme[] = [];
    const seenThemeIds = new Set<string>();
    if (Array.isArray(parsed.customThemes)) {
      for (const candidate of parsed.customThemes) {
        const sanitized = sanitizeCustomTheme(candidate);
        if (sanitized && !seenThemeIds.has(sanitized.id)) {
          seenThemeIds.add(sanitized.id);
          customThemes.push(sanitized);
        }
      }
    }

    const activeThemeId =
      typeof parsed.activeThemeId === 'string' && parsed.activeThemeId.trim().length > 0
        ? parsed.activeThemeId.trim()
        : defaults.activeThemeId;

    return {
      version: 1,
      completions: sanitizeCompletions(parsed.completions),
      boardProgress: sanitizeBoardProgress(parsed.boardProgress),
      activeThemeId,
      customThemes,
      preferences: sanitizePreferences(parsed.preferences),
    };
  } catch {
    return defaults;
  }
}

export function createLocalUserDataRepository(
  storage: KeyValueStorage | null,
  storageKey = USER_DATA_STORAGE_KEY,
): UserDataRepository {
  return {
    load(): PersistedUserData {
      if (!storage) return createDefaultUserData();
      try {
        return parsePersistedUserData(storage.getItem(storageKey));
      } catch {
        return createDefaultUserData();
      }
    },

    save(data: PersistedUserData): void {
      if (!storage) return;
      try {
        storage.setItem(storageKey, JSON.stringify(data));
      } catch {
        // Ignore quota or private-browsing storage errors so gameplay never breaks.
      }
    },

    clear(): void {
      if (!storage) return;
      try {
        storage.removeItem(storageKey);
      } catch {
        // Ignore storage errors.
      }
    },
  };
}

export function getBrowserLocalStorage(): KeyValueStorage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}
