import { HEADING_FONT } from '../core/paper/headingFont';
import type { PaperPage } from '../core';

const HEADING_FACE =
  `@font-face{font-family:"Paper Heading";src:url(data:font/ttf;base64,${HEADING_FONT.file}) format("truetype")}`;

/** On-screen version of a printed page, drawn from the same marks as the PDF. */
export function PaperPageView({ page: { width, height, marks }, label }: { page: PaperPage; label: string }) {
  return (
    <svg className="paper-preview" viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label}>
      <style>{HEADING_FACE}</style>
      <rect width={width} height={height} fill="#fff" />
      {marks.map((mark, i) => mark.kind === 'text' ? (
        <text key={i} x={mark.x} y={height - mark.y} fontSize={mark.size} fill={mark.color}
          fontFamily={mark.heading ? '"Paper Heading", serif' : 'Helvetica, Arial, sans-serif'}>
          {mark.text}
        </text>
      ) : (
        <path key={i} fill={mark.fill ?? 'none'} fillRule="evenodd" stroke={mark.stroke} strokeWidth={mark.width}
          strokeLinejoin="round"
          d={mark.rings.map((ring) => ring.map((v, j) => `${j ? 'L' : 'M'}${v.x} ${height - v.y}`).join('') +
            (mark.open ? '' : 'Z')).join('')} />
      ))}
    </svg>
  );
}
