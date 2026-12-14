import { useEffect, useState } from 'react';
import {
  BUILT_IN_THEMES,
  PIECE_DEFINITIONS,
  type PieceId,
  type TangramTheme,
} from '../core';
import { useI18n } from '../i18n';
import { ThemePreviewIcon } from './ThemePreviewIcon';

interface ThemeStudioModalProps {
  readonly isOpen: boolean;
  readonly activeTheme: TangramTheme;
  readonly customThemes: readonly TangramTheme[];
  readonly onClose: () => void;
  readonly onSelectTheme: (themeId: string) => void;
  readonly onCreateCustomTheme: (name: string) => void;
  readonly onUpdatePieceColor: (pieceId: PieceId, color: string, forkedName?: string) => void;
  readonly onApplyUniformColor: (color: string, forkedName?: string) => void;
  readonly onRenameCustomTheme: (themeId: string, name: string) => void;
  readonly onDeleteCustomTheme: (themeId: string) => void;
}

export function ThemeStudioModal({
  isOpen,
  activeTheme,
  customThemes,
  onClose,
  onSelectTheme,
  onCreateCustomTheme,
  onUpdatePieceColor,
  onApplyUniformColor,
  onRenameCustomTheme,
  onDeleteCustomTheme,
}: ThemeStudioModalProps) {
  const { t, format, pieceLabel, themeName } = useI18n();
  const [selectedPieceId, setSelectedPieceId] = useState<PieceId>('large-triangle-1');
  const [newThemeName, setNewThemeName] = useState('');
  const [renameDraft, setRenameDraft] = useState(activeTheme.name);
  const [uniformColor, setUniformColor] = useState('#2E6F95');

  const localizedActiveThemeName = themeName(activeTheme);

  useEffect(() => {
    setRenameDraft(activeTheme.name);
  }, [activeTheme.id, activeTheme.name]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const forkedName = activeTheme.builtIn
    ? format(t.themeStudio.customForkName, { name: localizedActiveThemeName })
    : undefined;

  const handleCreateSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const label =
      newThemeName.trim() ||
      format(t.themeStudio.defaultSetName, { index: customThemes.length + 1 });
    onCreateCustomTheme(label);
    setNewThemeName('');
  };

  const handleRenameSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeTheme.builtIn && renameDraft.trim()) {
      onRenameCustomTheme(activeTheme.id, renameDraft.trim());
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="theme-studio-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="theme-modal">
        <div className="theme-modal-header">
          <div>
            <h2 id="theme-studio-title">{t.themeStudio.modalTitle}</h2>
            <p className="theme-modal-subtitle">{t.themeStudio.modalSubtitle}</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            aria-label={t.themeStudio.closeAria}
          >
            {t.themeStudio.done}
          </button>
        </div>

        <div className="theme-modal-body">
          {/* Left column: Saved themes & presets */}
          <div className="theme-column">
            <div className="theme-section">
              <h3>{format(t.themeStudio.savedSetsHeading, { count: customThemes.length })}</h3>
              <form className="new-theme-form" onSubmit={handleCreateSubmit}>
                <input
                  type="text"
                  className="theme-text-input"
                  placeholder={t.themeStudio.newThemePlaceholder}
                  aria-label={t.themeStudio.newThemeAria}
                  value={newThemeName}
                  onChange={(e) => setNewThemeName(e.target.value)}
                  maxLength={40}
                />
                <button type="submit" className="btn btn-primary">
                  {t.themeStudio.saveCopy}
                </button>
              </form>

              {customThemes.length === 0 ? (
                <p className="empty-themes-note">{t.themeStudio.emptySavedNote}</p>
              ) : (
                <div className="theme-grid">
                  {customThemes.map((theme) => {
                    const isActive = theme.id === activeTheme.id;
                    const deleteLabel = format(t.themeStudio.deleteThemeAria, {
                      name: theme.name,
                    });
                    return (
                      <div
                        key={theme.id}
                        className={`theme-item-card ${isActive ? 'active' : ''}`}
                      >
                        <button
                          type="button"
                          className="theme-item-select"
                          onClick={() => onSelectTheme(theme.id)}
                        >
                          <ThemePreviewIcon colors={theme.colors} size={34} />
                          <span className="theme-item-name">{theme.name}</span>
                        </button>
                        <button
                          type="button"
                          className="theme-delete-btn"
                          title={deleteLabel}
                          aria-label={deleteLabel}
                          onClick={() => onDeleteCustomTheme(theme.id)}
                        >
                          ×
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="theme-section">
              <h3>{t.themeStudio.builtInPresetsHeading}</h3>
              <div className="theme-grid">
                {BUILT_IN_THEMES.map((theme) => {
                  const isActive = theme.id === activeTheme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      className={`theme-item-card preset ${isActive ? 'active' : ''}`}
                      onClick={() => onSelectTheme(theme.id)}
                    >
                      <ThemePreviewIcon colors={theme.colors} size={34} />
                      <span className="theme-item-name">{themeName(theme)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right column: Interactive piece-by-piece color editor */}
          <div className="theme-column editor-column">
            <div className="editor-header-row">
              {activeTheme.builtIn ? (
                <div>
                  <h3>{localizedActiveThemeName}</h3>
                  <span className="preset-note">{t.themeStudio.builtInPresetNote}</span>
                </div>
              ) : (
                <form className="rename-form" onSubmit={handleRenameSubmit}>
                  <input
                    type="text"
                    className="theme-text-input"
                    aria-label={t.themeStudio.themeNameAria}
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => {
                      if (renameDraft.trim() && renameDraft.trim() !== activeTheme.name) {
                        onRenameCustomTheme(activeTheme.id, renameDraft.trim());
                      }
                    }}
                    maxLength={40}
                  />
                  <button type="submit" className="mini-btn">
                    {t.themeStudio.rename}
                  </button>
                </form>
              )}
            </div>

            <div className="interactive-square-preview">
              <ThemePreviewIcon
                colors={activeTheme.colors}
                size={136}
                selectedPieceId={selectedPieceId}
                onSelectPiece={setSelectedPieceId}
              />
              <div className="uniform-color-box">
                <span className="uniform-label">{t.themeStudio.singleColorPrompt}</span>
                <div className="uniform-controls">
                  <input
                    type="color"
                    value={uniformColor}
                    aria-label={t.themeStudio.uniformColorAria}
                    onChange={(e) => setUniformColor(e.target.value)}
                  />
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onApplyUniformColor(uniformColor, forkedName)}
                  >
                    {t.themeStudio.applyToAll}
                  </button>
                </div>
              </div>
            </div>

            <div className="piece-color-list">
              {PIECE_DEFINITIONS.map((def) => {
                const color = activeTheme.colors[def.id];
                const isSelected = selectedPieceId === def.id;
                const label = pieceLabel(def.id);
                return (
                  <label
                    key={def.id}
                    className={`piece-color-row ${isSelected ? 'highlighted' : ''}`}
                    onClick={() => setSelectedPieceId(def.id)}
                  >
                    <span className="piece-color-label">{label}</span>
                    <div className="piece-color-picker-wrap">
                      <code className="hex-code">{color}</code>
                      <input
                        type="color"
                        value={color}
                        aria-label={format(t.themeStudio.pieceColorAria, { label })}
                        onChange={(e) => onUpdatePieceColor(def.id, e.target.value, forkedName)}
                      />
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
