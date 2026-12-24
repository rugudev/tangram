import { describe, expect, it } from 'vitest';
import { getPaperLabels, SUPPORTED_LOCALES } from '../../i18n';
import { combinedBounds, signedArea } from '../geometry/polygon';
import type { Vec2 } from '../geometry/types';
import { getPuzzleById, PUZZLE_CATALOG } from '../puzzles/catalog';
import {
  BINDING_MARGIN_MM, EDGE_MARGIN_MM, largestSquareSizeMm, layoutPuzzlePage, OUTLINE_WIDTH_MM,
  pageFrame, PAPER_SIZES_MM, type PaperFormat, type PaperSize,
} from './paperLayout';
import { generatePaperPdf } from './paperPdf';
import { layoutPaperDocument, type PaperMark } from './paperPages';
import { canEncodeHeading, canEncodePdfText, headingWidth, pdfText } from './pdf';

const PAPERS = Object.keys(PAPER_SIZES_MM) as PaperSize[];
const single: PaperFormat = { paper: 'a4', squareSizeMm: 75, book: false, color: true };
const app = { url: 'https://example.com/tangram/', version: '1.2.3' };
const puzzle = (id: string) => getPuzzleById(id)!;
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const exportText = (ids: readonly string[], format: PaperFormat) =>
  decode(generatePaperPdf(ids.map(puzzle), format, getPaperLabels('en', format, app)).bytes);

/** Reads each page back in sheet millimetres, applying the page's transform and nothing from the layout code. */
function measurePages(pdf: string) {
  const mm = 25.4 / 72;
  const boxes = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
  const streams = [...pdf.matchAll(/stream\n([\s\S]*?)\nendstream/g)];
  const boxPath = / w 1 j\n([\d. ml]+) h\nS/;
  // Skips the embedded font and the cover, which has no outline to measure.
  const pages = streams.filter(([, stream]) => boxPath.test(stream!));
  return pages.map(([, stream], i) => {
    const [a, b, c, d, e, f] = stream!.split(' cm')[0]!.split(' ').map(Number) as
      [number, number, number, number, number, number];
    const point = (x: string, y: string): Vec2 =>
      ({ x: (a * +x + c * +y + e) * mm, y: (b * +x + d * +y + f) * mm });
    const shape = stream!.slice(0, stream!.indexOf('B*'));
    const rings = shape.split('\n').filter((line) => line.endsWith(' h')).map((line) =>
      [...line.matchAll(/(-?[\d.]+) (-?[\d.]+) [ml]/g)].map(([, x, y]) => point(x!, y!)));
    // The reference box is the only four-cornered path that is stroked and not filled.
    const [, corners] = stream!.match(boxPath)!;
    const box = [...corners!.matchAll(/([\d.]+) ([\d.]+) [ml]/g)].map(([, x, y]) => point(x!, y!));
    return {
      width: +boxes[i]![1]! * mm, height: +boxes[i]![2]! * mm, rings, bounds: combinedBounds(rings),
      box: combinedBounds([box]), turned: a === 0,
    };
  });
}

function extent(mark: PaperMark): [number, number, number, number] {
  if (mark.kind === 'path') {
    const { minX, maxX, minY, maxY } = combinedBounds(mark.rings);
    return [minX, maxX, minY, maxY];
  }
  const width = mark.heading ? headingWidth(mark.text, mark.size) : 0;
  return [mark.x, mark.x + width, mark.y, mark.y + mark.size * 0.72];
}

describe('paper page layout', () => {
  it('keeps every page inside its margins, with binding room on both sides of a book', () => {
    for (const paper of PAPERS) {
      for (const book of [false, true]) {
        for (const turned of [false, true]) {
          const { width, height, content, drawing } = pageFrame({ ...single, paper, book }, turned);
          const inX = [content.x, width - content.x - content.width];
          const inY = [content.y, height - content.y - content.height];
          const [sides, ends] = turned ? [inY, inX] : [inX, inY];
          for (const margin of sides) expect(margin).toBeCloseTo(book ? BINDING_MARGIN_MM : EDGE_MARGIN_MM);
          for (const margin of ends) expect(margin).toBeCloseTo(EDGE_MARGIN_MM);
          expect(drawing.y).toBeGreaterThan(content.y);
          expect(drawing.y + drawing.height).toBeLessThan(content.y + content.height);
        }
      }
    }
  });

  it('places every catalog puzzle at true size inside the drawing area, or refuses it', () => {
    for (const paper of PAPERS) {
      for (const squareSizeMm of [60, 100, 150]) {
        const format = { ...single, paper, squareSizeMm, book: true };
        for (const p of PUZZLE_CATALOG) {
          const page = layoutPuzzlePage(p, format);
          expect(page === null, `${p.code} ${paper} ${squareSizeMm}`).toBe(largestSquareSizeMm(p, format) < squareSizeMm);
          if (!page) continue;
          const { drawing } = page.frame;
          const bounds = combinedBounds(page.contour.outerRings);
          const half = OUTLINE_WIDTH_MM / 2 - 1e-6;
          expect(bounds.width).toBeCloseTo((p.bounds.width * squareSizeMm) / 4, 6);
          expect(bounds.height).toBeCloseTo((p.bounds.height * squareSizeMm) / 4, 6);
          expect(bounds.minX - half).toBeGreaterThanOrEqual(drawing.x);
          expect(bounds.minY - half).toBeGreaterThanOrEqual(drawing.y);
          expect(bounds.maxX + half).toBeLessThanOrEqual(drawing.x + drawing.width);
          expect(bounds.maxY + half).toBeLessThanOrEqual(drawing.y + drawing.height);
        }
      }
    }
  });

  it('offers a largest size that really is the limit', () => {
    for (const paper of PAPERS) {
      for (const p of PUZZLE_CATALOG) {
        const format = { ...single, paper };
        const max = largestSquareSizeMm(p, format);
        expect(layoutPuzzlePage(p, { ...format, squareSizeMm: max })).not.toBeNull();
        expect(layoutPuzzlePage(p, { ...format, squareSizeMm: max + 0.5 })).toBeNull();
      }
    }
  });

  it('turns the page only when upright has no room', () => {
    const wide = PUZZLE_CATALOG.reduce((a, b) => (a.bounds.width > b.bounds.width ? a : b));
    const at = (squareSizeMm: number) => layoutPuzzlePage(wide, { ...single, squareSizeMm })!.frame.turned;
    expect(at(40)).toBe(false);
    expect(at(largestSquareSizeMm(wide, single))).toBe(true);
  });
});

