import { describe, expect, it } from 'vitest';
import { getPaperLabels, SUPPORTED_LOCALES } from '../../i18n';
import { combinedBounds, signedArea } from '../geometry/polygon';
import type { Vec2 } from '../geometry/types';
import { getPuzzleById, PUZZLE_CATALOG } from '../puzzles/catalog';
import {
  BINDING_MARGIN_MM, EDGE_MARGIN_MM, largestSquareSizeMm, layoutPuzzlePage, layoutPuzzlePages, OUTLINE_WIDTH_MM,
  pageFrame, PAPER_SIZES_MM, type PaperFormat, type PaperSize, type PlacedPuzzle,
} from './paperLayout';
import { generatePaperPdf } from './paperPdf';
import { layoutPieces } from './piecesLayout';
import { layoutPaperDocument, type PaperMark } from './paperPages';
import { canEncodeHeading, canEncodePdfText, headingWidth, pdfText } from './pdf';

const PAPERS = Object.keys(PAPER_SIZES_MM) as PaperSize[];
const single: PaperFormat = { paper: 'a4', squareSizeMm: 75, book: false, combine: false, color: true };
const app = { url: 'https://example.com/tangram/', version: '1.2.3' };
const puzzle = (id: string) => getPuzzleById(id)!;
const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
const exportText = (ids: readonly string[], format: PaperFormat) =>
  decode(generatePaperPdf(ids.map(puzzle), format, getPaperLabels('en', format, app)).bytes);

