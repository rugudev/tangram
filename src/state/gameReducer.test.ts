import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, PUZZLE_CATALOG, resolveActiveTheme } from '../core';
import {
  createInitialGameState,
  extractPersistedUserData,
  gameReducer,
} from './gameReducer';

describe('gameReducer', () => {
  it('initializes with default puzzle, theme, and unsolved tray placements', () => {
    const state = createInitialGameState();
    expect(state.puzzleId).toBe(PUZZLE_CATALOG[0]!.id);
    expect(state.placements).toHaveLength(7);
    expect(state.validation.isSolved).toBe(false);
    expect(state.snapEnabled).toBe(true);
    expect(state.activeThemeId).toBe(DEFAULT_THEME.id);
    expect(state.completions).toEqual({});
  });

  it('selects, rotates, flips, and moves pieces while re-evaluating solution state', () => {
    let state = createInitialGameState(undefined, 'classic-square');
    state = gameReducer(state, { type: 'SELECT_PIECE', pieceId: 'parallelogram' });
    expect(state.selectedPieceId).toBe('parallelogram');
    expect(state.placements[state.placements.length - 1]!.pieceId).toBe('parallelogram');

    const before = state.placements.find((p) => p.pieceId === 'parallelogram')!;
    state = gameReducer(state, { type: 'ROTATE_SELECTED', deltaDeg: 45 });
    const afterRot = state.placements.find((p) => p.pieceId === 'parallelogram')!;
    expect(afterRot.rotationDeg).toBe((before.rotationDeg + 45) % 360);

    state = gameReducer(state, { type: 'FLIP_SELECTED' });
    const afterFlip = state.placements.find((p) => p.pieceId === 'parallelogram')!;
    expect(afterFlip.flipped).toBe(!before.flipped);
  });

  it('records persistent completion records when a puzzle is solved and supports reset', () => {
    const square = PUZZLE_CATALOG[0]!;
    let state = createInitialGameState(undefined, square.id);

    for (const ref of square.referenceSolution) {
      state = gameReducer(state, {
        type: 'UPDATE_PIECE',
        pieceId: ref.pieceId,
        x: ref.x,
        y: ref.y,
        rotationDeg: ref.rotationDeg,
        applySnap: false,
      });
      if (ref.flipped) {
        state = gameReducer(state, { type: 'FLIP_SELECTED' });
      }
    }

    expect(state.validation.isSolved).toBe(true);
    expect(state.completions[square.id]?.solveCount).toBe(1);

    const persisted = extractPersistedUserData(state);
    expect(persisted.completions[square.id]?.solveCount).toBe(1);

    state = gameReducer(state, { type: 'RESET_PROGRESS' });
    expect(state.completions).toEqual({});
  });

  it('auto-forks built-in presets when editing piece colors and supports CRUD on custom themes', () => {
    let state = createInitialGameState();
    expect(state.customThemes).toHaveLength(0);

    // Editing a color on a built-in preset forks it into a custom theme automatically
    state = gameReducer(state, {
      type: 'UPDATE_THEME_PIECE_COLOR',
      pieceId: 'square',
      color: '#112233',
    });
    expect(state.customThemes).toHaveLength(1);
    const forked = resolveActiveTheme(state.activeThemeId, state.customThemes);
    expect(forked.builtIn).toBe(false);
    expect(forked.colors.square).toBe('#112233');

    // Rename & update another piece on the same custom theme without creating duplicates
    state = gameReducer(state, {
      type: 'RENAME_CUSTOM_THEME',
      themeId: forked.id,
      name: 'My Brass Tangram',
    });
    state = gameReducer(state, {
      type: 'UPDATE_THEME_PIECE_COLOR',
      pieceId: 'parallelogram',
      color: '#aabbcc',
    });
    expect(state.customThemes).toHaveLength(1);
    const edited = resolveActiveTheme(state.activeThemeId, state.customThemes);
    expect(edited.name).toBe('My Brass Tangram');
    expect(edited.colors.parallelogram).toBe('#AABBCC');

    // Deleting active custom theme cleanly falls back to default built-in theme
    state = gameReducer(state, { type: 'DELETE_CUSTOM_THEME', themeId: forked.id });
    expect(state.customThemes).toHaveLength(0);
    expect(state.activeThemeId).toBe(DEFAULT_THEME.id);
  });

  it('shows one piece outline immediately on hint request, toggles off on repeat, and clears when placed', () => {
    let state = createInitialGameState(undefined, 'sailing-boat');
    expect(state.activeHint).toBeNull();
    expect(state.hintsUsedCount).toBe(0);

    // First request -> directly shows exact outline for one piece without hijacking selection
    state = gameReducer(state, { type: 'REQUEST_HINT' });
    expect(state.activeHint?.level).toBe(2);
    expect(state.hintsUsedCount).toBe(1);
    const hintedId = state.activeHint!.pieceId;
    expect(state.selectedPieceId).toBeNull();

    // Requesting again toggles the hint off cleanly
    state = gameReducer(state, { type: 'REQUEST_HINT' });
    expect(state.activeHint).toBeNull();
    expect(state.hintsUsedCount).toBe(1);

    // Request again, then move the hinted piece manually to its target -> clears automatically
    state = gameReducer(state, { type: 'REQUEST_HINT' });
    expect(state.activeHint?.pieceId).toBe(hintedId);
    const target = state.activeHint!.targetPlacement;
    state = gameReducer(state, {
      type: 'UPDATE_PIECE',
      pieceId: target.pieceId,
      x: target.x,
      y: target.y,
      rotationDeg: target.rotationDeg,
      applySnap: false,
    });
    expect(state.activeHint).toBeNull();

    // Next hint request automatically guides a DIFFERENT unplaced piece
    state = gameReducer(state, { type: 'REQUEST_HINT' });
    expect(state.activeHint).not.toBeNull();
    expect(state.activeHint?.pieceId).not.toBe(hintedId);
  });

  it('records and undoes a scan without changing the active board or losing digital credit', () => {
    const initial = createInitialGameState(undefined, 'cozy-house');
    const puzzleId = 'sitting-cat';
    const previous = { puzzleId, completedAt: '2026-01-01', solveCount: 1, digitalSolveCount: 1 };
    const action = { type: 'MARK_PHYSICAL_SOLVED', puzzleId } as const;
    const saved = gameReducer({ ...initial, completions: { [puzzleId]: previous } }, action);
    expect(saved.puzzleId).toBe(initial.puzzleId);
    expect(saved.placements).toBe(initial.placements);
    expect(saved.completions[puzzleId]).toEqual({ ...previous, physicalSolveCount: 1 });
    expect(gameReducer(saved, action)).toBe(saved);
    expect(gameReducer(saved, { type: 'UNDO_SCAN', puzzleId, previous }).completions[puzzleId]).toEqual(previous);
    expect(gameReducer(gameReducer(initial, action), { type: 'UNDO_SCAN', puzzleId })).toEqual(initial);
  });

  it('supports Physical mode completions, progressive physical hints, and clamped STL parameters', () => {
    let state = createInitialGameState(undefined, 'cozy-house');
    expect(state.solveMode).toBe('digital');

    state = gameReducer(state, { type: 'SET_SOLVE_MODE', mode: 'physical' });
    expect(state.solveMode).toBe('physical');

    state = gameReducer(state, { type: 'REVEAL_PHYSICAL_HINT' });
    state = gameReducer(state, { type: 'REVEAL_PHYSICAL_HINT' });
    expect(state.physicalRevealedCount).toBe(2);

    state = gameReducer(state, { type: 'MARK_PHYSICAL_SOLVED' });
    state = gameReducer(state, { type: 'MARK_PHYSICAL_SOLVED' });
    expect(state.completions['cozy-house']?.physicalSolveCount).toBe(1);
    expect(state.completions['cozy-house']?.solveCount).toBe(1);

    state = gameReducer(state, {
      type: 'UPDATE_STL_PARAMETERS',
      patch: { baseSquareSizeMm: 135, clearanceMm: 0.45, style: 'stencil' },
    });
    expect(state.stlParameters.baseSquareSizeMm).toBe(135);
    expect(state.stlParameters.clearanceMm).toBe(0.45);
    expect(state.stlParameters.style).toBe('stencil');

    const persisted = extractPersistedUserData(state);
    expect(persisted.preferences.solveMode).toBe('physical');
    expect(persisted.preferences.stlParameters.baseSquareSizeMm).toBe(135);
  });

  it('persists in-progress and solved piece positions across reloads and puzzle switches, clearing only on reset', () => {
    let state = createInitialGameState(undefined, 'sailing-boat');

    // Move and rotate a piece
    state = gameReducer(state, {
      type: 'UPDATE_PIECE',
      pieceId: 'square',
      x: 1.25,
      y: -0.75,
      rotationDeg: 90,
      applySnap: false,
    });
    expect(state.boardProgress['sailing-boat']).toHaveLength(7);

    // Simulate closing and reopening the app from persisted data
    const saved = extractPersistedUserData(state);
    const reloaded = createInitialGameState(saved);
    expect(reloaded.puzzleId).toBe('sailing-boat');
    const restoredSquare = reloaded.placements.find((p) => p.pieceId === 'square')!;
    expect(restoredSquare.x).toBeCloseTo(1.25, 5);
    expect(restoredSquare.y).toBeCloseTo(-0.75, 5);
    expect(restoredSquare.rotationDeg).toBe(90);

    // Switching to another puzzle and back preserves the saved positions
    let switched = gameReducer(reloaded, { type: 'SELECT_PUZZLE', puzzleId: 'classic-square' });
    switched = gameReducer(switched, { type: 'SELECT_PUZZLE', puzzleId: 'sailing-boat' });
    expect(switched.placements.find((p) => p.pieceId === 'square')!.x).toBeCloseTo(1.25, 5);

    // Solving a puzzle keeps the player's solved arrangement persisted without double-counting on reload
    const squarePuzzle = PUZZLE_CATALOG.find((p) => p.id === 'classic-square')!;
    let solving = createInitialGameState(undefined, squarePuzzle.id);
    for (const ref of squarePuzzle.referenceSolution) {
      solving = gameReducer(solving, {
        type: 'UPDATE_PIECE',
        pieceId: ref.pieceId,
        x: ref.x,
        y: ref.y,
        rotationDeg: ref.rotationDeg,
        applySnap: false,
      });
      if (ref.flipped) {
        solving = gameReducer(solving, { type: 'FLIP_SELECTED' });
      }
    }
    expect(solving.validation.isSolved).toBe(true);
    expect(solving.boardProgress['classic-square']).toHaveLength(7);
    expect(solving.completions['classic-square']?.solveCount).toBe(1);

    const reopenedSolved = createInitialGameState(extractPersistedUserData(solving));
    expect(reopenedSolved.validation.isSolved).toBe(true);
    expect(reopenedSolved.completions['classic-square']?.solveCount).toBe(1);

    // Resetting the board (Play Again / Reset) clears saved progress for that puzzle
    const reset = gameReducer(reopenedSolved, { type: 'RESET_BOARD' });
    expect(reset.boardProgress['classic-square']).toBeUndefined();
    expect(reset.validation.isSolved).toBe(false);
  });

  it('switches locale, persists explicit choice, and supports localized forked theme names', () => {
    let state = createInitialGameState();
    expect(state.hasExplicitLocale).toBe(false);
    expect(extractPersistedUserData(state).preferences.locale).toBeUndefined();

    state = gameReducer(state, { type: 'SET_LOCALE', locale: 'tr' });
    expect(state.locale).toBe('tr');
    expect(state.hasExplicitLocale).toBe(true);

    const saved = extractPersistedUserData(state);
    expect(saved.preferences.locale).toBe('tr');

    const reloaded = createInitialGameState(saved);
    expect(reloaded.locale).toBe('tr');
    expect(reloaded.hasExplicitLocale).toBe(true);

    const forked = gameReducer(reloaded, {
      type: 'UPDATE_THEME_PIECE_COLOR',
      pieceId: 'square',
      color: '#123456',
      forkedName: 'Stüdyo Klasik (Özel)',
    });
    expect(resolveActiveTheme(forked.activeThemeId, forked.customThemes).name).toBe(
      'Stüdyo Klasik (Özel)',
    );
  });
});

describe('synced changes', () => {
  it('replaces the open board without touching preferences, and ignores identical data', () => {
    const state = createInitialGameState(undefined, 'classic-square');
    const moved = gameReducer(state, { type: 'UPDATE_PIECE', pieceId: 'square', x: 3, y: 3 });
    const { completions, boardProgress, customThemes } = moved;
    const synced = gameReducer(state, { type: 'LOAD_SYNCED', data: { completions, boardProgress, customThemes } });
    expect(synced.placements).toEqual(moved.placements);
    expect(synced.syncRevision).toBe(1);
    expect(synced.solveMode).toBe(state.solveMode);
    const copy = JSON.parse(JSON.stringify({ completions, boardProgress, customThemes }));
    expect(gameReducer(synced, { type: 'LOAD_SYNCED', data: copy })).toBe(synced);
  });
});
