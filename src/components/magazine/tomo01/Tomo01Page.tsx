import React from 'react';
import { ArrowUpRight, BookOpen, CheckCircle2, Download, FlaskConical, ShieldCheck, TerminalSquare } from 'lucide-react';
import { MagazineMasterPage } from '../MagazineMasterPage';
import { TOMO01_ASSETS, type Tomo01AssetId } from './assets';
import { TOMO01_PAGE_COUNT, TOMO01_PAGES } from './content';
import { TOMO01_BACK_COVER_PAGE, TOMO01_BLOCKS, TOMO01_INDEX_PAGE } from './curriculum';
import { EditorialBlockView, EvidenceBadge, NotebookButton } from './EditorialPrimitives';
import { LabProtocol } from './LabProtocol';
import { EvaluationPageView } from './EvaluationPages';
import { ConceptIndexPageView, GlossaryPageView, LabIndexPageView, ModuleOpeningPedagogy, OrientationPageView, PassportPageView, PhotoCreditsPageView, VectorColophonPageView } from './LearningPages';
import { TOMO01_EVALUATION_BY_ID } from './learning/evaluations';
import { LearningUnitView } from './UnitPrimitives';
import { TOMO01_UNIT_BY_ID } from './learning/units';
import { TOMO01_LABS } from './labs';
import { TOMO01_SOURCE_GROUPS, TOMO01_SOURCES } from './sources';
import { TechnicalDiagram } from './TechnicalDiagrams';
import type { DiagramId, Tomo01PageDefinition } from './types';
import './tomo01.css';
import './lab-pedagogy.css';

const pad = (n: number) => String(n).padStart(3, '0');
const cleanTitle = (title: string) => title.replace(/^EVO‑[LM]\d+ · /, '').replace(/^Cap\. [IVX]+ · /, '').replace(/^Capítulo [IVX]+ · /, '');

const internalLink = (page: number, onSelectPage?: (page: number) => void) => ({
  href: `#magazine-page-${pad(page)}`,
  'data-page-target': page,
  onClick: (event: React.MouseEvent<HTMLAnchorElement>) => { if (onSelectPage) { event.preventDefault(); onSelectPage(page); } },
});

const CoverPage: React.FC<{ page: Tomo01PageDefinition }> = ({ page }) => {
  const desktop = TOMO01_ASSETS.desktop;
  const nvme = TOMO01_ASSETS.nvme;
  return (
    <MagazineMasterPage pageId="magazine-page-001" editorialId={page.id} legacyPage={page.legacyPage} pageNumber={1} totalPages={TOMO01_PAGE_COUNT} isCover hideHeaderFooter theme="dark" className="t01-cover">
      <div className="t01-cover__topline"><span>EDICIÓN INTEGRAL COLECCIONABLE · 2026</span><strong>TOMO 01 / {TOMO01_PAGE_COUNT} PÁGINAS A4</strong></div>
      <header className="t01-cover__brand"><div><span>EVO</span> LABS</div><p>REVISTA DE HARDWARE,<br />SISTEMAS Y EVIDENCIA</p></header>
      <div className="t01-cover__main">
        <section className="t01-cover__copy">
          <span className="t01-cover__issue">01 — MANUAL DE CAMPO Y LABORATORIO</span>
          <h2>CONOCÉ<br />TU <em>PC</em></h2>
          <p className="t01-cover__deck">DE CERO<br />A LABORATORIO</p>
          <p className="t01-cover__intro">Antes de optimizarla, entendé cada pieza, cada cola y cada límite.</p>
          <strong className="t01-cover__slogan">NO LO CREAS.<br />COMPRUÉBALO.</strong>
          <div className="t01-cover__barcode" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /><i /></div>
        </section>
        <figure className="t01-cover__photo">
          <img src={desktop.src} width={desktop.width} height={desktop.height} alt={desktop.alt} fetchPriority="high" />
          <span className="t01-cover__photo-label">HARDWARE REAL<br /><b>NO UNA MAQUETA</b></span>
          <figcaption>{desktop.shortCredit} · ejemplo histórico/transicional</figcaption>
        </figure>
        <aside className="t01-cover__rail">
          <div><b>01</b><span>HARDWARE<br /><small>CPU · RAM · GPU · placa</small></span></div>
          <div><b>02</b><span>DATOS & ENERGÍA<br /><small>SSD · PSU · calor</small></span></div>
          <div><b>03</b><span>WINDOWS<br /><small>Memoria · drivers · eventos</small></span></div>
          <div><b>04</b><span>GAMING<br /><small>Frames · cola · latencia</small></span></div>
          <div><b>05</b><span>MÉTODO A/B<br /><small>26 pliegos · 7 etapas</small></span></div>
        </aside>
      </div>
      <div className="t01-cover__component">
        <img src={nvme.src} width={nvme.width} height={nvme.height} alt={nvme.alt} />
        <div><span>PIEZA DOCUMENTAL / M.2 2280</span><strong>La etiqueta no es el benchmark.</strong><small>{nvme.shortCredit}</small></div>
      </div>
      <footer className="t01-cover__footer"><span>15 MÓDULOS · 73 UNIDADES</span><span>26 PROTOCOLOS · 52 CARAS</span><span>7 EVALUACIONES · 253 CONCEPTOS</span><strong>EVO LABS®</strong></footer>
    </MagazineMasterPage>
  );
};

