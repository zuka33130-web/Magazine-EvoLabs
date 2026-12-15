import React from 'react';
import { ArrowUpRight, BookOpen, CheckCircle2, Download, FlaskConical } from 'lucide-react';
import { MagazineMasterPage } from '../MagazineMasterPage';
import { TOMO01_ASSETS, type Tomo01AssetId } from './assets';
import { TOMO01_PAGES } from './content';
import { EditorialBlockView, EvidenceBadge, NotebookButton } from './EditorialPrimitives';
import { LabProtocol } from './LabProtocol';
import { TOMO01_LABS } from './labs';
import { TOMO01_SOURCES } from './sources';
import { TechnicalDiagram } from './TechnicalDiagrams';
import type { DiagramId, Tomo01PageDefinition } from './types';
import './tomo01.css';

const pad = (n: number) => String(n).padStart(2, '0');

const CoverPage: React.FC<{ page: Tomo01PageDefinition }> = ({ page }) => {
  const desktop = TOMO01_ASSETS.desktop;
  const nvme = TOMO01_ASSETS.nvme;
  return (
    <MagazineMasterPage pageId="magazine-page-01" pageNumber={1} isCover hideHeaderFooter theme="dark" className="t01-cover">
      <div className="t01-cover__topline"><span>EDICIÓN COLECCIONABLE · 2026</span><strong>TOMO 01 / 46 PÁGINAS A4</strong></div>
      <header className="t01-cover__brand"><div><span>EVO</span> LABS</div><p>REVISTA DE HARDWARE,<br />SISTEMAS Y EVIDENCIA</p></header>
      <div className="t01-cover__main">
        <section className="t01-cover__copy">
          <span className="t01-cover__issue">01 — MANUAL DE CAMPO</span>
          <h2>CONOCÉ<br />TU <em>PC</em></h2>
          <p className="t01-cover__deck">DE CERO<br />A LABORATORIO</p>
          <p className="t01-cover__intro">Antes de optimizarla, descubrí qué máquina tenés realmente.</p>
          <strong className="t01-cover__slogan">NO LO CREAS.<br />COMPRUÉBALO.</strong>
          <div className="t01-cover__barcode" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        </section>
        <figure className="t01-cover__photo">
          <img src={desktop.src} width={desktop.width} height={desktop.height} alt={desktop.alt} fetchPriority="high" />
          <span className="t01-cover__photo-label">HARDWARE REAL<br /><b>NO UNA MAQUETA</b></span>
          <figcaption>{desktop.shortCredit} · ejemplo histórico/transicional</figcaption>
        </figure>
        <aside className="t01-cover__rail">
          <div><b>01</b><span>ARQUITECTURA<br /><small>Topología y memoria</small></span></div>
          <div><b>02</b><span>FPS & LATENCIA<br /><small>Frametime y cola</small></span></div>
          <div><b>03</b><span>POTENCIA & CALOR<br /><small>Límites sostenidos</small></span></div>
          <div><b>04</b><span>WINDOWS<br /><small>Dossier reversible</small></span></div>
          <div><b>05</b><span>MÉTODO A/B<br /><small>8 mitos · 9 labs</small></span></div>
        </aside>
      </div>
      <div className="t01-cover__component">
        <img src={nvme.src} width={nvme.width} height={nvme.height} alt={nvme.alt} />
        <div><span>PIEZA DOCUMENTAL / M.2 2280</span><strong>La etiqueta no es el benchmark.</strong><small>{nvme.shortCredit}</small></div>
      </div>
      <footer className="t01-cover__footer"><span>7 CAPÍTULOS</span><span>17 PROTOCOLOS COMPLETOS</span><span>POWERSHELL + BITÁCORA LOCAL</span><strong>EVO LABS®</strong></footer>
    </MagazineMasterPage>
  );
};

const INDEX_GROUPS = [
  { title: 'Apertura & método', range: '01—07', pages: TOMO01_PAGES.slice(0, 7) },
  { title: 'Fundamentos & Cap. I', range: '08—14', pages: TOMO01_PAGES.slice(7, 14) },
  { title: 'Cap. II—V & mitos', range: '15—26', pages: TOMO01_PAGES.slice(14, 26) },
  { title: 'Dossier Windows', range: '27—38', pages: TOMO01_PAGES.slice(26, 38) },
  { title: 'Diagnóstico, método & cierre', range: '39—46', pages: TOMO01_PAGES.slice(38, 46) },
];

function pageTag(item: Tomo01PageDefinition) {
  if (item.labId?.includes('-M')) return 'MITO';
  if (item.labId) return 'LAB';
  if (item.kind === 'chapter') return 'CAP';
  if (item.kind === 'sources') return 'REF';
  return 'LEER';
}

