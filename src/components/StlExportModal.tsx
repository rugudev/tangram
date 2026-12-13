import { useEffect, useMemo } from 'react';
import {
  contourToSvgPath,
  DEFAULT_STL_PARAMETERS,
  generatePuzzleStl,
  type CompiledPuzzle,
  type StlExportStyle,
  type StlParameters,
} from '../core';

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
    subtitle: 'Solid base + raised walls',
  },
  {
    id: 'stencil',
    label: 'Flat Stencil',
    subtitle: 'Open-bottom cutout frame',
  },
  {
    id: 'pieces',
    label: '7-Piece Set',
    subtitle: 'Printable Tangram pieces',
  },
];

const SIZE_PRESETS = [
  { label: '80 mm (Pocket)', value: 80 },
  { label: '100 mm (Standard)', value: 100 },
  { label: '140 mm (Large)', value: 140 },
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

  // Flip Y back for SVG blueprint preview (since STL coordinates are Y-up)
  const previewContourSvg = {
    outerRings: stlResult.pocketContourMm.outerRings.map((ring) =>
      ring.map((v) => ({ x: v.x, y: -v.y })),
    ),
    holeRings: stlResult.pocketContourMm.holeRings.map((ring) =>
      ring.map((v) => ({ x: v.x, y: -v.y })),
    ),
  };
  const pocketPath = contourToSvgPath(previewContourSvg);

  const rect = stlResult.outerRectMm;
  const pad = Math.max((rect?.width ?? 100) * 0.08, 6);
  const vbX = (rect?.minX ?? -50) - pad;
  const vbY = -(rect?.maxY ?? 50) - pad;
  const vbW = (rect?.width ?? 100) + pad * 2;
  const vbH = (rect?.height ?? 100) + pad * 2;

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
              Parametric 3D STL Export · {puzzle.code} {puzzle.name}
            </h2>
            <p className="theme-modal-subtitle">
              Generated live in your browser as a watertight 2-manifold binary STL ready for
              slicing.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            aria-label="Close STL export modal"
          >
            Close
          </button>
        </div>

        <div className="stl-modal-body">
          {/* Left column: Parametric controls */}
          <div className="stl-controls-column">
            <div className="stl-field-group">
              <span className="stl-label">Export Style</span>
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
                  Base Tangram Square Size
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
              </div>
            </div>

            <div className="stl-field-group">
              <div className="stl-label-row">
                <label className="stl-label" htmlFor="stl-pocket-depth">
                  {parameters.style === 'pieces'
                    ? 'Piece Thickness'
                    : 'Pocket Depth / Frame Height'}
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
                      Outer Border Wall Width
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
                      XY Printing Clearance Tolerance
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
                    0.25 mm tight · 0.35 mm standard FDM · 0.50 mm relaxed fit
                  </span>
                </div>
              </>
            )}

            <button
              type="button"
              className="mini-btn"
              onClick={() => onUpdateParameters(DEFAULT_STL_PARAMETERS)}
            >
              Reset to Recommended Defaults
            </button>
          </div>

          {/* Right column: Live blueprint preview & specs */}
          <div className="stl-preview-column">
            <div className="stl-blueprint-box">
              <svg
                viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
                preserveAspectRatio="xMidYMid meet"
                className="stl-blueprint-svg"
                role="img"
                aria-label="2D top-down blueprint preview of generated STL"
              >
                {parameters.style !== 'pieces' && rect && (
                  <rect
                    x={rect.minX}
                    y={-rect.maxY}
                    width={rect.width}
                    height={rect.height}
                    className="blueprint-outer-tray"
                  />
                )}
                <path
                  d={pocketPath}
                  fillRule="evenodd"
                  className={
                    parameters.style === 'pieces'
                      ? 'blueprint-pieces-solid'
                      : 'blueprint-pocket-cutout'
                  }
                />
              </svg>
            </div>

            <div className="stl-specs-card">
              <div className="stl-spec-row">
                <span>Build Footprint (X × Y)</span>
                <strong>
                  {stlResult.dimensionsMm.width.toFixed(1)} ×{' '}
                  {stlResult.dimensionsMm.height.toFixed(1)} mm
                </strong>
              </div>
              <div className="stl-spec-row">
                <span>Total Height (Z)</span>
                <strong>{stlResult.dimensionsMm.depth.toFixed(1)} mm</strong>
              </div>
              <div className="stl-spec-row">
                <span>Mesh Facets &amp; Size</span>
                <strong>
                  {stlResult.triangleCount} triangles · {fileSizeKb} KB
                </strong>
              </div>
              <div className="stl-spec-row">
                <span>Output File</span>
                <code className="stl-filename">{stlResult.filename}</code>
              </div>
            </div>

            <button
              type="button"
              className="btn btn-primary stl-download-btn"
              onClick={handleDownload}
            >
              ⬇ Download Binary STL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
