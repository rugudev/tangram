import { useMemo, useState } from 'react';
import {
  DIFFICULTIES,
  filterPuzzles,
  formatDifficultyRating,
  generatePaperPdf,
  largestSquareSizeMm,
  layoutPaperDocument,
  layoutPuzzlePage,
  PAPER_SIZES_MM,
  PUZZLE_CATALOG,
  SQUARE_SIZE_RANGE_MM,
  type CompiledPuzzle,
  type Difficulty,
  type PaperFormat,
  type PaperSize,
} from '../core';
import { appInfo } from '../appInfo';
import { getPaperLabels, useI18n } from '../i18n';
import { loadPaperColor, loadPaperSize, savePaperColor, savePaperSize } from '../storage/paperSize';
import { getBrowserLocalStorage } from '../storage/userDataStore';
import { downloadFile } from './downloadFile';
import { PaperPageView } from './PaperPageView';
import { PuzzleThumb } from './PuzzleThumb';

const ALL_IDS: ReadonlySet<string> = new Set(PUZZLE_CATALOG.map((p) => p.id));
const PAPERS = Object.keys(PAPER_SIZES_MM) as PaperSize[];

/** Held by the dialog so a hand-picked selection survives switching tabs. */
export interface BookDraft {
  readonly active: boolean;
  /** Puts several puzzles on a page when they fit. */
  readonly combine: boolean;
  /** Null means the whole catalog. */
  readonly puzzleIds: ReadonlySet<string> | null;
}

interface PaperPrintPanelProps {
  readonly puzzle: CompiledPuzzle;
  readonly squareSizeMm: number;
  readonly onChangeSquareSize: (mm: number) => void;
  readonly book: BookDraft;
  readonly onChangeBook: (book: BookDraft) => void;
}

