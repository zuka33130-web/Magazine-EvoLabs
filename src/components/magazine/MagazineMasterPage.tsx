import React from 'react';
import type { PageTheme } from './tomo01/types';

interface MagazineMasterPageProps {
  pageNumber: number;
  totalPages?: number;
  sectionTitle?: string;
  subSlug?: string;
  accentColor?: string;
  hideHeaderFooter?: boolean;
  isCover?: boolean;
  isBackCover?: boolean;
  theme?: PageTheme;
  className?: string;
  children: React.ReactNode;
  pageId: string;
  editorialId?: string;
  legacyPage?: number;
}

export const MagazineMasterPage: React.FC<MagazineMasterPageProps> = ({
  pageNumber,
  totalPages = 196,
  sectionTitle = 'CUADERNO DE CAMPO',
  subSlug = 'HARDWARE · WINDOWS · EVIDENCIA',
  accentColor = '#FFE600',
  hideHeaderFooter = false,
  isCover = false,
  isBackCover = false,
  theme = 'dark',
  className = '',
  children,
  pageId,
  editorialId,
  legacyPage,
}) => {
  const fullBleed = hideHeaderFooter || isCover || isBackCover;
  return (
    <article
      id={pageId}
      data-page-id={pageId}
      data-editorial-id={editorialId}
      data-legacy-page={legacyPage}
      data-page-number={pageNumber}
      data-is-back-cover={isBackCover ? 'true' : undefined}
      aria-label={`Página ${pageNumber} de ${totalPages}: ${sectionTitle}`}
      className={`a4-magazine-page t01-page t01-page--${theme} ${fullBleed ? 'magazine-cover-page t01-page--bleed' : ''} ${className}`}
      style={{ '--t01-accent': accentColor, boxSizing: 'border-box' } as React.CSSProperties}
    >
      <div className="t01-page__texture" aria-hidden="true" />
      <div className="t01-page__register t01-page__register--tl no-print" aria-hidden="true">+ A4 / 210×297</div>
      <div className="t01-page__register t01-page__register--tr no-print" aria-hidden="true">EVO / ARCHIVO 01 +</div>

      {!fullBleed && (
        <header className="t01-master-header">
          <div className="t01-master-header__brand"><i style={{ backgroundColor: accentColor }} /><strong>EVO LABS</strong><span>MAGAZINE / TOMO 01</span></div>
          <div className="t01-master-header__section"><span>{subSlug}</span><b>{sectionTitle}</b></div>
        </header>
      )}

      <div className={fullBleed ? 't01-page__bleed-body' : 't01-page__body'}>{children}</div>

      {!fullBleed && (
        <footer className="t01-master-footer">
          <div><strong>{String(pageNumber).padStart(3, '0')}</strong><span>/ {String(totalPages).padStart(3, '0')}</span><i>CONOCÉ TU PC</i></div>
          <div><span>NO LO CREAS. COMPRUÉBALO.</span><b>EVO® 2026</b></div>
        </footer>
      )}
    </article>
  );
};
