import { combinedBounds } from '../geometry/polygon';
import type { Polygon } from '../geometry/types';
import { OUTLINE_WIDTH_MM, type Rect } from './paperLayout';

/** Room to cut between pieces. */
const GAP_MM = 6;
/** Offset that leaves about the same gap between slanted sides. */
const SLANT_MM = 4;

/**
 * The seven pieces at true size, centred in `area`, or null if they don't fit.
 * They are kept apart rather than drawn as the assembled square, which is itself a puzzle in the book.
 */
export function layoutPieces(squareSizeMm: number, area: Rect): readonly Polygon[] | null {
  const unit = squareSizeMm / 4;
  const leg = 2 * Math.SQRT2;
  const side = Math.SQRT2;
  const width = Math.max(4 * unit + 2 * SLANT_MM, (leg + 1) * unit + SLANT_MM + GAP_MM);
  const middle = unit + GAP_MM;
  const upper = middle + 2 * unit + GAP_MM;
  /** Corners in puzzle units, with the piece's origin in millimetres. */
  const piece = (x: number, y: number, ...corners: readonly (readonly [number, number])[]): Polygon =>
    corners.map(([cornerX, cornerY]) => ({ x: x + cornerX * unit, y: y + cornerY * unit }));
  const pieces = [
    piece(0, upper, [0, 0], [leg, 0], [0, leg]),
    piece(SLANT_MM, upper + SLANT_MM, [leg, 0], [leg, leg], [0, leg]),
    piece(width - unit, upper, [1, 0], [1, 2], [0, 1]),
    piece(0, middle, [0, 0], [2, 0], [0, 2]),
    piece(width - side * unit, middle, [0, 0], [side, 0], [side, side], [0, side]),
    piece(0, 0, [0, 0], [2, 0], [3, 1], [1, 1]),
    piece(width - 2 * unit, 0, [0, 0], [2, 0], [1, 1]),
  ];
  const bounds = combinedBounds(pieces);
  if (bounds.width + OUTLINE_WIDTH_MM > area.width || bounds.height + OUTLINE_WIDTH_MM > area.height) return null;
  const left = area.x + (area.width - bounds.width) / 2;
  const bottom = area.y + (area.height - bounds.height) / 2;
  return pieces.map((ring) => ring.map(({ x, y }) => ({ x: x + left, y: y + bottom })));
}
