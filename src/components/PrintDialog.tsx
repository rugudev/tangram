import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  clampStlParameters, getPuzzleById, PUZZLE_CATALOG, type CompiledPuzzle, type StlParameters,
} from '../core';
import { useI18n } from '../i18n';
import { groupPrints, PRINT_STATUSES, recordDownload, updatePrintLog, type PrintEntry } from '../storage/printLog';
import { getBrowserLocalStorage } from '../storage/userDataStore';
import { PaperPrintPanel, type BookDraft } from './PaperPrintPanel';
import { PuzzleThumb } from './PuzzleThumb';
import { StlExportPanel } from './StlExportPanel';

const TABS = ['print', 'paper', 'log'] as const;

type View = keyof ReturnType<typeof groupPrints>;

function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function Profile({ parameters: p }: { parameters: StlParameters }) {
  const { t: { stlExport: stl } } = useI18n();
  const parts = [stl.styles[p.style].label, p.baseSquareSizeMm + ' mm'];
  if (p.style !== 'pieces') parts.push(stl[p.outerShape]);
  if (p.style === 'tray') parts.push(stl.patterns[p.basePattern]);
  return <span>{parts.join(' · ')}</span>;
}

interface PrintDialogProps {
  /** Where this player's print log is stored. */
  readonly logKey: string;
  readonly entries: readonly PrintEntry[] | null;
  readonly setEntries: (entries: PrintEntry[]) => void;
  readonly puzzle: CompiledPuzzle;
  readonly parameters: StlParameters;
  readonly onUpdateParameters: (patch: Partial<StlParameters>) => void;
  readonly onClose: () => void;
}

