import {
  getPieceDefinition,
  type PieceColorMap,
  type PieceHint,
  type PiecePlacement,
} from '../core';

interface ControlBarProps {
  readonly selectedPlacement: PiecePlacement | null;
  readonly pieceColors: PieceColorMap;
  readonly rotationStepDeg: 15 | 45;
  readonly activeHint: PieceHint | null;
  readonly isSolved: boolean;
  readonly onRotate: (deltaDeg: number) => void;
  readonly onFlip: () => void;
  readonly onRequestHint: () => void;
  readonly onReset: () => void;
}

export function ControlBar({
  selectedPlacement,
  pieceColors,
  rotationStepDeg,
  activeHint,
  isSolved,
  onRotate,
  onFlip,
  onRequestHint,
  onReset,
}: ControlBarProps) {
  const selectedDef = selectedPlacement ? getPieceDefinition(selectedPlacement.pieceId) : null;

  return (
    <div
      className={`control-bar ${selectedPlacement ? 'has-selection' : 'no-selection'}`}
      role="toolbar"
      aria-label="Piece and board controls"
    >
      {/* Selected piece info & direct manipulation actions */}
      <div className="control-group piece-controls">
        {selectedDef && selectedPlacement ? (
          <div className="selected-piece-chip">
            <span
              className="piece-swatch"
              style={{ backgroundColor: pieceColors[selectedPlacement.pieceId] }}
              aria-hidden="true"
            />
            <span className="selected-piece-name">{selectedDef.label}</span>
            <span className="selected-piece-angle">
              {Math.round(selectedPlacement.rotationDeg)}°
              {selectedPlacement.flipped ? ' · Flipped' : ''}
            </span>
          </div>
        ) : (
          <span className="selection-hint">Drag any piece to move · Tap to rotate or flip</span>
        )}

        <div className="piece-action-buttons">
          <button
            type="button"
            className="btn btn-action"
            disabled={!selectedPlacement}
            onClick={() => onRotate(-rotationStepDeg)}
            title={`Rotate counter-clockwise ${rotationStepDeg}° (Q or ←)`}
          >
            ↺ <span className="btn-deg-label">-{rotationStepDeg}°</span>
          </button>
          <button
            type="button"
            className="btn btn-action"
            disabled={!selectedPlacement}
            onClick={() => onRotate(rotationStepDeg)}
            title={`Rotate clockwise ${rotationStepDeg}° (E or →)`}
          >
            ↻ <span className="btn-deg-label">+{rotationStepDeg}°</span>
          </button>
          <button
            type="button"
            className={`btn btn-action ${selectedDef?.isChiral ? 'btn-highlight' : ''}`}
            disabled={!selectedPlacement}
            onClick={onFlip}
            title="Flip piece horizontally (F or Space)"
          >
            ⇄ Flip
          </button>
        </div>
      </div>

      {/* Primary board actions: Hint & Reset (always clean and thumb-accessible) */}
      <div className="control-group board-options">
        <button
          type="button"
          className={`btn btn-hint ${activeHint ? 'active' : ''}`}
          disabled={isSolved}
          onClick={onRequestHint}
          title="Request a progressive hint for one piece (H)"
        >
          {activeHint?.level === 1
            ? '✦ Show Outline'
            : activeHint?.level === 2
              ? '✦ Hint Active'
              : '✦ Hint'}
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onReset}
          title="Reset all pieces to starting positions (R)"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
