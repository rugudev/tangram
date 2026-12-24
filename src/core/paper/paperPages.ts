import type { Polygon } from '../geometry/types';
import type { CompiledPuzzle } from '../puzzles/types';
import {
  BINDING_MARGIN_MM,
  layoutPuzzlePages,
  pageFrame,
  OUTLINE_WIDTH_MM,
  PAPER_SIZES_MM,
  REFERENCE_BOX_MM,
  type PaperFormat,
  type PlacedPuzzle,
  type PuzzlePage,
} from './paperLayout';
import { headingWidth } from './pdf';
import { layoutPieces } from './piecesLayout';

/** Text for the exported document, already in the reader's language. */
export interface PaperLabels {
  readonly language: string;
  readonly documentTitle: string;
  /** Address of the app, as a link and as printed. */
  readonly site: { readonly url: string; readonly text: string };
  readonly cover: {
    readonly title: string;
    readonly count: (puzzles: number) => string;
    readonly setSize: string;
    readonly version: string;
  };
  /** Page with a set of pieces to cut out. */
  readonly pieces: { readonly title: string; readonly size: string; readonly help: readonly [string, string] };
  /** Two short lines printed inside the reference box. */
  readonly reference: readonly [string, string];
  readonly puzzleName: (puzzle: CompiledPuzzle) => string;
  /** Note for an outline printed sideways. */
  readonly turned: string;
  /** Foot of each puzzle page in a book. */
  readonly pageNumber: (page: number, pageCount: number) => string;
}

/** Something drawn on a page, in millimetres from the bottom left corner of the page. */
export type PaperMark =
  | {
    readonly kind: 'path';
    readonly rings: readonly Polygon[];
    readonly open?: boolean;
    readonly fill?: string;
    readonly stroke?: string;
    readonly width?: number;
  }
  | {
    readonly kind: 'text';
    readonly text: string;
    readonly x: number;
    readonly y: number;
    readonly size: number;
    readonly color: string;
    readonly heading?: boolean;
    readonly url?: string;
  };

export interface PaperPage {
  readonly width: number;
  readonly height: number;
  /** Empty on a book's cover and its page of pieces. */
  readonly puzzles: readonly CompiledPuzzle[];
  readonly marks: readonly PaperMark[];
}

export interface PaperDocument {
  /** A book starts with its cover, then a page of pieces to cut out if they fit. */
  readonly pages: readonly PaperPage[];
  readonly printed: readonly CompiledPuzzle[];
  /** Puzzles left out because they don't fit this paper at true size. */
  readonly omitted: readonly CompiledPuzzle[];
}

interface Inks {
  readonly ink: string;
  readonly accent: string;
  readonly highlight: string;
  /** Shading inside an outline. It tells an enclosed gap from a drawn-on line. */
  readonly shade: string;
  readonly cover: { readonly fill?: string; readonly stroke?: string; readonly width?: number };
  /** Difficulty triangles: drawn up to the puzzle's level, and beyond it. */
  readonly level: { readonly fill: string; readonly stroke?: string; readonly width?: number };
  readonly levelLeft: { readonly fill?: string; readonly stroke?: string; readonly width?: number };
  readonly titleBox: { readonly fill?: string; readonly stroke: string; readonly width: number };
}

const COLOR_INKS: Inks = {
  ink: '#3a1d16', accent: '#b8432f', highlight: '#e0953a', shade: '#f7dfd3',
  level: { fill: '#b8432f' }, levelLeft: { fill: '#f3d9cd' },
  cover: { fill: '#f7dfd3' }, titleBox: { fill: '#ffffff', stroke: '#3a1d16', width: 1 },
};
/** Pure greys, so a color printer uses its black ink only. */
const BLACK_INKS: Inks = {
  ink: '#000000', accent: '#000000', highlight: '#000000', shade: '#ebebeb',
  level: { fill: '#000000', stroke: '#000000', width: 0.2 }, levelLeft: { stroke: '#000000', width: 0.2 },
  cover: { stroke: '#000000', width: 0.5 }, titleBox: { stroke: '#000000', width: 1 },
};

const COVER_INSET_MM = 8;
const NAME_SIZE_MM = 7;
const PIECES_HEADER_MM = 18;
const MAX_LEVEL = 5;
/** A small tangram triangle for each level of difficulty. */
const LEVEL_MM = { width: 5.6, height: 2.8, pitch: 6.4 } as const;
/** For puzzles that share a row. */
const NARROW_NAME_SIZE_MM = 5;
const SMALL_SIZE_MM = 2.5;

const rect = (x: number, y: number, width: number, height: number): Polygon =>
  [{ x, y }, { x: x + width, y }, { x: x + width, y: y + height }, { x, y: y + height }];

/** Heading text, made smaller if it would be wider than the room it has. */
function heading(text: string, x: number, y: number, size: number, color: string, room: number, url?: string): PaperMark {
  return { kind: 'text', heading: true, text, x, y, size: Math.min(size, (room * size) / headingWidth(text, size)), color, url };
}

