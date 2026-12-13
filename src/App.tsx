import { useEffect, useMemo, useReducer, useState } from 'react';
import {
  DIFFICULTY_LABELS,
  getPuzzleById,
  PUZZLE_CATALOG,
  resolveActiveTheme,
} from './core';
import { ControlBar } from './components/ControlBar';
import { PhotoVerifyModal } from './components/PhotoVerifyModal';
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

function detectCompactMobile(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 900;
}

export function App() {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(detectCompactMobile);
  const [state, dispatch] = useReducer(gameReducer, undefined, () =>
    createInitialGameState(
      userDataRepository.load(),
      undefined,
      detectCompactMobile() ? 'portrait' : 'landscape',
    ),
  );
  const [isThemeStudioOpen, setIsThemeStudioOpen] = useState(false);
  const [isStlModalOpen, setIsStlModalOpen] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [isMobilePuzzleDrawerOpen, setIsMobilePuzzleDrawerOpen] = useState(false);

  // Track viewport size so phones automatically use portrait piece staging & bottom-sheet puzzle drawer
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)');
    const handleChange = () => {
      const mobile = mq.matches;
      setIsMobileViewport(mobile);
      if (!mobile) setIsMobilePuzzleDrawerOpen(false);
      // Restage pieces cleanly if the user hasn't started filling the current puzzle yet
      dispatch({
        type: 'SET_BOARD_LAYOUT',
        layout: mobile ? 'portrait' : 'landscape',
        restage: state.validation.coverageRatio < 0.08,
      });
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [state.validation.coverageRatio]);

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

  const selectedPlacement = useMemo(
    () => state.placements.find((p) => p.pieceId === state.selectedPieceId) ?? null,
    [state.placements, state.selectedPieceId],
  );

  const { prevPuzzle, nextPuzzle } = useMemo(() => {
    const idx = PUZZLE_CATALOG.findIndex((p) => p.id === activePuzzle.id);
    const total = PUZZLE_CATALOG.length;
    return {
      prevPuzzle: PUZZLE_CATALOG[(idx - 1 + total) % total]!,
      nextPuzzle: PUZZLE_CATALOG[(idx + 1) % total]!,
    };
  }, [activePuzzle.id]);

  // Keyboard shortcuts for smooth desktop manipulation (paused in Physical mode or when a modal is open)
  useEffect(() => {
    if (
      isThemeStudioOpen ||
      isStlModalOpen ||
      isPhotoModalOpen ||
      isMobilePuzzleDrawerOpen ||
      state.solveMode !== 'digital'
    ) {
      return;
    }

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
    isPhotoModalOpen,
    isMobilePuzzleDrawerOpen,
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
        <div className="header-left-group">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <ThemePreviewIcon colors={activeTheme.colors} size={26} />
            </span>
            <h1>Tangram Studio</h1>
          </div>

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
                  ? '✓ Solved'
                  : hasOverlap
                    ? 'Overlap'
                    : `${coveragePercent}%`}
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
                {state.completions[activePuzzle.id] ? '✓ Solved' : 'Desk Mode'}
              </span>
            )}
          </div>
          <p className="puzzle-description">{activePuzzle.description}</p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-theme-pill"
            onClick={() => setIsThemeStudioOpen(true)}
            title="Switch or customize Tangram piece colors"
          >
            <ThemePreviewIcon colors={activeTheme.colors} size={18} />
            <span className="hide-on-compact-mobile">{activeTheme.name}</span>
          </button>

          <button
            type="button"
            className="btn btn-stl"
            onClick={() => setIsStlModalOpen(true)}
            title="Preview in 3D and export printable STL files"
          >
            ⬡ <span className="hide-on-compact-mobile">3D Print</span>
            <span className="show-on-compact-mobile">STL</span>
          </button>
        </div>
      </header>

      {/* Mobile-only compact 1-row puzzle switcher bar (opens full Puzzle Drawer on tap) */}
      {isMobileViewport && (
        <div className="mobile-puzzle-bar">
          <button
            type="button"
            className="mobile-nav-arrow"
            onClick={() => dispatch({ type: 'SELECT_PUZZLE', puzzleId: prevPuzzle.id })}
            aria-label={`Previous puzzle: ${prevPuzzle.name}`}
          >
            ‹
          </button>

          <button
            type="button"
            className="mobile-puzzle-selector-pill"
            onClick={() => setIsMobilePuzzleDrawerOpen(true)}
            aria-label="Open puzzle library"
          >
            <span className="header-puzzle-code">{activePuzzle.code}</span>
            <span className="mobile-puzzle-name">{activePuzzle.name}</span>
            <span
              className={[
                'status-pill',
                state.solveMode === 'digital'
                  ? state.validation.isSolved
                    ? 'solved'
                    : hasOverlap
                      ? 'overlap'
                      : 'progress'
                  : state.completions[activePuzzle.id]
                    ? 'solved'
                    : 'progress',
              ].join(' ')}
            >
              {state.solveMode === 'digital'
                ? state.validation.isSolved
                  ? '✓'
                  : hasOverlap
                    ? '!'
                    : `${coveragePercent}%`
                : state.completions[activePuzzle.id]
                  ? '✓'
                  : DIFFICULTY_LABELS[activePuzzle.difficulty].slice(0, 3)}
            </span>
            <span className="mobile-chevron" aria-hidden="true">
              ▾
            </span>
          </button>

          <button
            type="button"
            className="mobile-nav-arrow"
            onClick={() => dispatch({ type: 'SELECT_PUZZLE', puzzleId: nextPuzzle.id })}
            aria-label={`Next puzzle: ${nextPuzzle.name}`}
          >
            ›
          </button>
        </div>
      )}

      <main className="workspace">
        {!isMobileViewport && (
          <PuzzleList
            puzzles={PUZZLE_CATALOG}
            activePuzzleId={activePuzzle.id}
            completions={state.completions}
            onSelectPuzzle={(puzzleId) => dispatch({ type: 'SELECT_PUZZLE', puzzleId })}
            onResetProgress={() => dispatch({ type: 'RESET_PROGRESS' })}
          />
        )}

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
            onOpenPhotoVerify={() => setIsPhotoModalOpen(true)}
            onOpenStlExport={() => setIsStlModalOpen(true)}
            onSelectNextPuzzle={() => dispatch({ type: 'SELECT_PUZZLE', puzzleId: nextPuzzle.id })}
          />
        ) : (
        <section className="stage-column">
          <div className="board-stage">
            <TangramBoard
              puzzle={activePuzzle}
              boardLayout={state.boardLayout}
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

      <PhotoVerifyModal
        isOpen={isPhotoModalOpen}
        puzzle={activePuzzle}
        onVerifiedSolve={() => dispatch({ type: 'MARK_PHYSICAL_SOLVED' })}
        onClose={() => setIsPhotoModalOpen(false)}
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

      {/* Mobile Bottom-Sheet Puzzle Library Drawer */}
      {isMobileViewport && isMobilePuzzleDrawerOpen && (
        <div
          className="modal-backdrop sheet-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Choose a Tangram puzzle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMobilePuzzleDrawerOpen(false);
          }}
        >
          <div className="mobile-puzzle-sheet">
            <PuzzleList
              puzzles={PUZZLE_CATALOG}
              activePuzzleId={activePuzzle.id}
              completions={state.completions}
              onSelectPuzzle={(puzzleId) => {
                dispatch({ type: 'SELECT_PUZZLE', puzzleId });
                setIsMobilePuzzleDrawerOpen(false);
              }}
              onResetProgress={() => dispatch({ type: 'RESET_PROGRESS' })}
              isMobileDrawer
              onCloseDrawer={() => setIsMobilePuzzleDrawerOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
