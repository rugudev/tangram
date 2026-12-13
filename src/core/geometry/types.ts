export interface Vec2 {
  readonly x: number;
  readonly y: number;
}

/**
 * Simple polygon represented as an ordered list of vertices (without repeating the first vertex).
 * By convention across the geometry module, solid polygons use positive signed area.
 */
export type Polygon = readonly Vec2[];

export interface BoundingBox {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
  readonly width: number;
  readonly height: number;
}

export interface Transform2D {
  readonly x: number;
  readonly y: number;
  readonly rotationDeg: number;
  readonly flipped: boolean;
}

export interface SilhouetteContour {
  readonly outerRings: readonly Polygon[];
  readonly holeRings: readonly Polygon[];
}
