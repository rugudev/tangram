import type { CompiledPuzzle } from '../core';

interface PuzzleListProps {
  readonly puzzles: readonly CompiledPuzzle[];
  readonly activePuzzleId: string;
  readonly solvedIds: readonly string[];
  readonly onSelectPuzzle: (puzzleId: string) => void;
}

export function PuzzleList({
  puzzles,
  activePuzzleId,
  solvedIds,
  onSelectPuzzle,
}: PuzzleListProps) {
  return (
    <aside className="puzzle-sidebar" aria-label="Puzzle selection">
      <div className="sidebar-header">
        <h2>Puzzles</h2>
        <span className="solved-counter" title="Solved in this session">
          {solvedIds.length}/{puzzles.length}
        </span>
      </div>

      <div className="puzzle-list" role="listbox" aria-label="Available puzzles">
        {puzzles.map((puzzle) => {
          const isActive = puzzle.id === activePuzzleId;
          const isSolved = solvedIds.includes(puzzle.id);
          const pad = 0.7;
          const vbX = puzzle.bounds.minX - pad;
          const vbY = puzzle.bounds.minY - pad;
          const vbW = puzzle.bounds.width + pad * 2;
          const vbH = puzzle.bounds.height + pad * 2;

          return (
            <button
              key={puzzle.id}
              type="button"
              role="option"
              aria-selected={isActive}
              className={`puzzle-card ${isActive ? 'active' : ''} ${isSolved ? 'solved' : ''}`}
              onClick={() => onSelectPuzzle(puzzle.id)}
            >
              <div className="puzzle-thumb" aria-hidden="true">
                <svg viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`} preserveAspectRatio="xMidYMid meet">
                  <path
                    d={puzzle.silhouettePath}
                    fillRule="evenodd"
                    className="puzzle-thumb-shape"
                  />
                </svg>
              </div>
              <div className="puzzle-card-meta">
                <span className="puzzle-card-name">{puzzle.name}</span>
                {isSolved && (
                  <span className="puzzle-solved-badge" aria-label="Solved">
                    ✓ Solved
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
}
