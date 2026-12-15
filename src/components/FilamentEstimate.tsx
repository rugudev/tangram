import type { ReactNode } from 'react';
import { DENSITIES, estimateFilament, type FilamentSettings, type StlExportResult } from '../core';
import { useI18n } from '../i18n';

interface Props {
  result: StlExportResult;
  settings: FilamentSettings;
  children: ReactNode;
  onChange: (settings: FilamentSettings) => void;
}

export function FilamentEstimate({ result, settings, children, onChange }: Props) {
  const { t, locale } = useI18n();
  const labels = t.stlExport;
  const estimate = estimateFilament(result.sections, settings);
  const number = (value: number) => value.toLocaleString(locale, {
    maximumFractionDigits: 1, minimumFractionDigits: 1,
  });
  const update = (patch: Partial<FilamentSettings>) => onChange({ ...settings, ...patch });

  return (
    <>
      <div className="stl-spec-row">
        <span>{labels.filament}</span>
        <strong>≈ {number(estimate.grams)} g · {number(estimate.meters)} m</strong>
      </div>
      <details className="stl-filament">
        <summary>⚙ {labels.settings}</summary>
        <div className="stl-filament-fields">
          <label>{labels.material}
            <select value={settings.material} onChange={(e) =>
              update({ material: e.target.value as FilamentSettings['material'] })}>
              {Object.entries(DENSITIES).map(([name, density]) => (
                <option key={name} value={name}>{name} · {density} g/cm³</option>
              ))}
            </select>
          </label>
          <label>{labels.diameter}
            <select value={settings.diameter} onChange={(e) => update({ diameter: Number(e.target.value) })}>
              <option value="1.75">1.75 mm</option>
              <option value="2.85">2.85 mm</option>
            </select>
          </label>
          <label>{labels.infill} · {settings.infill}%
            <input type="range" min="0" max="100" value={settings.infill}
              onChange={(e) => update({ infill: Number(e.target.value) })} />
          </label>
          <label>{labels.loops} · {settings.loops}
            <input type="range" min="1" max="8" value={settings.loops}
              onChange={(e) => update({ loops: Number(e.target.value) })} />
          </label>
          <label>{labels.layerHeight} · {settings.layerHeight} mm
            <input type="range" min="0.08" max="0.4" step="0.01" value={settings.layerHeight}
              onChange={(e) => update({ layerHeight: Number(e.target.value) })} />
          </label>
          <label>{labels.currency}
            <select value={settings.currency} onChange={(e) =>
              update({ currency: e.target.value as FilamentSettings['currency'] })}>
              {['USD', 'EUR', 'TRY'].map((currency) => <option key={currency}>{currency}</option>)}
            </select>
          </label>
          <label>{labels.price}
            <input type="number" min="0" step="any" placeholder="0.00" value={settings.pricePerKg || ''}
              onChange={(e) => update({ pricePerKg: Number(e.target.value) })} />
          </label>
        </div>
        <div className="stl-print-details">
          {settings.pricePerKg > 0 && (
            <div className="stl-spec-row">
              <span>{labels.cost}</span>
              <strong>≈ {estimate.cost.toLocaleString(locale, {
                style: 'currency', currency: settings.currency,
              })}</strong>
            </div>
          )}
          {children}
        </div>
        <p className="stl-help-text">{labels.assumptions}</p>
      </details>
    </>
  );
}
