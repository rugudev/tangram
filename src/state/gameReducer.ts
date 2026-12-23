import {
  applyUniformColor,
  clampStlParameters,
  computeNextHint,
  createCustomTheme,
  createInitialBoardPlacements,
  DEFAULT_THEME,
  findSnapAdjustment,
  getPieceDefinition,
  getPuzzleById,
  isHintSatisfied,
  normalizeAngleDeg,
  PUZZLE_CATALOG,
  renameTheme,
  resolveActiveTheme,
  updateThemePieceColor,
  validateSolution,
  type BoardLayoutMode,
  type CompiledPuzzle,
  type CompletionMap,
  type PieceHint,
  type PieceId,
  type PiecePlacement,
  type SolveMode,
  type StlParameters,
  type TangramTheme,
  type ValidationResult,
  type Vec2,
} from '../core';
import { detectBrowserLocale, type Locale } from '../i18n';
import {
  createDefaultUserData,
  type BoardProgressMap,
  type PersistedUserData,
} from '../storage/userDataStore';

export interface GameState {
  readonly puzzleId: string;
  readonly boardLayout: BoardLayoutMode;
  readonly placements: readonly PiecePlacement[];
  readonly selectedPieceId: PieceId | null;
  readonly snapEnabled: boolean;
  readonly rotationStepDeg: 15 | 45;
  readonly lastSnapPoint: Vec2 | null;
  readonly validation: ValidationResult;
  readonly activeHint: PieceHint | null;
  readonly hintsUsedCount: number;
  readonly solveMode: SolveMode;
  readonly physicalRevealedCount: number;
  readonly stlParameters: StlParameters;
  readonly completions: CompletionMap;
  readonly boardProgress: BoardProgressMap;
  readonly activeThemeId: string;
  readonly customThemes: readonly TangramTheme[];
  readonly locale: Locale;
  readonly hasExplicitLocale: boolean;
  /** Increases when another device or tab changes the board, so the change is not celebrated as a new solve. */
  readonly syncRevision: number;
}

export type GameAction =
  | { readonly type: 'SELECT_PUZZLE'; readonly puzzleId: string }
  | { readonly type: 'SET_BOARD_LAYOUT'; readonly layout: BoardLayoutMode; readonly restage?: boolean }
  | { readonly type: 'SELECT_PIECE'; readonly pieceId: PieceId | null }
  | {
      readonly type: 'UPDATE_PIECE';
      readonly pieceId: PieceId;
      readonly x: number;
      readonly y: number;
      readonly rotationDeg?: number;
      readonly applySnap?: boolean;
    }
  | { readonly type: 'ROTATE_SELECTED'; readonly deltaDeg: number }
  | { readonly type: 'ROTATE_PIECE'; readonly pieceId: PieceId; readonly deltaDeg: number }
  | { readonly type: 'FLIP_SELECTED' }
  | { readonly type: 'FLIP_PIECE'; readonly pieceId: PieceId }
  | { readonly type: 'RESET_BOARD' }
  | { readonly type: 'CLEAR_SNAP_INDICATOR' }
  | { readonly type: 'SELECT_THEME'; readonly themeId: string }
  | { readonly type: 'CREATE_CUSTOM_THEME'; readonly name: string; readonly baseThemeId?: string }
  | {
      readonly type: 'UPDATE_THEME_PIECE_COLOR';
      readonly pieceId: PieceId;
      readonly color: string;
      readonly forkedName?: string;
    }
  | {
      readonly type: 'APPLY_UNIFORM_THEME_COLOR';
      readonly color: string;
      readonly forkedName?: string;
    }
  | { readonly type: 'RENAME_CUSTOM_THEME'; readonly themeId: string; readonly name: string }
  | { readonly type: 'DELETE_CUSTOM_THEME'; readonly themeId: string }
  | { readonly type: 'SET_LOCALE'; readonly locale: Locale }
  | { readonly type: 'RESET_PROGRESS' }
  | { readonly type: 'REQUEST_HINT' }
  | { readonly type: 'DISMISS_HINT' }
  | { readonly type: 'SET_SOLVE_MODE'; readonly mode: SolveMode }
  | { readonly type: 'MARK_PHYSICAL_SOLVED'; readonly puzzleId?: string }
  | { readonly type: 'UNDO_SCAN'; readonly puzzleId: string; readonly previous?: CompletionMap[string] }
  | { readonly type: 'REVEAL_PHYSICAL_HINT' }
  | { readonly type: 'REVEAL_ALL_PHYSICAL_PIECES' }
  | { readonly type: 'HIDE_PHYSICAL_HINTS' }
  | { readonly type: 'LOAD_SYNCED'; readonly data: Pick<PersistedUserData, 'completions' | 'boardProgress' | 'customThemes'> }
  | { readonly type: 'UPDATE_STL_PARAMETERS'; readonly patch: Partial<StlParameters> };

