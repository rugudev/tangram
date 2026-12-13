import type { BoundingBox, Polygon, SilhouetteContour } from '../geometry/types';
import type { PiecePlacement } from '../tangram/pieces';

export interface PuzzleDefinition {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  /** Exact non-overlapping placement of all 7 pieces forming the puzzle silhouette. */
  readonly referenceSolution: readonly PiecePlacement[];
}

export interface CompiledPuzzle extends PuzzleDefinition {
  readonly referencePolygons: readonly Polygon[];
  readonly silhouetteContour: SilhouetteContour;
  readonly silhouettePath: string;
  readonly bounds: BoundingBox;
}
