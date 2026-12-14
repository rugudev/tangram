import { useMemo, useState } from 'react';
import {
  computeProgressSummary,
  DIFFICULTY_LABELS,
  filterPuzzles,
  formatDifficultyRating,
  type CompiledPuzzle,
  type CompletionMap,
  type Difficulty,
  type PuzzleSortMode,
} from '../core';

interface PuzzleListProps {
  readonly puzzles: readonly CompiledPuzzle[];
  readonly activePuzzleId: string;
  readonly completions: CompletionMap;
  readonly onSelectPuzzle: (puzzleId: string) => void;
  readonly onResetProgress: () => void;
  readonly isMobileDrawer?: boolean;
  readonly onCloseDrawer?: () => void;
}

export function PuzzleList({
  puzzles,
  activePuzzleId,
  completions,
  onSelectPuzzle,
  onResetProgress,
  isMobileDrawer = false,
  onCloseDrawer,
}: PuzzleListProps) {
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [hideSolved, setHideSolved] = useState(false);
  const [sortBy, setSortBy] = useState<PuzzleSortMode>('difficulty');
  const [query, setQuery] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const progress = useMemo(
    () => computeProgressSummary(puzzles, completions),
    [puzzles, completions],
  );

  const filteredPuzzles = useMemo(
    () =>
      filterPuzzles(
        puzzles,
        { difficulty, completion: hideSolved ? 'unsolved' : 'all', query, sortBy },
        completions,
      ),
    [puzzles, difficulty, hideSolved, query, sortBy, completions],
  );

  const progressPercent = Math.round(progress.completionRatio * 100);

  return (
    <aside
      className={`puzzle-sidebar ${isMobileDrawer ? 'in-drawer' : ''}`}
      aria-label="Puzzle library"
    >
      {isMobileDrawer && <div className="sheet-grab-handle" aria-hidden="true" />}
      <div className="sidebar-header">
        <div>
          <h2>Puzzles</h2>
          <p className="progress-caption">
            {progress.totalSolved}/{progress.totalPuzzles} solved
          </p>
        </div>
        <div className="sidebar-header-actions">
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
                    Reset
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
                  title="Clear locally saved progress"
                >
                  Clear
                </button>
              )}
            </div>
          )}
          {isMobileDrawer && onCloseDrawer && (
            <button
              type="button"
              className="btn btn-secondary drawer-close-btn"
              onClick={onCloseDrawer}
            >
              Done
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div className="progress-track" aria-label={`${progressPercent}% completed`}>
        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {/* Unified difficulty filter + progress pills */}
      <div className="unified-diff-grid" role="group" aria-label="Filter by difficulty">
        <button
          type="button"
          className={`unified-diff-btn ${difficulty === 'all' ? 'active' : ''}`}
          onClick={() => setDifficulty('all')}
        >
          <span>All</span>
          <small>
            {progress.totalSolved}/{progress.totalPuzzles}
          </small>
        </button>
        {progress.byDifficulty.map((item) => {
          const rangeLabel =
            item.difficulty === 'beginner'
              ? '1.0–2.0'
              : item.difficulty === 'intermediate'
                ? '2.5–3.5'
                : '4.0–5.0';
          return (
            <button
              key={item.difficulty}
              type="button"
              className={`unified-diff-btn diff-${item.difficulty} ${
                difficulty === item.difficulty ? 'active' : ''
              }`}
              title={`${DIFFICULTY_LABELS[item.difficulty]} (${rangeLabel})`}
              onClick={() =>
                setDifficulty((prev) => (prev === item.difficulty ? 'all' : item.difficulty))
              }
            >
              <span>{DIFFICULTY_LABELS[item.difficulty].slice(0, 3)}</span>
              <small>
                {item.solved}/{item.total}
              </small>
            </button>
          );
        })}
      </div>

      {/* Compact search + unsolved toggle */}
      <div className="library-search-row">
        <input
          type="search"
          className="library-search"
          placeholder="Search name or TG-001…"
          aria-label="Search puzzles by name or code"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className={`mini-btn ${sortBy === 'code' ? 'active-preset' : ''}`}
          onClick={() => setSortBy((prev) => (prev === 'difficulty' ? 'code' : 'difficulty'))}
          title={
            sortBy === 'difficulty'
              ? 'Sorted by difficulty (1.0 → 5.0). Click to sort by puzzle code.'
              : 'Sorted by puzzle code (TG-001 → TG-090). Click to sort by difficulty.'
          }
        >
          {sortBy === 'difficulty' ? '★ ↑' : 'TG ↑'}
        </button>
        <button
          type="button"
          className={`mini-btn ${hideSolved ? 'active-preset' : ''}`}
          aria-pressed={hideSolved}
          onClick={() => setHideSolved((v) => !v)}
          title="Show only unsolved puzzles"
        >
          To Do
        </button>
      </div>

      {/* Puzzle cards */}
      <div className="puzzle-list" role="listbox" aria-label="Filtered puzzles">
        {filteredPuzzles.length === 0 ? (
          <div className="empty-library-state">
            <p>No puzzles match your filter.</p>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                setDifficulty('all');
                setHideSolved(false);
                setQuery('');
              }}
            >
              Show All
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
                    <span
                      className={`difficulty-badge diff-${puzzle.difficulty}`}
                      title={`${DIFFICULTY_LABELS[puzzle.difficulty]} · Difficulty ${formatDifficultyRating(puzzle.difficultyRating)} / 5.0`}
                    >
                      ★ {formatDifficultyRating(puzzle.difficultyRating)}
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