function pageTag(item: Tomo01PageDefinition) {
  if (item.labId?.includes('-M')) return 'MITO';
  if (item.labId) return 'LAB';
  if (item.kind === 'chapter') return 'CAP';
  if (item.kind === 'sources') return 'REF';
  if (item.kind === 'worksheet') return 'FICHA';
  if (item.kind === 'unit') return 'UNIDAD';
  if (item.kind === 'checkpoint') return 'EVAL';
  if (item.kind === 'orientation') return 'RUTA';
  return 'LEER';
}
function folioRange(item: Tomo01PageDefinition) {
  const next = TOMO01_PAGES[item.number];
  const paired = item.labPart === 'A' || Boolean(next && ((item.unitId && next.unitId === item.unitId) || (item.checkpointId && next.checkpointId === item.checkpointId)));
  return paired ? `${pad(item.number)}–${pad(item.number + 1)}` : pad(item.number);
}

const IndexPage: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => {
  const firstIds = ['00', '01', '02', '03', '04', '05', '06', '07', '08', '09', '10'];
  const blocks = TOMO01_BLOCKS.filter((block) => (page.indexPart === 1 ? firstIds.includes(block.id) : !firstIds.includes(block.id))).map((block) => ({
    ...block,
    pages: TOMO01_PAGES.filter((item) => item.blockId === block.id && item.labPart !== 'B' && item.unitPage !== 2 && item.checkpointPart !== 2),
  })).filter((block) => block.pages.length);
  const total = blocks.reduce((sum, block) => sum + block.pages.length + 1, 0);
  let running = 0; let split = 1; let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < blocks.length; i += 1) {
    running += blocks[i - 1].pages.length + 1;
    const difference = Math.abs(total / 2 - running);
    if (difference < best) { best = difference; split = i; }
  }
  const columns = [blocks.slice(0, split), blocks.slice(split)];
  const labIds = new Set(blocks.flatMap((block) => block.pages.map((item) => item.labId).filter(Boolean)));
  const labs = Object.values(TOMO01_LABS).filter((lab) => labIds.has(lab.id)).sort((a, b) => a.page - b.page);
  return <>
    <PageHeading page={page} compact />
    <div className="t01-index t01-index--integral">
      {columns.map((groups, column) => <div className="t01-index__column" key={column}>{groups.map((group) => {
        const first = group.pages[0].number; const lastEntry = TOMO01_PAGES.filter((item) => item.blockId === group.id).at(-1)!;
        return <section key={group.id} className="t01-index__group">
          <header><h3>{group.shortTitle}</h3><span>{pad(first)}—{pad(lastEntry.number)}</span></header>
          <div>{group.pages.map((item) => (
            <button key={item.id} type="button" data-page-target={item.number} data-editorial-target={item.id} onClick={() => onSelectPage?.(item.number)} className="t01-index__item" aria-label={`Ir a página ${item.number}: ${item.navTitle}`}>
              <b>{folioRange(item)}</b><span>{cleanTitle(item.navTitle)}</span><small>{pageTag(item)}</small><ArrowUpRight size={11} className="no-print" />
            </button>
          ))}</div>
        </section>;
      })}</div>)}
    </div>
    <section className="t01-index__labs">
      <div><FlaskConical size={18} /><span><strong>RUTA DE LABORATORIO · {page.indexPart === 1 ? 'I' : 'II'}</strong> Cada protocolo ocupa dos caras consecutivas: A diseña/ejecuta; B interpreta y registra con contrato 16/16.</span></div>
      <p>{labs.map((lab) => <a key={lab.id} {...internalLink(lab.page, onSelectPage)}><b>{lab.id}</b> {pad(lab.page)}–{pad(lab.page + 1)}</a>)}</p>
    </section>
  </>;
};