function getActivePuzzle(puzzleId: string): CompiledPuzzle {
  return getPuzzleById(puzzleId) ?? PUZZLE_CATALOG[0]!;
}

function bringToFront(
  placements: readonly PiecePlacement[],
  pieceId: PieceId,
): PiecePlacement[] {
  const index = placements.findIndex((p) => p.pieceId === pieceId);
  if (index === -1 || index === placements.length - 1) return [...placements];
  const target = placements[index]!;
  return [...placements.slice(0, index), ...placements.slice(index + 1), target];
}

function evaluateBoard(
  puzzle: CompiledPuzzle,
  placements: readonly PiecePlacement[],
  wasAlreadySolved: boolean,
  completions: CompletionMap,
): { validation: ValidationResult; completions: CompletionMap } {
  const validation = validateSolution(placements, puzzle.referencePolygons);

  if (validation.isSolved && !wasAlreadySolved) {
    const existing = completions[puzzle.id];
    const hasPhysical = (existing?.physicalSolveCount ?? 0) > 0;
    const nextCompletions: CompletionMap = {
      ...completions,
      [puzzle.id]: {
        puzzleId: puzzle.id,
        completedAt: existing?.completedAt ?? new Date().toISOString(),
        solveCount: 1,
        digitalSolveCount: 1,
        physicalSolveCount: hasPhysical ? 1 : 0,
      },
    };
    return { validation, completions: nextCompletions };
  }

  return { validation, completions };
}

/**
 * Ensures there is an editable custom theme active. If the active theme is built-in,
 * forks it into a new custom theme so built-in presets remain pristine.
 */
function ensureEditableTheme(
  state: GameState,
  forkedName?: string,
): {
  theme: TangramTheme;
  customThemes: readonly TangramTheme[];
  activeThemeId: string;
} {
  const current = resolveActiveTheme(state.activeThemeId, state.customThemes);
  if (!current.builtIn) {
    return {
      theme: current,
      customThemes: state.customThemes,
      activeThemeId: current.id,
    };
  }

  const forked = createCustomTheme(forkedName ?? `${current.name} (Custom)`, current.colors);
  return {
    theme: forked,
    customThemes: [...state.customThemes, forked],
    activeThemeId: forked.id,
  };
}

function reconcileActiveHint(
  activeHint: PieceHint | null,
  placements: readonly PiecePlacement[],
  isSolved: boolean,
): PieceHint | null {
  if (!activeHint || isSolved) return null;
  if (isHintSatisfied(placements, activeHint)) return null;

  const current = placements.find((p) => p.pieceId === activeHint.pieceId);
  if (!current) return activeHint;

  const def = getPieceDefinition(activeHint.pieceId);
  const needsFlip = def.isChiral && current.flipped !== activeHint.targetPlacement.flipped;
  if (needsFlip === activeHint.needsFlip) return activeHint;

  return {
    ...activeHint,
    needsFlip,
  };
}

function withoutPuzzleProgress(
  boardProgress: BoardProgressMap,
  puzzleId: string,
): BoardProgressMap {
  if (!(puzzleId in boardProgress)) return boardProgress;
  const next = { ...boardProgress };
  delete next[puzzleId];
  return next;
}

function withPuzzleProgress(
  boardProgress: BoardProgressMap,
  puzzleId: string,
  placements: readonly PiecePlacement[],
): BoardProgressMap {
  return {
    ...boardProgress,
    [puzzleId]: placements,
  };
}

