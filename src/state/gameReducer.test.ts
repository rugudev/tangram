import { describe, expect, it } from 'vitest';
import { PHASE1_PUZZLES } from '../core';
import { createInitialGameState, gameReducer } from './gameReducer';

describe('gameReducer', () => {
  it('initializes with the first puzzle and unsolved tray placements', () => {
    const state = createInitialGameState();
    expect(state.puzzleId).toBe(PHASE1_PUZZLES[0]!.id);
    expect(state.placements).toHaveLength(7);
    expect(state.validation.isSolved).toBe(false);
    expect(state.snapEnabled).toBe(true);
  });

  it('selects, rotates, flips, and moves pieces while re-evaluating solution state', () => {
    let state = createInitialGameState('classic-square');
    state = gameReducer(state, { type: 'SELECT_PIECE', pieceId: 'parallelogram' });
    expect(state.selectedPieceId).toBe('parallelogram');
    // Selected piece moves to the top (end) of the z-order
    expect(state.placements[state.placements.length - 1]!.pieceId).toBe('parallelogram');

    const before = state.placements.find((p) => p.pieceId === 'parallelogram')!;
    state = gameReducer(state, { type: 'ROTATE_SELECTED', deltaDeg: 45 });
    const afterRot = state.placements.find((p) => p.pieceId === 'parallelogram')!;
    expect(afterRot.rotationDeg).toBe((before.rotationDeg + 45) % 360);

    state = gameReducer(state, { type: 'FLIP_SELECTED' });
    const afterFlip = state.placements.find((p) => p.pieceId === 'parallelogram')!;
    expect(afterFlip.flipped).toBe(!before.flipped);
  });

  it('marks puzzle solved in sessionSolvedIds once all pieces match the reference solution', () => {
    const square = PHASE1_PUZZLES[0]!;
    let state = createInitialGameState(square.id);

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
    expect(state.sessionSolvedIds).toContain(square.id);
  });
});
