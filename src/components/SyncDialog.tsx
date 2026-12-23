import { useEffect, useRef, useState } from 'react';
import { encode } from 'uqr';
import { useI18n, type I18nContextValue } from '../i18n';
import { pairingLink, parsePairing, type Pairing } from '../sync/crypto';
import type { PendingMerge, SyncState } from '../sync/engine';
import { decodeBackup, encodeBackup } from '../sync/local';
import type { Sync } from '../sync/useSync';
import { QrScanner } from './QrScanner';

type Labels = I18nContextValue['t']['sync'];

export function syncStatusText(state: SyncState | null, labels: Labels, format: I18nContextValue['format']): string {
  if (!state?.config.secret) return labels.off;
  if (state.error) return labels.problem;
  if (!state.running) return labels.waiting;
  const { connected, total } = state.status;
  if (connected) return format(labels.connected, { count: connected, total });
  return navigator.onLine ? labels.connecting : labels.offline;
}

function QrCode({ text }: { text: string }) {
  const { size, data } = encode(text, { ecc: 'M', border: 3 });
  const path = data.flatMap((row, y) => row.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : '')).join('');
  return (
    <svg className="sync-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR" shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
}

function ago(at: number, locale: string): string {
  const minutes = Math.round((at - Date.now()) / 60_000);
  const relative = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  if (minutes > -60) return relative.format(Math.min(0, minutes), 'minute');
  if (minutes > -1440) return relative.format(Math.round(minutes / 60), 'hour');
  return relative.format(Math.round(minutes / 1440), 'day');
}

