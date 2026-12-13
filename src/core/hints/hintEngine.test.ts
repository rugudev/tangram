import { describe, expect, it } from 'vitest';
import {
  createInitialBoardPlacements,
  getPuzzleById,
  PUZZLE_CATALOG,
} from '../puzzles/catalog';
import { mirrorSolutionAcrossY, rotateSolutionAroundOrigin } from '../puzzles/solutions';
import { getPieceWorldPolygon, type PiecePlacement } from '../tangram/pieces';
import { validateSolution } from '../validation/validator';
import { computeNextHint, isHintSatisfied, piecePolygonIoU } from './hintEngine';

describe('multi-solution symmetry expansion & progressive hint engine', () => {
  it('discovers multiple valid solutions automatically for symmetric puzzles and explicit alternatives', () => {
    const square = getPuzzleById('classic-square')!;
    // Classic 4x4 square has all 8 D4 symmetries
    expect(square.validSolutions.length).toBe(8);

    const rectangle = getPuzzleById('golden-rectangle')!;
    // 2:1 rectangle has 4 D4 symmetries
    expect(rectangle.validSolutions.length).toBe(4);

    const house = getPuzzleById('cozy-house')!;
    // Cozy House has an explicit alternative wall diagonal (non-symmetric chimney prevents Y-mirror)
    expect(house.validSolutions.length).toBe(2);

    // Every discovered valid solution across all 15 puzzles passes exact validation
    for (const puzzle of PUZZLE_CATALOG) {
      expect(puzzle.validSolutions.length).toBeGreaterThanOrEqual(1);
      for (const sol of puzzle.validSolutions) {
        const res = validateSolution(sol, puzzle.referencePolygons);
        expect(res.isSolved).toBe(true);
      }
    }
  });

  it('suggests a single high-priority unplaced piece at Level 1 and escalates the same piece to Level 2', () => {
    const boat = getPuzzleById('sailing-boat')!;
    const initial = createInitialBoardPlacements(boat);

    const hint1 = computeNextHint(initial, boat, { level: 1 });
    expect(hint1).not.toBeNull();
    expect(hint1!.level).toBe(1);
    expect(hint1!.matchedPieceCount).toBe(0);
    // Should prioritize a large triangle first
    expect(hint1!.pieceId.startsWith('large-triangle')).toBe(true);

    const hint2 = computeNextHint(initial, boat, {
      level: 2,
      lockedPieceId: hint1!.pieceId,
    });
    expect(hint2).not.toBeNull();
    expect(hint2!.level).toBe(2);
    expect(hint2!.pieceId).toBe(hint1!.pieceId);
    expect(hint2!.targetPolygon).toHaveLength(3);
  });

  it('adapts hints to an alternative rotated solution the player has already started building', () => {
    const square = getPuzzleById('classic-square')!;
    // Suppose the player starts building the 180°-rotated tiling of Classic Square!
    const rotated180 = rotateSolutionAroundOrigin(square.referenceSolution, 180);
    const initial = createInitialBoardPlacements(square);

    // Place the two large triangles according to the 180°-rotated solution
    const partialBoard: PiecePlacement[] = initial.map((p) => {
      if (p.pieceId === 'large-triangle-1' || p.pieceId === 'large-triangle-2') {
        return rotated180.find((r) => r.pieceId === p.pieceId)!;
      }
      return p;
    });

    const hint = computeNextHint(partialBoard, square, { level: 2 });
    expect(hint).not.toBeNull();
    // Should recognize both large triangles are ALREADY validly placed!
    expect(hint!.matchedPieceCount).toBe(2);
    expect(hint!.pieceId).not.toBe('large-triangle-1');
    expect(hint!.pieceId).not.toBe('large-triangle-2');

    // The hinted piece must match the 180°-rotated solution (not fight the player's placement)
    const expectedSlot = rotated180.find((r) => r.pieceId === hint!.pieceId)!;
    const iou = piecePolygonIoU(hint!.targetPolygon, getPieceWorldPolygon(expectedSlot));
    expect(iou).toBeGreaterThan(0.99);
  });

  it('respects congruent piece swaps (large-triangle-1 placed in large-triangle-2 slot)', () => {
    const cat = getPuzzleById('sitting-cat')!;
    const initial = createInitialBoardPlacements(cat);
    const refLT2 = cat.referenceSolution.find((p) => p.pieceId === 'large-triangle-2')!;

    // Player puts large-triangle-1 into large-triangle-2's exact slot
    const board: PiecePlacement[] = initial.map((p) =>
      p.pieceId === 'large-triangle-1' ? { ...refLT2, pieceId: 'large-triangle-1' } : p,
    );

    const hint = computeNextHint(board, cat, { level: 2 });
    expect(hint).not.toBeNull();
    expect(hint!.matchedPieceCount).toBe(1);
    // Should now hint large-triangle-2 into large-triangle-1's slot!
    expect(hint!.pieceId).toBe('large-triangle-2');
    const refLT1 = cat.referenceSolution.find((p) => p.pieceId === 'large-triangle-1')!;
    expect(piecePolygonIoU(hint!.targetPolygon, getPieceWorldPolygon(refLT1))).toBeGreaterThan(0.99);
  });

  it('adapts to explicit non-symmetric alternative tilings (Cozy House alternate wall diagonal)', () => {
    const house = getPuzzleById('cozy-house')!;
    const altSolution = house.alternativeSolutions![0]!;
    const initial = createInitialBoardPlacements(house);

    // Player places large-triangle-1 using the alternative wall diagonal
    const altLT1 = altSolution.find((p) => p.pieceId === 'large-triangle-1')!;
    const board: PiecePlacement[] = initial.map((p) =>
      p.pieceId === 'large-triangle-1' ? altLT1 : p,
    );

    const hint = computeNextHint(board, house, { level: 2 });
    expect(hint).not.toBeNull();
    expect(hint!.matchedPieceCount).toBe(1);
    expect(hint!.pieceId).toBe('large-triangle-2');

    // Hint must suggest the matching alternative LT2 (not overlapping the player's LT1!)
    const altLT2 = altSolution.find((p) => p.pieceId === 'large-triangle-2')!;
    expect(piecePolygonIoU(hint!.targetPolygon, getPieceWorldPolygon(altLT2))).toBeGreaterThan(0.99);
  });

  it('detects when the chiral parallelogram needs to be flipped and detects hint completion', () => {
    const cat = getPuzzleById('sitting-cat')!;
    const initial = createInitialBoardPlacements(cat);
    // Place everything except parallelogram, which starts unflipped in tray (cat needs flipped=true)
    const almostSolved: PiecePlacement[] = cat.referenceSolution.map((ref) =>
      ref.pieceId === 'parallelogram'
        ? initial.find((p) => p.pieceId === 'parallelogram')!
        : ref,
    );

    const hint = computeNextHint(almostSolved, cat, { level: 2 });
    expect(hint).not.toBeNull();
    expect(hint!.pieceId).toBe('parallelogram');
    expect(hint!.needsFlip).toBe(true);
    expect(isHintSatisfied(almostSolved, hint!)).toBe(false);

    // Applying the hinted placement satisfies the hint and solves the puzzle!
    const completed = almostSolved.map((p) =>
      p.pieceId === hint!.pieceId ? hint!.targetPlacement : p,
    );
    expect(isHintSatisfied(completed, hint!)).toBe(true);
    expect(computeNextHint(completed, cat)).toBeNull();
    expect(validateSolution(completed, cat.referencePolygons).isSolved).toBe(true);
  });

  it('preserves mirror symmetry across Y for chiral pieces', () => {
    const rocket = getPuzzleById('space-rocket')!;
    const mirrored = mirrorSolutionAcrossY(rocket.referenceSolution);
    expect(validateSolution(mirrored, rocket.referencePolygons).isSolved).toBe(true);
    expect(rocket.validSolutions.length).toBeGreaterThanOrEqual(2);
  });
});