const IndexPage: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => (
  <>
    <PageHeading page={page} />
    <div className="t01-index">
      {[INDEX_GROUPS.slice(0, 3), INDEX_GROUPS.slice(3)].map((groups, column) => <div className="t01-index__column" key={column}>{groups.map((group) => (
        <section key={group.title} className="t01-index__group">
          <header><h3>{group.title}</h3><span>{group.range}</span></header>
          <div>{group.pages.map((item) => (
            <button key={item.number} type="button" data-page-target={item.number} onClick={() => onSelectPage?.(item.number)} className="t01-index__item" aria-label={`Ir a página ${item.number}: ${item.navTitle}`}>
              <b>{pad(item.number)}</b><span>{item.navTitle.replace(/^EVO‑[LM]\d+ · /, '').replace(/^Cap\. [IV]+ · /, '').replace(/^Capítulo [IV]+ · /, '')}</span><small>{pageTag(item)}</small><ArrowUpRight size={11} className="no-print" />
            </button>
          ))}</div>
        </section>
      ))}</div>)}
    </div>
    <section className="t01-index__labs">
      <div><FlaskConical size={18} /><span><strong>RUTA DE LABORATORIO</strong> · 9 laboratorios + 8 expedientes con 14 campos, comando explicado, reversión y registro A/B.</span></div>
      <p>{Object.values(TOMO01_LABS).sort((a, b) => a.page - b.page).map((lab) => <a key={lab.id} href={`#magazine-page-${pad(lab.page)}`} onClick={(e) => { if (onSelectPage) { e.preventDefault(); onSelectPage(lab.page); } }}><b>{lab.id}</b> p.{pad(lab.page)}</a>)}</p>
    </section>
  </>
);

const ChapterPage: React.FC<{ page: Tomo01PageDefinition }> = ({ page }) => {
  const chapter = page.chapter!;
  const isPhoto = Object.prototype.hasOwnProperty.call(TOMO01_ASSETS, chapter.visual);
  const asset = isPhoto ? TOMO01_ASSETS[chapter.visual as Tomo01AssetId] : null;
  return (
    <div className="t01-chapter">
      <div className="t01-chapter__number" aria-hidden="true">{chapter.number}</div>
      <header className="t01-chapter__head"><span>{page.eyebrow}</span><h2>{page.title}</h2><p>{chapter.question}</p></header>
      <div className={`t01-chapter__visual ${asset ? 'is-photo' : ''}`}>
        {asset ? <figure><img src={asset.src} srcSet={`${asset.thumb} 260w, ${asset.src} ${asset.width}w`} sizes="700px" width={asset.width} height={asset.height} alt={asset.alt} /><figcaption>{asset.shortCredit}</figcaption></figure>
          : <TechnicalDiagram id={chapter.visual as DiagramId} />}
      </div>
      <div className="t01-chapter__stats">{chapter.stats.map((stat) => <div key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong>{stat.note && <small>{stat.note}</small>}</div>)}</div>
      <div className="t01-chapter__prose">{chapter.paragraphs.map((text, i) => <p key={i}>{text}</p>)}</div>
      <footer className="t01-chapter__next"><span>EN ESTE CAPÍTULO</span><div>{TOMO01_PAGES.filter((p) => p.number > page.number && p.number <= page.number + 4 && p.kind !== 'chapter').map((p) => <a key={p.number} href={`#magazine-page-${pad(p.number)}`}><b>{pad(p.number)}</b>{p.navTitle.replace(/^EVO‑[LM]\d+ · /, '')}</a>)}</div></footer>
    </div>
  );
};

