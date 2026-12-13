import { normalizeAngleDeg } from '../geometry/polygon';
import { createPlacementFromVertex, type PiecePlacement } from '../tangram/pieces';

export const S2 = Math.SQRT2;

/**
 * The 5 smaller pieces tiling the bottom-right right-triangle (0,4)-(4,0)-(4,4)
 * of the classic 4x4 square (legs 4, 4; hypotenuse 4*sqrt(2); area 8).
 */
export const CLASSIC_FIVE_HALF: readonly PiecePlacement[] = [
  createPlacementFromVertex('parallelogram', 0, { x: 4, y: 0 }, 0, false),
  createPlacementFromVertex('small-triangle-1', 1, { x: 2, y: 2 }, 270),
  createPlacementFromVertex('square', 0, { x: 2, y: 2 }, 0),
  createPlacementFromVertex('small-triangle-2', 0, { x: 0, y: 4 }, 0),
  createPlacementFromVertex('medium-triangle', 1, { x: 4, y: 4 }, 0),
];

export function rotateSolutionAround(
  placements: readonly PiecePlacement[],
  pivotX: number,
  pivotY: number,
  angleDeg: number,
): PiecePlacement[] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return placements.map((p) => {
    const dx = p.x - pivotX;
    const dy = p.y - pivotY;
    return {
      ...p,
      x: pivotX + dx * cos - dy * sin,
      y: pivotY + dx * sin + dy * cos,
      rotationDeg: normalizeAngleDeg(p.rotationDeg + angleDeg),
    };
  });
}
