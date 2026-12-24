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
  /** In a book, puts several puzzles on a page when they fit at true size. */
  readonly combine: boolean;
  /** Colored inks, or black ink only. */
  readonly color: boolean;
}

/** Most printers can't print closer to the paper edge than about 6 mm. */
export const EDGE_MARGIN_MM = 10;
/** Clears a standard hole punch, whose holes end 15 mm from the edge. */
export const BINDING_MARGIN_MM = 20;
export const OUTLINE_WIDTH_MM = 0.35;
/** Print check, at the foot of a single print or on a book's cover. Its first cell is a square with this height as its side. */
export const REFERENCE_BOX_MM = { width: 100, height: 10 } as const;

/** Name, difficulty and code above each outline. */
const HEADER_MM = 12;
const FOOTER_GAP_MM = 3;
const PAGE_NUMBER_MM = 2.5;
/** Least space between puzzles that share a page. */
const PUZZLE_GAP_MM = 10;
/** Keeps names readable when puzzles sit side by side. */
const MIN_CELL_WIDTH_MM = 75;
/** How far ahead to look for a puzzle that fills a page, so a book stays close to its order. */
const LOOKAHEAD = 12;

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
  /** Part of `content` above the footer, shared out between the page's puzzles. */
  readonly body: Rect;
  /** Part of `body` left for the outline when a puzzle has the page to itself. */
  readonly drawing: Rect;
}

export interface PlacedPuzzle {
  readonly puzzle: CompiledPuzzle;
  /** The puzzle's share of the page: its header at the top, and its outline centred below. */
  readonly cell: Rect;
  readonly contour: SilhouetteContour;
}

export interface PuzzlePage {
  readonly frame: PageFrame;
  readonly puzzles: readonly PlacedPuzzle[];
}

export function pageFrame({ paper, book }: PaperFormat, turned: boolean): PageFrame {
  const sheet = PAPER_SIZES_MM[paper];
  const side = book ? BINDING_MARGIN_MM : EDGE_MARGIN_MM;
  const [width, height] = turned ? [sheet.height, sheet.width] : [sheet.width, sheet.height];
  const [marginX, marginY] = turned ? [EDGE_MARGIN_MM, side] : [side, EDGE_MARGIN_MM];
  const content = { x: marginX, y: marginY, width: width - 2 * marginX, height: height - 2 * marginY };
  const footer = (book ? PAGE_NUMBER_MM : REFERENCE_BOX_MM.height) + FOOTER_GAP_MM;
  const body = { ...content, y: content.y + footer, height: content.height - footer };
  return { turned, width, height, content, body, drawing: { ...body, height: body.height - HEADER_MM } };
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

/** Room the drawn outline takes at true size, including its line. */
function outlineSize({ bounds }: CompiledPuzzle, { squareSizeMm }: PaperFormat) {
  const scale = squareSizeMm / 4;
  return { width: bounds.width * scale + OUTLINE_WIDTH_MM, height: bounds.height * scale + OUTLINE_WIDTH_MM };
}

/** Centres a puzzle's true-size outline below the header of its cell. */
function placePuzzle(puzzle: CompiledPuzzle, { squareSizeMm }: PaperFormat, cell: Rect): PlacedPuzzle {
  const scale = squareSizeMm / 4;
  const { minX, minY, width, height } = puzzle.bounds;
  const left = cell.x + (cell.width - width * scale) / 2;
  const top = cell.y + (cell.height - HEADER_MM + height * scale) / 2;
  const place = (ring: Polygon): Polygon =>
    ring.map(({ x, y }) => ({ x: left + (x - minX) * scale, y: top - (y - minY) * scale }));
  const { outerRings, holeRings } = puzzle.silhouetteContour;
  return { puzzle, cell, contour: { outerRings: outerRings.map(place), holeRings: holeRings.map(place) } };
}

/**
 * Gives a puzzle a page to itself, turning the page if only landscape has room.
 * Returns null if neither way fits: the outline is never scaled down.
 */
export function layoutPuzzlePage(puzzle: CompiledPuzzle, format: PaperFormat): PuzzlePage | null {
  const { width, height } = outlineSize(puzzle, format);
  const frame = [false, true].map((turned) => pageFrame(format, turned)).find(({ drawing }) =>
    width <= drawing.width + 1e-6 && height <= drawing.height + 1e-6);
  return frame ? { frame, puzzles: [placePuzzle(puzzle, format, frame.body)] } : null;
}

interface Item {
  readonly puzzle: CompiledPuzzle;
  readonly width: number;
  readonly height: number;
}

const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0);
const rowWidth = (row: readonly Item[]) => sum(row.map((item) => item.width)) + (row.length - 1) * PUZZLE_GAP_MM;
const rowHeight = (row: readonly Item[]) => Math.max(...row.map((item) => item.height));
const rowsHeight = (rows: readonly (readonly Item[])[]) =>
  sum(rows.map(rowHeight)) + (rows.length - 1) * PUZZLE_GAP_MM;