export function PrintDialog({ logKey, entries, setEntries, puzzle, parameters, onUpdateParameters, onClose }: PrintDialogProps) {
  const { t, puzzleText, locale } = useI18n();
  const copy = t.printLog;
  const storage = getBrowserLocalStorage();
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>(() => entries?.[0]?.download ? 'downloaded' : 'planned');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<PrintEntry | null>(null);
  const [tab, setTab] = useState<typeof TABS[number]>('print');
  const [book, setBook] = useState<BookDraft>({ active: false, combine: true, puzzleIds: null });
  const [downloadFailed, setDownloadFailed] = useState(false);
  const [removing, setRemoving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const groups = groupPrints(entries ?? []);
  const name = (p: CompiledPuzzle) => p.code + ' · ' + puzzleText(p).name;
  const matches = (text: string) => text.toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale));

  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);

  function edit(entry: PrintEntry | null) {
    setDraft(entry);
    setRemoving(false);
    setFailed(false);
  }

  function add(p: CompiledPuzzle) {
    edit({
      id: '', puzzleId: p.id, note: '', printedOn: null,
      parameters: parameters.style === 'pieces' && view === 'unprinted'
        ? { ...parameters, style: 'tray' } : parameters,
    });
  }

  function save(entry: PrintEntry | null) {
    try {
      const id = entry?.id || draft?.id || Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      setEntries(updatePrintLog(storage, logKey, id, entry && { ...entry, id, note: entry.note.trim() }));
      if (entry) setView(entry.printedOn ? 'printed' : 'planned');
      setQuery('');
      setTab('log');
      edit(null);
    } catch {
      setFailed(true);
    }
  }

  const selected = draft && getPuzzleById(draft.puzzleId)!;
  const target = selected ?? puzzle;
  const settings = draft?.parameters ?? parameters;
  const p = draft?.parameters;
  const stl = t.stlExport;
  const emptyMessage = {
    planned: copy.emptyPlanned,
    downloaded: copy.emptyDownloaded,
    printed: copy.emptyPrinted,
    unprinted: copy.emptyUnprinted,
  }[view];
  const list = view === 'unprinted' ? groups.unprinted.filter(item => matches(name(item))).map(item => {
    const planned = groups.planned.find(e => e.puzzleId === item.id && e.parameters.style !== 'pieces');
    return (
      <button key={item.id} className="print-row" onClick={() => planned ? edit(planned) : add(item)}>
        <PuzzleThumb puzzle={item} />
        <strong>{name(item)}</strong>
        <small>{planned ? copy.planned : copy.add}</small>
      </button>
    );
  }) : groups[view].map(entry => {
    const item = getPuzzleById(entry.puzzleId)!;
    const pieces = entry.parameters.style === 'pieces';
    const label = pieces ? stl.styles.pieces.label : name(item);
    const file = entry.download;
    if (!matches([label, entry.note, file?.filename].join(' '))) return null;
    return (
      <div className="print-item" key={entry.id}>
        <button className="print-row" onClick={() => edit(file
          ? { id: '', puzzleId: entry.puzzleId, parameters: entry.parameters, note: '', printedOn: null }
          : entry)}>
          {!pieces && <PuzzleThumb puzzle={item} />}
          <span>
            <strong>{label}</strong>
            <Profile parameters={entry.parameters} />
            {file && <em>{file.filename}</em>}
            {file && <small>{new Date(file.at).toLocaleString(locale)}</small>}
            {entry.note && <em>{entry.note}</em>}
          </span>
          {entry.printedOn && <small>{new Date(entry.printedOn + 'T12:00:00').toLocaleDateString(locale)}</small>}
          <span aria-hidden="true">›</span>
        </button>
        {!file && !entry.printedOn && (
          <button className="mini-btn" onClick={() => save({ ...entry, printedOn: today() })}>
            {copy.finish}
          </button>
        )}
      </div>
    );
  }).filter(Boolean);

  function back() {
    if (draft && tab !== 'log') setTab('log');
    else if (draft) edit(null);
    else onClose();
  }

  return createPortal(
    <dialog ref={dialog} className="print-dialog stl-modal" aria-label={copy.dialogTitle}
      onCancel={event => { event.preventDefault(); back(); }}
      onClick={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) back();
      }}>
      <header className="print-header">
        <div role="tablist" aria-label={copy.dialogTitle}>
          {TABS.map(key => (
            <button key={key} id={`print-tab-${key}`} role="tab" aria-selected={key === tab}
              aria-controls="print-panel" tabIndex={key === tab ? 0 : -1}
              onClick={() => setTab(key)}
              onKeyDown={event => {
                if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                event.preventDefault();
                const step = event.key === 'ArrowRight' ? 1 : TABS.length - 1;
                const next = TABS[(TABS.indexOf(key) + step) % TABS.length]!;
                setTab(next);
                document.getElementById(`print-tab-${next}`)?.focus();
              }}>
              {{ print: t.app.printButtonLabel, paper: t.paperPrint.tab, log: copy.title }[key]}
            </button>
          ))}
        </div>
        <button className="btn btn-secondary" onClick={back}>
          {!draft ? stl.done : tab !== 'log' ? copy.review : t.players.cancel}
        </button>
      </header>
      <div id="print-panel" role="tabpanel" aria-labelledby={`print-tab-${tab}`}>
        {tab === 'paper' ? (
          <>
            <div className="print-context">
              <strong>{t.paperPrint.title}</strong>
              <span>{t.paperPrint.subtitle}</span>
            </div>
            <PaperPrintPanel puzzle={puzzle} squareSizeMm={parameters.baseSquareSizeMm}
              onChangeSquareSize={baseSquareSizeMm => onUpdateParameters({ baseSquareSizeMm })}
              book={book} onChangeBook={setBook} />
          </>
        ) : tab === 'print' ? (
          <>
            <div className="print-context">
              <strong>{settings.style === 'pieces' ? stl.styles.pieces.label : name(target)}</strong>
              <span>{draft ? (draft.id ? copy.details : copy.add) : stl.modalSubtitle}</span>
            </div>
            <StlExportPanel puzzle={target} parameters={settings}
              onUpdateParameters={patch => {
                if (draft) setDraft({ ...draft, parameters: clampStlParameters({ ...settings, ...patch }) });
                else onUpdateParameters(patch);
              }}
              onDownload={filename => {
                try {
                  setEntries(recordDownload(storage, logKey, target.id, settings, filename));
                  setView('downloaded');
                  setQuery('');
                  setDownloadFailed(false);
                } catch {
                  setDownloadFailed(true);
                }
              }} />
            {downloadFailed && <p className="photo-error-banner" role="alert">{copy.downloadError}</p>}
          </>
        ) : (
          <div className="print-log-pane">
            <div className="print-context">
              <strong>{draft ? (draft.id ? copy.details : copy.add) : copy.title}</strong>
              <span>{copy.shared}</span>
            </div>
            {(!entries || failed) && <p role="alert" className="photo-error-banner">{t.players.storageError}</p>}
            {entries && (draft && p && selected ? (
              <form className="print-editor" onSubmit={event => { event.preventDefault(); save(draft); }}>
                {p.style !== 'pieces' && (
                  <select aria-label={t.app.choosePuzzleAria} value={draft.puzzleId}
                    onChange={e => setDraft({ ...draft, puzzleId: e.target.value })}>
                    {PUZZLE_CATALOG.map(item => <option key={item.id} value={item.id}>{name(item)}</option>)}
                  </select>
                )}
                <div className="print-profile">
                  <strong><Profile parameters={p} /></strong>
                  <small>
                    {p.style === 'pieces' ? stl.pieceThicknessLabel : stl.pocketDepthLabel} {p.pocketDepthMm} mm
                    {p.style === 'tray' && ` · ${stl.baseThicknessLabel} ${p.baseThicknessMm} mm`}
                    {p.style !== 'pieces' && ` · ${stl.wallWidthLabel} ${p.outerShape === 'contour' ? p.contourWidthMm : p.wallWidthMm} mm · ${stl.clearanceLabel} ${p.clearanceMm} mm`}
                  </small>
                  <button type="button" className="btn btn-secondary" onClick={() => setTab('print')}>
                    {copy.configure}
                  </button>
                </div>
                <label>{copy.note}
                  <input value={draft.note} maxLength={100} placeholder={copy.example}
                    onChange={e => setDraft({ ...draft, note: e.target.value })} />
                </label>
                <div className="print-options">
                  {(['planned', 'printed'] as const).map(status => (
                    <button type="button" key={status} aria-pressed={(draft.printedOn !== null) === (status === 'printed')}
                      onClick={() => setDraft({ ...draft, printedOn: status === 'printed' ? draft.printedOn || today() : null })}>
                      {copy[status]}
                    </button>
                  ))}
                </div>
                {draft.printedOn !== null && <label>{copy.date}
                  <input type="date" required max={today()} value={draft.printedOn}
                    onChange={e => setDraft({ ...draft, printedOn: e.target.value })} />
                </label>}
                <button className="btn btn-primary">{draft.id ? t.players.save : draft.printedOn ? copy.log : copy.queue}</button>
                {draft.id && <div className="print-tools">
                  <button type="button" className="mini-btn" onClick={() => edit({ ...draft, id: '', printedOn: null })}>
                    {copy.variation}
                  </button>
                  <button type="button" className="mini-btn danger" onClick={() => removing ? save(null) : setRemoving(true)}>
                    {removing ? copy.confirm : copy.remove}
                  </button>
                </div>}
              </form>
            ) : (
              <div className="print-overview">
                <div className="print-options">
                  {PRINT_STATUSES.map(tab => (
                    <button key={tab} aria-pressed={view === tab} onClick={() => { setView(tab); setQuery(''); }}>
                      {copy[tab]} <b>{groups[tab].length}</b>
                    </button>
                  ))}
                </div>
                <div className="print-tools">
                  <input type="search" className="library-search" placeholder={t.puzzleList.searchPlaceholder}
                    aria-label={t.puzzleList.searchAria} value={query} onChange={e => setQuery(e.target.value)} />
                  <button className="btn btn-primary" onClick={() => add(puzzle)}>+ {copy.add}</button>
                </div>
                {view === 'downloaded' && <small>{copy.downloadHint}</small>}
                {view === 'unprinted' && <small>{copy.unprintedHint}</small>}
                <div className="print-list" key={view}>
                  {list.length ? list : <p>{query ? t.puzzleList.emptyMessage : emptyMessage}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </dialog>, document.body,
  );
}