export function PaperPrintPanel({
  puzzle, squareSizeMm, onChangeSquareSize, book: draft, onChangeBook,
}: PaperPrintPanelProps) {
  const { t, format, locale, puzzleText } = useI18n();
  const copy = t.paperPrint;
  const storage = getBrowserLocalStorage();
  const [paper, setPaper] = useState(() => loadPaperSize(storage, navigator.language));
  const [color, setColor] = useState(() => loadPaperColor(storage));
  const { active: book, combine, puzzleIds } = draft;
  const selected = puzzleIds ?? ALL_IDS;
  const setBook = (active: boolean) => onChangeBook({ ...draft, active });
  const setSelected = (ids: ReadonlySet<string>) =>
    onChangeBook({ ...draft, puzzleIds: ids.size === ALL_IDS.size ? null : ids });
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all');
  const [query, setQuery] = useState('');
  // Kept as typed, so a half-entered size isn't replaced while the user is still typing.
  const [sizeText, setSizeText] = useState<string | null>(null);

  const typedSize = sizeText === null ? squareSizeMm : Number(sizeText);
  const sizeValid = typedSize >= SQUARE_SIZE_RANGE_MM.min && typedSize <= SQUARE_SIZE_RANGE_MM.max;
  const pageFormat = useMemo<PaperFormat>(() => ({ paper, squareSizeMm, book, combine, color }),
    [paper, squareSizeMm, book, combine, color]);
  const name = (p: CompiledPuzzle) => `${p.code} · ${puzzleText(p).name}`;

  const unfit = useMemo(
    () => new Set(PUZZLE_CATALOG.filter((p) => !layoutPuzzlePage(p, pageFormat)).map((p) => p.id)),
    [pageFormat],
  );
  const shown = useMemo(() => filterPuzzles(PUZZLE_CATALOG, {
    difficulty, completion: 'all', query, sortBy: 'difficulty', locale,
    getLocalizedSearchText: (p) => puzzleText(p).name,
  }, {}), [difficulty, query, locale, puzzleText]);

  const chosen = useMemo(
    () => (book ? PUZZLE_CATALOG.filter((p) => selected.has(p.id)) : [puzzle]),
    [book, selected, puzzle],
  );
  const labels = useMemo(
    () => getPaperLabels(locale, pageFormat, appInfo(window.location.href)),
    [locale, pageFormat],
  );
  const { pages, omitted } = useMemo(
    () => layoutPaperDocument(chosen, pageFormat, labels),
    [chosen, pageFormat, labels],
  );
  const cover = book ? pages[0] : undefined;
  const page = pages[book ? 1 : 0];
  const paperName = copy.papers[paper];

  const toggle = (puzzles: readonly CompiledPuzzle[], on: boolean) => {
    const next = new Set(selected);
    for (const p of puzzles) {
      if (on) next.add(p.id);
      else next.delete(p.id);
    }
    setSelected(next);
  };

  const handleDownload = (event: React.MouseEvent<HTMLButtonElement>) => {
    const { bytes, filename } = generatePaperPdf(chosen, pageFormat, labels);
    downloadFile(event.currentTarget, bytes, 'application/pdf', filename);
  };

  return (
    <div className="stl-modal-body paper-body">
      <div className="stl-controls-column">
        <div className="print-options" role="group" aria-label={copy.scopeAria}>
          <button type="button" aria-pressed={!book} onClick={() => setBook(false)}>{copy.single}</button>
          <button type="button" aria-pressed={book} onClick={() => setBook(true)}>{copy.book}</button>
        </div>
        {book && (
          <div className="print-options" role="group" aria-label={copy.bookLayoutAria}>
            {([false, true] as const).map((value) => (
              <button key={String(value)} type="button" aria-pressed={combine === value}
                onClick={() => onChangeBook({ ...draft, combine: value })}>
                {value ? copy.severalPerPage : copy.onePerPage}
              </button>
            ))}
          </div>
        )}

        <div className="paper-settings">
          <label className="stl-label">{t.stlExport.squareSizeLabel} (mm)
            <input type="number" inputMode="decimal" step={0.5} {...SQUARE_SIZE_RANGE_MM}
              value={sizeText ?? squareSizeMm} aria-invalid={!sizeValid} aria-describedby="paper-size-help"
              onChange={(e) => {
                const mm = e.target.valueAsNumber;
                setSizeText(e.target.value);
                if (mm >= SQUARE_SIZE_RANGE_MM.min && mm <= SQUARE_SIZE_RANGE_MM.max) onChangeSquareSize(mm);
              }}
              onBlur={() => setSizeText(null)} />
          </label>
        </div>
        <span id="paper-size-help" className="stl-help-text">
          {sizeValid ? copy.squareSizeHelp : format(copy.sizeRange, SQUARE_SIZE_RANGE_MM)}
        </span>

        <details className="paper-more">
          <summary>
            {copy.moreOptions}
            <span>{[paperName, color ? copy.color : copy.blackOnly,
              ...(book && puzzleIds ? [format(copy.selected, { count: selected.size })] : [])].join(' · ')}</span>
          </summary>
          <div className="print-options" role="group" aria-label={copy.inkAria}>
            {([true, false] as const).map((value) => (
              <button key={String(value)} type="button" aria-pressed={color === value} onClick={() => {
                setColor(value);
                savePaperColor(storage, value);
              }}>
                {value ? copy.color : copy.blackOnly}
              </button>
            ))}
          </div>
          <div className="paper-settings">
            <label className="stl-label">{copy.paperSize}
              <select value={paper} onChange={(e) => {
                const next = e.target.value as PaperSize;
                setPaper(next);
                savePaperSize(storage, next);
              }}>
                {PAPERS.map((size) => <option key={size} value={size}>{copy.papers[size]}</option>)}
              </select>
            </label>
          </div>
          {book && (
            <>
              <strong className="stl-label">{copy.choosePuzzles}</strong>
              <div className="print-options" role="group" aria-label={t.puzzleList.filterDifficultyAria}>
                {(['all', ...DIFFICULTIES] as const).map((tier) => (
                  <button key={tier} type="button" aria-pressed={difficulty === tier}
                    onClick={() => setDifficulty(tier)}>
                    {tier === 'all' ? t.puzzleList.filterAll : t.difficulties[tier].label}
                  </button>
                ))}
              </div>
              <input type="search" className="library-search" placeholder={t.puzzleList.searchPlaceholder}
                aria-label={t.puzzleList.searchAria} value={query} onChange={(e) => setQuery(e.target.value)} />
              <div className="print-tools">
                <strong role="status">{format(copy.selected, { count: selected.size })}</strong>
                <span>
                  <button type="button" className="mini-btn" disabled={shown.every((p) => selected.has(p.id))}
                    onClick={() => toggle(shown, true)}>
                    {format(copy.selectShown, { count: shown.length })}
                  </button>{' '}
                  <button type="button" className="mini-btn" disabled={selected.size === 0}
                    onClick={() => setSelected(new Set())}>
                    {t.puzzleList.clear}
                  </button>
                </span>
              </div>
              <div className="paper-picker">
                {shown.length === 0 && <p>{t.puzzleList.emptyMessage}</p>}
                {shown.map((p) => (
                  <label key={p.id} className="print-row">
                    <input type="checkbox" checked={selected.has(p.id)}
                      onChange={(e) => toggle([p], e.target.checked)} />
                    <PuzzleThumb puzzle={p} />
                    <span>
                      <strong>{name(p)}</strong>
                      <span>★ {formatDifficultyRating(p.difficultyRating)}{unfit.has(p.id) && ` · ${copy.tooLarge}`}</span>
                    </span>
                  </label>
                ))}
              </div>
            </>
          )}
        </details>
      </div>

      <div className="stl-preview-column">
        {omitted.length > 0 && (
          <p className="stl-warning" role="status">
            {book
              ? format(copy.bookTooLarge, {
                  count: omitted.length, paper: paperName, size: squareSizeMm,
                  codes: omitted.map((p) => p.code.replace('-', '\u2011')).join(', '),
                })
              : format(copy.puzzleTooLarge, {
                  name: puzzleText(puzzle).name, paper: paperName, size: squareSizeMm,
                  max: largestSquareSizeMm(puzzle, pageFormat),
                })}
          </p>
        )}
        {page ? (
          <div className="paper-previews">
            {cover && <PaperPageView page={cover} label={copy.coverPreviewAria} />}
            <PaperPageView page={page} label={format(copy.previewAria, { name: page.puzzles.map(name).join(', ') })} />
          </div>
        ) : omitted.length === 0 && <p className="paper-empty">{copy.emptyBook}</p>}
        {page?.turned && <span className="stl-help-text">{copy.turned}</span>}
        <p className="paper-note"><strong>{copy.scaleHeading}</strong> {book ? copy.bookScaleNote : copy.scaleNote}</p>
        {book && <span className="stl-help-text">{copy.bindingNote}</span>}
        <button type="button" className="btn btn-primary stl-download-btn" disabled={!page || !sizeValid}
          onClick={handleDownload}>
          {format(copy.download, { count: pages.length })}
        </button>
      </div>
    </div>
  );
}
