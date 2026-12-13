import { describe, expect, it } from 'vitest';
import {
  convexIntersectionArea,
  ensurePositiveWinding,
  intersectConvexPolygons,
  isConvex,
  polygonArea,
  polygonCentroid,
  signedArea,
  transformPolygon,
} from './polygon';
import { contourToSvgPath, extractSilhouetteContour } from './silhouette';
import type { Polygon } from './types';

describe('polygon geometry primitives', () => {
  const unitSquare: Polygon = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
  ];

  it('computes signed area, area, centroid, and convexity accurately', () => {
    expect(signedArea(unitSquare)).toBeCloseTo(1, 10);
    expect(polygonArea(unitSquare)).toBeCloseTo(1, 10);
    expect(polygonCentroid(unitSquare)).toEqual({ x: 0.5, y: 0.5 });
    expect(isConvex(unitSquare)).toBe(true);

    const reversed = [...unitSquare].reverse();
    expect(signedArea(reversed)).toBeCloseTo(-1, 10);
    expect(signedArea(ensurePositiveWinding(reversed))).toBeCloseTo(1, 10);
  });

  it('detects non-convex polygons', () => {
    const dart: Polygon = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 1, y: 0.5 },
      { x: 2, y: 2 },
      { x: 0, y: 2 },
    ];
    expect(isConvex(dart)).toBe(false);
  });

  it('preserves positive winding after flip and rotation transforms', () => {
    const tri: Polygon = [
      { x: -1, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 2 },
    ];
    const flipped = transformPolygon(tri, { x: 3, y: 4, rotationDeg: 45, flipped: true });
    expect(signedArea(flipped)).toBeCloseTo(polygonArea(tri), 10);
  });

  it('computes exact convex polygon intersections', () => {
    const sqA: Polygon = [
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 2 },
      { x: 0, y: 2 },
    ];
    const sqB: Polygon = [
      { x: 1, y: 1 },
      { x: 3, y: 1 },
      { x: 3, y: 3 },
      { x: 1, y: 3 },
    ];
    const inter = intersectConvexPolygons(sqA, sqB);
    expect(inter.length).toBe(4);
    expect(polygonArea(inter)).toBeCloseTo(1, 10);

    // Edge-touching polygons have zero intersection area
    const sqTouching: Polygon = [
      { x: 2, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 2, y: 2 },
    ];
    expect(convexIntersectionArea(sqA, sqTouching)).toBeCloseTo(0, 10);

    // Disjoint polygons have zero intersection area
    const sqDisjoint: Polygon = [
      { x: 5, y: 5 },
      { x: 6, y: 5 },
      { x: 6, y: 6 },
      { x: 5, y: 6 },
    ];
    expect(convexIntersectionArea(sqA, sqDisjoint)).toBe(0);
  });
});

describe('silhouette contour extraction', () => {
  it('merges adjacent polygons with T-junctions into a single clean square', () => {
    // Classic 4x4 Tangram square split into all 7 pieces
    const classicPieces: Polygon[] = [
      [{ x: 0, y: 0 }, { x: 4, y: 0 }, { x: 2, y: 2 }],
      [{ x: 0, y: 0 }, { x: 2, y: 2 }, { x: 0, y: 4 }],
      [{ x: 4, y: 0 }, { x: 4, y: 2 }, { x: 3, y: 3 }, { x: 3, y: 1 }],
      [{ x: 2, y: 2 }, { x: 3, y: 1 }, { x: 3, y: 3 }],
      [{ x: 2, y: 2 }, { x: 3, y: 3 }, { x: 2, y: 4 }, { x: 1, y: 3 }],
      [{ x: 0, y: 4 }, { x: 1, y: 3 }, { x: 2, y: 4 }],
      [{ x: 4, y: 2 }, { x: 4, y: 4 }, { x: 2, y: 4 }],
    ];

    const contour = extractSilhouetteContour(classicPieces);
    expect(contour.outerRings).toHaveLength(1);
    expect(contour.holeRings).toHaveLength(0);
    expect(contour.outerRings[0]).toHaveLength(4);
    expect(polygonArea(contour.outerRings[0]!)).toBeCloseTo(16, 8);
    expect(contourToSvgPath(contour)).toContain('M ');
  });

  it('extracts interior hole rings accurately', () => {
    // 3x3 frame made of 4 rectangles enclosing a 1x1 center hole
    const frame: Polygon[] = [
      [{ x: 0, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 1 }, { x: 0, y: 1 }],
      [{ x: 0, y: 2 }, { x: 3, y: 2 }, { x: 3, y: 3 }, { x: 0, y: 3 }],
      [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 1, y: 2 }, { x: 0, y: 2 }],
      [{ x: 2, y: 1 }, { x: 3, y: 1 }, { x: 3, y: 2 }, { x: 2, y: 2 }],
    ];

    const contour = extractSilhouetteContour(frame);
    expect(contour.outerRings).toHaveLength(1);
    expect(contour.holeRings).toHaveLength(1);
    expect(polygonArea(contour.outerRings[0]!)).toBeCloseTo(9, 8);
    expect(polygonArea(contour.holeRings[0]!)).toBeCloseTo(1, 8);
  });

  it('splits pinch-point corner contacts into two clean simple rings without self-crossing', () => {
    const sq1: Polygon = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
    ];
    const sq2: Polygon = [
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 1, y: 2 },
    ];

    const contour = extractSilhouetteContour([sq1, sq2]);
    expect(contour.outerRings).toHaveLength(2);
    expect(contour.holeRings).toHaveLength(0);
    const totalArea = contour.outerRings.reduce((sum, r) => sum + polygonArea(r), 0);
    expect(totalArea).toBeCloseTo(2, 8);
  });
});
