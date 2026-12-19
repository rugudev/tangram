import { useEffect, useState } from 'react';
import { getPuzzleById, type ScanResult } from '../core';
import { summarizeScans, type PhotoMatch } from '../core/vision/batch';
import { useI18n } from '../i18n';
import { readScanFile } from './photoSource';
import { ScanMatches, type ScanProgress } from './ScanReview';

interface BatchScanProps extends ScanProgress {
  readonly files: readonly File[];
  readonly onRetry: () => void;
}

export function BatchScanReview({ files, completions, dispatch, onRetry }: BatchScanProps) {
  const { t, format, puzzleText } = useI18n();
  const [before] = useState(completions);
  const [rows, setRows] = useState<PhotoMatch[]>([]);
  const [stopped, setStopped] = useState(false);
  const running = !stopped && rows.length < files.length;
  const groups = summarizeScans(rows, before);

  useEffect(() => {
    if (stopped) return;
    let cancelled = false;
    let worker: Worker | undefined;
    const saved = new Set<string>();

    // Decode only the next file, reuse the worker, and keep only small previews.
    async function processFiles() {
      for (const [index, file] of files.entries()) {
        if (cancelled) return;
        let preview = '';
        try {
          const { rgba, previewDataUrl } = await readScanFile(file);
          if (cancelled) return;
          preview = previewDataUrl;
          const result = await new Promise<ScanResult>((resolve, reject) => {
            worker ??= new Worker(new URL('../core/vision/scan.worker.ts', import.meta.url), { type: 'module' });
            worker.onmessage = (event: MessageEvent<ScanResult>) => resolve(event.data);
            worker.onerror = worker.onmessageerror = reject;
            worker.postMessage(rgba, [rgba.data.buffer]);
          });
          if (cancelled) return;
          const selected = result.autoSave ? result.candidates[0]?.id ?? null : null;
          if (selected && !saved.has(selected) && !before[selected]?.physicalSolveCount) {
            dispatch({ type: 'MARK_PHYSICAL_SOLVED', puzzleId: selected });
            saved.add(selected);
          }
          setRows(prev => [...prev, { index, preview, candidates: result.candidates, selected }]);
        } catch {
          if (cancelled) return;
          if (preview) {
            worker?.terminate();
            worker = undefined;
          }
          setRows(prev => [...prev, {
            index, preview, candidates: [], selected: null, error: preview ? 'scan' : 'read',
          }]);
        }
      }
      worker?.terminate();
    }

    void processFiles();
    return () => {
      cancelled = true;
      worker?.terminate();
    };
  }, [files, before, dispatch, stopped]);

  function select(index: number, id: string) {
    if (!completions[id]?.physicalSolveCount) dispatch({ type: 'MARK_PHYSICAL_SOLVED', puzzleId: id });
    setRows(prev => prev.map(row => row.index === index ? { ...row, selected: id } : row));
  }

  function undo(id: string) {
    dispatch({ type: 'UNDO_SCAN', puzzleId: id, previous: before[id] });
    setRows(prev => prev.map(row => row.selected === id ? { ...row, selected: null } : row));
  }

  return (
    <div className="batch-review">
      <div className="batch-progress">
        <strong role="status">{format(t.scan.progress, { count: rows.length, total: files.length })}</strong>
        <button className="btn btn-secondary" type="button" onClick={running ? () => setStopped(true) : onRetry}>
          {running ? t.scan.stop : t.scan.retry}
        </button>
      </div>
      {running && <progress value={rows.length} max={files.length} />}
      <div className="batch-counts">
        {(['saved', 'already', 'review', 'unrecognized', 'duplicate'] as const).map(key => (
          <span key={key}><b>{groups[key].length}</b> {t.scan.summary[key]}</span>
        ))}
      </div>
      {running ? <p className="photo-tip">{t.scan.stopHint}</p> : (
        <>
          {groups.review.length > 0 && <p>{t.scan.choose}</p>}
          {groups.review.map(row => (
            <section className="batch-choice" key={row.index}>
              <div>
                <img src={row.preview} alt={files[row.index]!.name} />
                <small>{files[row.index]!.name}</small>
              </div>
              <div className="photo-review-layout">
                <ScanMatches candidates={row.candidates} selected={null} onSelect={id => select(row.index, id)} />
              </div>
            </section>
          ))}
          {(['unrecognized', 'saved', 'already', 'duplicate'] as const).map(key =>
            groups[key].length > 0 && (
              <details key={key} open={key === 'unrecognized'}>
                <summary>{t.scan.summary[key]} ({groups[key].length})</summary>
                {groups[key].map(row => {
                  const item = row.selected && getPuzzleById(row.selected);
                  return (
                    <div className="batch-row" key={row.index}>
                      {row.preview && <img src={row.preview} alt="" loading="lazy" />}
                      <div>
                        <strong>{item ? item.code + ' · ' + puzzleText(item).name
                          : row.error === 'read' ? t.photoVerify.errorReadImage
                          : row.error === 'scan' ? t.scan.failed : t.scan.none}</strong>
                        <small>{files[row.index]!.name}</small>
                      </div>
                      {key === 'saved' && item && (
                        <button className="mini-btn" type="button" onClick={() => undo(item.id)}>{t.scan.undo}</button>
                      )}
                    </div>
                  );
                })}
              </details>
            )
          )}
        </>
      )}
    </div>
  );
}
