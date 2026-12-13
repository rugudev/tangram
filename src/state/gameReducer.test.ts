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
});
