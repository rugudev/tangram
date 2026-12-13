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
  readonly snapEnabled: boolean;
  readonly activeHint: PieceHint | null;
  readonly isSolved: boolean;
  readonly onRotate: (deltaDeg: number) => void;
  readonly onFlip: () => void;
  readonly onToggleSnap: () => void;
  readonly onSetRotationStep: (step: 15 | 45) => void;
  readonly onRequestHint: () => void;
  readonly onReset: () => void;
}

export function ControlBar({
  selectedPlacement,
  pieceColors,
  rotationStepDeg,
  snapEnabled,
  activeHint,
  isSolved,
  onRotate,
  onFlip,
  onToggleSnap,
  onSetRotationStep,
  onRequestHint,
  onReset,
}: ControlBarProps) {
  const selectedDef = selectedPlacement ? getPieceDefinition(selectedPlacement.pieceId) : null;

  return (
    <div className="control-bar" role="toolbar" aria-label="Piece and board controls">
      <div className={`control-group piece-controls ${selectedPlacement ? 'has-selection' : 'no-selection'}`}>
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
          <span className="selection-hint">Drag any piece to move · Click to rotate or flip</span>
        )}

        <div className="piece-action-buttons">
          <button
            type="button"
            className="btn btn-action"
            disabled={!selectedPlacement}
            onClick={() => onRotate(-rotationStepDeg)}
            title={`Rotate counter-clockwise ${rotationStepDeg}° (Q or ←)`}
          >
            ↺ -{rotationStepDeg}°
          </button>
          <button
            type="button"
            className="btn btn-action"
            disabled={!selectedPlacement}
            onClick={() => onRotate(rotationStepDeg)}
            title={`Rotate clockwise ${rotationStepDeg}° (E or →)`}
          >
            ↻ +{rotationStepDeg}°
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

      <div className="control-group board-options">
        <div className="segmented" role="group" aria-label="Rotation step size">
          <button
            type="button"
            className={`seg-btn ${rotationStepDeg === 45 ? 'active' : ''}`}
            onClick={() => onSetRotationStep(45)}
            title="Standard 45° Tangram rotation increments"
          >
            45°
          </button>
          <button
            type="button"
            className={`seg-btn ${rotationStepDeg === 15 ? 'active' : ''}`}
            onClick={() => onSetRotationStep(15)}
            title="Fine 15° rotation increments"
          >
            15°
          </button>
        </div>

        <button
          type="button"
          className={`btn btn-toggle ${snapEnabled ? 'active' : ''}`}
          aria-pressed={snapEnabled}
          onClick={onToggleSnap}
          title="Toggle magnetic snapping to pieces and outer silhouette boundary"
        >
          Snap: {snapEnabled ? 'On' : 'Off'}
        </button>

        <button
          type="button"
          className={`btn btn-hint ${activeHint ? 'active' : ''}`}
          disabled={isSolved}
          onClick={onRequestHint}
          title="Request a progressive hint for one piece (H)"
        >
          {activeHint?.level === 1
            ? '✦ Reveal Outline'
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
