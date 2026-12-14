import {
  getPieceDefinition,
  type PieceColorMap,
  type PieceHint,
  type PiecePlacement,
} from '../core';
import { useI18n } from '../i18n';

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
  const { t, format, pieceLabel } = useI18n();
  const selectedDef = selectedPlacement ? getPieceDefinition(selectedPlacement.pieceId) : null;

  return (
    <div
      className={`control-bar ${selectedPlacement ? 'has-selection' : 'no-selection'}`}
      role="toolbar"
      aria-label={t.controlBar.toolbarAria}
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
            <span className="selected-piece-name">{pieceLabel(selectedPlacement.pieceId)}</span>
            <span className="selected-piece-angle">
              {Math.round(selectedPlacement.rotationDeg)}°
              {selectedPlacement.flipped ? t.controlBar.flippedSuffix : ''}
            </span>
          </div>
        ) : (
          <span className="selection-hint">{t.controlBar.selectionHint}</span>
        )}

        <div className="piece-action-buttons">
          <button
            type="button"
            className="btn btn-action"
            disabled={!selectedPlacement}
            onClick={() => onRotate(-rotationStepDeg)}
            title={format(t.controlBar.rotateCcwTitle, { step: rotationStepDeg })}
          >
            ↺ <span className="btn-deg-label">-{rotationStepDeg}°</span>
          </button>
          <button
            type="button"
            className="btn btn-action"
            disabled={!selectedPlacement}
            onClick={() => onRotate(rotationStepDeg)}
            title={format(t.controlBar.rotateCwTitle, { step: rotationStepDeg })}
          >
            ↻ <span className="btn-deg-label">+{rotationStepDeg}°</span>
          </button>
          <button
            type="button"
            className={`btn btn-action ${selectedDef?.isChiral ? 'btn-highlight' : ''}`}
            disabled={!selectedPlacement}
            onClick={onFlip}
            title={t.controlBar.flipTitle}
          >
            {t.controlBar.flipLabel}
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
          title={t.controlBar.hintTitle}
        >
          {activeHint ? t.controlBar.hideHint : t.controlBar.hint}
        </button>

        <button
          type="button"
          className="btn btn-secondary"
          onClick={onReset}
          title={t.controlBar.resetTitle}
        >
          {t.controlBar.reset}
        </button>
      </div>
    </div>
  );
}
