import { useEffect, useRef } from 'react';
import type { PieceColorMap } from '../core';
import { LOCALE_META, SUPPORTED_LOCALES, useI18n } from '../i18n';
import type { SyncState } from '../sync/engine';
import { syncStatusText } from './SyncDialog';
import { ThemePreviewIcon } from './ThemePreviewIcon';

interface HeaderMenuProps {
  readonly isOpen: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly activeThemeColors: PieceColorMap;
  readonly activeThemeName: string;
  readonly onOpenThemeStudio: () => void;
  readonly onOpenScan: () => void;
  readonly onOpenStlModal: () => void;
  readonly onOpenSync: () => void;
  readonly syncState: SyncState | null;
}

export function HeaderMenu({
  isOpen,
  onOpenChange,
  activeThemeColors,
  activeThemeName,
  onOpenThemeStudio,
  onOpenScan,
  onOpenStlModal,
  onOpenSync,
  syncState,
}: HeaderMenuProps) {
  const { locale, setLocale, t, format } = useI18n();
  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        onOpenChange(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onOpenChange(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onOpenChange]);

  return (
    <div className="header-menu-anchor" ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className={`btn header-menu-btn ${isOpen ? 'open' : ''}`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={t.app.moreMenuAria}
        title={t.app.moreMenuAria}
        onClick={() => onOpenChange(!isOpen)}
      >
        <svg
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="4" cy="9" r="1.5" fill="currentColor" />
          <circle cx="9" cy="9" r="1.5" fill="currentColor" />
          <circle cx="14" cy="9" r="1.5" fill="currentColor" />
        </svg>
      </button>

      {isOpen && (
        <div
          className="header-menu-popover"
          role="menu"
          aria-label={t.app.moreMenuAria}
        >
          <button
            type="button"
            role="menuitem"
            className="header-menu-item"
            title={t.app.themeButtonTitle}
            onClick={() => {
              onOpenChange(false);
              onOpenThemeStudio();
            }}
          >
            <span className="header-menu-icon theme" aria-hidden="true">
              <ThemePreviewIcon colors={activeThemeColors} size={20} />
            </span>
            <span className="header-menu-text">
              <span className="header-menu-label">{t.app.menuThemeLabel}</span>
              <span className="header-menu-sub">{activeThemeName}</span>
            </span>
            <span className="header-menu-chevron" aria-hidden="true">
              ›
            </span>
          </button>

          <div className="header-menu-divider" role="separator" />
          <div role="group" aria-label={t.app.modePhysical}>
            <div className="header-menu-heading" aria-hidden="true">{t.app.modePhysical}</div>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              aria-haspopup="dialog"
              onClick={() => {
                triggerRef.current?.focus();
                onOpenChange(false);
                onOpenScan();
              }}
            >
              <span className="header-menu-icon stl" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2" strokeLinejoin="round">
                  <path d="M3 6h4l2-3h6l2 3h4v15H3z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
              </span>
              <span className="header-menu-text">
                <span className="header-menu-label">{t.scan.title}</span>
                <span className="header-menu-sub">{t.scan.menuSubtitle}</span>
              </span>
              <span className="header-menu-chevron" aria-hidden="true">›</span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="header-menu-item"
              aria-haspopup="dialog"
              title={t.app.printButtonTitle}
              onClick={() => {
                triggerRef.current?.focus();
                onOpenChange(false);
                onOpenStlModal();
              }}
            >
              <span className="header-menu-icon stl" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M12 3L4 7.5V16.5L12 21L20 16.5V7.5L12 3Z"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M12 12L20 7.5M12 12V21M12 12L4 7.5"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="header-menu-text">
                <span className="header-menu-label">{t.app.menuPrintLabel}</span>
                <span className="header-menu-sub">{t.app.menuPrintSubtitle}</span>
              </span>
              <span className="header-menu-chevron" aria-hidden="true">
                ›
              </span>
            </button>
          </div>

          <div className="header-menu-divider" role="separator" />
          <button
            type="button"
            role="menuitem"
            className="header-menu-item"
            aria-haspopup="dialog"
            onClick={() => {
              triggerRef.current?.focus();
              onOpenChange(false);
              onOpenSync();
            }}
          >
            <span className="header-menu-icon stl" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 11a8 8 0 0 1 14-4l2 2M20 4v5h-5M20 13a8 8 0 0 1-14 4l-2-2M4 20v-5h5" />
              </svg>
            </span>
            <span className="header-menu-text">
              <span className="header-menu-label">{t.sync.menuLabel}</span>
              <span className="header-menu-sub">{syncStatusText(syncState, t.sync, format)}</span>
            </span>
            <span className="header-menu-chevron" aria-hidden="true">›</span>
          </button>

          <div className="header-menu-divider" role="separator" />

          <div className="header-menu-lang-row">
            <span className="header-menu-lang-label">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="1.8" />
                <path
                  d="M3.6 9H20.4M3.6 15H20.4M12 3C14.5 5.4 15.8 8.6 15.8 12C15.8 15.4 14.5 18.6 12 21C9.5 18.6 8.2 15.4 8.2 12C8.2 8.6 9.5 5.4 12 3Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                />
              </svg>
              <span>{t.app.menuLanguageLabel}</span>
            </span>

            <div className="lang-switcher" role="group" aria-label={t.app.languageSwitcherAria}>
              {SUPPORTED_LOCALES.map((code) => {
                const meta = LOCALE_META[code];
                const isActive = locale === code;
                return (
                  <button
                    key={code}
                    type="button"
                    className={`lang-btn ${isActive ? 'active' : ''}`}
                    aria-pressed={isActive}
                    title={format(t.app.switchLanguageTo, { language: meta.nativeName })}
                    onClick={() => setLocale(code)}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