/** Reads each single-puzzle page back in sheet millimetres, applying the page's transform and nothing from the layout code. */
function measurePages(pdf: string) {
  const mm = 25.4 / 72;
  const boxes = [...pdf.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)];
  const streams = [...pdf.matchAll(/stream\n([\s\S]*?)\nendstream/g)];
  // The first outline is the page's first mark. This skips the embedded font.
  const pages = streams.filter(([, stream]) => stream!.includes(' cm\n'));
  return pages.map(([, stream], i) => {
    const [a, b, c, d, e, f] = stream!.split(' cm')[0]!.split(' ').map(Number) as
      [number, number, number, number, number, number];
    const point = (x: string, y: string): Vec2 =>
      ({ x: (a * +x + c * +y + e) * mm, y: (b * +x + d * +y + f) * mm });
    const shape = stream!.slice(0, stream!.indexOf('B*'));
    const rings = shape.split('\n').filter((line) => line.endsWith(' h')).map((line) =>
      [...line.matchAll(/(-?[\d.]+) (-?[\d.]+) [ml]/g)].map(([, x, y]) => point(x!, y!)));
    // The reference box is the only four-cornered path that is stroked and not filled.
    const corners = stream!.match(/ w 1 j\n([\d. ml]+) h\nS\n[^\n]*\n[\d.]+ [\d.]+ m [\d.]+ [\d.]+ l\n/)?.[1] ?? '';
    const box = [...corners.matchAll(/([\d.]+) ([\d.]+) [ml]/g)].map(([, x, y]) => point(x!, y!));
    return {
      width: +boxes[i]![1]! * mm, height: +boxes[i]![2]! * mm, rings, bounds: combinedBounds(rings),
      box: box.length > 0 ? combinedBounds([box]) : null,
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

function expectTrueSize({ puzzle: { bounds }, turned, contour }: PlacedPuzzle, squareSizeMm: number) {
  const { width, height } = combinedBounds(contour.outerRings);
  const [across, up] = turned ? [height, width] : [width, height];
  expect(across).toBeCloseTo((bounds.width * squareSizeMm) / 4, 6);
  expect(up).toBeCloseTo((bounds.height * squareSizeMm) / 4, 6);
}

describe('paper page layout', () => {
  it('keeps every page inside its margins, with binding room on both sides of a book', () => {
    for (const paper of PAPERS) {
      for (const book of [false, true]) {
        const { width, height, content, drawing } = pageFrame({ ...single, paper, book });
        const sides = [content.x, width - content.x - content.width];
        const ends = [content.y, height - content.y - content.height];
        for (const margin of sides) expect(margin).toBeCloseTo(book ? BINDING_MARGIN_MM : EDGE_MARGIN_MM);
        for (const margin of ends) expect(margin).toBeCloseTo(EDGE_MARGIN_MM);
        expect(drawing.y).toBeGreaterThan(content.y);
        expect(drawing.y + drawing.height).toBeLessThan(content.y + content.height);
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
          const [placed] = page.puzzles;
          const bounds = combinedBounds(placed!.contour.outerRings);
          const half = OUTLINE_WIDTH_MM / 2 - 1e-6;
          expectTrueSize(placed!, squareSizeMm);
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

  it('turns the outline only when upright has no room', () => {
    const wide = PUZZLE_CATALOG.reduce((a, b) => (a.bounds.width > b.bounds.width ? a : b));
    const at = (squareSizeMm: number) => layoutPuzzlePage(wide, { ...single, squareSizeMm })!.puzzles[0]!.turned;
    expect(at(40)).toBe(false);
    expect(at(largestSquareSizeMm(wide, single))).toBe(true);
  });

  it('turns an outline without mirroring it', () => {
    const wide = PUZZLE_CATALOG.reduce((a, b) => (a.bounds.width > b.bounds.width ? a : b));
    const ring = (squareSizeMm: number) =>
      layoutPuzzlePage(wide, { ...single, squareSizeMm })!.puzzles[0]!.contour.outerRings[0]!;
    // Mirroring would flip the winding, which a plain turn keeps.
    expect(Math.sign(signedArea(ring(largestSquareSizeMm(wide, single))))).toBe(Math.sign(signedArea(ring(40))));
  });
});

describe('paper PDF export', () => {
  it('measures true to size in the file for both papers', () => {
    for (const paper of PAPERS) {
      const sheet = PAPER_SIZES_MM[paper];
      const format = { ...single, paper, squareSizeMm: 100, book: true };
      const { bytes, printed } = generatePaperPdf(PUZZLE_CATALOG, format, getPaperLabels('en', format, app));
      const [cover, , ...pages] = measurePages(decode(bytes));
      expect([cover!.box!.width, cover!.box!.height].map((v) => +v.toFixed(3))).toEqual([100, 10]);
      expect(pages).toHaveLength(printed.length);
      for (const page of pages) {
        expect(page.width).toBeCloseTo(sheet.width, 3);
        expect(page.height).toBeCloseTo(sheet.height, 3);
        // All seven pieces of a 100 mm set cover exactly 100 × 100 mm. Enclosed gaps count against it.
        const area = Math.abs(page.rings.reduce((sum, ring) => sum + signedArea(ring), 0));
        expect(Math.abs(area - 10_000)).toBeLessThan(1);
        expect(page.box).toBeNull();
        expect(page.bounds.minX).toBeGreaterThanOrEqual(BINDING_MARGIN_MM - 0.001);
        expect(page.bounds.maxX).toBeLessThanOrEqual(sheet.width - BINDING_MARGIN_MM + 0.001);
      }
    }
  });

  it('draws the classic square with sides equal to the set size', () => {
    const [page] = measurePages(exportText(['classic-square'], { ...single, squareSizeMm: 98.5 }));
    expect(page!.bounds.width).toBeCloseTo(98.5, 3);
    expect(page!.bounds.height).toBeCloseTo(98.5, 3);
    expect([page!.box!.width, page!.box!.height].map((v) => +v.toFixed(3))).toEqual([100, 10]);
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
    expect(decode(bytes)).toContain(`/Count ${fits.length + 2} `);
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
        for (const line of [labels.cover.setSize, labels.cover.count(2), labels.cover.version, labels.pageNumber(1, 2),
          labels.pieces.title, labels.pieces.size]) {
          expect(canEncodeHeading(line), line).toBe(true);
        }
        for (const line of [...labels.reference, labels.turned, labels.site.text, ...labels.pieces.help]) {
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
      ['Tangram', `${printed.length} puzzles`, 'For a 75 mm tangram square',
        ...getPaperLabels('en', format, app).reference, 'example.com/tangram', 'Version 1.2.3']);
    expect(cover!.marks.filter((mark) => mark.kind === 'path')).toHaveLength(printed.length + 4);
    const [title] = cover!.marks.filter((mark) => mark.kind === 'text');
    const [left, right] = extent(title!);
    expect((left + right) / 2).toBeCloseTo(cover!.width / 2, 6);
    expect(exportText(['classic-square'], format)).toContain('/URI (https://example.com/tangram/)');
  });

  it('keeps everything on a page inside the margins, for books of any length and long addresses', () => {
    const labels = (format: PaperFormat) =>
      getPaperLabels('tr', format, { ...app, url: `https://${'long-host-name.'.repeat(6)}example/` });
    for (const paper of PAPERS) {
      for (const [count, combine] of [1, 2, 7, 53, PUZZLE_CATALOG.length].flatMap((n) => [[n, false], [n, true]] as const)) {
        const format = { ...single, paper, book: true, combine };
        const { pages } = layoutPaperDocument(PUZZLE_CATALOG.slice(0, count), format, labels(format));
        if (!combine) expect(pages).toHaveLength(count + 2);
        pages.forEach(({ width, height, marks }, i) => {
          const [sides, ends] = [BINDING_MARGIN_MM, EDGE_MARGIN_MM];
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

  it('labels every puzzle with its name and code, with the print check only on the cover', () => {
    for (const combine of [false, true]) {
      const format = { ...single, book: true, combine };
      const labels = getPaperLabels('en', format, app);
      const { pages: [, , ...pages] } = layoutPaperDocument(PUZZLE_CATALOG, format, labels);
      pages.forEach(({ puzzles, marks }, i) => {
        const texts = marks.flatMap((mark) => (mark.kind === 'text' && mark.text !== labels.turned ? [mark.text] : []));
        expect(texts).toEqual([
          ...puzzles.flatMap((p) => [labels.puzzleName(p), p.code]),
          labels.pageNumber(i + 1, pages.length),
        ]);
        const paths = puzzles.reduce((n, p) => n + (p.difficultyRating < 5 ? 3 : 2), 0);
        expect(marks.filter((mark) => mark.kind === 'path')).toHaveLength(paths);
      });
    }
  });

  it('combines puzzles at true size without overlaps, losing none and staying near book order', () => {
    for (const paper of PAPERS) {
      for (const squareSizeMm of [40, 75, 100, 150]) {
        const format = { ...single, paper, squareSizeMm, book: true, combine: true };
        const separate = layoutPuzzlePages(PUZZLE_CATALOG, { ...format, combine: false });
        const { pages, omitted } = layoutPuzzlePages(PUZZLE_CATALOG, format);
        const order = pages.flatMap((page) => page.puzzles.map(({ puzzle: p }) => p));
        expect(omitted).toEqual(separate.omitted);
        expect(order).toHaveLength(PUZZLE_CATALOG.length - omitted.length);
        expect(new Set(order).size).toBe(order.length);
        if (squareSizeMm <= 75) expect(pages.length).toBeLessThan(separate.pages.length);
        for (const { frame: { body }, puzzles } of pages) {
          puzzles.forEach((placed, i) => {
            const { cell, contour } = placed;
            const bounds = combinedBounds(contour.outerRings);
            expectTrueSize(placed, squareSizeMm);
            // Outlines stay in their own cell, below its header; cells stay in the page and apart.
            expect(bounds.minX).toBeGreaterThan(cell.x);
            expect(bounds.maxX).toBeLessThan(cell.x + cell.width);
            expect(bounds.minY).toBeGreaterThan(cell.y);
            expect(bounds.maxY).toBeLessThan(cell.y + cell.height - 11.9);
            expect(cell.x).toBeGreaterThan(body.x - 0.001);
            expect(cell.y).toBeGreaterThan(body.y - 0.001);
            expect(cell.x + cell.width).toBeLessThan(body.x + body.width + 0.001);
            expect(cell.y + cell.height).toBeLessThan(body.y + body.height + 0.001);
            for (const { cell: other } of puzzles.slice(i + 1)) {
              const apartX = Math.max(other.x - cell.x - cell.width, cell.x - other.x - other.width);
              const apartY = Math.max(other.y - cell.y - cell.height, cell.y - other.y - other.height);
              expect(Math.max(apartX, apartY)).toBeGreaterThan(9.99);
            }
          });
        }
      }
    }
  });

  it('keeps every page and its text upright, noting which outlines are sideways', () => {
    const format = { ...single, squareSizeMm: 100, book: true };
    const labels = getPaperLabels('en', format, app);
    const { pages: [, , ...pages] } = layoutPaperDocument(PUZZLE_CATALOG, format, labels);
    const laidOut = layoutPuzzlePages(PUZZLE_CATALOG, format).pages.map((page) => page.puzzles[0]!);
    expect(laidOut.some(({ turned }) => turned)).toBe(true);
    pages.forEach(({ width, height, marks }, i) => {
      expect(height).toBeGreaterThan(width);
      const note = marks.some((mark) => mark.kind === 'text' && mark.text.includes(labels.turned));
      expect(note).toBe(laidOut[i]!.turned);
    });
    const matrices = [...exportText(PUZZLE_CATALOG.map((p) => p.id), format).matchAll(/^(.*) cm$/gm)].map(([, m]) => m);
    expect(matrices).toHaveLength(pages.length + 2);
    expect(new Set(matrices).size).toBe(1);
  });

  it('adds the seven real pieces at true size after the cover, apart from each other', () => {
    const sides = (ring: readonly Vec2[]) => ring.map((v, i) => {
      const next = ring[(i + 1) % ring.length]!;
      return Math.hypot(next.x - v.x, next.y - v.y).toFixed(4);
    }).sort().join(' ');
    const real = puzzle('classic-square').referencePolygons;
    for (const paper of PAPERS) {
      for (const squareSizeMm of [40, 75, 100, 150]) {
        const format = { ...single, paper, squareSizeMm, book: true };
        const { pages: [, page] } = layoutPaperDocument([puzzle('classic-square')], format, getPaperLabels('en', format, app));
        const pieces = page!.marks.flatMap((mark) => (mark.kind === 'path' ? mark.rings : []));
        const expected = real.map((ring) => ring.map(({ x, y }) => ({ x: (x * squareSizeMm) / 4, y: (y * squareSizeMm) / 4 })));
        expect(pieces.map(sides).sort()).toEqual(expected.map(sides).sort());
        const areas = (rings: readonly (readonly Vec2[])[]) => rings.map((ring) => Math.abs(signedArea(ring))).sort((x, y) => x - y);
        const realAreas = areas(expected);
        areas(pieces).forEach((area, i) => expect(area).toBeCloseTo(realAreas[i]!, 6));
        // Convex shapes are apart when a line along one of their sides separates them.
        const gap = (a: readonly Vec2[], b: readonly Vec2[]) => Math.max(...[a, b].flatMap((ring) => ring.flatMap((v, i) => {
          const next = ring[(i + 1) % ring.length]!;
          const length = Math.hypot(next.x - v.x, next.y - v.y);
          const along = (p: Vec2) => (p.x * (next.y - v.y) - p.y * (next.x - v.x)) / length;
          const [one, two] = [a.map(along), b.map(along)];
          return [Math.min(...one) - Math.max(...two), Math.min(...two) - Math.max(...one)];
        })));
        pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => expect(gap(a, b)).toBeGreaterThan(5)));
      }
    }
    expect(layoutPieces(170, pageFrame({ ...single, book: true }).content)).toBeNull();
    const { pages } = layoutPaperDocument([puzzle('classic-square')], single, getPaperLabels('en', single, app));
    expect(pages).toHaveLength(1);
  });

  it('fills five triangles up to the difficulty, including half levels', () => {
    const format = { ...single, book: true };
    const { pages: [, , ...pages] } = layoutPaperDocument(PUZZLE_CATALOG, format, getPaperLabels('en', format, app));
    const area = (rings: readonly (readonly Vec2[])[]) => rings.reduce((total, ring) => total + Math.abs(signedArea(ring)), 0);
    expect(new Set(PUZZLE_CATALOG.map((p) => p.difficultyRating % 1))).toEqual(new Set([0, 0.5]));
    for (const { puzzles: [p], marks } of pages) {
      const rings = (fill: string) =>
        marks.flatMap((mark) => (mark.kind === 'path' && mark.fill === fill ? mark.rings : []));
      const [filled, left] = [rings('#b8432f'), rings('#f3d9cd')];
      const one = (5.6 * 2.8) / 2;
      expect(area(filled) / one, p!.code).toBeCloseTo(p!.difficultyRating, 6);
      expect(area(left) / one, p!.code).toBeCloseTo(5 - Math.floor(p!.difficultyRating), 6);
    }
  });

  it('uses only black ink when color is off', () => {
    const colored = / (rg|RG)\n| (rg|RG) /;
    const format = { ...single, book: true };
    expect(exportText(['classic-square', 'square-courtyard'], format)).toMatch(colored);
    expect(exportText(['classic-square', 'square-courtyard'], { ...format, color: false })).not.toMatch(colored);
  });
});