describe('paper PDF export', () => {
  it('measures true to size in the file for both papers, upright and turned', () => {
    for (const paper of PAPERS) {
      const sheet = PAPER_SIZES_MM[paper];
      const format = { ...single, paper, squareSizeMm: 100, book: true };
      const { bytes, printed } = generatePaperPdf(PUZZLE_CATALOG, format, getPaperLabels('en', format, app));
      const pages = measurePages(decode(bytes));
      expect(pages).toHaveLength(printed.length);
      expect(pages.some((page) => page.turned)).toBe(true);
      expect(pages.some((page) => !page.turned)).toBe(true);
      for (const page of pages) {
        expect(page.width).toBeCloseTo(sheet.width, 3);
        expect(page.height).toBeCloseTo(sheet.height, 3);
        // All seven pieces of a 100 mm set cover exactly 100 × 100 mm. Enclosed gaps count against it.
        const area = Math.abs(page.rings.reduce((sum, ring) => sum + signedArea(ring), 0));
        expect(Math.abs(area - 10_000)).toBeLessThan(1);
        expect([page.box.width, page.box.height].map((v) => +v.toFixed(3))).toEqual(page.turned ? [10, 100] : [100, 10]);
        for (const part of [page.bounds, page.box]) {
          expect(part.minX).toBeGreaterThanOrEqual(BINDING_MARGIN_MM - 0.001);
          expect(part.maxX).toBeLessThanOrEqual(sheet.width - BINDING_MARGIN_MM + 0.001);
        }
      }
    }
  });

  it('draws the classic square with sides equal to the set size', () => {
    const [page] = measurePages(exportText(['classic-square'], { ...single, squareSizeMm: 98.5 }));
    expect(page!.bounds.width).toBeCloseTo(98.5, 3);
    expect(page!.bounds.height).toBeCloseTo(98.5, 3);
  });

  it('draws only the silhouette, with enclosed gaps as separate rings', () => {
    const { silhouetteContour: contour } = puzzle('square-courtyard');
    expect(contour.holeRings.length).toBeGreaterThan(0);
    const [page] = measurePages(exportText(['square-courtyard'], single));
    expect(page!.rings.map((ring) => ring.length))
      .toEqual([...contour.outerRings, ...contour.holeRings].map((ring) => ring.length));
  });

  it('leaves out puzzles that do not fit and reports them', () => {
    const format = { ...single, squareSizeMm: 150, book: true };
    const fits = PUZZLE_CATALOG.filter((p) => layoutPuzzlePage(p, format));
    const { printed, omitted, bytes } = generatePaperPdf(PUZZLE_CATALOG, format, getPaperLabels('en', format, app));
    expect(printed).toEqual(fits);
    expect(omitted.length).toBeGreaterThan(0);
    expect(printed.length + omitted.length).toBe(PUZZLE_CATALOG.length);
    expect(decode(bytes)).toContain(`/Count ${fits.length + 1} `);
  });

  it('writes a well-formed file that asks viewers not to scale it', () => {
    const pdf = exportText(['classic-square', 'square-courtyard'], single);
    expect(pdf).toContain('/PrintScaling /None');
    const start = Number(pdf.match(/startxref\n(\d+)/)![1]);
    expect(pdf.slice(start, start + 4)).toBe('xref');
    const entries = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)];
    expect(entries).toHaveLength(11);
    entries.forEach(([, offset], i) => expect(pdf.slice(Number(offset)).startsWith(`${i + 1} 0 obj`)).toBe(true));
    for (const [, length, stream] of pdf.matchAll(/<<\/Length (\d+)[^\n]*>>\nstream\n([\s\S]*?)\nendstream/g)) {
      expect(stream).toHaveLength(Number(length));
    }
  });

  it('can print every localized label', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const labels = getPaperLabels(locale, { ...single, book: true }, app);
      for (const p of PUZZLE_CATALOG) {
        expect(canEncodeHeading(labels.puzzleName(p)), labels.puzzleName(p)).toBe(true);
        for (const line of [labels.cover.setSize, labels.cover.count(2), labels.cover.version]) {
          expect(canEncodeHeading(line), line).toBe(true);
        }
        for (const line of [...labels.reference, ...labels.details(p, 1, 2)]) {
          expect(canEncodePdfText(line), line).toBe(true);
        }
      }
    }
    expect(canEncodePdfText('ğĞşŞıİ')).toBe(true);
    expect(canEncodeHeading('ğĞşŞıİ')).toBe(true);
    expect(canEncodeHeading('漢')).toBe(false);
    expect(canEncodePdfText('漢')).toBe(false);
    expect(pdfText('a(b)\\漢', 0, 0, 3)).toContain('(a\\050b\\051\\134?) Tj');
  });

  it('shows the title, puzzle count, version and a link to the app on the cover', () => {
    const format = { ...single, book: true };
    const { pages: [cover], printed } = layoutPaperDocument(PUZZLE_CATALOG, format, getPaperLabels('en', format, app));
    const texts = cover!.marks.flatMap((mark) => (mark.kind === 'text' ? [mark.text] : []));
    expect(texts).toEqual(
      ['Tangram', `${printed.length} puzzles`, 'For a 75 mm tangram square', 'example.com/tangram', 'Version 1.2.3']);
    expect(cover!.marks.filter((mark) => mark.kind === 'path')).toHaveLength(printed.length + 2);
    const [title] = cover!.marks.filter((mark) => mark.kind === 'text');
    const [left, right] = extent(title!);
    expect((left + right) / 2).toBeCloseTo(cover!.width / 2, 6);
    expect(exportText(['classic-square'], format)).toContain('/URI (https://example.com/tangram/)');
  });

  it('keeps everything on a page inside the margins, for books of any length and long addresses', () => {
    const labels = (format: PaperFormat) =>
      getPaperLabels('tr', format, { ...app, url: `https://${'long-host-name.'.repeat(6)}example/` });
    for (const paper of PAPERS) {
      const format = { ...single, paper, book: true };
      for (const count of [1, 2, 7, 53, PUZZLE_CATALOG.length]) {
        const { pages } = layoutPaperDocument(PUZZLE_CATALOG.slice(0, count), format, labels(format));
        expect(pages).toHaveLength(count + 1);
        pages.forEach(({ width, height, turned, marks }, i) => {
          const [sides, ends] = turned ? [EDGE_MARGIN_MM, BINDING_MARGIN_MM] : [BINDING_MARGIN_MM, EDGE_MARGIN_MM];
          // The cover's background reaches further out on purpose.
          for (const mark of i === 0 ? marks.slice(1) : marks) {
            const [minX, maxX, minY, maxY] = extent(mark);
            expect(minX).toBeGreaterThan(sides - 0.001);
            expect(maxX).toBeLessThan(width - sides + 0.001);
            expect(minY).toBeGreaterThan(ends - 0.001);
            expect(maxY).toBeLessThan(height - ends + 0.001);
          }
        });
      }
    }
  });

  it('puts the puzzle code on every page and marks the puzzle in the strip', () => {
    const format = { ...single, book: true };
    const { pages, printed } = layoutPaperDocument(PUZZLE_CATALOG.slice(0, 20), format, getPaperLabels('en', format, app));
    printed.forEach((p, i) => {
      const { marks } = pages[i + 1]!;
      expect(marks.some((mark) => mark.kind === 'text' && mark.text === p.code)).toBe(true);
      const filled = marks.filter((mark) => mark.kind === 'path' && mark.fill === '#b8432f');
      expect(filled).toHaveLength(layoutPuzzlePage(p, format)!.frame.strip ? 1 : 0);
    });
  });

  it('drops the strip rather than a puzzle or an upright page', () => {
    for (const p of PUZZLE_CATALOG) {
      const format = { ...single, squareSizeMm: 100, book: true };
      const page = layoutPuzzlePage(p, format);
      if (!page) continue;
      const { drawing } = pageFrame(format, false);
      const scale = format.squareSizeMm / 4;
      const fitsUpright = p.bounds.width * scale + OUTLINE_WIDTH_MM <= drawing.width &&
        p.bounds.height * scale + OUTLINE_WIDTH_MM <= drawing.height;
      expect(page.frame.turned, p.code).toBe(!fitsUpright);
    }
  });

  it('uses only black ink when color is off', () => {
    const colored = / (rg|RG)\n| (rg|RG) /;
    const format = { ...single, book: true };
    expect(exportText(['classic-square', 'square-courtyard'], format)).toMatch(colored);
    expect(exportText(['classic-square', 'square-courtyard'], { ...format, color: false })).not.toMatch(colored);
  });
});
