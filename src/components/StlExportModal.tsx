import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  BASE_PATTERNS,
  DEFAULT_STL_PARAMETERS,
  estimateFilament,
  generatePuzzleStl,
  type CompiledPuzzle,
  type StlExportStyle,
  type StlParameters,
} from '../core';
import { useI18n } from '../i18n';

function PreviewUnavailable() {
  const { t } = useI18n();
  return (
    <div className="stl-3d-fallback" role="status">
      <p>{t.stlExport.previewLoadError}</p>
      <p>{t.stlExport.webglUnavailableLine2}</p>
      <button type="button" className="btn" onClick={() => window.location.reload()}>
        {t.stlExport.reload}
      </button>
    </div>
  );
}

// Keep the exporter mounted if a stale tab or a connection failure loses the preview chunk.
const LazyStlPreview3D = lazy(() =>
  import('./StlPreview3D').catch(() => ({ default: PreviewUnavailable })),
);

interface StlExportModalProps {
  readonly isOpen: boolean;
  readonly puzzle: CompiledPuzzle;
  readonly parameters: StlParameters;
  readonly onUpdateParameters: (patch: Partial<StlParameters>) => void;
  readonly onClose: () => void;
}

const STYLE_IDS: readonly StlExportStyle[] = ['tray', 'stencil', 'pieces'];

const SIZE_MARKS = [
  { label: 'sizeVerySmall', value: 50 },
  { label: 'sizeSmall', value: 75 },
  { label: 'sizeMedium', value: 100 },
  { label: 'sizeLarge', value: 150 },
  { label: 'sizeVeryLarge', value: 200 },
] as const;

// The two halves span 50 and 100 mm respectively. Below the midpoint,
// each 5 mm increment takes two slider steps instead of one.
function sizePosition(mm: number) {
  return mm <= 100 ? (mm - 50) / 2.5 : 20 + (mm - 100) / 5;
}

function positionToSize(position: number) {
  return position <= 20 ? 50 + Math.round(position / 2) * 5 : 100 + (position - 20) * 5;
}

