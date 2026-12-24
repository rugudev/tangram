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
import { canEncodePdfText, pdfText } from './pdf';

const PAPERS = Object.keys(PAPER_SIZES_MM) as PaperSize[];
const single: PaperFormat = { paper: 'a4', squareSizeMm: 75, book: false };
const puzzle = (id: string) => getPuzzleById(id)!;
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const exportText = (ids: readonly string[], format: PaperFormat) =>
  decode(generatePaperPdf(ids.map(puzzle), format, getPaperLabels('en', format)).bytes);

/** Reads each page back in sheet millimetres, applying the page's transform and nothing from the layout code. */
function measurePages(pdf: string) {
  const mm = 25.4 / 72;
  const boxes = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
  const streams = [...pdf.matchAll(/stream\n([\s\S]*?)\nendstream/g)];
  return streams.map(([, stream], i) => {
    const [a, b, c, d, e, f] = stream!.split(' cm')[0]!.split(' ').map(Number) as
      [number, number, number, number, number, number];
    const point = (x: string, y: string): Vec2 =>
      ({ x: (a * +x + c * +y + e) * mm, y: (b * +x + d * +y + f) * mm });
    const shape = stream!.slice(0, stream!.indexOf('B*'));
    const rings = shape.split('\n').filter((line) => line.endsWith(' h')).map((line) =>
      [...line.matchAll(/(-?[\d.]+) (-?[\d.]+) [ml]/g)].map(([, x, y]) => point(x!, y!)));
    const [, x, y, w, h] = stream!.match(/([\d.]+) ([\d.]+) ([\d.]+) ([\d.]+) re/)!;
    const box = [point(x!, y!), point(String(+x! + +w!), String(+y! + +h!))];
    return {
      width: +boxes[i]![1]! * mm, height: +boxes[i]![2]! * mm, rings, bounds: combinedBounds(rings),
      box: combinedBounds([box]), turned: a === 0,
    };
  });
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
        const format = { paper, squareSizeMm, book: true };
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
      const pages = measurePages(decode(generatePaperPdf(
        PUZZLE_CATALOG, { paper, squareSizeMm: 100, book: true }, getPaperLabels('en', { paper, squareSizeMm: 100, book: true }),
      ).bytes));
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
    const format = { ...single, squareSizeMm: 200, book: true };
    const fits = PUZZLE_CATALOG.filter((p) => layoutPuzzlePage(p, format));
    const { printed, omitted, bytes } = generatePaperPdf(PUZZLE_CATALOG, format, getPaperLabels('en', format));
    expect(printed).toEqual(fits);
    expect(omitted.length).toBeGreaterThan(0);
    expect(printed.length + omitted.length).toBe(PUZZLE_CATALOG.length);
    expect(decode(bytes)).toContain(`/Count ${fits.length} `);
  });

  it('writes a well-formed file that asks viewers not to scale it', () => {
    const pdf = exportText(['classic-square', 'square-courtyard'], single);
    expect(pdf).toContain('/PrintScaling /None');
    const start = Number(pdf.match(/startxref\n(\d+)/)![1]);
    expect(pdf.slice(start, start + 4)).toBe('xref');
    const entries = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n $/gm)];
    expect(entries).toHaveLength(8);
    entries.forEach(([, offset], i) => expect(pdf.slice(Number(offset)).startsWith(`${i + 1} 0 obj`)).toBe(true));
    for (const [, length, stream] of pdf.matchAll(/<<\/Length (\d+)>>\nstream\n([\s\S]*?)\nendstream/g)) {
      expect(stream).toHaveLength(Number(length));
    }
  });

  it('can print every localized label', () => {
    for (const locale of SUPPORTED_LOCALES) {
      const labels = getPaperLabels(locale, { ...single, book: true });
      for (const p of PUZZLE_CATALOG) {
        for (const line of [labels.puzzleTitle(p), ...labels.reference, ...labels.details(p, 1, 2)]) {
          expect(canEncodePdfText(line), line).toBe(true);
        }
      }
    }
    expect(canEncodePdfText('ğĞşŞıİ')).toBe(true);
    expect(canEncodePdfText('漢')).toBe(false);
    expect(pdfText('a(b)\\漢', 0, 0, 3)).toContain('(a\\050b\\051\\134?) Tj');
  });
});
