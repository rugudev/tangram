import { PrintLog } from './PrintLog';
import { useMemo, useState } from 'react';
import {
  getPieceDefinition,
  getPieceWorldPolygon,
  type CompiledPuzzle,
  type PieceColorMap,
  type PieceKind,
  type PuzzleCompletionRecord,
  type Vec2,
  type StlParameters,
} from '../core';
import { useI18n } from '../i18n';

interface PhysicalPuzzleViewProps {
  readonly puzzle: CompiledPuzzle;
  readonly nextPuzzle: CompiledPuzzle;
  readonly pieceColors: PieceColorMap;
  readonly themeName: string;
  readonly parameters: StlParameters;
  readonly revealedCount: number;
  readonly completionRecord?: PuzzleCompletionRecord;
  readonly onRevealOnePiece: () => void;
  readonly onRevealAllPieces: () => void;
  readonly onHideHints: () => void;
  readonly onMarkPhysicalSolved: () => void;
  readonly onOpenPhotoVerify: () => void;
  readonly onOpenStlExport: () => void;
  readonly onSelectNextPuzzle: () => void;
}

const PHYSICAL_HINT_ORDER: Readonly<Record<PieceKind, number>> = {
  'large-triangle': 5,
  'medium-triangle': 4,
  parallelogram: 3,
  square: 2,
  'small-triangle': 1,
};

function polyToPoints(verts: readonly Vec2[]): string {
  return verts.map((v) => `${v.x.toFixed(4)},${v.y.toFixed(4)}`).join(' ');
}

export function PhysicalPuzzleView({
  puzzle,
  nextPuzzle,
  pieceColors,
  themeName,
  parameters,
  revealedCount,
  completionRecord,
  onRevealOnePiece,
  onRevealAllPieces,
  onHideHints,
  onMarkPhysicalSolved,
  onOpenPhotoVerify,
  onOpenStlExport,
  onSelectNextPuzzle,
}: PhysicalPuzzleViewProps) {
  const { t, format, pieceLabel, puzzleText } = useI18n();
  const [showPrintLog, setShowPrintLog] = useState(false);
  const { baseSquareSizeMm } = parameters;
  const localizedPuzzle = puzzleText(puzzle);
  const localizedNextPuzzle = puzzleText(nextPuzzle);

  const orderedSolution = useMemo(() => {
    return [...puzzle.referenceSolution].sort((a, b) => {
      const defA = getPieceDefinition(a.pieceId);
      const defB = getPieceDefinition(b.pieceId);
      const diff = PHYSICAL_HINT_ORDER[defB.kind] - PHYSICAL_HINT_ORDER[defA.kind];
      return diff !== 0 ? diff : a.pieceId.localeCompare(b.pieceId);
    });
  }, [puzzle.referenceSolution]);

  const revealedPieces = useMemo(
    () => orderedSolution.slice(0, revealedCount),
    [orderedSolution, revealedCount],
  );

  const scaleMmPerUnit = baseSquareSizeMm / 4;
  const physicalWidthMm = Math.round(puzzle.bounds.width * scaleMmPerUnit);
  const physicalHeightMm = Math.round(puzzle.bounds.height * scaleMmPerUnit);

  const pad = 1.1;
  const vbX = puzzle.bounds.minX - pad;
  const vbY = puzzle.bounds.minY - pad;
  const vbW = puzzle.bounds.width + pad * 2;
  const vbH = puzzle.bounds.height + pad * 2;

  const isSolvedPhysically = (completionRecord?.physicalSolveCount ?? 0) > 0;
  const isSolvedAny = Boolean(completionRecord);

  return (
    <section
      className="stage-column physical-stage-column"
      aria-label={t.physicalView.sectionAria}
    >
      <div className="physical-card">
        <div className="physical-top-meta">
          <div className="physical-meta-pills">
            <span className="meta-chip">{t.physicalView.referenceModeChip}</span>
            <span className="meta-chip" title={t.physicalView.dimensionsTitle}>
              {format(t.physicalView.dimensionsChip, {
                width: physicalWidthMm,
                height: physicalHeightMm,
                baseSize: baseSquareSizeMm,
              })}
            </span>
            <span className="meta-chip">
              {format(t.physicalView.themeChip, { theme: themeName })}
            </span>
          </div>

          <div className="physical-top-actions">
            <button type="button" className="btn btn-secondary" aria-haspopup="dialog"
              onClick={() => setShowPrintLog(true)}>
              {t.printLog.title}
            </button>
            <button
              type="button"
              className="btn btn-stl"
              onClick={onOpenStlExport}
              title={t.physicalView.printButtonTitle}
            >
              {t.physicalView.printButton}
            </button>
          </div>
        </div>

        <div className="physical-canvas-area">
          <svg
            className="physical-reference-svg"
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={format(t.physicalView.targetSilhouetteAria, {
              code: puzzle.code,
              name: localizedPuzzle.name,
            })}
          >
            <path
              d={puzzle.silhouettePath}
              fillRule="evenodd"
              className={`silhouette-shape ${isSolvedPhysically ? 'solved' : ''}`}
            />

            {revealedPieces.map((placement) => {
              const poly = getPieceWorldPolygon(placement);
              return (
                <g key={placement.pieceId}>
                  <polygon
                    points={polyToPoints(poly)}
                    fill={pieceColors[placement.pieceId]}
                    className="physical-revealed-piece"
                  >
                    <title>{pieceLabel(placement.pieceId)}</title>
                  </polygon>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="physical-footer-bar">
          <div className="physical-primary-mobile-row">
            <button
              type="button"
              className="btn btn-primary physical-verify-cta"
              onClick={onOpenPhotoVerify}
            >
              {t.physicalView.verifyWithPhoto}
            </button>
            <button
              type="button"
              className="btn btn-hint"
              disabled={revealedCount >= 7}
              onClick={onRevealOnePiece}
            >
              {format(t.physicalView.hintProgress, { revealed: revealedCount })}
            </button>
          </div>

          <div className="physical-secondary-row">
            {revealedCount < 7 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onRevealAllPieces}
              >
                {t.physicalView.solution}
              </button>
            )}
            {revealedCount > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onHideHints}
              >
                {t.physicalView.hideHints}
              </button>
            )}
            <button
              type="button"
              className={`btn ${isSolvedPhysically ? 'btn-toggle active' : 'btn-secondary'}`}
              disabled={isSolvedPhysically}
              onClick={onMarkPhysicalSolved}
            >
              {isSolvedPhysically
                ? t.physicalView.solved
                : isSolvedAny
                  ? t.physicalView.logPhysicalSolve
                  : t.physicalView.markSolved}
            </button>
            <button
              type="button"
              className="btn btn-secondary physical-next-btn"
              onClick={onSelectNextPuzzle}
            >
              {format(t.physicalView.nextPuzzle, { name: localizedNextPuzzle.name })}
            </button>
          </div>
        </div>
      </div>

      {showPrintLog && (
        <PrintLog puzzle={puzzle} parameters={parameters} onClose={() => setShowPrintLog(false)} />
      )}

      <p className="shortcuts-hint">
        {t.physicalView.instructionsLead}
        <strong>{t.physicalView.instructionsHintLabel}</strong>
        {t.physicalView.instructionsMiddle}
        <strong>{t.physicalView.instructionsPhotoLabel}</strong>
        {t.physicalView.instructionsOr}
        <strong>{t.physicalView.instructionsPrintLabel}</strong>
        {t.physicalView.instructionsEnd}
      </p>
    </section>
  );
}
