import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import {
  formatDifficultyRating,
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
  I18nProvider,
  LOCALE_META,
  SUPPORTED_LOCALES,
  useI18n,
  type Locale,
} from './i18n';
import {
  createInitialGameState,
  extractPersistedUserData,
  gameReducer,
  type GameAction,
  type GameState,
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
  const [state, dispatch] = useReducer(gameReducer, undefined, () =>
    createInitialGameState(
      userDataRepository.load(),
      undefined,
      detectCompactMobile() ? 'portrait' : 'landscape',
    ),
  );

  const handleLocaleChange = useCallback((locale: Locale) => {
    dispatch({ type: 'SET_LOCALE', locale });
  }, []);

  return (
    <I18nProvider locale={state.locale} onChangeLocale={handleLocaleChange}>
      <TangramAppShell state={state} dispatch={dispatch} />
    </I18nProvider>
  );
}

interface TangramAppShellProps {
  readonly state: GameState;
  readonly dispatch: React.Dispatch<GameAction>;
}

function TangramAppShell({ state, dispatch }: TangramAppShellProps) {
  const { locale, setLocale, t, format, themeName, puzzleText } = useI18n();
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(detectCompactMobile);
  const [isThemeStudioOpen, setIsThemeStudioOpen] = useState(false);
  const [isStlModalOpen, setIsStlModalOpen] = useState(false);
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false);
  const [isMobilePuzzleDrawerOpen, setIsMobilePuzzleDrawerOpen] = useState(false);
  const [isCelebratingSolve, setIsCelebratingSolve] = useState(false);
  const [isFinishedOverlayOpen, setIsFinishedOverlayOpen] = useState(false);

  const prevSolveStateRef = useRef({
    puzzleId: state.puzzleId,
    isSolved: state.validation.isSolved,
  });

  // Two-beat victory sequence:
  // Only triggers when the current puzzle transitions unsolved -> solved (never when revisiting a saved solution).
  // Gives a brief 450ms admire beat with a soft glow before fading in the full-playground Finished card.
  useEffect(() => {
    const prev = prevSolveStateRef.current;
    prevSolveStateRef.current = {
      puzzleId: state.puzzleId,
      isSolved: state.validation.isSolved,
    };

    if (prev.puzzleId !== state.puzzleId || !state.validation.isSolved) {
      setIsCelebratingSolve(false);
      setIsFinishedOverlayOpen(false);
      return;
    }

    if (!prev.isSolved && state.validation.isSolved) {
      setIsCelebratingSolve(true);
      const timer = window.setTimeout(() => {
        setIsFinishedOverlayOpen(true);
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [state.puzzleId, state.validation.isSolved]);

  const coverageRatioRef = useRef(state.validation.coverageRatio);
  coverageRatioRef.current = state.validation.coverageRatio;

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
        restage: coverageRatioRef.current < 0.08,
      });
    };
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, [dispatch]);

  const persistedDataRef = useRef(extractPersistedUserData(state));
  persistedDataRef.current = extractPersistedUserData(state);

  // Persist completions, in-progress piece positions, custom themes, active theme, mode, locale, and STL preferences locally.
  // Debounced slightly during 60fps dragging, with an immediate flush when backgrounding/closing the app.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      userDataRepository.save(persistedDataRef.current);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [
    state.completions,
    state.boardProgress,
    state.activeThemeId,
    state.customThemes,
    state.snapEnabled,
    state.rotationStepDeg,
    state.puzzleId,
    state.solveMode,
    state.stlParameters,
    state.locale,
    state.hasExplicitLocale,
  ]);

  useEffect(() => {
    const flushSave = () => {
      userDataRepository.save(persistedDataRef.current);
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushSave();
    };
    window.addEventListener('pagehide', flushSave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushSave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      flushSave();
    };
  }, []);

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
      if (isFinishedOverlayOpen) {
        if (event.key === 'Escape') {
          event.preventDefault();
          setIsFinishedOverlayOpen(false);
        } else if (event.key === 'Enter') {
          const target = event.target as HTMLElement | null;
          if (!target || target.tagName !== 'BUTTON') {
            event.preventDefault();
            dispatch({ type: 'SELECT_PUZZLE', puzzleId: nextPuzzle.id });
          }
        }
        return;
      }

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
    dispatch,
    isThemeStudioOpen,
    isStlModalOpen,
    isPhotoModalOpen,
    isMobilePuzzleDrawerOpen,
    isFinishedOverlayOpen,
    nextPuzzle.id,
    state.solveMode,
    state.rotationStepDeg,
    state.selectedPieceId,
    state.activeHint,
  ]);

  const localizedActivePuzzle = puzzleText(activePuzzle);
  const localizedPrevPuzzle = puzzleText(prevPuzzle);
  const localizedNextPuzzle = puzzleText(nextPuzzle);
  const localizedThemeName = themeName(activeTheme);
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
            <h1>{t.app.brandTitle}</h1>
          </div>

          <div className="mode-switcher" role="group" aria-label={t.app.solvingModeAria}>
            <button
              type="button"
              className={`mode-btn ${state.solveMode === 'digital' ? 'active' : ''}`}
              aria-pressed={state.solveMode === 'digital'}
              onClick={() => dispatch({ type: 'SET_SOLVE_MODE', mode: 'digital' })}
            >
              {t.app.modeDigital}
            </button>
            <button
              type="button"
              className={`mode-btn ${state.solveMode === 'physical' ? 'active' : ''}`}
              aria-pressed={state.solveMode === 'physical'}
              onClick={() => dispatch({ type: 'SET_SOLVE_MODE', mode: 'physical' })}
            >
              {t.app.modePhysical}
            </button>
          </div>
        </div>

        <div className="header-center-info">
          <div className="puzzle-title-row">
            <span className="header-puzzle-code">{activePuzzle.code}</span>
            <h2>{localizedActivePuzzle.name}</h2>
            <span
              className={`difficulty-badge diff-${activePuzzle.difficulty}`}
              title={format(t.app.difficultyRatingTitle, {
                tier: t.difficulties[activePuzzle.difficulty].label,
                rating: formatDifficultyRating(activePuzzle.difficultyRating),
              })}
            >
              ★ {formatDifficultyRating(activePuzzle.difficultyRating)} / 5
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
                  ? t.app.statusSolved
                  : hasOverlap
                    ? t.app.statusOverlap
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
                {state.completions[activePuzzle.id] ? t.app.statusSolved : t.app.statusDeskMode}
              </span>
            )}
          </div>
          <p className="puzzle-description">{localizedActivePuzzle.description}</p>
        </div>

        <div className="header-actions">
          <div className="lang-switcher" role="group" aria-label={t.app.languageSwitcherAria}>
            {SUPPORTED_LOCALES.map((code) => {
              const meta = LOCALE_META[code];
              const isActive = locale === code;
              return (
                <button
                  key={code}
                  type="button"
                  className={`lang-btn ${isActive ? 'active' : ''}`}
                  aria-pressed={isActive}
                  title={format(t.app.switchLanguageTo, { language: meta.nativeName })}
                  onClick={() => setLocale(code)}
                >
                  {meta.shortLabel}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn btn-theme-pill"
            onClick={() => setIsThemeStudioOpen(true)}
            title={t.app.themeButtonTitle}
          >
            <ThemePreviewIcon colors={activeTheme.colors} size={18} />
            <span className="hide-on-compact-mobile">{localizedThemeName}</span>
          </button>

          <button
            type="button"
            className="btn btn-stl"
            onClick={() => setIsStlModalOpen(true)}
            title={t.app.printButtonTitle}
          >
            ⬡ <span className="hide-on-compact-mobile">{t.app.printButtonLabel}</span>
            <span className="show-on-compact-mobile">{t.app.printButtonShort}</span>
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
            aria-label={format(t.app.prevPuzzleAria, { name: localizedPrevPuzzle.name })}
          >
            ‹
          </button>

          <button
            type="button"
            className="mobile-puzzle-selector-pill"
            onClick={() => setIsMobilePuzzleDrawerOpen(true)}
            aria-label={t.app.openLibraryAria}
          >
            <span className="header-puzzle-code">{activePuzzle.code}</span>
            <span className="mobile-puzzle-name">{localizedActivePuzzle.name}</span>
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
                  : `★ ${formatDifficultyRating(activePuzzle.difficultyRating)}`}
            </span>
            <span className="mobile-chevron" aria-hidden="true">
              ▾
            </span>
          </button>

          <button
            type="button"
            className="mobile-nav-arrow"
            onClick={() => dispatch({ type: 'SELECT_PUZZLE', puzzleId: nextPuzzle.id })}
            aria-label={format(t.app.nextPuzzleAria, { name: localizedNextPuzzle.name })}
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
            themeName={localizedThemeName}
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
              celebrateSolved={isCelebratingSolve}
              onSelectPiece={(pieceId) => dispatch({ type: 'SELECT_PIECE', pieceId })}
              onUpdatePiece={(pieceId, x, y, rotationDeg, applySnap) =>
                dispatch({ type: 'UPDATE_PIECE', pieceId, x, y, rotationDeg, applySnap })
              }
              onRotatePiece={(pieceId, deltaDeg) =>
                dispatch({ type: 'ROTATE_PIECE', pieceId, deltaDeg })
              }
              onFlipPiece={(pieceId) => dispatch({ type: 'FLIP_PIECE', pieceId })}
              onClearSnapIndicator={() => dispatch({ type: 'CLEAR_SNAP_INDICATOR' })}
            />

            {state.validation.isSolved && isFinishedOverlayOpen && (
              <div
                className="finished-overlay"
                role="dialog"
                aria-modal="false"
                aria-label={t.app.finishedDialogAria}
                onClick={(e) => {
                  if (e.target === e.currentTarget) setIsFinishedOverlayOpen(false);
                }}
              >
                <div className="finished-card">
                  <div className="finished-check" aria-hidden="true">
                    ✓
                  </div>
                  <div className="finished-copy">
                    <h3>{t.app.finishedHeading}</h3>
                    <span className="finished-puzzle-sub">
                      {activePuzzle.code} · {localizedActivePuzzle.name}
                    </span>
                    <span className="finished-meta-sub">
                      {t.app.victoryProgressSaved} ·{' '}
                      {state.hintsUsedCount === 0
                        ? t.app.victoryWithoutHints
                        : state.hintsUsedCount === 1
                          ? t.app.victoryWithHintSingular
                          : format(t.app.victoryWithHintPlural, { count: state.hintsUsedCount })}
                    </span>
                  </div>

                  <div className="finished-next-preview">
                    <div className="finished-next-thumb" aria-hidden="true">
                      <svg
                        viewBox={`${nextPuzzle.bounds.minX - 0.7} ${nextPuzzle.bounds.minY - 0.7} ${nextPuzzle.bounds.width + 1.4} ${nextPuzzle.bounds.height + 1.4}`}
                        preserveAspectRatio="xMidYMid meet"
                      >
                        <path
                          d={nextPuzzle.silhouettePath}
                          fillRule="evenodd"
                          className="puzzle-thumb-shape"
                        />
                      </svg>
                    </div>
                    <div className="finished-next-meta">
                      <small>{t.app.upNext}</small>
                      <strong>
                        {nextPuzzle.code} · {localizedNextPuzzle.name}
                      </strong>
                    </div>
                  </div>

                  <div className="finished-actions">
                    <button
                      type="button"
                      className="btn btn-primary finished-primary-btn"
                      onClick={() => dispatch({ type: 'SELECT_PUZZLE', puzzleId: nextPuzzle.id })}
                      title={format(t.app.nextPuzzleTitle, { name: localizedNextPuzzle.name })}
                    >
                      {t.app.nextPuzzle}
                    </button>
                    <div className="finished-secondary-row">
                      <button
                        type="button"
                        className="btn finished-secondary-btn"
                        onClick={() => setIsFinishedOverlayOpen(false)}
                      >
                        {t.app.viewBoard}
                      </button>
                      <button
                        type="button"
                        className="btn finished-secondary-btn"
                        onClick={() => dispatch({ type: 'RESET_BOARD' })}
                      >
                        {t.app.playAgain}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <ControlBar
            selectedPlacement={selectedPlacement}
            pieceColors={activeTheme.colors}
            rotationStepDeg={state.rotationStepDeg}
            activeHint={state.activeHint}
            isSolved={state.validation.isSolved}
            onRotate={(deltaDeg) => dispatch({ type: 'ROTATE_SELECTED', deltaDeg })}
            onFlip={() => dispatch({ type: 'FLIP_SELECTED' })}
            onRequestHint={() => dispatch({ type: 'REQUEST_HINT' })}
            onReset={() => dispatch({ type: 'RESET_BOARD' })}
          />

          <p className="shortcuts-hint">
            {t.app.shortcutsPrefix} {t.app.shortcutsKeysLabel} <kbd>Q</kbd>/<kbd>E</kbd>{' '}
            {t.app.shortcutsRotate} <kbd>F</kbd> {t.app.shortcutsFlip} <kbd>H</kbd>{' '}
            {t.app.shortcutsHint} <kbd>R</kbd> {t.app.shortcutsReset}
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
        onUpdatePieceColor={(pieceId, color, forkedName) =>
          dispatch({ type: 'UPDATE_THEME_PIECE_COLOR', pieceId, color, forkedName })
        }
        onApplyUniformColor={(color, forkedName) =>
          dispatch({ type: 'APPLY_UNIFORM_THEME_COLOR', color, forkedName })
        }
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
          aria-label={t.app.choosePuzzleAria}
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
