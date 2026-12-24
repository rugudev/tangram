import type { Polygon } from '../geometry/types';
import type { CompiledPuzzle } from '../puzzles/types';
import {
  BINDING_MARGIN_MM,
  layoutPuzzlePage,
  OUTLINE_WIDTH_MM,
  PAPER_SIZES_MM,
  REFERENCE_BOX_MM,
  type PaperFormat,
  type PuzzlePage,
} from './paperLayout';
import { headingWidth } from './pdf';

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
  /** Two short lines printed inside the reference box. */
  readonly reference: readonly [string, string];
  readonly puzzleName: (puzzle: CompiledPuzzle) => string;
  /** Up to three short lines beside the reference box. */
  readonly details: (puzzle: CompiledPuzzle, page: number, pageCount: number) => readonly string[];
}

/** Something drawn on a page, in millimetres from the bottom left corner of the page as read. */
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
  readonly turned: boolean;
  readonly width: number;
  readonly height: number;
  readonly marks: readonly PaperMark[];
}

export interface PaperDocument {
  /** In a book, the first page is the cover. */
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
  readonly titleBox: { readonly fill?: string; readonly stroke: string; readonly width: number };
  readonly neighbour: { readonly fill?: string; readonly stroke?: string; readonly width?: number };
}

const COLOR_INKS: Inks = {
  ink: '#3a1d16', accent: '#b8432f', highlight: '#e0953a', shade: '#f7dfd3',
  cover: { fill: '#f7dfd3' }, titleBox: { fill: '#ffffff', stroke: '#3a1d16', width: 1 }, neighbour: { fill: '#e2b8a6' },
};
/** Pure greys, so a color printer uses its black ink only. */
const BLACK_INKS: Inks = {
  ink: '#000000', accent: '#000000', highlight: '#000000', shade: '#ebebeb',
  cover: { stroke: '#000000', width: 0.5 }, titleBox: { stroke: '#000000', width: 1 }, neighbour: { stroke: '#000000', width: 0.2 },
};

const COVER_INSET_MM = 8;
const STRIP_COUNT = 9;
const NAME_SIZE_MM = 7;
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

function coverPage(puzzles: readonly CompiledPuzzle[], { paper }: PaperFormat, inks: Inks, labels: PaperLabels): PaperPage {
  const { width, height } = PAPER_SIZES_MM[paper];
  const left = BINDING_MARGIN_MM;
  const room = width - 2 * left;
  const { title, count, setSize, version } = labels.cover;

  // As many columns as give the largest silhouettes.
  const bottom = 34;
  const top = height - 68;
  const gridHeight = top - bottom;
  const cell = (columns: number) => Math.min(room / columns, gridHeight / Math.ceil(puzzles.length / columns));
  let columns = 1;
  for (let n = 2; n <= puzzles.length; n++) if (cell(n) > cell(columns)) columns = n;
  const pitchX = room / columns;
  const pitchY = Math.min(gridHeight / Math.ceil(puzzles.length / columns), pitchX);

  const versionWidth = headingWidth(version, 4.5);
  return {
    turned: false, width, height,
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
      heading(labels.site.text, left, 20, 4.5, inks.ink, room - versionWidth - 8, labels.site.url),
      headingAtRight(version, width - left, 20, 4.5, inks.ink),
    ],
  };
}

function stripMarks({ x, y, width, height }: NonNullable<PuzzlePage['frame']['strip']>,
  puzzles: readonly CompiledPuzzle[], index: number, inks: Inks): PaperMark[] {
  const start = Math.max(0, Math.min(index - Math.floor(STRIP_COUNT / 2), puzzles.length - STRIP_COUNT));
  const shown = puzzles.slice(start, start + STRIP_COUNT);
  const pitch = width / shown.length;
  return [
    { kind: 'path', open: true, stroke: inks.ink, width: 0.3,
      rings: [y, y + height].map((lineY) => [{ x, y: lineY }, { x: x + width, y: lineY }]) },
    ...shown.map((puzzle, i): PaperMark => {
      const current = start + i === index;
      return {
        kind: 'path', rings: silhouette(puzzle, x + pitch * (i + 0.5), y + height / 2, current ? 10.5 : 8),
        ...(current ? { fill: inks.accent } : inks.neighbour),
      };
    }),
  ];
}

function puzzlePage(puzzles: readonly CompiledPuzzle[], index: number, { frame, contour }: PuzzlePage,
  inks: Inks, labels: PaperLabels): PaperPage {
  const puzzle = puzzles[index]!;
  const { x, y, width, height } = frame.content;
  const box = REFERENCE_BOX_MM;
  const codeWidth = headingWidth(puzzle.code, NAME_SIZE_MM);
  const ticks: Polygon[] = [];
  for (let mm = 5; mm < box.width; mm += 5) {
    const length = mm === box.height ? box.height : mm % 10 === 0 ? 2 : 1;
    ticks.push([{ x: x + mm, y }, { x: x + mm, y: y + length }]);
  }
  const small = (text: string, textX: number, textY: number): PaperMark =>
    ({ kind: 'text', text, x: textX, y: textY, size: SMALL_SIZE_MM, color: inks.ink });
  return {
    turned: frame.turned, width: frame.width, height: frame.height,
    marks: [
      { kind: 'path', rings: [...contour.outerRings, ...contour.holeRings],
        fill: inks.shade, stroke: inks.ink, width: OUTLINE_WIDTH_MM },
      heading(labels.puzzleName(puzzle), x, y + height - 6.5, NAME_SIZE_MM, inks.accent, width - codeWidth - 6),
      headingAtRight(puzzle.code, x + width, y + height - 6.5, NAME_SIZE_MM, inks.ink),
      ...(frame.strip && puzzles.length > 1 ? stripMarks(frame.strip, puzzles, index, inks) : []),
      { kind: 'path', rings: [rect(x, y, box.width, box.height)], stroke: inks.ink, width: 0.2 },
      { kind: 'path', open: true, rings: ticks, stroke: inks.ink, width: 0.2 },
      ...labels.reference.map((line, i) => small(line, x + box.height + 2, y + 6.8 - i * 3.3)),
      ...labels.details(puzzle, index + 1, puzzles.length)
        .map((line, i) => small(line, x + box.width + 4, y + 7.4 - i * 3.3)),
    ],
  };
}

/** Lays out one page per puzzle that fits, in the order given, after a cover if it's a book. */
export function layoutPaperDocument(
  puzzles: readonly CompiledPuzzle[], format: PaperFormat, labels: PaperLabels,
): PaperDocument {
  const inks = format.color ? COLOR_INKS : BLACK_INKS;
  const laidOut = puzzles.map((puzzle) => ({ puzzle, page: layoutPuzzlePage(puzzle, format) }));
  const fitting = laidOut.flatMap(({ puzzle, page }) => (page ? [{ puzzle, page }] : []));
  const printed = fitting.map(({ puzzle }) => puzzle);
  return {
    pages: [
      ...(format.book && printed.length > 0 ? [coverPage(printed, format, inks, labels)] : []),
      ...fitting.map(({ page }, i) => puzzlePage(printed, i, page, inks, labels)),
    ],
    printed,
    omitted: laidOut.flatMap(({ puzzle, page }) => (page ? [] : [puzzle])),
  };
}