const CommandIndexPage: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => {
  const entries = [
    ...Object.values(TOMO01_LABS).map((lab) => ({ id: lab.id, page: lab.page, title: lab.command.title, privilege: lab.command.privilege, mode: lab.command.mode, kind: lab.kind === 'Expediente Mito' ? 'MITO' : 'LAB' })),
    ...TOMO01_PAGES.flatMap((item) => (item.blocks || []).filter((block) => block.type === 'command').map((block) => ({ id: item.id, page: item.number, title: block.type === 'command' ? block.command.title : '', privilege: block.type === 'command' ? block.command.privilege : '', mode: block.type === 'command' ? block.command.mode : '', kind: 'TEORÍA' }))),
  ].sort((a, b) => a.page - b.page);
  return <div className="t01-command-index">
    <PageHeading page={page} compact />
    <div className="t01-command-index__legend"><TerminalSquare size={16} /><p><strong>Lectura de permisos:</strong> USUARIO = sin elevación · ADMIN = token elevado sólo si la tarea lo exige. <strong>R</strong> sólo lectura · <strong>E</strong> escribe evidencia local. Ningún comando del índice borra servicios, formatea discos ni modifica BCD por sí solo.</p></div>
    <div className="t01-command-index__grid">{entries.map((entry, index) => <a key={`${entry.id}-${index}`} {...internalLink(entry.page, onSelectPage)} className="t01-command-index__item">
      <b>{pad(entry.page)}</b><span><strong>{entry.id.startsWith('EVO-') ? `${entry.id} · ` : ''}{entry.title}</strong><small>{entry.kind} · {entry.privilege === 'Administrador' ? 'ADMIN' : 'USUARIO'} · {entry.mode === 'Solo lectura' ? 'R' : 'E'}</small></span><ArrowUpRight size={10} />
    </a>)}</div>
    <aside className="t01-command-index__safety"><ShieldCheck size={18} /><p><strong>Antes de copiar:</strong> leé el bloque “Qué hace y qué no” en la página destino. Los placeholders se editan conscientemente; DiskSpd nunca apunta a un disco raw; una exportación del Registro no es un backup completo.</p></aside>
  </div>;
};

const ChapterPage: React.FC<{ page: Tomo01PageDefinition; onSelectPage?: (page: number) => void }> = ({ page, onSelectPage }) => {
  const chapter = page.chapter!;
  const isPhoto = Object.prototype.hasOwnProperty.call(TOMO01_ASSETS, chapter.visual);
  const asset = isPhoto ? TOMO01_ASSETS[chapter.visual as Tomo01AssetId] : null;
  const next = TOMO01_PAGES.filter((item) => item.blockId === page.blockId && item.number > page.number && item.kind !== 'chapter' && item.labPart !== 'B').slice(0, 4);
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
      <ModuleOpeningPedagogy page={page} onSelectPage={onSelectPage} />
      <footer className="t01-chapter__next"><span>EN ESTE BLOQUE</span><div>{next.map((item) => <a key={item.id} {...internalLink(item.number, onSelectPage)}><b>{pad(item.number)}</b>{cleanTitle(item.navTitle)}</a>)}</div></footer>
    </div>
  );
};

