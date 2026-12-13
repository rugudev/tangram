import { useMemo } from 'react';
import {
  getPieceDefinition,
  getPieceWorldPolygon,
  type CompiledPuzzle,
  type PieceColorMap,
  type PieceKind,
  type PuzzleCompletionRecord,
  type Vec2,
} from '../core';

interface PhysicalPuzzleViewProps {
  readonly puzzle: CompiledPuzzle;
  readonly nextPuzzle: CompiledPuzzle;
  readonly pieceColors: PieceColorMap;
  readonly themeName: string;
  readonly baseSquareSizeMm: number;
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
  baseSquareSizeMm,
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
    <section className="stage-column physical-stage-column" aria-label="Physical solving mode">
      <div className="physical-card">
        <div className="physical-top-meta">
          <div className="physical-meta-pills">
            <span className="meta-chip">Physical Reference Mode</span>
            <span className="meta-chip" title="Estimated dimensions for your configured physical square size">
              {physicalWidthMm} × {physicalHeightMm} mm (for {baseSquareSizeMm} mm set)
            </span>
            <span className="meta-chip">Theme: {themeName}</span>
          </div>

          <div className="physical-top-actions">
            <button
              type="button"
              className="btn btn-photo"
              onClick={onOpenPhotoVerify}
              title="Take or upload a photo of your physical puzzle to verify it automatically"
            >
              📷 Verify Photo
            </button>
            <button
              type="button"
              className="btn btn-stl"
              onClick={onOpenStlExport}
              title="Generate a parametric 3D-printable STL tray, stencil, or piece set"
            >
              ⬡ 3D Print
            </button>
          </div>
        </div>

        <div className="physical-canvas-area">
          <svg
            className="physical-reference-svg"
            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
            preserveAspectRatio="xMidYMid meet"
            role="img"
            aria-label={`Target silhouette for ${puzzle.code} ${puzzle.name}`}
          >
            <path
              d={puzzle.silhouettePath}
              fillRule="evenodd"
              className={`silhouette-shape ${isSolvedPhysically ? 'solved' : ''}`}
            />

            {revealedPieces.map((placement) => {
              const poly = getPieceWorldPolygon(placement);
              const def = getPieceDefinition(placement.pieceId);
              return (
                <g key={placement.pieceId}>
                  <polygon
                    points={polyToPoints(poly)}
                    fill={pieceColors[placement.pieceId]}
                    className="physical-revealed-piece"
                  >
                    <title>{def.label}</title>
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
              📷 Verify with Photo
            </button>
            <button
              type="button"
              className="btn btn-hint"
              disabled={revealedCount >= 7}
              onClick={onRevealOnePiece}
            >
              ✦ Hint ({revealedCount}/7)
            </button>
          </div>

          <div className="physical-secondary-row">
            {revealedCount < 7 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onRevealAllPieces}
              >
                Solution
              </button>
            )}
            {revealedCount > 0 && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onHideHints}
              >
                Hide Hints
              </button>
            )}
            <button
              type="button"
              className={`btn ${isSolvedPhysically ? 'btn-toggle active' : 'btn-secondary'}`}
              onClick={onMarkPhysicalSolved}
            >
              {isSolvedPhysically
                ? `✓ Solved (×${completionRecord?.physicalSolveCount})`
                : isSolvedAny
                  ? '✓ Log Physical Solve'
                  : '✓ Mark Solved'}
            </button>
            <button
              type="button"
              className="btn btn-secondary physical-next-btn"
              onClick={onSelectNextPuzzle}
            >
              Next: {nextPuzzle.name} →
            </button>
          </div>
        </div>
      </div>

      <p className="shortcuts-hint">
        Arrange your real Tangram pieces on your desk to match the silhouette. Use{' '}
        <strong>Reveal Piece Hint</strong> to show pieces in your set&apos;s colors one at a time,
        or export a custom 3D-printable tray via <strong>Export 3D STL</strong>.
      </p>
    </section>
  );
}
