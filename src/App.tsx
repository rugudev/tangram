import { useEffect, useMemo, useReducer } from 'react';
import { getPuzzleById, PHASE1_PUZZLES } from './core';
import { ControlBar } from './components/ControlBar';
import { PuzzleList } from './components/PuzzleList';
import { TangramBoard } from './components/TangramBoard';
import { createInitialGameState, gameReducer } from './state/gameReducer';

export function App() {
  const [state, dispatch] = useReducer(gameReducer, undefined, () => createInitialGameState());

  const activePuzzle = useMemo(
    () => getPuzzleById(state.puzzleId) ?? PHASE1_PUZZLES[0]!,
    [state.puzzleId],
  );

  const selectedPlacement = useMemo(
    () => state.placements.find((p) => p.pieceId === state.selectedPieceId) ?? null,
    [state.placements, state.selectedPieceId],
  );

  const nextPuzzle = useMemo(() => {
    const idx = PHASE1_PUZZLES.findIndex((p) => p.id === activePuzzle.id);
    return PHASE1_PUZZLES[(idx + 1) % PHASE1_PUZZLES.length]!;
  }, [activePuzzle.id]);

  // Keyboard shortcuts for smooth desktop manipulation
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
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
        case 'r':
        case 'R':
          if (!event.metaKey && !event.ctrlKey) {
            event.preventDefault();
            dispatch({ type: 'RESET_BOARD' });
          }
          break;
        case 'Escape':
          dispatch({ type: 'SELECT_PIECE', pieceId: null });
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.rotationStepDeg, state.selectedPieceId]);

  const coveragePercent = Math.round(state.validation.coverageRatio * 100);
  const hasOverlap = state.validation.overlappingPairs.length > 0;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24">
              <polygon points="2,2 22,2 12,12" fill="#D95D39" />
              <polygon points="2,2 12,12 2,22" fill="#2E6F95" />
              <polygon points="12,12 22,2 22,12 17,17" fill="#3D9991" />
              <polygon points="12,12 17,17 12,22 7,17" fill="#C97B63" />
              <polygon points="2,22 7,17 12,22" fill="#4A8B6F" />
              <polygon points="22,12 22,22 12,22" fill="#E8A838" />
            </svg>
          </span>
          <div>
            <h1>Tangram Studio</h1>
            <p className="brand-subtitle">Phase 1 · Interactive MVP</p>
          </div>
        </div>

        <div className="active-puzzle-info">
          <div className="puzzle-title-row">
            <h2>{activePuzzle.name}</h2>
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
          </div>
          <p className="puzzle-description">{activePuzzle.description}</p>
        </div>
      </header>

      <main className="workspace">
        <PuzzleList
          puzzles={PHASE1_PUZZLES}
          activePuzzleId={activePuzzle.id}
          solvedIds={state.sessionSolvedIds}
          onSelectPuzzle={(puzzleId) => dispatch({ type: 'SELECT_PUZZLE', puzzleId })}
        />

        <section className="stage-column">
          <div className="board-stage">
            <TangramBoard
              puzzle={activePuzzle}
              placements={state.placements}
              selectedPieceId={state.selectedPieceId}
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

            {state.validation.isSolved && (
              <div className="victory-banner" role="alert">
                <div className="victory-text">
                  <strong>Solved: {activePuzzle.name}!</strong>
                  <span>All 7 pieces fit cleanly with zero overlap.</span>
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
            rotationStepDeg={state.rotationStepDeg}
            snapEnabled={state.snapEnabled}
            onRotate={(deltaDeg) => dispatch({ type: 'ROTATE_SELECTED', deltaDeg })}
            onFlip={() => dispatch({ type: 'FLIP_SELECTED' })}
            onToggleSnap={() => dispatch({ type: 'TOGGLE_SNAP' })}
            onSetRotationStep={(stepDeg) => dispatch({ type: 'SET_ROTATION_STEP', stepDeg })}
            onReset={() => dispatch({ type: 'RESET_BOARD' })}
          />

          <p className="shortcuts-hint">
            Tip: Drag pieces to move · Double-click or use the ring handle to rotate · Keys:{' '}
            <kbd>Q</kbd>/<kbd>E</kbd> rotate, <kbd>F</kbd> flip, <kbd>R</kbd> reset
          </p>
        </section>
      </main>
    </div>
  );
}