export function createInitialGameState(
  persisted?: PersistedUserData,
  overridePuzzleId?: string,
  boardLayout: BoardLayoutMode = 'landscape',
): GameState {
  const data = persisted ?? createDefaultUserData();
  const puzzle = getActivePuzzle(overridePuzzleId ?? data.preferences.lastPuzzleId);
  const savedPlacements = data.boardProgress[puzzle.id];
  const placements = savedPlacements
    ? [...savedPlacements]
    : createInitialBoardPlacements(puzzle, boardLayout);
  const validation = validateSolution(placements, puzzle.referencePolygons);
  const activeTheme = resolveActiveTheme(data.activeThemeId, data.customThemes);
  const hasExplicitLocale = data.preferences.locale !== undefined;
  const locale = data.preferences.locale ?? detectBrowserLocale();

  return {
    puzzleId: puzzle.id,
    boardLayout,
    placements,
    selectedPieceId: null,
    snapEnabled: true,
    rotationStepDeg: puzzle.rotationStepDeg,
    lastSnapPoint: null,
    validation,
    activeHint: null,
    hintsUsedCount: 0,
    solveMode: data.preferences.solveMode,
    physicalRevealedCount: 0,
    stlParameters: data.preferences.stlParameters,
    completions: data.completions,
    boardProgress: data.boardProgress,
    activeThemeId: activeTheme.id,
    customThemes: data.customThemes,
    locale,
    hasExplicitLocale,
    syncRevision: 0,
  };
}

