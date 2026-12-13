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

  it('progresses hints from Level 1 -> Level 2 -> optional placement and clears when satisfied', () => {
    let state = createInitialGameState(undefined, 'sailing-boat');
    expect(state.activeHint).toBeNull();
    expect(state.hintsUsedCount).toBe(0);

    // First request -> Level 1 region hint
    state = gameReducer(state, { type: 'REQUEST_HINT' });
    expect(state.activeHint?.level).toBe(1);
    expect(state.hintsUsedCount).toBe(1);
    const hintedId = state.activeHint!.pieceId;
    expect(state.selectedPieceId).toBe(hintedId);

    // Second request -> escalates same piece to Level 2 ghost outline
    state = gameReducer(state, { type: 'REQUEST_HINT' });
    expect(state.activeHint?.level).toBe(2);
    expect(state.activeHint?.pieceId).toBe(hintedId);
    expect(state.hintsUsedCount).toBe(2);

    // Explicit Level 3 placement places the piece and clears the hint
    state = gameReducer(state, { type: 'APPLY_HINT_PLACEMENT' });
    expect(state.activeHint).toBeNull();
    expect(state.hintsUsedCount).toBe(3);

    // Next hint request automatically guides a DIFFERENT unplaced piece at Level 1
    state = gameReducer(state, { type: 'REQUEST_HINT' });
    expect(state.activeHint?.level).toBe(1);
    expect(state.activeHint?.pieceId).not.toBe(hintedId);

    // Moving the hinted piece manually to its target clears the hint automatically
    const nextTarget = state.activeHint!.targetPlacement;
    state = gameReducer(state, {
      type: 'UPDATE_PIECE',
      pieceId: nextTarget.pieceId,
      x: nextTarget.x,
      y: nextTarget.y,
      rotationDeg: nextTarget.rotationDeg,
      applySnap: false,
    });
    expect(state.activeHint).toBeNull();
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
});
