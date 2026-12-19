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
import { PRINT_STATUSES, puzzlePrintStatuses, type PrintEntry, type PrintStatus } from '../storage/printLog';
import { useI18n } from '../i18n';

export interface LibraryFilters {
  readonly difficulty: Difficulty | 'all';
  readonly hideSolved: boolean;
  readonly sortBy: PuzzleSortMode;
  readonly query: string;
  readonly printStatus: PrintStatus | 'all';
}

export const DEFAULT_FILTERS: LibraryFilters = {
  difficulty: 'all', hideSolved: false, sortBy: 'difficulty', query: '', printStatus: 'all',
};

interface PuzzleListProps {
  readonly entries: readonly PrintEntry[] | null;
  readonly filters: LibraryFilters;
  readonly setFilters: (filters: LibraryFilters) => void;
  readonly puzzles: readonly CompiledPuzzle[];
  readonly activePuzzleId: string;
  readonly completions: CompletionMap;
  readonly onSelectPuzzle: (puzzleId: string) => void;
  readonly onResetProgress: () => void;
  readonly isMobileDrawer?: boolean;
  readonly onCloseDrawer?: () => void;
}

export function PuzzleList({
  entries,
  filters,
  setFilters,
  puzzles,
  activePuzzleId,
  completions,
  onSelectPuzzle,
  onResetProgress,
  isMobileDrawer = false,
  onCloseDrawer,
}: PuzzleListProps) {
  const { locale, t, format, puzzleText } = useI18n();
  const { difficulty, hideSolved, sortBy, query, printStatus } = filters;
  const statuses = useMemo(() => entries && puzzlePrintStatuses(entries), [entries]);
  const [confirmReset, setConfirmReset] = useState(false);

  const progress = useMemo(
    () => computeProgressSummary(puzzles, completions),
    [puzzles, completions],
  );

  const matches = useMemo(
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

  const filteredPuzzles = statuses && printStatus !== 'all'
    ? matches.filter(p => statuses[printStatus].has(p.id))
    : matches;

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
          onClick={() => setFilters({ ...filters, difficulty: 'all' })}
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
                setFilters({ ...filters, difficulty: difficulty === item.difficulty ? 'all' : item.difficulty })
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

      {/* Search and sort */}
      <div className="library-search-row">
        <input
          type="search"
          className="library-search"
          placeholder={t.puzzleList.searchPlaceholder}
          aria-label={t.puzzleList.searchAria}
          value={query}
          onChange={(e) => setFilters({ ...filters, query: e.target.value })}
        />
        <button
          type="button"
          className={`mini-btn ${sortBy === 'code' ? 'active-preset' : ''}`}
          onClick={() => setFilters({ ...filters, sortBy: sortBy === 'difficulty' ? 'code' : 'difficulty' })}
          title={
            sortBy === 'difficulty'
              ? t.puzzleList.sortByDifficultyTitle
              : t.puzzleList.sortByCodeTitle
          }
        >
          {sortBy === 'difficulty' ? '★ ↑' : 'TG ↑'}
        </button>
      </div>
      <div className="library-search-row">
        <label className="library-print-filter">
          {t.puzzleList.printStatus}
          <select
            className="library-search"
            disabled={!statuses}
            value={statuses ? printStatus : 'all'}
            onChange={e => setFilters({ ...filters, printStatus: e.target.value as LibraryFilters['printStatus'] })}
          >
            <option value="all">{statuses ? t.puzzleList.filterAll : t.puzzleList.unavailable}</option>
            {statuses && PRINT_STATUSES.map(status => (
              <option key={status} value={status}>
                {t.printLog[status]} ({matches.filter(p => statuses[status].has(p.id)).length})
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={`mini-btn ${hideSolved ? 'active-preset' : ''}`}
          aria-pressed={hideSolved}
          onClick={() => setFilters({ ...filters, hideSolved: !hideSolved })}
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
              onClick={() => setFilters(DEFAULT_FILTERS)}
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
                      className="difficulty-badge"
                      title={format(t.app.difficultyRatingTitle, {
                        tier: t.difficulties[puzzle.difficulty].label,
                        rating: formatDifficultyRating(puzzle.difficultyRating),
                      })}
                    >
                      <span className="difficulty-star" aria-hidden="true">★</span>
                      {formatDifficultyRating(puzzle.difficultyRating)}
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
