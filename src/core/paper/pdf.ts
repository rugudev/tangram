/**
 * Minimal PDF writer: vector pages with text in the built-in Helvetica font.
 * Positions are in millimetres from the bottom left corner.
 */
const PT_PER_MM = 72 / 25.4;

export interface PdfPage {
  readonly widthMm: number;
  readonly heightMm: number;
  /** Content is drawn in landscape, with its top along the left edge of the portrait sheet. */
  readonly turned: boolean;
  readonly content: string;
}

export function num(value: number): string {
  return String(Number(value.toFixed(4)));
}

/** Windows-1252 punctuation outside Latin-1. */
const PUNCTUATION: Readonly<Record<string, number>> = {
  '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
};

// Codes that Windows-1252 leaves unused, assigned in the font's /Differences below.
const BREVE = 0x81;
const DOT_ACCENT = 0x8d;
const DOTLESS_I = 0x8f;
const CEDILLA = 0xb8;
const ACCENT_WIDTH = 333;
/** Lifts accents drawn for lowercase letters above capitals, as a fraction of the font size. */
const CAPITAL_RISE = 0.19;

/**
 * Turkish letters that a PDF viewer's Helvetica may lack, built from a letter and an accent
 * that every viewer must provide: [letter, letter width, accent, raised].
 */
const COMPOSED: Readonly<Record<string, readonly [string, number, number, boolean]>> = {
  ğ: ['g', 556, BREVE, false], Ğ: ['G', 778, BREVE, true],
  ş: ['s', 500, CEDILLA, false], Ş: ['S', 667, CEDILLA, false],
  İ: ['I', 278, DOT_ACCENT, true],
};

function charCode(char: string): number | null {
  if (char === 'ı') return DOTLESS_I;
  const code = char.codePointAt(0)!;
  if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) return code;
  return PUNCTUATION[char] ?? null;
}

export function canEncodePdfText(text: string): boolean {
  return [...text.normalize('NFC')].every((char) => char in COMPOSED || charCode(char) !== null);
}

const octal = (code: number) => '\\' + code.toString(8).padStart(3, '0');

function utf16Hex(text: string): string {
  let hex = 'FEFF';
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0');
  return `<${hex}>`;
}

/** Draws one line of text. Characters outside the font are shown as "?". */
export function pdfText(raw: string, x: number, y: number, sizeMm: number): string {
  const text = raw.normalize('NFC');
  const ops: string[] = [];
  let run = '';
  const flush = () => {
    if (run) ops.push(`(${run}) Tj`);
    run = '';
  };
  for (const char of text) {
    const composed = COMPOSED[char];
    if (!composed) {
      const code = charCode(char) ?? 0x3f;
      run += code > 0x7e || '()\\'.includes(char) ? octal(code) : String.fromCharCode(code);
      continue;
    }
    const [letter, width, accent, raised] = composed;
    const inset = (width - ACCENT_WIDTH) / 2;
    run += letter;
    flush();
    if (raised) ops.push(`${num(CAPITAL_RISE * sizeMm)} Ts`);
    // TJ offsets move left by thousandths of the font size: back over the letter, then past it again.
    ops.push(`[${width - inset} (${octal(accent)}) ${-inset}] TJ`);
    if (raised) ops.push('0 Ts');
  }
  flush();
  // ActualText keeps composed letters searchable and copyable.
  return [
    `/Span <</ActualText ${utf16Hex(text)}>> BDC`,
    `BT /F1 ${num(sizeMm)} Tf ${num(x)} ${num(y)} Td`, ...ops, 'ET EMC',
  ].join('\n');
}

export function encodePdf(pages: readonly PdfPage[], title: string, language: string): Uint8Array<ArrayBuffer> {
  const pageId = (index: number) => 5 + index * 2;
  const objects = [
    // PrintScaling /None asks the print dialog to start at actual size instead of "Fit to page".
    `<</Type /Catalog /Pages 2 0 R /Lang (${language}) /ViewerPreferences <</PrintScaling /None /DisplayDocTitle true>>>>`,
    `<</Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${pageId(i)} 0 R`).join(' ')}]>>`,
    `<</Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding <</Type /Encoding /BaseEncoding /WinAnsiEncoding` +
      ` /Differences [${BREVE} /breve ${DOT_ACCENT} /dotaccent ${DOTLESS_I} /dotlessi]>>>>`,
    `<</Title ${utf16Hex(title)}>>`,
  ];
  pages.forEach((page, i) => {
    const k = PT_PER_MM.toFixed(8);
    const width = (page.widthMm * PT_PER_MM).toFixed(4);
    const height = (page.heightMm * PT_PER_MM).toFixed(4);
    const matrix = page.turned ? `0 ${k} -${k} 0 ${width} 0` : `${k} 0 0 ${k} 0 0`;
    const stream = `${matrix} cm\n${page.content}`;
    objects.push(
      `<</Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}]` +
        ` /Resources <</Font <</F1 3 0 R>>>> /Contents ${pageId(i) + 1} 0 R>>`,
      `<</Length ${stream.length}>>\nstream\n${stream}\nendstream`,
    );
  });

  // Everything written is ASCII, so string offsets equal the byte offsets the xref table needs.
  let offset = 0;
  const parts: string[] = [];
  const write = (part: string) => { parts.push(part); offset += part.length; };
  write('%PDF-1.7\n');
  const offsets = objects.map((body, i) => {
    const start = offset;
    write(`${i + 1} 0 obj\n${body}\nendobj\n`);
    return start;
  });
  const xref = offset;
  write(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`);
  for (const start of offsets) write(`${String(start).padStart(10, '0')} 00000 n \n`);
  write(`trailer\n<</Size ${objects.length + 1} /Root 1 0 R /Info 4 0 R>>\nstartxref\n${xref}\n%%EOF\n`);
  return new TextEncoder().encode(parts.join(''));
}