const SourcesPage: React.FC<{ page: Tomo01PageDefinition }> = ({ page }) => (
  <div className="t01-sources-page">
    <PageHeading page={page} compact />
    <div className="t01-sources__notice"><BookOpen size={16} /><p><strong>Criterio:</strong> normas y documentación definen capacidades; no certifican tu unidad. URLs activas al corte {page.eyebrow.match(/\d{2} [A-Z]{3} \d{4}/)?.[0] || '12 DIC 2026'}. Registro ampliado: <code>docs/education/TOMO01_REFERENCES.md</code>.</p></div>
    <div className="t01-sources__grid">
      {TOMO01_SOURCES.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noopener noreferrer" className="t01-source"><b>{source.id}</b><span><strong>{source.title}</strong><small>{source.organism} · {source.use}</small></span><ArrowUpRight size={10} /></a>)}
    </div>
    <section className="t01-credits">
      <h3>FOTOGRAFÍA DOCUMENTAL · LICENCIAS Y DERIVADOS</h3>
      <p>Conversión WebP, orientación EXIF, reescalado proporcional sin recorte de archivo y miniaturas. Los derivados BY‑SA conservan su licencia. Ficha completa y SHA‑256 en <code>src/assets/images/tomo01/</code>. Marcas visibles: sólo descriptivas.</p>
      <div>{Object.values(TOMO01_ASSETS).map((asset) => <a key={asset.id} href={asset.sourceUrl} target="_blank" rel="noopener noreferrer"><strong>{asset.author}</strong><span>{asset.license}</span><small>{asset.alt.split(',')[0]}</small></a>)}</div>
    </section>
    <section className="t01-colophon"><span><b>DIAGRAMAS</b> 13 SVG originales EVO; cálculos/escenarios rotulados.</span><span><b>TIPOGRAFÍAS</b> Epilogue, Plus Jakarta Sans y JetBrains Mono · Fontsource local · OFL.</span><span><b>EDICIÓN</b> Español rioplatense · A4 210×297 mm · v2.0.</span></section>
  </div>
);

const BackCover: React.FC<{ onOpenInteractive?: () => void; onDownloadPdf?: () => void }> = ({ onOpenInteractive, onDownloadPdf }) => (
  <MagazineMasterPage pageId="magazine-page-46" pageNumber={46} isBackCover hideHeaderFooter theme="dark" className="t01-back">
    <header className="t01-back__brand"><span>EVO</span> LABS <small>ARCHIVO TÉCNICO / TOMO 01</small></header>
    <div className="t01-back__hero">
      <span>EL MÉTODO NO TERMINA EN LA ÚLTIMA PÁGINA.</span>
      <h2>MENOS MITOS.<br />MÁS <em>PRUEBAS.</em></h2>
      <p>Tu hardware no necesita otra lista de trucos. Necesita una pregunta precisa, una condición A honesta y el coraje de anotar cuando B no mejora nada.</p>
      <strong>NO LO CREAS.<br />COMPRUÉBALO.</strong>
    </div>
    <div className="t01-back__photos">{(['mini', 'laptop', 'desktop'] as Tomo01AssetId[]).map((id) => { const asset = TOMO01_ASSETS[id]; return <figure key={id}><img src={asset.thumb} width="260" height="190" alt={asset.alt} /><figcaption>{asset.shortCredit}</figcaption></figure>; })}</div>
    <div className="t01-back__checks"><span><CheckCircle2 size={15} />46 páginas · A4</span><span><CheckCircle2 size={15} />32 fuentes primarias</span><span><CheckCircle2 size={15} />17 protocolos reversibles</span><span><CheckCircle2 size={15} />Bitácora local exportable</span></div>
    <div className="t01-back__actions no-print"><NotebookButton label="Exportar mi bitácora" />{onOpenInteractive && <button type="button" onClick={onOpenInteractive}><FlaskConical size={15} />Continuar en Academy</button>}{onDownloadPdf && <button type="button" onClick={onDownloadPdf}><Download size={15} />Descargar PDF editorial</button>}</div>
    <footer className="t01-back__footer"><div><b>EVO LABS</b><span>CONOCIMIENTO QUE SE DEMUESTRA.</span></div><div><span>EDICIÓN 2026 · ES‑AR</span><b>01 / CONOCÉ TU PC</b></div></footer>
  </MagazineMasterPage>
);

const PageHeading: React.FC<{ page: Tomo01PageDefinition; compact?: boolean }> = ({ page, compact = false }) => (
  <header className={`t01-page-heading ${compact ? 'is-compact' : ''}`}>
    <div className="t01-page-heading__meta"><span>{page.eyebrow}</span>{page.evidence && <EvidenceBadge kind={page.evidence} />}</div>
    <h2>{page.title}</h2>
    {page.subtitle && <p>{page.subtitle}</p>}
  </header>
);

export interface Tomo01PageProps {
  page: Tomo01PageDefinition;
  onSelectPage?: (pageNumber: number) => void;
  onOpenInteractive?: () => void;
  onDownloadPdf?: () => void;
}

export const Tomo01Page: React.FC<Tomo01PageProps> = ({ page, onSelectPage, onOpenInteractive, onDownloadPdf }) => {
  if (page.kind === 'cover') return <CoverPage page={page} />;
  if (page.kind === 'back') return <BackCover onOpenInteractive={onOpenInteractive} onDownloadPdf={onDownloadPdf} />;
  const lab = page.labId ? TOMO01_LABS[page.labId] : null;
  return (
    <MagazineMasterPage
      pageId={`magazine-page-${pad(page.number)}`}
      pageNumber={page.number}
      totalPages={46}
      sectionTitle={page.section}
      subSlug={page.kind === 'lab' ? 'PROTOCOLO / EVIDENCIA LOCAL' : 'HARDWARE · WINDOWS · MÉTODO'}
      accentColor={page.accent}
      theme={page.theme}
      className={`t01-page--${page.kind} t01-layout--${page.layout || 'grid'}`}
    >
      {lab ? <LabProtocol lab={lab} /> : page.kind === 'index' ? <IndexPage page={page} onSelectPage={onSelectPage} /> : page.kind === 'chapter' ? <ChapterPage page={page} /> : page.kind === 'sources' ? <SourcesPage page={page} /> : (
        <>
          <PageHeading page={page} />
          <div className="t01-editorial-grid">{page.blocks?.map((block, index) => <EditorialBlockView key={index} block={block} page={page.number} />)}</div>
        </>
      )}
    </MagazineMasterPage>
  );
};
