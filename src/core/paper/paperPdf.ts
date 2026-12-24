import type { CompiledPuzzle } from '../puzzles/types';
import { PAPER_SIZES_MM, type PaperFormat } from './paperLayout';
import { layoutPaperDocument, type PaperLabels, type PaperMark } from './paperPages';
import { encodePdf, headingWidth, num, pdfHeading, pdfText, type PdfLink } from './pdf';

export interface PaperExportResult {
  readonly bytes: Uint8Array<ArrayBuffer>;
  readonly filename: string;
  readonly printed: readonly CompiledPuzzle[];
  readonly omitted: readonly CompiledPuzzle[];
}

/** Greys use the grey operator, which printers map to black ink alone. */
function inkOperator(hex: string, grey: string, color: string): string {
  const [r, g, b] = [1, 3, 5].map((i) => num(parseInt(hex.slice(i, i + 2), 16) / 255));
  return r === g && g === b ? `${r} ${grey}` : `${r} ${g} ${b} ${color}`;
}

function drawMark(mark: PaperMark): string {
  if (mark.kind === 'text') {
    const draw = mark.heading ? pdfHeading : pdfText;
    return `${inkOperator(mark.color, 'g', 'rg')}\n${draw(mark.text, mark.x, mark.y, mark.size)}`;
  }
  const { rings, open, fill, stroke, width } = mark;
  return [
    ...(fill ? [inkOperator(fill, 'g', 'rg')] : []),
    ...(stroke ? [`${inkOperator(stroke, 'G', 'RG')} ${num(width ?? 0.2)} w 1 j`] : []),
    ...rings.map((ring) =>
      ring.map((v, i) => `${num(v.x)} ${num(v.y)} ${i === 0 ? 'm' : 'l'}`).join(' ') + (open ? '' : ' h')),
    fill ? (stroke ? 'B*' : 'f*') : 'S',
  ].join('\n');
}

const linksOf = (marks: readonly PaperMark[]) => marks.flatMap((mark): PdfLink[] =>
  mark.kind === 'text' && mark.heading && mark.url
    ? [{ url: mark.url, x: mark.x, y: mark.y - mark.size * 0.3, width: headingWidth(mark.text, mark.size), height: mark.size * 1.3 }]
    : []);

/** Generates a true-size PDF with one outline per page, and a cover if it's a book. */
export function generatePaperPdf(
  puzzles: readonly CompiledPuzzle[],
  format: PaperFormat,
  labels: PaperLabels,
): PaperExportResult {
  const { pages, printed, omitted } = layoutPaperDocument(puzzles, format, labels);
  const sheet = PAPER_SIZES_MM[format.paper];
  const bytes = encodePdf(
    pages.map(({ turned, marks }) => ({
      widthMm: sheet.width,
      heightMm: sheet.height,
      turned,
      content: marks.map(drawMark).join('\n'),
      links: linksOf(marks),
    })),
    labels.documentTitle,
    labels.language,
  );
  const name = format.book || !printed[0]
    ? `tangram-book-${printed.length}`
    : `${printed[0].code.toLowerCase()}-${printed[0].id}`;
  return { bytes, filename: `${name}-${format.paper}-${format.squareSizeMm}mm.pdf`, printed, omitted };
}