const SourcesPage: React.FC<{ page: Tomo01PageDefinition }> = ({ page }) => {
  const group = page.sourcesPart || 1;
  const sources = TOMO01_SOURCES.filter((source) => source.group === group);
  return <div className="t01-sources-page">
    <PageHeading page={page} compact />
    <div className="t01-sources__notice"><BookOpen size={16} /><p><strong>{TOMO01_SOURCE_GROUPS[group]}.</strong> Normas y documentación definen capacidades; no certifican tu unidad. URLs registradas al corte 12 DIC 2026. Cruce y versiones: <code>docs/education/TOMO01_REFERENCES.md</code>.</p></div>
    <div className="t01-sources__grid t01-sources__grid--integral">
      {sources.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noopener noreferrer" className="t01-source"><b>{source.id}</b><span><strong>{source.title}</strong><small>{source.organism} · {source.use}</small><code className="t01-source__url">{source.url.replace(/^https?:\/\//, '')}</code></span><ArrowUpRight size={10} /></a>)}
    </div>
    <footer className="t01-source-page__foot"><span>GRUPO {group}/4 · {sources.length} REFERENCIAS</span><span>Las versiones web vivas se identifican por documento/vista y fecha de consulta.</span></footer>
  </div>;
};

const CreditsPage: React.FC<{ page: Tomo01PageDefinition }> = ({ page }) => <div className="t01-credits-page"><PageHeading page={page} compact /><VectorColophonPageView /></div>;

const BackCover: React.FC<{ page: Tomo01PageDefinition; onOpenInteractive?: () => void; onDownloadPdf?: () => void }> = ({ page, onOpenInteractive, onDownloadPdf }) => (
  <MagazineMasterPage pageId={`magazine-page-${TOMO01_BACK_COVER_PAGE}`} editorialId={page.id} legacyPage={page.legacyPage} pageNumber={TOMO01_BACK_COVER_PAGE} totalPages={TOMO01_PAGE_COUNT} isBackCover hideHeaderFooter theme="dark" className="t01-back">
    <header className="t01-back__brand"><span>EVO</span> LABS <small>ARCHIVO TÉCNICO / TOMO 01</small></header>
    <div className="t01-back__hero">
      <span>EL MÉTODO NO TERMINA EN LA ÚLTIMA PÁGINA.</span>
      <h2>MENOS MITOS.<br />MÁS <em>PRUEBAS.</em></h2>
      <p>Tu hardware no necesita otra lista de trucos. Necesita una pregunta precisa, una condición A honesta y el coraje de anotar cuando B no mejora nada.</p>
      <strong>NO LO CREAS.<br />COMPRUÉBALO.</strong>
    </div>
    <div className="t01-back__photos">{(['mini', 'laptop', 'desktop'] as Tomo01AssetId[]).map((id) => { const asset = TOMO01_ASSETS[id]; return <figure key={id}><img src={asset.src} width={asset.width} height={asset.height} alt={asset.alt} /><figcaption>{asset.shortCredit}</figcaption></figure>; })}</div>
    <div className="t01-back__checks"><span><CheckCircle2 size={15} />{TOMO01_PAGE_COUNT} páginas · A4</span><span><CheckCircle2 size={15} />60 fuentes primarias</span><span><CheckCircle2 size={15} />26 pliegos · 52 caras</span><span><CheckCircle2 size={15} />73 unidades · 20 competencias · bitácora v2</span></div>
    <div className="t01-back__actions no-print"><NotebookButton label="Exportar mi bitácora" />{onOpenInteractive && <button type="button" onClick={onOpenInteractive}><FlaskConical size={15} />Continuar en Academy</button>}{onDownloadPdf && <button type="button" onClick={onDownloadPdf}><Download size={15} />Descargar PDF editorial</button>}</div>
    <footer className="t01-back__footer"><div><b>EVO LABS</b><span>CONOCIMIENTO QUE SE DEMUESTRA.</span></div><div><span>EDICIÓN INTEGRAL 2026 · ES‑AR</span><b>01 / CONOCÉ TU PC</b></div></footer>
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
  if (page.kind === 'back') return <BackCover page={page} onOpenInteractive={onOpenInteractive} onDownloadPdf={onDownloadPdf} />;
  const lab = page.labId ? TOMO01_LABS[page.labId] : null;
  const unit = page.unitId ? TOMO01_UNIT_BY_ID.get(page.unitId) : undefined;
  const assessment = page.checkpointId ? TOMO01_EVALUATION_BY_ID.get(page.checkpointId) : undefined;
  return (
    <MagazineMasterPage
      pageId={`magazine-page-${pad(page.number)}`}
      editorialId={page.id}
      legacyPage={page.legacyPage}
      pageNumber={page.number}
      totalPages={TOMO01_PAGE_COUNT}
      sectionTitle={page.section}
      subSlug={page.kind === 'lab' ? `PLIEGO ${page.labPart}/2 · EVIDENCIA LOCAL` : page.kind === 'unit' ? `${page.unitId} · APRENDER → PRACTICAR → DEMOSTRAR` : page.kind === 'checkpoint' ? `${page.checkpointId} · EVALUACIÓN CON EVIDENCIA` : 'HARDWARE · WINDOWS · MÉTODO'}
      accentColor={page.accent}
      theme={page.theme}
      className={`t01-page--${page.kind} t01-layout--${page.layout || 'grid'} t01-page-id--${page.id}`}
    >
      {unit ? <><PageHeading page={page} compact /><LearningUnitView unit={unit} part={page.unitPage || 1} onSelectPage={onSelectPage} /></>
        : lab ? <LabProtocol lab={lab} part={page.labPart || 'A'} onSelectPage={onSelectPage} />
        : assessment ? <><PageHeading page={page} compact /><EvaluationPageView assessment={assessment} part={page.checkpointPart || 1} /></>
        : page.kind === 'orientation' ? <OrientationPageView page={page} onSelectPage={onSelectPage} />
        : page.kind === 'passport' ? <><PageHeading page={page} compact /><PassportPageView page={page} onSelectPage={onSelectPage} /></>
        : page.kind === 'concept-index' ? <><PageHeading page={page} compact /><ConceptIndexPageView page={page} onSelectPage={onSelectPage} /></>
        : page.kind === 'glossary' ? <><PageHeading page={page} compact /><GlossaryPageView page={page} onSelectPage={onSelectPage} /></>
        : page.kind === 'photo-credits' ? <><PageHeading page={page} compact /><PhotoCreditsPageView /></>
        : page.kind === 'lab-index' ? <><PageHeading page={page} compact /><LabIndexPageView onSelectPage={onSelectPage} /></>
        : page.kind === 'command-index' ? <CommandIndexPage page={page} onSelectPage={onSelectPage} />
        : page.kind === 'index' ? <IndexPage page={page} onSelectPage={onSelectPage} />
            : page.kind === 'chapter' ? <ChapterPage page={page} onSelectPage={onSelectPage} />
              : page.kind === 'sources' ? <SourcesPage page={page} />
                : page.kind === 'credits' ? <CreditsPage page={page} /> : (
                  <>
                    <PageHeading page={page} />
                    <div className="t01-editorial-grid">{page.blocks?.map((block, index) => <EditorialBlockView key={index} block={block} page={page.number} />)}</div>
                  </>
                )}
    </MagazineMasterPage>
  );
};
