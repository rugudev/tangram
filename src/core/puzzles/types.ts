import type { BoundingBox, Polygon, SilhouetteContour } from '../geometry/types';
import type { PiecePlacement } from '../tangram/pieces';

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const DIFFICULTY_LABELS: Readonly<Record<Difficulty, string>> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export interface PuzzleDefinition {
  readonly id: string;
  /** Human-readable catalog identifier (e.g. TG-001). */
  readonly code: string;
  readonly name: string;
  readonly difficulty: Difficulty;
  readonly description: string;
  /** Exact non-overlapping placement of all 7 pieces forming the puzzle silhouette. */
  readonly referenceSolution: readonly PiecePlacement[];
  /** Optional additional distinct valid tilings (in the same coordinate frame as referenceSolution). */
  readonly alternativeSolutions?: readonly (readonly PiecePlacement[])[];
  /** Optional explicit rotation step override; otherwise auto-derived (45° unless any piece uses a non-45° angle). */
  readonly rotationStepDeg?: 15 | 45;
}

export interface CompiledPuzzle extends PuzzleDefinition {
  readonly rotationStepDeg: 15 | 45;
  readonly referencePolygons: readonly Polygon[];
  /** All distinct valid solutions discovered from referenceSolution, alternativeSolutions, and silhouette symmetries. */
  readonly validSolutions: readonly (readonly PiecePlacement[])[];
  readonly silhouetteContour: SilhouetteContour;
  readonly silhouettePath: string;
  readonly bounds: BoundingBox;
}

export type SolveMode = 'digital' | 'physical';

export interface PuzzleCompletionRecord {
  readonly puzzleId: string;
  readonly completedAt: string;
  readonly solveCount: number;
  readonly digitalSolveCount?: number;
  readonly physicalSolveCount?: number;
}

export type CompletionMap = Readonly<Record<string, PuzzleCompletionRecord>>;

export interface DifficultyProgress {
  readonly difficulty: Difficulty;
  readonly solved: number;
  readonly total: number;
}

export interface ProgressSummary {
  readonly totalSolved: number;
  readonly totalPuzzles: number;
  readonly completionRatio: number;
  readonly byDifficulty: readonly DifficultyProgress[];
}

export type CompletionFilter = 'all' | 'unsolved' | 'solved';

export interface PuzzleFilterCriteria {
  readonly difficulty: Difficulty | 'all';
  readonly completion: CompletionFilter;
  readonly query: string;
}
