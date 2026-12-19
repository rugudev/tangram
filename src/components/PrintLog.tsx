import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  clampStlParameters, getPuzzleById, PUZZLE_CATALOG, type CompiledPuzzle, type StlParameters,
} from '../core';
import { useI18n } from '../i18n';
import { groupPrints, readPrintLog, updatePrintLog, type PrintEntry } from '../storage/printLog';
import { getBrowserLocalStorage } from '../storage/userDataStore';
import { StlExportModal } from './StlExportModal';

type View = 'planned' | 'printed' | 'unprinted';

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

function Thumb({ puzzle }: { puzzle: CompiledPuzzle }) {
  const { minX, minY, width, height } = puzzle.bounds;
  return (
    <svg width="40" height="40" viewBox={`${minX} ${minY} ${width} ${height}`} aria-hidden="true">
      <path fillRule="evenodd" d={puzzle.silhouettePath} className="puzzle-thumb-shape" />
    </svg>
  );
}

interface PrintLogProps {
  readonly puzzle: CompiledPuzzle;
  readonly parameters: StlParameters;
  readonly onClose: () => void;
}

export function PrintLog({ puzzle, parameters, onClose }: PrintLogProps) {
  const { t, puzzleText, locale } = useI18n();
  const copy = t.printLog;
  const storage = getBrowserLocalStorage();
  const [entries, setEntries] = useState(() => {
    try { return readPrintLog(storage); } catch { return null; }
  });
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<View>('planned');
  const [query, setQuery] = useState('');
  const [draft, setDraft] = useState<PrintEntry | null>(null);
  const [configuring, setConfiguring] = useState(false);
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
      setEntries(updatePrintLog(storage, id, entry && { ...entry, id, note: entry.note.trim() }));
      if (entry) setView(entry.printedOn ? 'printed' : 'planned');
      setQuery('');
      edit(null);
    } catch {
      setFailed(true);
    }
  }

  const selected = draft && getPuzzleById(draft.puzzleId)!;
  const p = draft?.parameters;
  const stl = t.stlExport;
  const list = view === 'unprinted' ? groups.unprinted.filter(item => matches(name(item))).map(item => {
    const planned = groups.planned.find(e => e.puzzleId === item.id && e.parameters.style !== 'pieces');
    return (
      <button key={item.id} className="print-row" onClick={() => planned ? edit(planned) : add(item)}>
        <Thumb puzzle={item} />
        <strong>{name(item)}</strong>
        <small>{planned ? copy.planned : copy.add}</small>
      </button>
    );
  }) : groups[view].map(entry => {
    const item = getPuzzleById(entry.puzzleId)!;
    const pieces = entry.parameters.style === 'pieces';
    const label = pieces ? stl.styles.pieces.label : name(item);
    if (!matches(label + ' ' + entry.note)) return null;
    return (
      <div className="print-item" key={entry.id}>
        <button className="print-row" onClick={() => edit(entry)}>
          {!pieces && <Thumb puzzle={item} />}
          <span>
            <strong>{label}</strong>
            <Profile parameters={entry.parameters} />
            {entry.note && <em>{entry.note}</em>}
          </span>
          {entry.printedOn && <small>{new Date(entry.printedOn + 'T12:00:00').toLocaleDateString(locale)}</small>}
          <span aria-hidden="true">›</span>
        </button>
        {!entry.printedOn && (
          <button className="mini-btn" onClick={() => save({ ...entry, printedOn: today() })}>
            {copy.finish}
          </button>
        )}
      </div>
    );
  }).filter(Boolean);

  return createPortal(
    <dialog ref={dialog} className="print-dialog" aria-label={copy.title}
      onCancel={event => {
        event.preventDefault();
        if (configuring) setConfiguring(false);
        else if (draft) edit(null);
        else onClose();
      }}>
      {configuring && draft && selected ? (
        <StlExportModal isOpen puzzle={selected} parameters={draft.parameters}
          onUpdateParameters={patch => setDraft({ ...draft, parameters: clampStlParameters({ ...draft.parameters, ...patch }) })}
          onClose={() => setConfiguring(false)} />
      ) : (
        <>
          <header className="theme-modal-header">
            <div>
              <h2>{draft ? (draft.id ? copy.details : copy.add) : copy.title}</h2>
              <p className="theme-modal-subtitle">{copy.shared}</p>
            </div>
            <button className="btn btn-secondary" onClick={() => draft ? edit(null) : onClose()}>
              {draft ? t.players.cancel : t.players.done}
            </button>
          </header>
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
                <button type="button" className="btn btn-secondary" onClick={() => setConfiguring(true)}>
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
                {(['planned', 'printed', 'unprinted'] as const).map(tab => (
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
              {view === 'unprinted' && <small>{copy.unprintedHint}</small>}
              <div className="print-list" key={view}>
                {list.length ? list : <p>{query ? t.puzzleList.emptyMessage : view === 'planned' ? copy.emptyPlanned : view === 'printed' ? copy.emptyPrinted : copy.emptyUnprinted}</p>}
              </div>
            </div>
          ))}
        </>
      )}
    </dialog>, document.body,
  );
}
