import { useMemo, useState } from 'react';
import {
  computeProgressSummary,
  filterPuzzles,
  formatDifficultyRating,
  type CompiledPuzzle,
  type CompletionMap,
  type Difficulty,
  type PuzzleSortMode,
} from '../core';
import { useI18n } from '../i18n';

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
  const { locale, t, format, puzzleText } = useI18n();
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
        {
          difficulty,
          completion: hideSolved ? 'unsolved' : 'all',
          query,
          sortBy,
          locale,
          getLocalizedSearchText: (puzzle) => {
            const localized = puzzleText(puzzle);
            return `${localized.name} ${localized.description}`;
          },
        },
        completions,
      ),
    [puzzles, difficulty, hideSolved, query, sortBy, completions, locale, puzzleText],
  );

  const progressPercent = Math.round(progress.completionRatio * 100);

  return (
    <aside
      className={`puzzle-sidebar ${isMobileDrawer ? 'in-drawer' : ''}`}
      aria-label={t.puzzleList.libraryAria}
    >
      {isMobileDrawer && <div className="sheet-grab-handle" aria-hidden="true" />}
      <div className="sidebar-header">
        <div>
          <h2>{t.puzzleList.heading}</h2>
          <p className="progress-caption">
            {format(t.puzzleList.solvedProgress, {
              solved: progress.totalSolved,
              total: progress.totalPuzzles,
            })}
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
                    {t.puzzleList.reset}
                  </button>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => setConfirmReset(false)}
                  >
                    {t.puzzleList.cancel}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setConfirmReset(true)}
                  title={t.puzzleList.clearTitle}
                >
                  {t.puzzleList.clear}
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
              {t.puzzleList.done}
            </button>
          )}
        </div>
      </div>

      {/* Progress bar */}
      <div
        className="progress-track"
        aria-label={format(t.puzzleList.completedAria, { percent: progressPercent })}
      >
        <div className="progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      {/* Unified difficulty filter + progress pills */}
      <div className="unified-diff-grid" role="group" aria-label={t.puzzleList.filterDifficultyAria}>
        <button
          type="button"
          className={`unified-diff-btn ${difficulty === 'all' ? 'active' : ''}`}
          onClick={() => setDifficulty('all')}
        >
          <span>{t.puzzleList.filterAll}</span>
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
          const diffCopy = t.difficulties[item.difficulty];
          return (
            <button
              key={item.difficulty}
              type="button"
              className={`unified-diff-btn diff-${item.difficulty} ${
                difficulty === item.difficulty ? 'active' : ''
              }`}
              title={`${diffCopy.label} (${rangeLabel})`}
              onClick={() =>
                setDifficulty((prev) => (prev === item.difficulty ? 'all' : item.difficulty))
              }
            >
              <span>{diffCopy.shortLabel}</span>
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
          placeholder={t.puzzleList.searchPlaceholder}
          aria-label={t.puzzleList.searchAria}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className={`mini-btn ${sortBy === 'code' ? 'active-preset' : ''}`}
          onClick={() => setSortBy((prev) => (prev === 'difficulty' ? 'code' : 'difficulty'))}
          title={
            sortBy === 'difficulty'
              ? t.puzzleList.sortByDifficultyTitle
              : t.puzzleList.sortByCodeTitle
          }
        >
          {sortBy === 'difficulty' ? '★ ↑' : 'TG ↑'}
        </button>
        <button
          type="button"
          className={`mini-btn ${hideSolved ? 'active-preset' : ''}`}
          aria-pressed={hideSolved}
          onClick={() => setHideSolved((v) => !v)}
          title={t.puzzleList.showUnsolvedTitle}
        >
          {t.puzzleList.toDo}
        </button>
      </div>

      {/* Puzzle cards */}
      <div className="puzzle-list" role="listbox" aria-label={t.puzzleList.filteredListAria}>
        {filteredPuzzles.length === 0 ? (
          <div className="empty-library-state">
            <p>{t.puzzleList.emptyMessage}</p>
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                setDifficulty('all');
                setHideSolved(false);
                setQuery('');
              }}
            >
              {t.puzzleList.showAll}
            </button>
          </div>
        ) : (
          filteredPuzzles.map((puzzle) => {
            const isActive = puzzle.id === activePuzzleId;
            const completionRecord = completions[puzzle.id];
            const isSolved = Boolean(completionRecord);
            const localized = puzzleText(puzzle);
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
                      title={format(t.app.difficultyRatingTitle, {
                        tier: t.difficulties[puzzle.difficulty].label,
                        rating: formatDifficultyRating(puzzle.difficultyRating),
                      })}
                    >
                      ★ {formatDifficultyRating(puzzle.difficultyRating)}
                    </span>
                  </div>
                  <span className="puzzle-card-name">{localized.name}</span>
                  {isSolved && (
                    <span className="puzzle-solved-badge" aria-label={t.puzzleList.solvedAria}>
                      {t.puzzleList.solvedBadge}
                      {(completionRecord?.physicalSolveCount ?? 0) > 0 &&
                      (completionRecord?.digitalSolveCount ?? 0) > 0
                        ? t.puzzleList.solvedDigitalAndPhysical
                        : (completionRecord?.physicalSolveCount ?? 0) > 0
                          ? t.puzzleList.solvedPhysical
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
