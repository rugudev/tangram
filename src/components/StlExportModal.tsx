import { lazy, Suspense, useEffect, useMemo } from 'react';
import {
  DEFAULT_STL_PARAMETERS,
  generatePuzzleStl,
  type CompiledPuzzle,
  type StlExportStyle,
  type StlParameters,
} from '../core';

const LazyStlPreview3D = lazy(() => import('./StlPreview3D'));

interface StlExportModalProps {
  readonly isOpen: boolean;
  readonly puzzle: CompiledPuzzle;
  readonly parameters: StlParameters;
  readonly onUpdateParameters: (patch: Partial<StlParameters>) => void;
  readonly onClose: () => void;
}

const STYLE_OPTIONS: readonly {
  readonly id: StlExportStyle;
  readonly label: string;
  readonly subtitle: string;
}[] = [
  {
    id: 'tray',
    label: 'Recessed Tray',
    subtitle: 'Base + raised walls',
  },
  {
    id: 'stencil',
    label: 'Flat Stencil',
    subtitle: 'Fast open frame',
  },
  {
    id: 'pieces',
    label: '7-Piece Set',
    subtitle: 'Printable pieces',
  },
];

const SIZE_PRESETS = [
  { label: '80 mm', value: 80 },
  { label: '100 mm', value: 100 },
  { label: '140 mm', value: 140 },
] as const;

export function StlExportModal({
  isOpen,
  puzzle,
  parameters,
  onUpdateParameters,
  onClose,
}: StlExportModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  const stlResult = useMemo(() => {
    if (!isOpen) return null;
    return generatePuzzleStl(puzzle, parameters);
  }, [isOpen, puzzle, parameters]);

  if (!isOpen || !stlResult) return null;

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

  const fileSizeKb = (stlResult.buffer.byteLength / 1024).toFixed(1);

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
              3D Print Export · {puzzle.code} {puzzle.name}
            </h2>
            <p className="theme-modal-subtitle">
              Adjust dimensions to fit your physical set, inspect in 3D, and download a
              slicer-ready binary STL.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            aria-label="Close 3D print export"
          >
            Done
          </button>
        </div>

        <div className="stl-modal-body">
          {/* Left column: Clear, plain-language parametric sliders */}
          <div className="stl-controls-column">
            <div className="stl-field-group">
              <span className="stl-label">What would you like to print?</span>
              <div className="stl-style-grid" role="radiogroup" aria-label="STL export style">
                {STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={parameters.style === opt.id}
                    className={`stl-style-card ${parameters.style === opt.id ? 'active' : ''}`}
                    onClick={() => onUpdateParameters({ style: opt.id })}
                  >
                    <strong>{opt.label}</strong>
                    <span>{opt.subtitle}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="stl-field-group">
              <div className="stl-label-row">
                <label className="stl-label" htmlFor="stl-square-size">
                  Tangram Square Size
                </label>
                <span className="stl-value">{parameters.baseSquareSizeMm} mm</span>
              </div>
              <input
                id="stl-square-size"
                type="range"
                min={50}
                max={200}
                step={5}
                value={parameters.baseSquareSizeMm}
                onChange={(e) =>
                  onUpdateParameters({ baseSquareSizeMm: Number(e.target.value) })
                }
              />
              <div className="stl-preset-row">
                {SIZE_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={`mini-btn ${
                      parameters.baseSquareSizeMm === preset.value ? 'active-preset' : ''
                    }`}
                    onClick={() => onUpdateParameters({ baseSquareSizeMm: preset.value })}
                  >
                    {preset.label}
                  </button>
                ))}
                <span className="stl-help-inline">Width of your assembled square</span>
              </div>
            </div>

            <div className="stl-field-group">
              <div className="stl-label-row">
                <label className="stl-label" htmlFor="stl-pocket-depth">
                  {parameters.style === 'pieces'
                    ? 'Piece Thickness'
                    : 'Pocket Depth'}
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
                    Base Floor Thickness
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
                      Border Wall Width
                    </label>
                    <span className="stl-value">{parameters.wallWidthMm.toFixed(1)} mm</span>
                  </div>
                  <input
                    id="stl-wall-width"
                    type="range"
                    min={5}
                    max={25}
                    step={1}
                    value={parameters.wallWidthMm}
                    onChange={(e) =>
                      onUpdateParameters({ wallWidthMm: Number(e.target.value) })
                    }
                  />
                </div>

                <div className="stl-field-group">
                  <div className="stl-label-row">
                    <label className="stl-label" htmlFor="stl-clearance">
                      Fit Clearance (Tolerance)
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
                  <span className="stl-help-text">
                    0.25 mm snug · 0.35 mm standard FDM · 0.50 mm easy drop-in
                  </span>
                </div>
              </>
            )}

            <button
              type="button"
              className="mini-btn"
              onClick={() => onUpdateParameters(DEFAULT_STL_PARAMETERS)}
            >
              Reset Defaults
            </button>
          </div>

          {/* Right column: Interactive Three.js 3D preview & download */}
          <div className="stl-preview-column">
            <Suspense
              fallback={
                <div className="stl-3d-loading">
                  <span>Loading 3D preview…</span>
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
                <span>Print Size (X × Y × Z)</span>
                <strong>
                  {stlResult.dimensionsMm.width.toFixed(1)} ×{' '}
                  {stlResult.dimensionsMm.height.toFixed(1)} ×{' '}
                  {stlResult.dimensionsMm.depth.toFixed(1)} mm
                </strong>
              </div>
              <div className="stl-spec-row">
                <span>Watertight Mesh</span>
                <strong>
                  {stlResult.triangleCount} triangles · {fileSizeKb} KB
                </strong>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary stl-download-btn"
              onClick={handleDownload}
            >
              ⬇ Download {stlResult.filename}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
