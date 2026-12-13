import { useEffect, useState } from 'react';
import {
  BUILT_IN_THEMES,
  PIECE_DEFINITIONS,
  type PieceId,
  type TangramTheme,
} from '../core';
import { ThemePreviewIcon } from './ThemePreviewIcon';

interface ThemeStudioModalProps {
  readonly isOpen: boolean;
  readonly activeTheme: TangramTheme;
  readonly customThemes: readonly TangramTheme[];
  readonly onClose: () => void;
  readonly onSelectTheme: (themeId: string) => void;
  readonly onCreateCustomTheme: (name: string) => void;
  readonly onUpdatePieceColor: (pieceId: PieceId, color: string) => void;
  readonly onApplyUniformColor: (color: string) => void;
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
  const [selectedPieceId, setSelectedPieceId] = useState<PieceId>('large-triangle-1');
  const [newThemeName, setNewThemeName] = useState('');
  const [renameDraft, setRenameDraft] = useState(activeTheme.name);
  const [uniformColor, setUniformColor] = useState('#2E6F95');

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

  const handleCreateSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const label = newThemeName.trim() || `Physical Set ${customThemes.length + 1}`;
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
            <h2 id="theme-studio-title">Tangram Themes &amp; Physical Sets</h2>
            <p className="theme-modal-subtitle">
              Customize piece colors to match your physical Tangram sets. Saved automatically on this
              device.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            aria-label="Close theme studio"
          >
            Done
          </button>
        </div>

        <div className="theme-modal-body">
          {/* Left column: Saved themes & presets */}
          <div className="theme-column">
            <div className="theme-section">
              <h3>Your Saved Sets ({customThemes.length})</h3>
              <form className="new-theme-form" onSubmit={handleCreateSubmit}>
                <input
                  type="text"
                  className="theme-text-input"
                  placeholder="e.g., Maple Wood Set…"
                  aria-label="New custom theme name"
                  value={newThemeName}
                  onChange={(e) => setNewThemeName(e.target.value)}
                  maxLength={40}
                />
                <button type="submit" className="btn btn-primary">
                  + Save Copy
                </button>
              </form>

              {customThemes.length === 0 ? (
                <p className="empty-themes-note">
                  Save a copy above—or edit any piece color on the right to create your first custom
                  set automatically.
                </p>
              ) : (
                <div className="theme-grid">
                  {customThemes.map((theme) => {
                    const isActive = theme.id === activeTheme.id;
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
                          title={`Delete ${theme.name}`}
                          aria-label={`Delete ${theme.name}`}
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
              <h3>Built-In Presets</h3>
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
                      <span className="theme-item-name">{theme.name}</span>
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
                  <h3>{activeTheme.name}</h3>
                  <span className="preset-note">
                    Built-in preset · Editing any piece creates a custom copy
                  </span>
                </div>
              ) : (
                <form className="rename-form" onSubmit={handleRenameSubmit}>
                  <input
                    type="text"
                    className="theme-text-input"
                    aria-label="Theme name"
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
                    Rename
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
                <span className="uniform-label">Single-color physical set?</span>
                <div className="uniform-controls">
                  <input
                    type="color"
                    value={uniformColor}
                    aria-label="Choose single color for all pieces"
                    onChange={(e) => setUniformColor(e.target.value)}
                  />
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => onApplyUniformColor(uniformColor)}
                  >
                    Apply to All 7
                  </button>
                </div>
              </div>
            </div>

            <div className="piece-color-list">
              {PIECE_DEFINITIONS.map((def) => {
                const color = activeTheme.colors[def.id];
                const isSelected = selectedPieceId === def.id;
                return (
                  <label
                    key={def.id}
                    className={`piece-color-row ${isSelected ? 'highlighted' : ''}`}
                    onClick={() => setSelectedPieceId(def.id)}
                  >
                    <span className="piece-color-label">{def.label}</span>
                    <div className="piece-color-picker-wrap">
                      <code className="hex-code">{color}</code>
                      <input
                        type="color"
                        value={color}
                        aria-label={`Color for ${def.label}`}
                        onChange={(e) => onUpdatePieceColor(def.id, e.target.value)}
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
