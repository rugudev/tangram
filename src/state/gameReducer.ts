import {
  createInitialBoardPlacements,
  findSnapAdjustment,
  getPuzzleById,
  normalizeAngleDeg,
  PHASE1_PUZZLES,
  validateSolution,
  type CompiledPuzzle,
  type PieceId,
  type PiecePlacement,
  type ValidationResult,
  type Vec2,
} from '../core';

export interface GameState {
  readonly puzzleId: string;
  readonly placements: readonly PiecePlacement[];
  readonly selectedPieceId: PieceId | null;
  readonly snapEnabled: boolean;
  readonly rotationStepDeg: 15 | 45;
  readonly lastSnapPoint: Vec2 | null;
  readonly validation: ValidationResult;
  readonly sessionSolvedIds: readonly string[];
}

export type GameAction =
  | { readonly type: 'SELECT_PUZZLE'; readonly puzzleId: string }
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
  | { readonly type: 'CYCLE_SELECTION' }
  | { readonly type: 'RESET_BOARD' }
  | { readonly type: 'TOGGLE_SNAP' }
  | { readonly type: 'SET_ROTATION_STEP'; readonly stepDeg: 15 | 45 }
  | { readonly type: 'CLEAR_SNAP_INDICATOR' };

function getActivePuzzle(puzzleId: string): CompiledPuzzle {
  return getPuzzleById(puzzleId) ?? PHASE1_PUZZLES[0]!;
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
  sessionSolvedIds: readonly string[],
): { validation: ValidationResult; sessionSolvedIds: readonly string[] } {
  const validation = validateSolution(placements, puzzle.referencePolygons);
  if (validation.isSolved && !sessionSolvedIds.includes(puzzle.id)) {
    return {
      validation,
      sessionSolvedIds: [...sessionSolvedIds, puzzle.id],
    };
  }
  return { validation, sessionSolvedIds };
}

export function createInitialGameState(initialPuzzleId?: string): GameState {
  const puzzle = getActivePuzzle(initialPuzzleId ?? PHASE1_PUZZLES[0]!.id);
  const placements = createInitialBoardPlacements(puzzle);
  const validation = validateSolution(placements, puzzle.referencePolygons);

  return {
    puzzleId: puzzle.id,
    placements,
    selectedPieceId: null,
    snapEnabled: true,
    rotationStepDeg: 45,
    lastSnapPoint: null,
    validation,
    sessionSolvedIds: [],
  };
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  const puzzle = getActivePuzzle(state.puzzleId);

  switch (action.type) {
    case 'SELECT_PUZZLE': {
      const nextPuzzle = getActivePuzzle(action.puzzleId);
      const placements = createInitialBoardPlacements(nextPuzzle);
      const validation = validateSolution(placements, nextPuzzle.referencePolygons);
      return {
        ...state,
        puzzleId: nextPuzzle.id,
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

      if (state.snapEnabled && action.applySnap) {
        const snap = findSnapAdjustment(updated, others, puzzle.silhouetteContour);
        updated = snap.placement;
        snapPoint = snap.snapPoint;
      }

      const nextPlacements = [...others, updated];
      const { validation, sessionSolvedIds } = evaluateBoard(
        puzzle,
        nextPlacements,
        state.sessionSolvedIds,
      );

      return {
        ...state,
        selectedPieceId: action.pieceId,
        placements: nextPlacements,
        lastSnapPoint: snapPoint,
        validation,
        sessionSolvedIds,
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
      let snapPoint: Vec2 | null = null;
      if (state.snapEnabled) {
        const snap = findSnapAdjustment(updated, others, puzzle.silhouetteContour, {
          vertexSnapRadius: 0.16,
          edgeSnapRadius: 0.1,
        });
        updated = snap.placement;
        snapPoint = snap.snapPoint;
      }

      const nextPlacements = [...others, updated];
      const { validation, sessionSolvedIds } = evaluateBoard(
        puzzle,
        nextPlacements,
        state.sessionSolvedIds,
      );

      return {
        ...state,
        selectedPieceId: targetId,
        placements: nextPlacements,
        lastSnapPoint: snapPoint,
        validation,
        sessionSolvedIds,
      };
    }

    case 'FLIP_SELECTED': {
      if (!state.selectedPieceId) return state;
      const targetId = state.selectedPieceId;
      const current = state.placements.find((p) => p.pieceId === targetId);
      if (!current) return state;

      let updated: PiecePlacement = {
        ...current,
        flipped: !current.flipped,
      };

      const others = state.placements.filter((p) => p.pieceId !== targetId);
      let snapPoint: Vec2 | null = null;
      if (state.snapEnabled) {
        const snap = findSnapAdjustment(updated, others, puzzle.silhouetteContour, {
          vertexSnapRadius: 0.16,
          edgeSnapRadius: 0.1,
        });
        updated = snap.placement;
        snapPoint = snap.snapPoint;
      }

      const nextPlacements = [...others, updated];
      const { validation, sessionSolvedIds } = evaluateBoard(
        puzzle,
        nextPlacements,
        state.sessionSolvedIds,
      );

      return {
        ...state,
        placements: nextPlacements,
        lastSnapPoint: snapPoint,
        validation,
        sessionSolvedIds,
      };
    }

    case 'CYCLE_SELECTION': {
      if (state.placements.length === 0) return state;
      const sortedIds = [...state.placements.map((p) => p.pieceId)].sort();
      const idx = state.selectedPieceId ? sortedIds.indexOf(state.selectedPieceId) : -1;
      const nextId = sortedIds[(idx + 1) % sortedIds.length]!;
      return {
        ...state,
        selectedPieceId: nextId,
        placements: bringToFront(state.placements, nextId),
      };
    }

    case 'RESET_BOARD': {
      const placements = createInitialBoardPlacements(puzzle);
      const validation = validateSolution(placements, puzzle.referencePolygons);
      return {
        ...state,
        placements,
        selectedPieceId: null,
        lastSnapPoint: null,
        validation,
      };
    }

    case 'TOGGLE_SNAP':
      return {
        ...state,
        snapEnabled: !state.snapEnabled,
        lastSnapPoint: null,
      };

    case 'SET_ROTATION_STEP':
      return {
        ...state,
        rotationStepDeg: action.stepDeg,
      };

    case 'CLEAR_SNAP_INDICATOR':
      return state.lastSnapPoint ? { ...state, lastSnapPoint: null } : state;
  }
}
