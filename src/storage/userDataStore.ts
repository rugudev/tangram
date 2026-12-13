import {
  clampStlParameters,
  DEFAULT_STL_PARAMETERS,
  DEFAULT_THEME,
  getPuzzleById,
  PUZZLE_CATALOG,
  sanitizeCustomTheme,
  type CompletionMap,
  type PuzzleCompletionRecord,
  type SolveMode,
  type StlExportStyle,
  type StlParameters,
  type TangramTheme,
} from '../core';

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
}

export interface PersistedUserData {
  readonly version: 1;
  readonly completions: CompletionMap;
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

  return { snapEnabled, rotationStepDeg, lastPuzzleId, solveMode, stlParameters };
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
