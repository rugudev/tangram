import type { CompiledPuzzle } from '../core';

export function PuzzleThumb({ puzzle }: { puzzle: CompiledPuzzle }) {
  const { minX, minY, width, height } = puzzle.bounds;
  return (
    <svg width="40" height="40" viewBox={`${minX} ${minY} ${width} ${height}`} aria-hidden="true">
      <path fillRule="evenodd" d={puzzle.silhouettePath} className="puzzle-thumb-shape" />
    </svg>
  );
}