async function saveBackup(text: string) {
  const name = `tangram-backup-${new Date().toLocaleDateString('sv')}.json`;
  const file = new File([text], name, { type: 'application/json' });
  // Phones get the share sheet (AirDrop, Drive, messages); computers get a download.
  if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if ((error as Error).name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Step =
  | { name: 'home' }
  | { name: 'scan' }
  | { name: 'searching' }
  | { name: 'missing'; pairing: Pairing }
  | { name: 'confirm'; pending: PendingMerge };

export function SyncDialog({ sync: { engine, state }, onClose }: { sync: Sync; onClose: () => void }) {
  const { t, format, locale } = useI18n();
  const labels = t.sync;
  const dialog = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const alive = useRef(true);
  const [step, setStep] = useState<Step>({ name: 'home' });
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    alive.current = true;
    const modal = dialog.current!;
    modal.showModal();
    return () => { alive.current = false; modal.close(); };
  }, []);

  async function attempt(work: () => Promise<void> | void) {
    setBusy(true);
    setError('');
    try {
      await work();
    } catch {
      if (!alive.current) return;
      setStep({ name: 'home' });
      setError(labels.failed);
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  const look = (pairing: Pairing) => attempt(async () => {
    setStep({ name: 'searching' });
    const pending = await engine!.inspect(pairing);
    if (alive.current) setStep(pending ? { name: 'confirm', pending } : { name: 'missing', pairing });
  });

  // A scanned QR code opens the app with the pairing details after the #.
  useEffect(() => {
    const openLink = () => {
      const pairing = parsePairing(window.location.hash);
      if (!pairing || !engine) return;
      // Keep the secret out of the address bar and history.
      history.replaceState(null, '', window.location.pathname + window.location.search);
      void look(pairing);
    };
    openLink();
    window.addEventListener('hashchange', openLink);
    return () => window.removeEventListener('hashchange', openLink);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);

  function readCode(text: string): boolean {
    const pairing = parsePairing(text);
    if (pairing) void look(pairing);
    return pairing !== null;
  }

  const config = state?.config;
  const paired = Boolean(config?.secret);
  const code = config?.secret
    ? pairingLink({ secret: config.secret, relays: config.relays }, window.location.href) : '';
  const peers = Object.entries(config?.peers ?? {})
    .filter(([, peer]) => !peer.left)
    .sort(([a, x], [b, y]) => Number(state!.online.has(b)) - Number(state!.online.has(a)) || y.seen - x.seen);

  function home() {
    return (
      <>
        {paired ? (
          <>
            <p role="status">{syncStatusText(state, labels, format)}</p>
            <h3>{labels.devices}</h3>
            <ul className="sync-devices">
              <li>
                <span className="sync-dot" data-on={Boolean(state?.status.connected)} aria-hidden="true" />
                <input aria-label={labels.rename} maxLength={32} defaultValue={config!.name} key={config!.name}
                  onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                  onBlur={event => {
                    const name = event.target.value.trim();
                    if (!name) event.target.value = config!.name;
                    else if (name !== config!.name) engine!.rename(name);
                  }} />
                <small>{labels.thisDevice}</small>
              </li>
              {peers.map(([id, peer]) => (
                <li key={id}>
                  <span className="sync-dot" data-on={state!.online.has(id)} aria-hidden="true" />
                  <strong>{peer.name}</strong>
                  <small>{state!.online.has(id) ? labels.openNow
                    : format(labels.lastSeen, { time: ago(peer.seen, locale) })}</small>
                </li>
              ))}
            </ul>
            {!peers.length && !showCode && <p>{labels.alone}</p>}
            {showCode && (
              <div className="sync-code">
                <QrCode text={code} />
                <p>{labels.codeHint}</p>
                <p><strong>{labels.codeWarning}</strong></p>
                <button type="button" className="btn" onClick={() => {
                  navigator.clipboard.writeText(code).then(() => setCopied(true), () => setError(labels.copyFailed));
                }}>{copied ? labels.copied : labels.copyLink}</button>
              </div>
            )}
            <button type="button" className={showCode ? 'btn' : 'btn btn-primary'}
              onClick={() => { setShowCode(!showCode); setCopied(false); }}>
              {showCode ? labels.hideCode : labels.addDevice}
            </button>
          </>
        ) : (
          <>
            <p>{labels.intro}</p>
            <div className="sync-actions">
              <button type="button" className="btn btn-primary" disabled={busy}
                onClick={() => void attempt(async () => { await engine!.create(); setShowCode(true); })}>
                {labels.create}
              </button>
              <button type="button" className="btn btn-primary" disabled={busy}
                onClick={() => { setError(''); setStep({ name: 'scan' }); }}>{labels.scan}</button>
            </div>
            <form onSubmit={event => {
              event.preventDefault();
              if (!readCode(link)) setError(labels.badLink);
            }}>
              <label htmlFor="sync-link">{labels.pasteLabel}</label>
              <div className="player-form-row">
                <input id="sync-link" autoComplete="off" value={link}
                  onChange={event => { setLink(event.target.value); setError(''); }} />
                <button className="btn" disabled={busy || !link.trim()}>{labels.connect}</button>
              </div>
            </form>
          </>
        )}
        <h3>{labels.backup}</h3>
        <p>{labels.backupHint}</p>
        <div className="sync-actions">
          <button type="button" className="btn" disabled={busy}
            onClick={() => void attempt(() => saveBackup(encodeBackup(engine!.backup())))}>{labels.exportFile}</button>
          <button type="button" className="btn" disabled={busy}
            onClick={() => picker.current!.click()}>{labels.importFile}</button>
          <input ref={picker} type="file" accept=".json,application/json" hidden onChange={event => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (!file) return;
            void attempt(async () => {
              const text = await file.text();
              let doc;
              try { doc = decodeBackup(text); } catch { setError(labels.badFile); return; }
              setStep({ name: 'confirm', pending: engine!.inspectBackup(doc) });
            });
          }} />
        </div>
        {paired && (
          <button type="button" className="sync-leave" disabled={busy}
            onBlur={() => setLeaving(false)}
            onClick={() => {
              if (!leaving) { setLeaving(true); return; }
              setLeaving(false);
              setShowCode(false);
              void attempt(() => engine!.leave());
            }}>{leaving ? labels.leaveConfirm : labels.leave}</button>
        )}
      </>
    );
  }

  function confirm({ summary, devices, names }: PendingMerge, pending: PendingMerge) {
    const rows = (['solves', 'boards', 'prints', 'themes', 'players'] as const).filter(key => summary[key]);
    return (
      <>
        <h3>{labels.confirmTitle}</h3>
        {devices.length > 0 && <p>{format(labels.source, { devices: devices.join(', ') })}</p>}
        {rows.length ? (
          <>
            <p>{labels.adds}</p>
            <ul>{rows.map(key => <li key={key}>{format(labels[key], { count: summary[key] })}</li>)}</ul>
          </>
        ) : <p>{labels.nothing}</p>}
        {summary.removed > 0 && <p>{format(labels.removed, { count: summary.removed })}</p>}
        {names && <p><strong>{format(labels.names, {
          mine: names[0] || t.players.first, theirs: names[1] || t.players.first,
        })}</strong></p>}
        <p>{labels.keeps}</p>
        <div className="sync-actions">
          <button type="button" className="btn btn-primary" disabled={busy}
            onClick={() => void attempt(async () => {
              await engine!.accept(pending);
              if (alive.current) setStep({ name: 'home' });
            })}>{labels.confirm}</button>
          <button type="button" className="btn" disabled={busy}
            onClick={() => setStep({ name: 'home' })}>{t.players.cancel}</button>
        </div>
      </>
    );
  }

  return (
    <dialog className="player-dialog sync-dialog" ref={dialog} aria-labelledby="sync-title" onCancel={onClose}>
      <div className="player-heading">
        <h2 id="sync-title">{labels.title}</h2>
        <button type="button" className="btn" onClick={onClose}>{t.players.done}</button>
      </div>
      {!engine ? <p>{labels.unsupported}</p>
        : step.name === 'home' ? home()
        : step.name === 'confirm' ? confirm(step.pending, step.pending)
        : step.name === 'searching' ? <p role="status">{labels.searching}</p>
        : step.name === 'missing' ? (
          <>
            <p role="alert">{labels.notFound}</p>
            <div className="sync-actions">
              <button type="button" className="btn btn-primary" onClick={() => void look(step.pairing)}>{labels.retry}</button>
              <button type="button" className="btn" onClick={() => setStep({ name: 'home' })}>{t.players.cancel}</button>
            </div>
          </>
        ) : (
          <>
            <QrScanner onCode={readCode} />
            <button type="button" className="btn" onClick={() => setStep({ name: 'home' })}>{t.players.cancel}</button>
          </>
        )}
      {error && <p role="alert">{error}</p>}
    </dialog>
  );
}