function PatternHelp() {
  const { t: { stlExport } } = useI18n();
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  return (
    <span
      className="stl-pattern-help"
      ref={container}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOpen(true); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setOpen(false); }}
    >
      <button
        type="button"
        aria-label={stlExport.patternHelpLabel}
        aria-expanded={open}
        aria-describedby={open ? 'stl-pattern-help' : undefined}
        onFocus={(e) => { if (e.currentTarget.matches(':focus-visible')) setOpen(true); }}
        onBlur={() => setOpen(false)}
        onClick={() => setOpen(!open)}
      >
        <svg width="17" height="17" viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.6" />
          <circle cx="10" cy="6.3" r="1.1" fill="currentColor" />
          <path d="M10 9v5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <span id="stl-pattern-help" role="tooltip">
          {BASE_PATTERNS.map((pattern) => (
            <span key={pattern}>
              <strong>{stlExport.patterns[pattern]}</strong> · {stlExport.patternHelp[pattern]}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}

export function StlExportModal({
  isOpen,
  puzzle,
  parameters,
  onUpdateParameters,
  onClose,
}: StlExportModalProps) {
  const { t, format, puzzleText, locale } = useI18n();
  const [showPreview, setShowPreview] = useState(false);
  const localizedPuzzle = puzzleText(puzzle);

  useEffect(() => {
    if (!isOpen) {
      setShowPreview(false);
      return;
    }
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const stlResult = useMemo(() => {
    if (!isOpen) return null;
    return generatePuzzleStl(puzzle, parameters);
  }, [isOpen, puzzle, parameters]);

  if (!isOpen || !stlResult) return null;

  const { frame } = stlResult;
  const { minX, minY, width, height } = puzzle.bounds;
  const padding = Math.max(width, height) * 0.12;
  const contour = parameters.outerShape === 'contour';
  const widthKey = contour ? 'contourWidthMm' : 'wallWidthMm';

  const handleDownload = () => {
    const blob = new Blob([stlResult.buffer], { type: 'model/stl' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = stlResult.filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const { grams, meters } = estimateFilament(stlResult.sections);
  const quantity = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stl-export-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="stl-modal">
        <div className="theme-modal-header">
          <div>
            <h2 id="stl-export-title">
              {format(t.stlExport.modalTitle, {
                code: puzzle.code,
                name: localizedPuzzle.name,
              })}
            </h2>
            <p className="theme-modal-subtitle">{t.stlExport.modalSubtitle}</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            aria-label={t.stlExport.closeAria}
          >
            {t.stlExport.done}
          </button>
        </div>

        <div className="stl-view-switch">
          <button type="button" className="mini-btn" aria-pressed={!showPreview}
            onClick={() => setShowPreview(false)}>
            {t.stlExport.printOptions}
          </button>
          <button type="button" className="mini-btn" aria-pressed={showPreview}
            onClick={() => setShowPreview(true)}>
            {t.stlExport.previewDownload}
          </button>
        </div>

        <div className="stl-modal-body" data-preview={showPreview}>
          {/* Left column: Clear, plain-language parametric sliders */}
          <div className="stl-controls-column">
            <div className="stl-field-group">
              <span className="stl-label">{t.stlExport.whatToPrint}</span>
              <div
                className="stl-style-grid"
                role="radiogroup"
                aria-label={t.stlExport.styleGroupAria}
              >
                {STYLE_IDS.map((styleId) => {
                  const opt = t.stlExport.styles[styleId];
                  return (
                    <button
                      key={styleId}
                      type="button"
                      role="radio"
                      aria-checked={parameters.style === styleId}
                      className={`stl-style-card ${parameters.style === styleId ? 'active' : ''}`}
                      onClick={() => onUpdateParameters({ style: styleId })}
                    >
                      <strong>{opt.label}</strong>
                      <span>{opt.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {parameters.style !== 'pieces' && (
              <div className="stl-field-group">
                <span className="stl-label">{t.stlExport.outerShape}</span>
                <div className="stl-shapes" role="group" aria-label={t.stlExport.outerShape}>
                  {(['rectangular', 'contour'] as const).map((outerShape) => (
                    <button
                      key={outerShape}
                      type="button"
                      aria-pressed={parameters.outerShape === outerShape}
                      className={`stl-style-card ${parameters.outerShape === outerShape ? 'active' : ''}`}
                      onClick={() => onUpdateParameters({ outerShape })}
                    >
                      <svg width="34" height="34" aria-hidden="true" fill="currentColor"
                        viewBox={`${minX - padding} ${minY - padding} ${width + 2 * padding} ${height + 2 * padding}`}>
                        {outerShape === 'rectangular' ? (
                          <rect x={minX - padding} y={minY - padding}
                            width={width + 2 * padding} height={height + 2 * padding} opacity=".3" />
                        ) : (
                          <path d={puzzle.silhouettePath} stroke="currentColor"
                            strokeWidth={padding * 1.8} strokeLinejoin="round" opacity=".3" />
                        )}
                        <path d={puzzle.silhouettePath} fillRule="evenodd" />
                      </svg>
                      <strong>{t.stlExport[outerShape]}</strong>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {parameters.style === 'tray' && (
              <div className="stl-label-row stl-pattern-row">
                <div className="stl-pattern-label">
                  <label className="stl-label" htmlFor="stl-base-pattern">
                    {t.stlExport.basePattern}
                  </label>
                  <PatternHelp />
                </div>
                <select
                  id="stl-base-pattern"
                  value={parameters.basePattern}
                  onChange={(e) => onUpdateParameters({
                    basePattern: e.target.value as StlParameters['basePattern'],
                  })}
                >
                  {BASE_PATTERNS.map((pattern) => (
                    <option key={pattern} value={pattern}>{t.stlExport.patterns[pattern]}</option>
                  ))}
                </select>
              </div>
            )}

            <div className="stl-field-group">
              <div className="stl-label-row">
                <label className="stl-label" htmlFor="stl-square-size" title={t.stlExport.squareSizeHelp}>
                  {t.stlExport.squareSizeLabel}
                </label>
                <span className="stl-value">{parameters.baseSquareSizeMm} mm</span>
              </div>
              <input
                id="stl-square-size"
                type="range"
                min={0}
                max={40}
                aria-valuetext={`${parameters.baseSquareSizeMm} mm`}
                aria-describedby="stl-size-marks"
                value={sizePosition(parameters.baseSquareSizeMm)}
                onChange={(e) =>
                  onUpdateParameters({ baseSquareSizeMm: positionToSize(e.target.valueAsNumber) })
                }
                onKeyDown={(e) => {
                  // Native arrow keys move one slider step, which can round back to the same size.
                  if (!['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
                  e.preventDefault();
                  const delta = e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -5 : 5;
                  onUpdateParameters({
                    baseSquareSizeMm: Math.max(50, Math.min(200, parameters.baseSquareSizeMm + delta)),
                  });
                }}
              />
              <div id="stl-size-marks" className="stl-size-marks">
                <span className="sr-only">{t.stlExport.squareSizeHelp}. </span>
                {SIZE_MARKS.map(({ label, value }) => (
                  <span
                    className="stl-size-mark"
                    key={value}
                    style={{ left: `${100 * sizePosition(value) / 40}%` }}
                  >
                    <span>{t.stlExport[label]}<br />{value} mm</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="stl-field-group">
              <div className="stl-label-row">
                <label className="stl-label" htmlFor="stl-pocket-depth">
                  {parameters.style === 'pieces'
                    ? t.stlExport.pieceThicknessLabel
                    : t.stlExport.pocketDepthLabel}
                </label>
                <span className="stl-value">{parameters.pocketDepthMm.toFixed(1)} mm</span>
              </div>
              <input
                id="stl-pocket-depth"
                type="range"
                min={2}
                max={12}
                step={0.5}
                value={parameters.pocketDepthMm}
                onChange={(e) =>
                  onUpdateParameters({ pocketDepthMm: Number(e.target.value) })
                }
              />
            </div>

            {parameters.style === 'tray' && (
              <div className="stl-field-group">
                <div className="stl-label-row">
                  <label className="stl-label" htmlFor="stl-base-thickness">
                    {t.stlExport.baseThicknessLabel}
                  </label>
                  <span className="stl-value">{parameters.baseThicknessMm.toFixed(1)} mm</span>
                </div>
                <input
                  id="stl-base-thickness"
                  type="range"
                  min={1}
                  max={6}
                  step={0.2}
                  value={parameters.baseThicknessMm}
                  onChange={(e) =>
                    onUpdateParameters({ baseThicknessMm: Number(e.target.value) })
                  }
                />
              </div>
            )}

            {parameters.style !== 'pieces' && (
              <>
                <div className="stl-field-group">
                  <div className="stl-label-row">
                    <label className="stl-label" htmlFor="stl-wall-width">
                      {t.stlExport.wallWidthLabel}
                    </label>
                    <span className="stl-value">{parameters[widthKey].toFixed(1)} mm</span>
                  </div>
                  <input
                    id="stl-wall-width"
                    type="range"
                    min={contour ? 1 : 4}
                    max={contour ? 10 : 25}
                    step={1}
                    value={parameters[widthKey]}
                    onChange={(e) =>
                      onUpdateParameters({ [widthKey]: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="stl-field-group">
                  <div className="stl-label-row">
                    <label className="stl-label" htmlFor="stl-clearance">
                      {t.stlExport.clearanceLabel}
                    </label>
                    <span className="stl-value">{parameters.clearanceMm.toFixed(2)} mm</span>
                  </div>
                  <input
                    id="stl-clearance"
                    type="range"
                    min={0.1}
                    max={1.0}
                    step={0.05}
                    value={parameters.clearanceMm}
                    onChange={(e) =>
                      onUpdateParameters({ clearanceMm: Number(e.target.value) })
                    }
                  />
                  <span className="stl-help-text">{t.stlExport.clearanceHelp}</span>
                </div>
              </>
            )}

            <button
              type="button"
              className="mini-btn"
              onClick={() => onUpdateParameters(DEFAULT_STL_PARAMETERS)}
            >
              {t.stlExport.resetDefaults}
            </button>
          </div>

          {/* Right column: Interactive Three.js 3D preview & download */}
          <div className="stl-preview-column">
            <Suspense
              fallback={
                <div className="stl-3d-loading">
                  <span>{t.stlExport.loadingPreview}</span>
                </div>
              }
            >
              <LazyStlPreview3D
                buffer={stlResult.buffer}
                dimensionsMm={stlResult.dimensionsMm}
              />
            </Suspense>

            <div className="stl-specs-card">
              <div className="stl-spec-row">
                <span>{t.stlExport.filament}</span>
                <strong>≈ {quantity.format(grams)} g · {quantity.format(meters)} m</strong>
              </div>
              {frame && frame.parts > 1 && (
                <strong>{format(t.stlExport.parts, { count: frame.parts })}</strong>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary stl-download-btn"
              onClick={handleDownload}
            >
              {format(t.stlExport.downloadButton, { filename: stlResult.filename })}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
