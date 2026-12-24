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
 */
export interface PageFrame {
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
  /** The outline is a quarter turn to the left because it's too wide upright. Its text stays upright. */
  readonly turned: boolean;
  readonly contour: SilhouetteContour;
}

export interface PuzzlePage {
  readonly frame: PageFrame;
  readonly puzzles: readonly PlacedPuzzle[];
}

export function pageFrame({ paper, book }: PaperFormat): PageFrame {
  const { width, height } = PAPER_SIZES_MM[paper];
  const marginX = book ? BINDING_MARGIN_MM : EDGE_MARGIN_MM;
  const content = {
    x: marginX, y: EDGE_MARGIN_MM, width: width - 2 * marginX, height: height - 2 * EDGE_MARGIN_MM,
  };
  const footer = (book ? PAGE_NUMBER_MM : REFERENCE_BOX_MM.height) + FOOTER_GAP_MM;
  const body = { ...content, y: content.y + footer, height: content.height - footer };
  return { width, height, content, body, drawing: { ...body, height: body.height - HEADER_MM } };
}

/** Largest square size, in half millimetres, at which the puzzle still fits either way round. */
export function largestSquareSizeMm(puzzle: CompiledPuzzle, format: PaperFormat): number {
  const { drawing } = pageFrame(format);
  const { width, height } = puzzle.bounds;
  const sizes = [[width, height], [height, width]].map(([across, up]) => 4 * Math.min(
    (drawing.width - OUTLINE_WIDTH_MM) / across!,
    (drawing.height - OUTLINE_WIDTH_MM) / up!,
  ));
  return Math.floor(Math.max(...sizes) * 2) / 2;
}

/** A puzzle with the room its outline takes at true size, including its line. */
interface Item {
  readonly puzzle: CompiledPuzzle;
  readonly turned: boolean;
  readonly width: number;
  readonly height: number;
}

/** Measures a puzzle, turning its outline only if it doesn't fit a page upright. Returns null if neither way fits. */
function measure(puzzle: CompiledPuzzle, format: PaperFormat): Item | null {
  const { drawing } = pageFrame(format);
  const scale = format.squareSizeMm / 4;
  const across = puzzle.bounds.width * scale + OUTLINE_WIDTH_MM;
  const up = puzzle.bounds.height * scale + OUTLINE_WIDTH_MM;
  const items = [
    { puzzle, turned: false, width: across, height: up },
    { puzzle, turned: true, width: up, height: across },
  ];
  return items.find(({ width, height }) =>
    width <= drawing.width + 1e-6 && height <= drawing.height + 1e-6) ?? null;
}

/** Centres a puzzle's true-size outline below the header of its cell. */
function placePuzzle({ puzzle, turned }: Item, { squareSizeMm }: PaperFormat, cell: Rect): PlacedPuzzle {
  const scale = squareSizeMm / 4;
  const { minX, minY, width, height } = puzzle.bounds;
  const centerX = cell.x + cell.width / 2;
  const centerY = cell.y + (cell.height - HEADER_MM) / 2;
  const place = (ring: Polygon): Polygon => ring.map(({ x, y }) => {
    const right = (x - minX - width / 2) * scale;
    const down = (y - minY - height / 2) * scale;
    return turned ? { x: centerX + down, y: centerY + right } : { x: centerX + right, y: centerY - down };
  });
  const { outerRings, holeRings } = puzzle.silhouetteContour;
  return { puzzle, cell, turned, contour: { outerRings: outerRings.map(place), holeRings: holeRings.map(place) } };
}

/** Gives a puzzle a page to itself. Returns null if it doesn't fit: the outline is never scaled down. */
export function layoutPuzzlePage(puzzle: CompiledPuzzle, format: PaperFormat): PuzzlePage | null {
  const item = measure(puzzle, format);
  const frame = pageFrame(format);
  return item && { frame, puzzles: [placePuzzle(item, format, frame.body)] };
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
      return placePuzzle(item, format, cell);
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
  const measured = puzzles.map((puzzle) => ({ puzzle, item: measure(puzzle, format) }));
  const omitted = measured.flatMap(({ puzzle, item }) => (item ? [] : [puzzle]));
  const waiting = measured.flatMap(({ item }) => (item ? [item] : []));
  const frame = pageFrame(format);
  if (!format.book || !format.combine) {
    return { pages: waiting.map((item) => ({ frame, puzzles: [placePuzzle(item, format, frame.body)] })), omitted };
  }

  const withHeader = (item: Item): Item =>
    ({ ...item, width: Math.max(item.width, MIN_CELL_WIDTH_MM), height: item.height + HEADER_MM });
  const pages: PuzzlePage[] = [];
  while (waiting.length > 0) {
    let rows: readonly (readonly Item[])[] = [[withHeader(waiting.shift()!)]];
    for (const next of waiting.slice(0, LOOKAHEAD)) {
      const added = addToRows(rows, withHeader(next), frame.body);
      if (!added) continue;
      rows = added;
      waiting.splice(waiting.indexOf(next), 1);
    }
    pages.push({ frame, puzzles: placeRows(rows, format, frame.body) });
  }
  return { pages, omitted };
}