/** Adds an item beside others if a row has room, or else in a new row. Returns null if the page is full. */
function addToRows(rows: readonly (readonly Item[])[], item: Item, body: Rect): readonly (readonly Item[])[] | null {
  const options = [
    ...rows.map((_, i) => rows.map((row, j) => (i === j ? [...row, item] : row))),
    [...rows, [item]],
  ];
  return options.find((option) => option.every((row) => rowWidth(row) <= body.width) &&
    rowsHeight(option) <= body.height) ?? null;
}

/** Shares the spare room on a page equally between its rows, and in each row between its puzzles. */
function placeRows(rows: readonly (readonly Item[])[], format: PaperFormat, body: Rect): readonly PlacedPuzzle[] {
  const spareY = (body.height - rowsHeight(rows)) / rows.length;
  let top = body.y + body.height;
  return rows.flatMap((row) => {
    const height = rowHeight(row) + spareY;
    const y = top - height;
    top = y - PUZZLE_GAP_MM;
    const spareX = (body.width - rowWidth(row)) / row.length;
    let x = body.x;
    return row.map((item) => {
      const cell = { x, y, width: item.width + spareX, height };
      x += cell.width + PUZZLE_GAP_MM;
      return placePuzzle(item.puzzle, format, cell);
    });
  });
}

/**
 * Lays out puzzles that fit the paper and lists those that don't.
 * With `combine`, each page starts with the next puzzle and is filled with the ones that follow closely.
 */
export function layoutPuzzlePages(puzzles: readonly CompiledPuzzle[], format: PaperFormat): {
  readonly pages: readonly PuzzlePage[];
  readonly omitted: readonly CompiledPuzzle[];
} {
  const alone = puzzles.map((puzzle) => ({ puzzle, page: layoutPuzzlePage(puzzle, format) }));
  const omitted = alone.flatMap(({ puzzle, page }) => (page ? [] : [puzzle]));
  const waiting = alone.flatMap(({ page }) => (page ? [page] : []));
  if (!format.book || !format.combine) return { pages: waiting, omitted };

  const upright = pageFrame(format, false);
  const itemOf = (page: PuzzlePage): Item => {
    const { puzzle } = page.puzzles[0]!;
    const { width, height } = outlineSize(puzzle, format);
    return { puzzle, width: Math.max(width, MIN_CELL_WIDTH_MM), height: height + HEADER_MM };
  };
  const pages: PuzzlePage[] = [];
  while (waiting.length > 0) {
    const first = waiting.shift()!;
    if (first.frame.turned) {
      pages.push(first);
      continue;
    }
    let rows: readonly (readonly Item[])[] = [[itemOf(first)]];
    for (const next of waiting.slice(0, LOOKAHEAD)) {
      const added = next.frame.turned ? null : addToRows(rows, itemOf(next), upright.body);
      if (!added) continue;
      rows = added;
      waiting.splice(waiting.indexOf(next), 1);
    }
    pages.push({ frame: upright, puzzles: placeRows(rows, format, upright.body) });
  }
  return { pages, omitted };
}