export function extractPersistedUserData(state: GameState): PersistedUserData {
  return {
    version: 1,
    completions: state.completions,
    boardProgress: state.boardProgress,
    activeThemeId: state.activeThemeId,
    customThemes: state.customThemes,
    preferences: {
      snapEnabled: state.snapEnabled,
      rotationStepDeg: state.rotationStepDeg,
      lastPuzzleId: state.puzzleId,
      solveMode: state.solveMode,
      stlParameters: state.stlParameters,
      ...(state.hasExplicitLocale ? { locale: state.locale } : {}),
    },
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const puzzle = getActivePuzzle(state.puzzleId);

  switch (action.type) {
    case 'SELECT_PUZZLE': {
      const nextPuzzle = getActivePuzzle(action.puzzleId);
      const savedPlacements = state.boardProgress[nextPuzzle.id];
      const placements = savedPlacements
        ? [...savedPlacements]
        : createInitialBoardPlacements(nextPuzzle, state.boardLayout);
      const validation = validateSolution(placements, nextPuzzle.referencePolygons);
      return {
        ...state,
        puzzleId: nextPuzzle.id,
        placements,
        selectedPieceId: null,
        rotationStepDeg: nextPuzzle.rotationStepDeg,
        lastSnapPoint: null,
        validation,
        activeHint: null,
        hintsUsedCount: 0,
        physicalRevealedCount: 0,
      };
    }

    case 'SET_BOARD_LAYOUT': {
      if (action.layout === state.boardLayout) return state;
      if (!action.restage || state.boardProgress[puzzle.id]) {
        return { ...state, boardLayout: action.layout };
      }
      const placements = createInitialBoardPlacements(puzzle, action.layout);
      const validation = validateSolution(placements, puzzle.referencePolygons);
      return {
        ...state,
        boardLayout: action.layout,
        placements,
        selectedPieceId: null,
        lastSnapPoint: null,
        validation,
      };
    }

    case 'SELECT_PIECE': {
      if (action.pieceId === null) {
        return { ...state, selectedPieceId: null, lastSnapPoint: null };
      }
      return {
        ...state,
        selectedPieceId: action.pieceId,
        placements: bringToFront(state.placements, action.pieceId),
      };
    }

    case 'UPDATE_PIECE': {
      const current = state.placements.find((p) => p.pieceId === action.pieceId);
      if (!current) return state;

      let updated: PiecePlacement = {
        ...current,
        x: action.x,
        y: action.y,
        rotationDeg:
          action.rotationDeg !== undefined
            ? normalizeAngleDeg(action.rotationDeg)
            : current.rotationDeg,
      };

      const others = state.placements.filter((p) => p.pieceId !== action.pieceId);
      let snapPoint: Vec2 | null = null;

      if (action.applySnap) {
        const snap = findSnapAdjustment(updated, others, puzzle.silhouetteContour);
        updated = snap.placement;
        snapPoint = snap.snapPoint;
      }

      const nextPlacements = [...others, updated];
      const { validation, completions } = evaluateBoard(
        puzzle,
        nextPlacements,
        state.validation.isSolved,
        state.completions,
      );

      return {
        ...state,
        selectedPieceId: action.pieceId,
        placements: nextPlacements,
        lastSnapPoint: snapPoint,
        validation,
        activeHint: reconcileActiveHint(state.activeHint, nextPlacements, validation.isSolved),
        completions,
        boardProgress: withPuzzleProgress(
          state.boardProgress,
          puzzle.id,
          nextPlacements,
        ),
      };
    }

    case 'ROTATE_PIECE':
    case 'ROTATE_SELECTED': {
      const targetId =
        action.type === 'ROTATE_PIECE' ? action.pieceId : state.selectedPieceId;
      if (!targetId) return state;

      const current = state.placements.find((p) => p.pieceId === targetId);
      if (!current) return state;

      let updated: PiecePlacement = {
        ...current,
        rotationDeg: normalizeAngleDeg(current.rotationDeg + action.deltaDeg),
      };

      const others = state.placements.filter((p) => p.pieceId !== targetId);
      const snap = findSnapAdjustment(updated, others, puzzle.silhouetteContour, {
        vertexSnapRadius: 0.16,
        edgeSnapRadius: 0.1,
      });
      updated = snap.placement;
      const snapPoint = snap.snapPoint;

      const nextPlacements = [...others, updated];
      const { validation, completions } = evaluateBoard(
        puzzle,
        nextPlacements,
        state.validation.isSolved,
        state.completions,
      );

      return {
        ...state,
        selectedPieceId: targetId,
        placements: nextPlacements,
        lastSnapPoint: snapPoint,
        validation,
        activeHint: reconcileActiveHint(state.activeHint, nextPlacements, validation.isSolved),
        completions,
        boardProgress: withPuzzleProgress(
          state.boardProgress,
          puzzle.id,
          nextPlacements,
        ),
      };
    }

    case 'FLIP_PIECE':
    case 'FLIP_SELECTED': {
      const targetId =
        action.type === 'FLIP_PIECE' ? action.pieceId : state.selectedPieceId;
      if (!targetId) return state;
      const current = state.placements.find((p) => p.pieceId === targetId);
      if (!current) return state;

      let updated: PiecePlacement = {
        ...current,
        flipped: !current.flipped,
      };

      const others = state.placements.filter((p) => p.pieceId !== targetId);
      const snap = findSnapAdjustment(updated, others, puzzle.silhouetteContour, {
        vertexSnapRadius: 0.16,
        edgeSnapRadius: 0.1,
      });
      updated = snap.placement;
      const snapPoint = snap.snapPoint;

      const nextPlacements = [...others, updated];
      const { validation, completions } = evaluateBoard(
        puzzle,
        nextPlacements,
        state.validation.isSolved,
        state.completions,
      );

      return {
        ...state,
        selectedPieceId: targetId,
        placements: nextPlacements,
        lastSnapPoint: snapPoint,
        validation,
        activeHint: reconcileActiveHint(state.activeHint, nextPlacements, validation.isSolved),
        completions,
        boardProgress: withPuzzleProgress(
          state.boardProgress,
          puzzle.id,
          nextPlacements,
        ),
      };
    }

    case 'RESET_BOARD': {
      const placements = createInitialBoardPlacements(puzzle, state.boardLayout);
      const validation = validateSolution(placements, puzzle.referencePolygons);
      return {
        ...state,
        placements,
        selectedPieceId: null,
        lastSnapPoint: null,
        validation,
        activeHint: null,
        hintsUsedCount: 0,
        physicalRevealedCount: 0,
        boardProgress: withoutPuzzleProgress(state.boardProgress, puzzle.id),
      };
    }

    case 'CLEAR_SNAP_INDICATOR':
      return state.lastSnapPoint ? { ...state, lastSnapPoint: null } : state;

    case 'SELECT_THEME': {
      const resolved = resolveActiveTheme(action.themeId, state.customThemes);
      return {
        ...state,
        activeThemeId: resolved.id,
      };
    }

    case 'CREATE_CUSTOM_THEME': {
      const base = resolveActiveTheme(action.baseThemeId ?? state.activeThemeId, state.customThemes);
      const created = createCustomTheme(action.name, base.colors);
      return {
        ...state,
        customThemes: [...state.customThemes, created],
        activeThemeId: created.id,
      };
    }

    case 'UPDATE_THEME_PIECE_COLOR': {
      const editable = ensureEditableTheme(state, action.forkedName);
      const updatedTheme = updateThemePieceColor(editable.theme, action.pieceId, action.color);
      return {
        ...state,
        activeThemeId: editable.activeThemeId,
        customThemes: editable.customThemes.map((t) =>
          t.id === updatedTheme.id ? updatedTheme : t,
        ),
      };
    }

    case 'APPLY_UNIFORM_THEME_COLOR': {
      const editable = ensureEditableTheme(state, action.forkedName);
      const updatedTheme = applyUniformColor(editable.theme, action.color);
      return {
        ...state,
        activeThemeId: editable.activeThemeId,
        customThemes: editable.customThemes.map((t) =>
          t.id === updatedTheme.id ? updatedTheme : t,
        ),
      };
    }

    case 'RENAME_CUSTOM_THEME': {
      return {
        ...state,
        customThemes: state.customThemes.map((t) =>
          t.id === action.themeId ? renameTheme(t, action.name) : t,
        ),
      };
    }

    case 'DELETE_CUSTOM_THEME': {
      const remaining = state.customThemes.filter((t) => t.id !== action.themeId);
      const nextActiveId =
        state.activeThemeId === action.themeId ? DEFAULT_THEME.id : state.activeThemeId;
      return {
        ...state,
        customThemes: remaining,
        activeThemeId: nextActiveId,
      };
    }

    case 'SET_LOCALE':
      return {
        ...state,
        locale: action.locale,
        hasExplicitLocale: true,
      };

    case 'RESET_PROGRESS':
      return {
        ...state,
        completions: {},
      };

    case 'REQUEST_HINT': {
      if (state.validation.isSolved) return state;

      // Toggle off if an outline hint is already active
      if (state.activeHint) {
        return { ...state, activeHint: null };
      }

      const hint = computeNextHint(state.placements, puzzle, {
        level: 2,
        selectedPieceId: state.selectedPieceId,
      });
      if (!hint) return state;

      return {
        ...state,
        activeHint: hint,
        hintsUsedCount: state.hintsUsedCount + 1,
      };
    }

    case 'DISMISS_HINT':
      return state.activeHint ? { ...state, activeHint: null } : state;

    case 'SET_SOLVE_MODE':
      return {
        ...state,
        solveMode: action.mode,
      };

    case 'UNDO_SCAN': {
      const completions = { ...state.completions };
      if (action.previous) completions[action.puzzleId] = action.previous;
      else delete completions[action.puzzleId];
      return { ...state, completions };
    }

    case 'MARK_PHYSICAL_SOLVED': {
      const id = action.puzzleId ?? puzzle.id;
      if (!getPuzzleById(id)) return state;
      const existing = state.completions[id];
      if (existing?.physicalSolveCount) return state;
      const hasDigital = existing
        ? (existing.digitalSolveCount ?? 1) > 0
        : false;
      const nextCompletions: CompletionMap = {
        ...state.completions,
        [id]: {
          puzzleId: id,
          completedAt: existing?.completedAt ?? new Date().toISOString(),
          solveCount: 1,
          digitalSolveCount: hasDigital ? 1 : 0,
          physicalSolveCount: 1,
        },
      };
      return {
        ...state,
        completions: nextCompletions,
      };
    }

    case 'REVEAL_PHYSICAL_HINT':
      return {
        ...state,
        physicalRevealedCount: Math.min(7, state.physicalRevealedCount + 1),
      };

    case 'REVEAL_ALL_PHYSICAL_PIECES':
      return {
        ...state,
        physicalRevealedCount: 7,
      };

    case 'HIDE_PHYSICAL_HINTS':
      return {
        ...state,
        physicalRevealedCount: 0,
      };

    case 'LOAD_SYNCED': {
      const { completions, boardProgress, customThemes } = action.data;
      const differs = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);
      // Keep the same state when nothing changed, so two open tabs do not answer each other forever.
      if (!differs([completions, boardProgress, customThemes],
        [state.completions, state.boardProgress, state.customThemes])) return state;
      const next = {
        ...state, completions, boardProgress, customThemes,
        activeThemeId: resolveActiveTheme(state.activeThemeId, customThemes).id,
      };
      if (!differs(boardProgress[puzzle.id], state.boardProgress[puzzle.id])) return next;
      const placements = boardProgress[puzzle.id] ?? createInitialBoardPlacements(puzzle, state.boardLayout);
      return {
        ...next,
        placements,
        validation: validateSolution(placements, puzzle.referencePolygons),
        selectedPieceId: null,
        lastSnapPoint: null,
        activeHint: null,
        syncRevision: state.syncRevision + 1,
      };
    }

    case 'UPDATE_STL_PARAMETERS':
      return {
        ...state,
        stlParameters: clampStlParameters({
          ...state.stlParameters,
          ...action.patch,
        }),
      };
  }
}
