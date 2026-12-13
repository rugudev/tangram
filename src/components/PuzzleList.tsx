import { useMemo, useState } from 'react';
import {
  computeProgressSummary,
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  filterPuzzles,
  type CompiledPuzzle,
  type CompletionFilter,
  type CompletionMap,
  type Difficulty,
} from '../core';

interface PuzzleListProps {
  readonly puzzles: readonly CompiledPuzzle[];
  readonly activePuzzleId: string;
  readonly completions: CompletionMap;
  readonly onSelectPuzzle: (puzzleId: string) => void;
  readonly onResetProgress: () => void;
}

export function PuzzleList({
  puzzles,
  activePuzzleId,
  completions,
  onSelectPuzzle,
  onResetProgress,
}: PuzzleListProps) {
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [completion, setCompletion] = useState<CompletionFilter>('all');
  const [query, setQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const progress = useMemo(
    () => computeProgressSummary(puzzles, completions),
    [puzzles, completions],
  );

  const filteredPuzzles = useMemo(
    () => filterPuzzles(puzzles, { difficulty, completion, query }, completions),
    [puzzles, difficulty, completion, query, completions],
  );

  const progressPercent = Math.round(progress.completionRatio * 100);

  return (
    <aside className="puzzle-sidebar" aria-label="Puzzle library">
      <div className="sidebar-header">
        <div>
          <h2>Puzzle Library</h2>
          <p className="progress-caption">
            {progress.totalSolved} of {progress.totalPuzzles} solved ({progressPercent}%)
          </p>
        </div>
        {progress.totalSolved > 0 && (
          <div className="progress-reset-wrap">
            {confirmReset ? (
              <div className="confirm-reset-row">
                <button
                  type="button"
                  className="mini-btn danger"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                >
                  Clear
                </button>
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setConfirmReset(false)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="mini-btn"
                onClick={() => setConfirmReset(true)}
                title="Clear locally saved completion progress"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      {/* Overall & per-difficulty progress bar */}
      <div className="progress-overview" aria-label="Completion progress">
        <div className="progress-track">
          <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
        </div>
        <div className="difficulty-progress-row">
          {progress.byDifficulty.map((item) => (
            <button
              key={item.difficulty}
              type="button"
              className={`diff-stat-chip diff-${item.difficulty} ${
                difficulty === item.difficulty ? 'selected' : ''
              }`}
              onClick={() =>
                setDifficulty((prev) => (prev === item.difficulty ? 'all' : item.difficulty))
              }
              title={`Filter by ${DIFFICULTY_LABELS[item.difficulty]}`}
            >
              <span>{DIFFICULTY_LABELS[item.difficulty].slice(0, 3)}</span>
              <strong>
                {item.solved}/{item.total}
              </strong>
            </button>
          ))}
        </div>
      </div>

      {/* Search & filters */}
      <div className="library-filters">
        <input
          type="search"
          className="library-search"
          placeholder="Search name or TG-001…"
          aria-label="Search puzzles by name or code"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="filter-pills-row" role="group" aria-label="Filter by difficulty">
          <button
            type="button"
            className={`filter-pill ${difficulty === 'all' ? 'active' : ''}`}
            onClick={() => setDifficulty('all')}
          >
            All
          </button>
          {DIFFICULTIES.map((diff) => (
            <button
              key={diff}
              type="button"
              className={`filter-pill ${difficulty === diff ? 'active' : ''}`}
              onClick={() => setDifficulty(diff)}
            >
              {DIFFICULTY_LABELS[diff]}
            </button>
          ))}
        </div>

        <div className="completion-filter-row" role="group" aria-label="Filter by completion status">
          {(['all', 'unsolved', 'solved'] as const).map((status) => (
            <button
              key={status}
              type="button"
              className={`status-tab ${completion === status ? 'active' : ''}`}
              onClick={() => setCompletion(status)}
            >
              {status === 'all' ? 'Any' : status === 'unsolved' ? 'Unsolved' : 'Solved'}
            </button>
          ))}
        </div>
      </div>

      {/* Puzzle cards */}
      <div className="puzzle-list" role="listbox" aria-label="Filtered puzzles">
        {filteredPuzzles.length === 0 ? (
          <div className="empty-library-state">
            <p>No puzzles match your filters.</p>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                setDifficulty('all');
                setCompletion('all');
                setQuery('');
              }}
            >
              Reset filters
            </button>
          </div>
        ) : (
          filteredPuzzles.map((puzzle) => {
            const isActive = puzzle.id === activePuzzleId;
            const completionRecord = completions[puzzle.id];
            const isSolved = Boolean(completionRecord);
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
                  <div className="puzzle-card-top">
                    <span className="puzzle-code">{puzzle.code}</span>
                    <span className={`difficulty-badge diff-${puzzle.difficulty}`}>
                      {DIFFICULTY_LABELS[puzzle.difficulty]}
                    </span>
                  </div>
                  <span className="puzzle-card-name">{puzzle.name}</span>
                  {isSolved && (
                    <span className="puzzle-solved-badge" aria-label="Solved">
                      ✓ Solved
                      {(completionRecord?.physicalSolveCount ?? 0) > 0 &&
                      (completionRecord?.digitalSolveCount ?? 0) > 0
                        ? ' · Digital & Physical'
                        : (completionRecord?.physicalSolveCount ?? 0) > 0
                          ? ' · Physical'
                          : completionRecord && completionRecord.solveCount > 1
                            ? ` ×${completionRecord.solveCount}`
                            : ''}
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </aside>
  );
}
