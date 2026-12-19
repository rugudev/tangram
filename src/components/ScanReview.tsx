import { useEffect, useState } from 'react';
import { getPuzzleById, type CompletionMap, type RgbaImage, type ScanCandidate, type ScanResult } from '../core';
import { useI18n } from '../i18n';
import type { GameAction } from '../state/gameReducer';

export interface ScanProgress {
  readonly completions: CompletionMap;
  readonly dispatch: React.Dispatch<GameAction>;
}

interface ScanReviewProps extends ScanProgress {
  readonly image: RgbaImage;
  readonly preview: string;
  readonly onRetry: () => void;
}

export function ScanReview({ image, preview, onRetry, completions, dispatch }: ScanReviewProps) {
  const { t } = useI18n();
  const [before] = useState(completions);
  const [result, setResult] = useState<ScanResult | 'failed' | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [undone, setUndone] = useState(false);

  useEffect(() => {
    let worker: Worker;
    try {
      worker = new Worker(new URL('../core/vision/scan.worker.ts', import.meta.url), { type: 'module' });
    } catch {
      setResult('failed');
      return;
    }
    worker.onmessage = ({ data }: MessageEvent<ScanResult>) => {
      setResult(data);
      if (data.autoSave && data.candidates[0]) {
        const puzzleId = data.candidates[0].id;
        setSelected(puzzleId);
        dispatch({ type: 'MARK_PHYSICAL_SOLVED', puzzleId });
      }
      worker.terminate();
    };
    worker.onerror = () => {
      setResult('failed');
      worker.terminate();
    };
    worker.postMessage(image);
    return () => {
      worker.onmessage = null;
      worker.terminate();
    };
  }, [image, dispatch]);

  const candidates = result && result !== 'failed' ? result.candidates : [];
  const alreadySolved = selected && before[selected]?.physicalSolveCount;
  const message = !result ? t.scan.busy
    : result === 'failed' ? t.scan.failed
    : !candidates.length ? t.scan.none
    : selected ? (alreadySolved ? t.scan.already : t.scan.saved)
    : t.scan.choose;

  return (
    <div className="photo-review-layout">
      <img className="scan-preview" src={preview} alt="" />
      <div className={`photo-verdict-banner ${selected ? 'status-verified' : ''}`} role="status">
        <strong>{undone && t.scan.undone + ' '}{message}</strong>
        {selected && !alreadySolved && (
          <button type="button" className="btn btn-secondary" onClick={() => {
            dispatch({ type: 'UNDO_SCAN', puzzleId: selected, previous: before[selected] });
            setSelected(null);
            setUndone(true);
          }}>{t.scan.undo}</button>
        )}
      </div>
      <ScanMatches candidates={candidates} selected={selected} onSelect={id => {
        dispatch({ type: 'MARK_PHYSICAL_SOLVED', puzzleId: id });
        setSelected(id);
        setUndone(false);
      }} />
      {result && <button type="button" className="btn btn-secondary" onClick={onRetry}>
        {t.scan.retry}
      </button>}
    </div>
  );
}

export function ScanMatches({ candidates, selected, onSelect }: {
  candidates: readonly ScanCandidate[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const { t, format, puzzleText } = useI18n();
  return (
    <>
      {candidates.filter(({ id }) => !selected || id === selected).map(({ id, iou }) => {
        const puzzle = getPuzzleById(id)!;
        const { minX, minY, width, height } = puzzle.bounds;
        const content = (
          <>
            <svg width="56" height="48" viewBox={`${minX} ${minY} ${width} ${height}`} aria-hidden="true">
              <path d={puzzle.silhouettePath} fillRule="evenodd" className="puzzle-thumb-shape" />
            </svg>
            <span>{puzzle.code} · {puzzleText(puzzle).name}</span>
            <small>{format(t.scan.match, { percent: Math.round(iou * 100) })}</small>
          </>
        );
        return selected ? <div className="scan-match" key={id}>{content}</div> : (
          <button key={id} type="button" className="btn btn-secondary scan-match" onClick={() => onSelect(id)}>
            {content}
          </button>
        );
      })}
    </>
  );
}
