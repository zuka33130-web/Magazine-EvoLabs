import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Menu, X, ArrowLeft } from 'lucide-react';
import { useEvoDialogA11y } from '../system/useEvoDialogA11y';

export interface EvoUnifiedHeaderShellProps {
  variant?: 'public' | 'app';
  activeSectionTitle?: string;
  onBrandClick?: () => void;
  showBackButton?: boolean;
  onBackClick?: () => void;
  desktopNavItems?: React.ReactNode;
  rightActions?: React.ReactNode;
  mobileNavItems?: React.ReactNode;
  className?: string;
}

export const EvoUnifiedHeaderShell: React.FC<EvoUnifiedHeaderShellProps> = ({
  variant = 'app', activeSectionTitle, onBrandClick, showBackButton = false, onBackClick,
  desktopNavItems, rightActions, mobileNavItems, className = '',
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useEvoDialogA11y(Boolean(mobileNavItems) && mobileMenuOpen, () => setMobileMenuOpen(false), drawerRef, closeRef);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 1180px)');
    const closeOnDesktop = () => { if (media.matches) setMobileMenuOpen(false); };
    media.addEventListener('change', closeOnDesktop);
    return () => media.removeEventListener('change', closeOnDesktop);
  }, []);

  return (
    <header className={`evo-unified-header print:hidden ${className}`} data-header-variant={variant}>
      <div className="evo-header-inner">
        <div className="evo-header-brand-area">
          <button type="button" onClick={onBrandClick} className="evo-brand-button" aria-label="EVO LABS Inicio">
            <span className="evo-brand-mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M12 2.5 3.7 7.3v9.4L12 21.5l8.3-4.8V7.3L12 2.5Z" stroke="currentColor" strokeWidth="1.5" />
                <path d="m8 8 4 8 4-8M8.8 12h6.4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <span className="evo-brand-wordmark"><strong><span>EVO</span> LABS</strong><small>ENGINEERING SCHOOL</small></span>
          </button>

          {showBackButton && onBackClick && (
            <button type="button" onClick={onBackClick} className="evo-header-back" title="Volver a la pantalla anterior" aria-label="Volver a la pantalla anterior">
              <ArrowLeft aria-hidden="true" /><span>VOLVER</span>
            </button>
          )}
          {activeSectionTitle && <div className="evo-header-section"><i aria-hidden="true" /><span>{activeSectionTitle}</span></div>}
        </div>

        {desktopNavItems && <div className="evo-header-desktop-nav">{desktopNavItems}</div>}

        <div className="evo-header-actions">
          {rightActions}
          {mobileNavItems && (
            <button type="button" onClick={() => setMobileMenuOpen(true)} className="evo-mobile-menu-button" aria-label="Abrir menú" aria-expanded={mobileMenuOpen} aria-controls={menuId}>
              <Menu aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {mobileNavItems && mobileMenuOpen && typeof document !== 'undefined' && createPortal(
        <div className="evo-mobile-nav-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setMobileMenuOpen(false); }}>
          <div ref={drawerRef} id={menuId} role="dialog" aria-modal="true" aria-label={`Navegación ${variant === 'app' ? 'del campus' : 'pública'} EVO Labs`} className="evo-mobile-nav-drawer" data-evo-platform={variant}>
            <div className="evo-mobile-nav-header">
              <div className="evo-brand-wordmark"><strong><span>EVO</span> LABS</strong><small>MAPA DE NAVEGACIÓN</small></div>
              <button ref={closeRef} type="button" onClick={() => setMobileMenuOpen(false)} className="evo-icon-button" aria-label="Cerrar menú"><X aria-hidden="true" /></button>
            </div>
            <div className="evo-mobile-nav-context">
              <strong>{activeSectionTitle || (variant === 'app' ? 'Campus EVO' : 'Portal público')}</strong>
              Elegí un destino. Tu progreso y el contexto de máquina se conservan al cambiar de sección.
            </div>
            {showBackButton && onBackClick && (
              <button type="button" onClick={() => { setMobileMenuOpen(false); onBackClick(); }} className="evo-button evo-button--secondary mb-3 w-full"><ArrowLeft aria-hidden="true" />Volver a la pantalla anterior</button>
            )}
            <div className="evo-mobile-nav-content" onClick={event => { if ((event.target as HTMLElement).closest('button, a[href]')) setMobileMenuOpen(false); }}>
              {mobileNavItems}
            </div>
          </div>
        </div>, document.body,
      )}
    </header>
  );
};