function centeredHeading(text: string, center: number, y: number, size: number, color: string, room: number): PaperMark {
  const width = Math.min(room, headingWidth(text, size));
  return heading(text, center - width / 2, y, size, color, width);
}

function headingAtRight(text: string, right: number, y: number, size: number, color: string): PaperMark {
  const width = headingWidth(text, size);
  return heading(text, right - width, y, size, color, width);
}

/** Small picture of a puzzle, with its longer side `size` long. */
function silhouette(puzzle: CompiledPuzzle, centerX: number, centerY: number, size: number): readonly Polygon[] {
  const { minX, minY, width, height } = puzzle.bounds;
  const scale = size / Math.max(width, height);
  const { outerRings, holeRings } = puzzle.silhouetteContour;
  return [...outerRings, ...holeRings].map((ring) => ring.map(({ x, y }) => ({
    x: centerX + (x - minX - width / 2) * scale,
    y: centerY - (y - minY - height / 2) * scale,
  })));
}

function smallText(text: string, x: number, y: number, color: string, size = SMALL_SIZE_MM): PaperMark {
  return { kind: 'text', text, x, y, size, color };
}

/** Box of a known size, to check that the page was printed at 100%. */
function referenceMarks(x: number, y: number, inks: Inks, labels: PaperLabels): PaperMark[] {
  const box = REFERENCE_BOX_MM;
  const ticks: Polygon[] = [];
  for (let mm = 5; mm < box.width; mm += 5) {
    const length = mm === box.height ? box.height : mm % 10 === 0 ? 2 : 1;
    ticks.push([{ x: x + mm, y }, { x: x + mm, y: y + length }]);
  }
  return [
    { kind: 'path', rings: [rect(x, y, box.width, box.height)], stroke: inks.ink, width: 0.2 },
    { kind: 'path', open: true, rings: ticks, stroke: inks.ink, width: 0.2 },
    ...labels.reference.map((line, i) => smallText(line, x + box.height + 2, y + 6.8 - i * 3.3, inks.ink)),
  ];
}

function coverPage(puzzles: readonly CompiledPuzzle[], { paper }: PaperFormat, inks: Inks, labels: PaperLabels): PaperPage {
  const { width, height } = PAPER_SIZES_MM[paper];
  const left = BINDING_MARGIN_MM;
  const room = width - 2 * left;
  const { title, count, setSize, version } = labels.cover;

  // As many columns as give the largest silhouettes.
  const bottom = 45;
  const top = height - 68;
  const gridHeight = top - bottom;
  const cell = (columns: number) => Math.min(room / columns, gridHeight / Math.ceil(puzzles.length / columns));
  let columns = 1;
  for (let n = 2; n <= puzzles.length; n++) if (cell(n) > cell(columns)) columns = n;
  const pitchX = room / columns;
  const pitchY = Math.min(gridHeight / Math.ceil(puzzles.length / columns), pitchX);

  const versionWidth = headingWidth(version, 4.5);
  return {
    width, height, puzzles: [],
    marks: [
      { kind: 'path', ...inks.cover,
        rings: [rect(COVER_INSET_MM, COVER_INSET_MM, width - 2 * COVER_INSET_MM, height - 2 * COVER_INSET_MM)] },
      { kind: 'path', ...inks.titleBox, rings: [rect(left + 0.5, height - 56, room - 1, 37)] },
      centeredHeading(title, width / 2, height - 39, 22, inks.ink, room - 16),
      centeredHeading(count(puzzles.length), width / 2, height - 50.5, 6.5, inks.accent, room - 16),
      centeredHeading(setSize, width / 2, height - 63.5, 4, inks.ink, room),
      ...puzzles.map((puzzle, i): PaperMark => ({
        kind: 'path',
        rings: silhouette(puzzle, left + pitchX * (i % columns + 0.5),
          top - pitchY * (Math.floor(i / columns) + 0.5), cell(columns) * 0.72),
        // A few highlights, scattered whatever the number of columns.
        fill: ((i % columns) * 5 + Math.floor(i / columns) * 3) % 13 === 4 ? inks.highlight : inks.accent,
      })),
      ...referenceMarks((width - REFERENCE_BOX_MM.width) / 2, 30, inks, labels),
      heading(labels.site.text, left, 20, 4.5, inks.ink, room - versionWidth - 8, labels.site.url),
      headingAtRight(version, width - left, 20, 4.5, inks.ink),
    ],
  };
}

