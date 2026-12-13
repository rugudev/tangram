import { useEffect, useMemo, useReducer, useState } from 'react';
import {
  DIFFICULTY_LABELS,
  getAllThemes,
  getPuzzleById,
  PUZZLE_CATALOG,
  resolveActiveTheme,
} from './core';
import { ControlBar } from './components/ControlBar';
import { PhysicalPuzzleView } from './components/PhysicalPuzzleView';
import { PuzzleList } from './components/PuzzleList';
import { StlExportModal } from './components/StlExportModal';
import { TangramBoard } from './components/TangramBoard';
import { ThemePreviewIcon } from './components/ThemePreviewIcon';
import { ThemeStudioModal } from './components/ThemeStudioModal';
import {
  createInitialGameState,
  extractPersistedUserData,
  gameReducer,
} from './state/gameReducer';
import {
  createLocalUserDataRepository,
  getBrowserLocalStorage,
} from './storage/userDataStore';

const userDataRepository = createLocalUserDataRepository(getBrowserLocalStorage());

export function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () =>
    createInitialGameState(userDataRepository.load()),
  );
  const [isThemeStudioOpen, setIsThemeStudioOpen] = useState(false);
  const [isStlModalOpen, setIsStlModalOpen] = useState(false);

  // Persist completions, custom themes, active theme, mode, and STL preferences locally.
  useEffect(() => {
    userDataRepository.save(extractPersistedUserData(state));
  }, [
    state.completions,
    state.activeThemeId,
    state.customThemes,
    state.snapEnabled,
    state.rotationStepDeg,
    state.puzzleId,
    state.solveMode,
    state.stlParameters,
  ]);

  const activePuzzle = useMemo(
    () => getPuzzleById(state.puzzleId) ?? PUZZLE_CATALOG[0]!,
    [state.puzzleId],
  );

  const activeTheme = useMemo(
    () => resolveActiveTheme(state.activeThemeId, state.customThemes),
    [state.activeThemeId, state.customThemes],
  );

  const allThemes = useMemo(
    () => getAllThemes(state.customThemes),
    [state.customThemes],
  );

  const selectedPlacement = useMemo(
    () => state.placements.find((p) => p.pieceId === state.selectedPieceId) ?? null,
    [state.placements, state.selectedPieceId],
  );

  const nextPuzzle = useMemo(() => {
    const idx = PUZZLE_CATALOG.findIndex((p) => p.id === activePuzzle.id);
    return PUZZLE_CATALOG[(idx + 1) % PUZZLE_CATALOG.length]!;
  }, [activePuzzle.id]);

  // Keyboard shortcuts for smooth desktop manipulation (paused in Physical mode or when a modal is open)
  useEffect(() => {
    if (isThemeStudioOpen || isStlModalOpen || state.solveMode !== 'digital') return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      const step = event.shiftKey ? 15 : state.rotationStepDeg;

      switch (event.key) {
        case 'q':
        case 'Q':
        case 'ArrowLeft':
          if (state.selectedPieceId) {
            event.preventDefault();
            dispatch({ type: 'ROTATE_SELECTED', deltaDeg: -step });
          }
          break;
        case 'e':
        case 'E':
        case 'ArrowRight':
          if (state.selectedPieceId) {
            event.preventDefault();
            dispatch({ type: 'ROTATE_SELECTED', deltaDeg: step });
          }
          break;
        case 'f':
        case 'F':
        case ' ':
          if (state.selectedPieceId) {
            event.preventDefault();
            dispatch({ type: 'FLIP_SELECTED' });
          }
          break;
        case 'h':
        case 'H':
          if (!event.metaKey && !event.ctrlKey) {
            event.preventDefault();
            dispatch({ type: 'REQUEST_HINT' });
          }
          break;
        case 'r':
        case 'R':
          if (!event.metaKey && !event.ctrlKey) {
            event.preventDefault();
            dispatch({ type: 'RESET_BOARD' });
          }
          break;
        case 'Escape':
          if (state.activeHint) {
            dispatch({ type: 'DISMISS_HINT' });
          } else {
            dispatch({ type: 'SELECT_PIECE', pieceId: null });
          }
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isThemeStudioOpen,
    isStlModalOpen,
    state.solveMode,
    state.rotationStepDeg,
    state.selectedPieceId,
    state.activeHint,
  ]);

  const coveragePercent = Math.round(state.validation.coverageRatio * 100);
  const hasOverlap = state.validation.overlappingPairs.length > 0;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <ThemePreviewIcon colors={activeTheme.colors} size={26} />
          </span>
          <div>
            <h1>Tangram Studio</h1>
            <p className="brand-subtitle">Digital &amp; Physical Tangram Companion</p>
          </div>
        </div>

        <div className="header-center-info">
          <div className="puzzle-title-row">
            <span className="header-puzzle-code">{activePuzzle.code}</span>
            <h2>{activePuzzle.name}</h2>
            <span className={`difficulty-badge diff-${activePuzzle.difficulty}`}>
              {DIFFICULTY_LABELS[activePuzzle.difficulty]}
            </span>
            {state.solveMode === 'digital' ? (
              <span
                className={[
                  'status-pill',
                  state.validation.isSolved ? 'solved' : hasOverlap ? 'overlap' : 'progress',
                ].join(' ')}
                role="status"
                aria-live="polite"
              >
                {state.validation.isSolved
                  ? '✓ Puzzle Solved'
                  : hasOverlap
                    ? 'Overlap detected'
                    : `${coveragePercent}% filled`}
              </span>
            ) : (
              <span
                className={[
                  'status-pill',
                  state.completions[activePuzzle.id] ? 'solved' : 'progress',
                ].join(' ')}
                role="status"
                aria-live="polite"
              >
                {state.completions[activePuzzle.id] ? '✓ Completed' : 'Physical Mode'}
              </span>
            )}
          </div>
          <p className="puzzle-description">{activePuzzle.description}</p>
        </div>

        <div className="header-theme-controls">
          <div className="mode-switcher" role="group" aria-label="Solving mode">
            <button
              type="button"
              className={`mode-btn ${state.solveMode === 'digital' ? 'active' : ''}`}
              aria-pressed={state.solveMode === 'digital'}
              onClick={() => dispatch({ type: 'SET_SOLVE_MODE', mode: 'digital' })}
            >
              Digital
            </button>
            <button
              type="button"
              className={`mode-btn ${state.solveMode === 'physical' ? 'active' : ''}`}
              aria-pressed={state.solveMode === 'physical'}
              onClick={() => dispatch({ type: 'SET_SOLVE_MODE', mode: 'physical' })}
            >
              Physical
            </button>
          </div>

          <button
            type="button"
            className="btn btn-stl"
            onClick={() => setIsStlModalOpen(true)}
            title="Export parametric 3D-printable STL tray, stencil, or piece set"
          >
            ⬡ STL
          </button>

          <label className="sr-only" htmlFor="quick-theme-select">
            Active Tangram color theme
          </label>
          <select
            id="quick-theme-select"
            className="theme-quick-select"
            value={activeTheme.id}
            onChange={(e) => dispatch({ type: 'SELECT_THEME', themeId: e.target.value })}
            title="Switch Tangram color theme"
          >
            {allThemes.map((theme) => (
              <option key={theme.id} value={theme.id}>
                {theme.builtIn ? theme.name : `★ ${theme.name}`}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="btn btn-theme-trigger"
            onClick={() => setIsThemeStudioOpen(true)}
            title="Customize piece colors and save physical Tangram sets"
          >
            Colors
          </button>
        </div>
      </header>

      <main className="workspace">
        <PuzzleList
          puzzles={PUZZLE_CATALOG}
          activePuzzleId={activePuzzle.id}
          completions={state.completions}
          onSelectPuzzle={(puzzleId) => dispatch({ type: 'SELECT_PUZZLE', puzzleId })}
          onResetProgress={() => dispatch({ type: 'RESET_PROGRESS' })}
        />

        {state.solveMode === 'physical' ? (
          <PhysicalPuzzleView
            puzzle={activePuzzle}
            nextPuzzle={nextPuzzle}
            pieceColors={activeTheme.colors}
            themeName={activeTheme.name}
            baseSquareSizeMm={state.stlParameters.baseSquareSizeMm}
            revealedCount={state.physicalRevealedCount}
            completionRecord={state.completions[activePuzzle.id]}
            onRevealOnePiece={() => dispatch({ type: 'REVEAL_PHYSICAL_HINT' })}
            onRevealAllPieces={() => dispatch({ type: 'REVEAL_ALL_PHYSICAL_PIECES' })}
            onHideHints={() => dispatch({ type: 'HIDE_PHYSICAL_HINTS' })}
            onMarkPhysicalSolved={() => dispatch({ type: 'MARK_PHYSICAL_SOLVED' })}
            onOpenStlExport={() => setIsStlModalOpen(true)}
            onSelectNextPuzzle={() => dispatch({ type: 'SELECT_PUZZLE', puzzleId: nextPuzzle.id })}
          />
        ) : (
        <section className="stage-column">
          <div className="board-stage">
            <TangramBoard
              puzzle={activePuzzle}
              placements={state.placements}
              pieceColors={activeTheme.colors}
              selectedPieceId={state.selectedPieceId}
              activeHint={state.activeHint}
              rotationStepDeg={state.rotationStepDeg}
              lastSnapPoint={state.lastSnapPoint}
              validation={state.validation}
              onSelectPiece={(pieceId) => dispatch({ type: 'SELECT_PIECE', pieceId })}
              onUpdatePiece={(pieceId, x, y, rotationDeg, applySnap) =>
                dispatch({ type: 'UPDATE_PIECE', pieceId, x, y, rotationDeg, applySnap })
              }
              onRotatePiece={(pieceId, deltaDeg) =>
                dispatch({ type: 'ROTATE_PIECE', pieceId, deltaDeg })
              }
              onClearSnapIndicator={() => dispatch({ type: 'CLEAR_SNAP_INDICATOR' })}
            />

            {state.activeHint && !state.validation.isSolved && (
              <div className="hint-banner" role="status" aria-live="polite">
                <div className="hint-banner-info">
                  <span
                    className="piece-swatch"
                    style={{ backgroundColor: activeTheme.colors[state.activeHint.pieceId] }}
                    aria-hidden="true"
                  />
                  <div className="hint-banner-copy">
                    <strong>
                      Hint {state.activeHint.level}/2 · {state.activeHint.pieceLabel}
                    </strong>
                    <span>
                      {state.activeHint.level === 1
                        ? 'Try moving this piece into the highlighted region.'
                        : 'Align this piece with the dashed outline.'}
                      {state.activeHint.needsFlip ? ' Flip needed (F).' : ''}
                    </span>
                  </div>
                </div>
                <div className="hint-banner-actions">
                  {state.activeHint.level === 1 ? (
                    <button
                      type="button"
                      className="btn btn-hint"
                      onClick={() => dispatch({ type: 'REQUEST_HINT' })}
                    >
                      Show Exact Outline
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-hint"
                      onClick={() => dispatch({ type: 'APPLY_HINT_PLACEMENT' })}
                    >
                      Place Piece
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => dispatch({ type: 'DISMISS_HINT' })}
                    aria-label="Dismiss hint"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {state.validation.isSolved && (
              <div className="victory-banner" role="alert">
                <div className="victory-text">
                  <strong>
                    Solved: {activePuzzle.code} {activePuzzle.name}!
                  </strong>
                  <span>
                    Progress saved locally ·{' '}
                    {state.hintsUsedCount === 0
                      ? 'Solved without hints!'
                      : `Solved using ${state.hintsUsedCount} hint step${state.hintsUsedCount === 1 ? '' : 's'}.`}
                  </span>
                </div>
                <div className="victory-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => dispatch({ type: 'RESET_BOARD' })}
                  >
                    Play Again
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => dispatch({ type: 'SELECT_PUZZLE', puzzleId: nextPuzzle.id })}
                  >
                    Next: {nextPuzzle.name} →
                  </button>
                </div>
              </div>
            )}
          </div>

          <ControlBar
            selectedPlacement={selectedPlacement}
            pieceColors={activeTheme.colors}
            rotationStepDeg={state.rotationStepDeg}
            snapEnabled={state.snapEnabled}
            activeHint={state.activeHint}
            isSolved={state.validation.isSolved}
            onRotate={(deltaDeg) => dispatch({ type: 'ROTATE_SELECTED', deltaDeg })}
            onFlip={() => dispatch({ type: 'FLIP_SELECTED' })}
            onToggleSnap={() => dispatch({ type: 'TOGGLE_SNAP' })}
            onSetRotationStep={(stepDeg) => dispatch({ type: 'SET_ROTATION_STEP', stepDeg })}
            onRequestHint={() => dispatch({ type: 'REQUEST_HINT' })}
            onReset={() => dispatch({ type: 'RESET_BOARD' })}
          />

          <p className="shortcuts-hint">
            Tip: Drag pieces to move · Double-click or use the ring handle to rotate · Keys:{' '}
            <kbd>Q</kbd>/<kbd>E</kbd> rotate, <kbd>F</kbd> flip, <kbd>H</kbd> hint, <kbd>R</kbd>{' '}
            reset
          </p>
        </section>
        )}
      </main>

      <StlExportModal
        isOpen={isStlModalOpen}
        puzzle={activePuzzle}
        parameters={state.stlParameters}
        onUpdateParameters={(patch) => dispatch({ type: 'UPDATE_STL_PARAMETERS', patch })}
        onClose={() => setIsStlModalOpen(false)}
      />

      <ThemeStudioModal
        isOpen={isThemeStudioOpen}
        activeTheme={activeTheme}
        customThemes={state.customThemes}
        onClose={() => setIsThemeStudioOpen(false)}
        onSelectTheme={(themeId) => dispatch({ type: 'SELECT_THEME', themeId })}
        onCreateCustomTheme={(name) => dispatch({ type: 'CREATE_CUSTOM_THEME', name })}
        onUpdatePieceColor={(pieceId, color) =>
          dispatch({ type: 'UPDATE_THEME_PIECE_COLOR', pieceId, color })
        }
        onApplyUniformColor={(color) => dispatch({ type: 'APPLY_UNIFORM_THEME_COLOR', color })}
        onRenameCustomTheme={(themeId, name) =>
          dispatch({ type: 'RENAME_CUSTOM_THEME', themeId, name })
        }
        onDeleteCustomTheme={(themeId) => dispatch({ type: 'DELETE_CUSTOM_THEME', themeId })}
      />
    </div>
  );
}
