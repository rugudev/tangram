import type { Polygon, SilhouetteContour } from '../geometry/types';
import type { CompiledPuzzle } from '../puzzles/types';

export const PAPER_SIZES_MM = {
  a4: { width: 210, height: 297 },
  letter: { width: 215.9, height: 279.4 },
} as const;

export type PaperSize = keyof typeof PAPER_SIZES_MM;

export interface PaperFormat {
  readonly paper: PaperSize;
  readonly squareSizeMm: number;
  /** Widens both side margins for binding or hole punching, so one- and two-sided printing both work. */
  readonly book: boolean;
  /** Colored inks, or black ink only. */
  readonly color: boolean;
}

/** Most printers can't print closer to the paper edge than about 6 mm. */
export const EDGE_MARGIN_MM = 10;
/** Clears a standard hole punch, whose holes end 15 mm from the edge. */
export const BINDING_MARGIN_MM = 20;
export const OUTLINE_WIDTH_MM = 0.35;
/** Reference box at the foot of each page. Its first cell is a square with this height as its side. */
export const REFERENCE_BOX_MM = { width: 100, height: 10 } as const;

const HEADER_MM = 9;
const FOOTER_GAP_MM = 3;
/** Row of small silhouettes in a book that shows where the page sits. */
const STRIP_MM = 13;

export interface Rect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * Page geometry in millimetres as read, with the origin at the bottom left and Y up.
 * When `turned`, the page is read in landscape and its top is the left edge of the portrait sheet.
 */
export interface PageFrame {
  readonly turned: boolean;
  readonly width: number;
  readonly height: number;
  /** Everything inside the margins. */
  readonly content: Rect;
  /** Part of `content` left for the outline between the title and the reference box. */
  readonly drawing: Rect;
  /** Room for the row of neighbouring puzzles, if the outline leaves any. */
  readonly strip: Rect | null;
}

export interface PuzzlePage {
  readonly frame: PageFrame;
  readonly contour: SilhouetteContour;
}

export function pageFrame({ paper, book }: PaperFormat, turned: boolean, withStrip = false): PageFrame {
  const sheet = PAPER_SIZES_MM[paper];
  const side = book ? BINDING_MARGIN_MM : EDGE_MARGIN_MM;
  const [width, height] = turned ? [sheet.height, sheet.width] : [sheet.width, sheet.height];
  const [marginX, marginY] = turned ? [EDGE_MARGIN_MM, side] : [side, EDGE_MARGIN_MM];
  const content = { x: marginX, y: marginY, width: width - 2 * marginX, height: height - 2 * marginY };
  const reference = REFERENCE_BOX_MM.height + FOOTER_GAP_MM;
  const footer = withStrip ? reference + STRIP_MM + FOOTER_GAP_MM : reference;
  return {
    turned, width, height, content,
    strip: withStrip ? { x: content.x, y: content.y + reference, width: content.width, height: STRIP_MM } : null,
    drawing: { ...content, y: content.y + footer, height: content.height - footer - HEADER_MM },
  };
}

/** Largest square size, in half millimetres, at which the puzzle still fits either way round. */
export function largestSquareSizeMm(puzzle: CompiledPuzzle, format: PaperFormat): number {
  const { width, height } = puzzle.bounds;
  const sizes = [false, true].map((turned) => {
    const { drawing } = pageFrame(format, turned);
    return 4 * Math.min(
      (drawing.width - OUTLINE_WIDTH_MM) / width,
      (drawing.height - OUTLINE_WIDTH_MM) / height,
    );
  });
  return Math.floor(Math.max(...sizes) * 2) / 2;
}

/**
 * Centres a puzzle's true-size outline on a page, turning the page if only landscape has room.
 * A book page gives up its strip before it is turned, so the strip never costs a puzzle its place.
 * Returns null if neither way fits: the outline is never scaled down.
 */
export function layoutPuzzlePage(puzzle: CompiledPuzzle, format: PaperFormat): PuzzlePage | null {
  const scale = format.squareSizeMm / 4;
  const { minX, minY, width, height } = puzzle.bounds;
  const frames = [false, true].flatMap((turned) =>
    (format.book ? [true, false] : [false]).map((strip) => pageFrame(format, turned, strip)));
  const frame = frames.find(({ drawing }) =>
    width * scale + OUTLINE_WIDTH_MM <= drawing.width + 1e-6 &&
    height * scale + OUTLINE_WIDTH_MM <= drawing.height + 1e-6);
  if (!frame) return null;

  const { drawing } = frame;
  const left = drawing.x + (drawing.width - width * scale) / 2;
  const top = drawing.y + (drawing.height + height * scale) / 2;
  const place = (ring: Polygon): Polygon =>
    ring.map(({ x, y }) => ({ x: left + (x - minX) * scale, y: top - (y - minY) * scale }));
  const { outerRings, holeRings } = puzzle.silhouetteContour;
  return { frame, contour: { outerRings: outerRings.map(place), holeRings: holeRings.map(place) } };
}
