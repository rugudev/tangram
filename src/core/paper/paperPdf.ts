import type { Polygon } from '../geometry/types';
import type { CompiledPuzzle } from '../puzzles/types';
import {
  layoutPuzzlePage,
  OUTLINE_WIDTH_MM,
  PAPER_SIZES_MM,
  REFERENCE_BOX_MM,
  type PaperFormat,
  type PuzzlePage,
} from './paperLayout';
import { encodePdf, num, pdfText } from './pdf';

/** Text for the exported document, already in the reader's language. */
export interface PaperLabels {
  readonly language: string;
  readonly documentTitle: string;
  /** Two short lines printed inside the reference box. */
  readonly reference: readonly [string, string];
  readonly puzzleTitle: (puzzle: CompiledPuzzle) => string;
  /** Up to three short lines beside the reference box. */
  readonly details: (puzzle: CompiledPuzzle, page: number, pageCount: number) => readonly string[];
}

export interface PaperExportResult {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly filename: string;
  readonly printed: readonly CompiledPuzzle[];
  /** Puzzles left out because they don't fit this paper at true size. */
  readonly omitted: readonly CompiledPuzzle[];
}

const TITLE_SIZE_MM = 4.6;
const SMALL_SIZE_MM = 2.5;

function drawPage({ frame, contour }: PuzzlePage, title: string, labels: PaperLabels, details: readonly string[]) {
  const { x, y, height } = frame.content;
  const box = REFERENCE_BOX_MM;
  const path = (ring: Polygon) =>
    ring.map((v, i) => `${num(v.x)} ${num(v.y)} ${i === 0 ? 'm' : 'l'}`).join(' ') + ' h';
  const ticks: string[] = [];
  for (let mm = 5; mm < box.width; mm += 5) {
    const length = mm === box.height ? box.height : mm % 10 === 0 ? 2 : 1;
    ticks.push(`${num(x + mm)} ${num(y)} m ${num(x + mm)} ${num(y + length)} l`);
  }
  return [
    // Shading the shape and leaving gaps white tells an enclosed gap from a drawn-on line.
    `0.92 g 0 G ${OUTLINE_WIDTH_MM} w 1 j`,
    ...[...contour.outerRings, ...contour.holeRings].map(path),
    'B*',
    `0 g 0.2 w 0 j ${num(x)} ${num(y)} ${box.width} ${box.height} re`,
    ...ticks,
    'S',
    pdfText(title, x, y + height - TITLE_SIZE_MM, TITLE_SIZE_MM),
    ...labels.reference.map((line, i) => pdfText(line, x + box.height + 2, y + 6.8 - i * 3.3, SMALL_SIZE_MM)),
    ...details.map((line, i) => pdfText(line, x + box.width + 4, y + 7.4 - i * 3.3, SMALL_SIZE_MM)),
  ].join('\n');
}

/** Generates a true-size PDF with one outline per page, in the order given. */
export function generatePaperPdf(
  puzzles: readonly CompiledPuzzle[],
  format: PaperFormat,
  labels: PaperLabels,
): PaperExportResult {
  const laidOut = puzzles.map((puzzle) => ({ puzzle, page: layoutPuzzlePage(puzzle, format) }));
  const pages = laidOut.flatMap(({ puzzle, page }) => (page ? [{ puzzle, page }] : []));
  const printed = pages.map(({ puzzle }) => puzzle);
  const sheet = PAPER_SIZES_MM[format.paper];
  const bytes = encodePdf(
    pages.map(({ puzzle, page }, i) => ({
      widthMm: sheet.width,
      heightMm: sheet.height,
      turned: page.frame.turned,
      content: drawPage(page, labels.puzzleTitle(puzzle), labels, labels.details(puzzle, i + 1, pages.length)),
    })),
    labels.documentTitle,
    labels.language,
  );
  const name = format.book || !printed[0]
    ? `tangram-book-${printed.length}`
    : `${printed[0].code.toLowerCase()}-${printed[0].id}`;
  return {
    bytes,
    filename: `${name}-${format.paper}-${format.squareSizeMm}mm.pdf`,
    printed,
    omitted: laidOut.flatMap(({ puzzle, page }) => (page ? [] : [puzzle])),
  };
}
