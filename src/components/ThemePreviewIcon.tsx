import type { PieceColorMap, PieceId } from '../core';

interface ThemePreviewIconProps {
  readonly colors: PieceColorMap;
  readonly size?: number;
  readonly selectedPieceId?: PieceId | null;
  readonly onSelectPiece?: (pieceId: PieceId) => void;
}

const CLASSIC_SQUARE_POLYGONS: readonly { id: PieceId; label: string; points: string }[] = [
  { id: 'large-triangle-1', label: 'Large Triangle A', points: '0,0 4,0 2,2' },
  { id: 'large-triangle-2', label: 'Large Triangle B', points: '0,0 2,2 0,4' },
  { id: 'parallelogram', label: 'Parallelogram', points: '4,0 4,2 3,3 3,1' },
  { id: 'small-triangle-1', label: 'Small Triangle A', points: '2,2 3,1 3,3' },
  { id: 'square', label: 'Square', points: '2,2 3,3 2,4 1,3' },
  { id: 'small-triangle-2', label: 'Small Triangle B', points: '0,4 1,3 2,4' },
  { id: 'medium-triangle', label: 'Medium Triangle', points: '4,2 4,4 2,4' },
];

export function ThemePreviewIcon({
  colors,
  size = 36,
  selectedPieceId = null,
  onSelectPiece,
}: ThemePreviewIconProps) {
  const interactive = Boolean(onSelectPiece);

  return (
    <svg
      viewBox="-0.15 -0.15 4.3 4.3"
      width={size}
      height={size}
      className={`theme-preview-svg ${interactive ? 'interactive' : ''}`}
      aria-hidden={!interactive}
    >
      {CLASSIC_SQUARE_POLYGONS.map((piece) => {
        const isSelected = selectedPieceId === piece.id;
        return (
          <polygon
            key={piece.id}
            points={piece.points}
            fill={colors[piece.id]}
            stroke={isSelected ? '#1F2429' : 'rgba(255, 255, 255, 0.75)'}
            strokeWidth={isSelected ? 0.14 : 0.07}
            strokeLinejoin="round"
            style={{ cursor: interactive ? 'pointer' : undefined }}
            onClick={interactive ? () => onSelectPiece?.(piece.id) : undefined}
          >
            {interactive && <title>{piece.label} — click to edit color</title>}
          </polygon>
        );
      })}
    </svg>
  );
}