/** A set of pieces to cut out or trace. Two-sided, it lands on the back of the cover, hence the help text. */
function piecesPage(format: PaperFormat, inks: Inks, { pieces: copy }: PaperLabels): PaperPage | null {
  const { width, height, content } = pageFrame(format);
  const pieces = layoutPieces(format.squareSizeMm, { ...content, height: content.height - PIECES_HEADER_MM });
  if (!pieces) return null;
  const top = content.y + content.height;
  return {
    width, height, puzzles: [],
    marks: [
      ...pieces.map((ring): PaperMark =>
        ({ kind: 'path', rings: [ring], fill: inks.shade, stroke: inks.ink, width: OUTLINE_WIDTH_MM })),
      heading(copy.title, content.x, top - 5.5, NAME_SIZE_MM, inks.accent,
        content.width - headingWidth(copy.size, NAME_SIZE_MM) - 5),
      headingAtRight(copy.size, content.x + content.width, top - 5.5, NAME_SIZE_MM, inks.ink),
      ...copy.help.map((line, i) => smallText(line, content.x, top - 10.2 - i * 4.8, inks.ink, 3.6)),
    ],
  };
}

/** Five triangles filled up to the rating. A half level fills the left half of its triangle. */
function difficultyMarks(rating: number, x: number, y: number, inks: Inks): PaperMark[] {
  const { width, height, pitch } = LEVEL_MM;
  const triangle = (i: number, right: number): Polygon => {
    const left = x + i * pitch;
    return [{ x: left, y }, { x: left + right, y }, { x: left + width / 2, y: y + height }];
  };
  const full = Math.floor(rating);
  const filled = Array.from({ length: full }, (_, i) => triangle(i, width));
  if (rating > full) filled.push(triangle(full, width / 2));
  const left = Array.from({ length: MAX_LEVEL - full }, (_, i) => triangle(full + i, width));
  return [
    ...(left.length > 0 ? [{ kind: 'path', rings: left, ...inks.levelLeft } as const] : []),
    { kind: 'path', rings: filled, ...inks.level },
  ];
}

function puzzleMarks({ puzzle, cell, turned, contour }: PlacedPuzzle, nameSize: number, inks: Inks, labels: PaperLabels): PaperMark[] {
  const { x, width } = cell;
  const top = cell.y + cell.height;
  const nameRoom = width - headingWidth(puzzle.code, nameSize) - 5;
  return [
    { kind: 'path', rings: [...contour.outerRings, ...contour.holeRings],
      fill: inks.shade, stroke: inks.ink, width: OUTLINE_WIDTH_MM },
    heading(labels.puzzleName(puzzle), x, top - 5.5, nameSize, inks.accent, nameRoom),
    headingAtRight(puzzle.code, x + width, top - 5.5, nameSize, inks.ink),
    ...difficultyMarks(puzzle.difficultyRating, x, top - 10.8, inks),
    ...(turned ? [smallText(labels.turned, x + MAX_LEVEL * LEVEL_MM.pitch + 2, top - 10.8, inks.ink, 3.2)] : []),
  ];
}

function puzzlePage({ frame, puzzles }: PuzzlePage, footer: readonly PaperMark[], inks: Inks, labels: PaperLabels): PaperPage {
  // One size for the whole page, so names don't look uneven.
  const nameSize = puzzles.some(({ cell }) => cell.width < frame.content.width) ? NARROW_NAME_SIZE_MM : NAME_SIZE_MM;
  return {
    width: frame.width, height: frame.height,
    puzzles: puzzles.map(({ puzzle }) => puzzle),
    marks: [...puzzles.flatMap((placed) => puzzleMarks(placed, nameSize, inks, labels)), ...footer],
  };
}

/**
 * Lays out the puzzles that fit, after a cover if it's a book.
 * The print check is on the cover, or at the foot of a single print, which has no cover.
 */
export function layoutPaperDocument(
  puzzles: readonly CompiledPuzzle[], format: PaperFormat, labels: PaperLabels,
): PaperDocument {
  const inks = format.color ? COLOR_INKS : BLACK_INKS;
  const { pages, omitted } = layoutPuzzlePages(puzzles, format);
  const printed = pages.flatMap((page) => page.puzzles.map(({ puzzle }) => puzzle));
  const footer = ({ content: { x, y, width } }: PuzzlePage['frame'], index: number): PaperMark[] => {
    if (format.book) {
      return [headingAtRight(labels.pageNumber(index + 1, pages.length), x + width, y + 0.6, SMALL_SIZE_MM, inks.ink)];
    }
    const besideBox = x + REFERENCE_BOX_MM.width + 4;
    return [
      ...referenceMarks(x, y, inks, labels),
      ...[labels.cover.setSize, labels.site.text].map((line, i) => smallText(line, besideBox, y + 6.8 - i * 3.3, inks.ink)),
    ];
  };
  const pieces = piecesPage(format, inks, labels);
  return {
    pages: [
      ...(format.book && printed.length > 0
        ? [coverPage(printed, format, inks, labels), ...(pieces ? [pieces] : [])]
        : []),
      ...pages.map((page, i) => puzzlePage(page, footer(page.frame, i), inks, labels)),
    ],
    printed,
    omitted,
  };
}
