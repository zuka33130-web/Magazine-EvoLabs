import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Columns2, Download, ExternalLink,
  FileArchive, FileJson, FileSpreadsheet, FlaskConical, Layers, LoaderCircle,
  NotebookPen, Printer, Rows3, Square, Trash2, X,
} from 'lucide-react';
import { TOMO01_PAGE_COUNT, TOMO01_PAGES, validateTomo01Matrix } from './tomo01/content';
import { clearEvidenceSnapshot, downloadEvidence, readEvidenceSnapshot, TOMO01_EVIDENCE_EVENT, TOMO01_NOTEBOOK_EVENT, type EvidenceEntry } from './tomo01/evidenceStore';
import { downloadOfflineMagazine } from './tomo01/offlineExport';
import { Tomo01Page } from './tomo01/Tomo01Page';
import { TOMO01_EDITORIAL_PDF, TOMO01_EDITORIAL_PDF_FILENAME } from '../../data/tomo01Editorial';

validateTomo01Matrix();

interface EvoMagazineViewProps {
  onBackToApp?: () => void;
  onBackToTomo01?: () => void;
  onOpenInteractive?: () => void;
  onOpenLab?: () => void;
  initialPage?: number;
}

type ViewMode = 'continuous' | 'single' | 'spread';
const clampPage = (page: number) => Math.max(1, Math.min(TOMO01_PAGE_COUNT, page));
const pad = (n: number) => String(n).padStart(2, '0');
const EDITORIAL_PDF_URL = `${import.meta.env.BASE_URL || '/'}${TOMO01_EDITORIAL_PDF.slice(1)}`.replace(/([^:]\/)\/+/g, '$1');

function initialPageFromLocation(fallback: number) {
  try {
    const query = Number(new URLSearchParams(window.location.search).get('page'));
    if (Number.isInteger(query) && query >= 1 && query <= TOMO01_PAGE_COUNT) return query;
    const hash = window.location.hash.match(/magazine-page-(\d{1,2})/);
    if (hash) return clampPage(Number(hash[1]));
  } catch { /* fallback */ }
  return clampPage(fallback);
}

async function waitForEditorialAssets(root: HTMLElement | null) {
  if (document.fonts?.ready) await document.fonts.ready;
  const images = root ? Array.from(root.querySelectorAll('img')) : [];
  await Promise.all(images.map(async (image) => {
    if (!image.complete) await new Promise<void>((resolve) => { image.addEventListener('load', () => resolve(), { once: true }); image.addEventListener('error', () => resolve(), { once: true }); });
    try { await image.decode(); } catch { /* broken image is caught by QA; do not deadlock print */ }
  }));
  await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
}

function useWideSpread() {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1680px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(min-width: 1680px)');
    const update = () => setWide(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return wide;
}

const NotebookDrawer: React.FC<{ onClose: () => void; onOffline: () => void; busy: boolean }> = ({ onClose, onOffline, busy }) => {
  const [entries, setEntries] = useState<EvidenceEntry[]>(readEvidenceSnapshot);
  const [filter, setFilter] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const sync = () => setEntries(readEvidenceSnapshot());
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener(TOMO01_EVIDENCE_EVENT, sync);
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = oldOverflow; window.removeEventListener(TOMO01_EVIDENCE_EVENT, sync); window.removeEventListener('keydown', key); previous?.focus(); };
  }, [onClose]);
  const filtered = useMemo(() => entries.filter((entry) => `${entry.key} ${entry.value}`.toLowerCase().includes(filter.toLowerCase())), [entries, filter]);
  return (
    <div className="t01-drawer-backdrop no-print" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="t01-drawer" role="dialog" aria-modal="true" aria-labelledby="t01-notebook-title">
        <header className="t01-drawer__head"><div><h2 id="t01-notebook-title">Mi bitácora de evidencia</h2><p>{entries.length} campos guardados sólo en este navegador · sin cuenta ni envío</p></div><button ref={closeRef} type="button" className="t01-icon-button" onClick={onClose} aria-label="Cerrar bitácora"><X size={18} /></button></header>
        <div className="t01-drawer__body">
          <div className="t01-drawer__actions">
            <button type="button" className="t01-tool-button" onClick={() => downloadEvidence('json')} disabled={!entries.length}><FileJson size={15} />Exportar JSON</button>
            <button type="button" className="t01-tool-button" onClick={() => downloadEvidence('csv')} disabled={!entries.length}><FileSpreadsheet size={15} />Exportar CSV</button>
            <button type="button" className="t01-tool-button" onClick={onOffline} disabled={busy}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : <FileArchive size={15} />}Archivo offline</button>
          </div>
          <p className="t01-drawer__note"><strong>Privacidad y respaldo:</strong> localStorage pertenece a este origen y navegador. Exportá tu bitácora antes de borrar datos del sitio. Los archivos exportados declaran <code>physicalWindowsHardwareValidated: false</code>: completar campos no acredita hardware físico por sí solo.</p>
          <label className="t01-field"><span>Filtrar por laboratorio, campo o valor</span><input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Ej.: EVO-M04 o frametime" style={{ height: 40, background: '#081018', color: '#fff' }} /></label>
          <div className="t01-drawer__entries" style={{ marginTop: 12 }}>
            {filtered.length ? filtered.map((entry) => <div className="t01-drawer__entry" key={entry.key}><b>{entry.key}</b><span>{entry.value}</span></div>) : <div className="t01-drawer__empty">{entries.length ? 'Ningún campo coincide con el filtro.' : 'Todavía no completaste campos. Abrí cualquier laboratorio o la ficha de página 14 para empezar.'}</div>}
          </div>
          {entries.length > 0 && <button type="button" className="t01-tool-button" style={{ marginTop: 12, color: confirmClear ? '#071019' : '#ffac96', background: confirmClear ? '#ffac96' : undefined }} onClick={() => { if (confirmClear) { clearEvidenceSnapshot(); setEntries([]); setConfirmClear(false); } else { setConfirmClear(true); window.setTimeout(() => setConfirmClear(false), 4000); } }}><Trash2 size={14} />{confirmClear ? 'Confirmar: borrar todos los campos locales' : 'Vaciar bitácora local'}</button>}
          <div className="t01-print-help"><strong>Dos PDF, dos propósitos</strong><b>PDF editorial:</b> edición A4 preflightada sin tus datos, lista para descargar. <b>Imprimir con mis datos:</b> abre el diálogo del navegador con los valores actuales. Elegí A4 vertical · escala 100% · márgenes ninguno · gráficos de fondo activados.</div>
        </div>
      </section>
    </div>
  );
};

export const EvoMagazineView: React.FC<EvoMagazineViewProps> = ({ onBackToApp, onBackToTomo01, onOpenInteractive, onOpenLab, initialPage = 1 }) => {
  const [currentPage, setCurrentPage] = useState(() => initialPageFromLocation(initialPage));
  const [viewMode, setViewMode] = useState<ViewMode>('continuous');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [busy, setBusy] = useState<'print' | 'offline' | null>(null);
  const [notice, setNotice] = useState('46 páginas · fuentes locales · bitácora privada');
  const stackRef = useRef<HTMLDivElement>(null);
  const readerRef = useRef<HTMLElement>(null);
  const autoPrintRan = useRef(false);
  const wideSpread = useWideSpread();
  const isInIframe = useMemo(() => { try { return window.self !== window.top; } catch { return true; } }, []);

  const updatePageQuery = useCallback((page: number) => {
    try { const url = new URL(window.location.href); url.searchParams.set('page', String(page)); url.hash = ''; window.history.replaceState(window.history.state, '', url); } catch { /* embedded */ }
  }, []);

  const scrollToPage = useCallback((page: number, behavior: ScrollBehavior = 'smooth') => {
    window.setTimeout(() => document.getElementById(`magazine-page-${pad(page)}`)?.scrollIntoView({ behavior, block: 'start' }), 30);
  }, []);

  const navigateTo = useCallback((page: number, behavior: ScrollBehavior = 'smooth') => {
    const target = clampPage(page);
    setCurrentPage(target); updatePageQuery(target);
    if (viewMode === 'continuous') scrollToPage(target, behavior);
    else readerRef.current?.scrollIntoView({ behavior, block: 'start' });
  }, [scrollToPage, updatePageQuery, viewMode]);

  const spreadStart = currentPage === 1 || currentPage === 46 ? currentPage : currentPage % 2 === 0 ? currentPage : currentPage - 1;
  const stepPage = useCallback((direction: -1 | 1) => {
    const base = viewMode === 'spread' ? spreadStart : currentPage;
    navigateTo(base + direction * (viewMode === 'spread' ? 2 : 1));
  }, [currentPage, navigateTo, spreadStart, viewMode]);

  useEffect(() => { if (!wideSpread && viewMode === 'spread') setViewMode('single'); }, [viewMode, wideSpread]);

  // Scroll spy uses a reading line rather than a 50% threshold, so tall mobile lab pages also update.
  useEffect(() => {
    if (viewMode !== 'continuous') return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const line = Math.min(window.innerHeight * .34, 260) + 60;
      let candidate = 1; let distance = Number.POSITIVE_INFINITY;
      for (const page of TOMO01_PAGES) {
        const el = document.getElementById(`magazine-page-${pad(page.number)}`);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= line && rect.bottom > line) { candidate = page.number; distance = 0; break; }
        if (rect.bottom > 70 && rect.top < window.innerHeight) {
          const d = Math.abs(rect.top - line);
          if (d < distance) { distance = d; candidate = page.number; }
        }
      }
      setCurrentPage((previous) => previous === candidate ? previous : candidate);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, [viewMode]);

  useEffect(() => {
    if (currentPage > 1) scrollToPage(currentPage, 'auto');
    // Only initial deep link.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const open = () => setDrawerOpen(true);
    window.addEventListener(TOMO01_NOTEBOOK_EVENT, open);
    return () => window.removeEventListener(TOMO01_NOTEBOOK_EVENT, open);
  }, []);

  const standalonePrintUrl = useMemo(() => {
    const url = new URL(window.location.href); url.searchParams.set('mode', 'magazine'); url.searchParams.set('print', 'true'); url.searchParams.delete('page'); return url.toString();
  }, []);

  const printWithData = useCallback(async () => {
    if (isInIframe) {
      const popup = window.open(standalonePrintUrl, '_blank', 'noopener,noreferrer');
      if (!popup) { setDrawerOpen(true); setNotice('El navegador bloqueó la pestaña: usá el enlace de impresión en Bitácora.'); }
      return;
    }
    setBusy('print');
    const title = document.title;
    document.title = 'EVO_TOMO_01_CONOCE_TU_PC_CON_MIS_DATOS_A4';
    try { await waitForEditorialAssets(stackRef.current); window.print(); setNotice('Impresión preparada con 46 páginas y tus campos actuales.'); }
    catch { setDrawerOpen(true); }
    finally { setBusy(null); window.setTimeout(() => { document.title = title; }, 1500); }
  }, [isInIframe, standalonePrintUrl]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if ((params.get('print') === 'true' || params.get('pdf') === 'true') && !autoPrintRan.current) {
      autoPrintRan.current = true;
      void printWithData();
    }
    const after = () => setBusy(null);
    window.addEventListener('afterprint', after);
    return () => window.removeEventListener('afterprint', after);
  }, [printWithData]);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (drawerOpen || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('input,select,textarea,[contenteditable="true"]')) return;
      if (event.key === 'ArrowRight' || event.key === 'PageDown') { event.preventDefault(); stepPage(1); }
      if (event.key === 'ArrowLeft' || event.key === 'PageUp') { event.preventDefault(); stepPage(-1); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [drawerOpen, stepPage]);

  const changeMode = (mode: ViewMode) => {
    setViewMode(mode);
    if (mode === 'continuous') scrollToPage(currentPage, 'auto');
    else window.setTimeout(() => readerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30);
  };

  const handleOffline = async () => {
    if (!stackRef.current) return;
    setBusy('offline');
    try {
      await waitForEditorialAssets(stackRef.current);
      const result = await downloadOfflineMagazine(stackRef.current);
      if (result.externalAssetRefs) throw new Error('La copia conservó referencias de assets externas.');
      setNotice(`Archivo offline generado · ${(result.bytes / 1048576).toFixed(1)} MB · assets y fuentes embebidos.`);
    } catch (error) {
      setNotice(`No se pudo generar la copia offline: ${error instanceof Error ? error.message : 'error desconocido'}`);
      setDrawerOpen(true);
    } finally { setBusy(null); }
  };

  const downloadEditorialPdf = () => {
    const anchor = document.createElement('a'); anchor.href = EDITORIAL_PDF_URL; anchor.download = TOMO01_EDITORIAL_PDF_FILENAME; document.body.appendChild(anchor); anchor.click(); anchor.remove();
  };

  const displayCount = viewMode === 'spread' && spreadStart < 46 && spreadStart > 1 ? `${pad(spreadStart)}–${pad(spreadStart + 1)}` : pad(currentPage);
  return (
    <div className="t01-shell magazine-view-wrapper" data-magazine="tomo-01" data-page-count={TOMO01_PAGE_COUNT}>
      <header className="t01-toolbar magazine-header-bar no-print">
        <div className="t01-toolbar__row">
          <div className="t01-toolbar__identity">
            <button type="button" className="t01-tool-button" onClick={onBackToTomo01 || onBackToApp}><ArrowLeft size={15} /><span className="t01-tool-label">Tomo 01</span></button>
            <div><h1>CONOCÉ TU PC</h1><p>EVO LABS · REVISTA TÉCNICA A4 · EDICIÓN 2026</p></div>
          </div>
          <div className="t01-toolbar__pager">
            <div className="t01-toolbar__modes" role="group" aria-label="Modo de lectura">
              <button type="button" className={`t01-mode-button ${viewMode === 'continuous' ? 'is-active' : ''}`} onClick={() => changeMode('continuous')} title="Vista continua" aria-pressed={viewMode === 'continuous'}><Rows3 size={13} />Continua</button>
              <button type="button" className={`t01-mode-button ${viewMode === 'single' ? 'is-active' : ''}`} onClick={() => changeMode('single')} title="Página individual A4" aria-pressed={viewMode === 'single'}><Square size={12} />Individual</button>
              <button type="button" className={`t01-mode-button ${viewMode === 'spread' ? 'is-active' : ''}`} onClick={() => changeMode('spread')} title="Doble página editorial" aria-pressed={viewMode === 'spread'} disabled={!wideSpread}><Columns2 size={13} />Doble</button>
            </div>
            <button type="button" className="t01-icon-button" onClick={() => stepPage(-1)} disabled={currentPage === 1} aria-label="Página anterior" title="Página anterior"><ChevronLeft size={17} /></button>
            <label><span className="t01-sr-only">Ir a página</span><select aria-label="Ir a página" value={currentPage} onChange={(e) => navigateTo(Number(e.target.value))}>{TOMO01_PAGES.map((page) => <option key={page.number} value={page.number}>{pad(page.number)} · {page.navTitle}</option>)}</select></label>
            <span className="t01-toolbar__count" aria-live="polite"><b>{displayCount}</b> / 46</span>
            <button type="button" className="t01-icon-button" onClick={() => stepPage(1)} disabled={viewMode === 'spread' ? spreadStart >= 46 : currentPage === 46} aria-label="Página siguiente" title="Página siguiente"><ChevronRight size={17} /></button>
          </div>
          <div className="t01-toolbar__actions">
            <button type="button" className="t01-tool-button" onClick={() => setDrawerOpen(true)} title="Abrir bitácora y exportaciones"><NotebookPen size={15} /><span className="t01-tool-label">Bitácora</span></button>
            <button id="btn-imprimir-datos" type="button" className="t01-tool-button" onClick={printWithData} disabled={busy !== null} title="Imprimir con mis datos">{busy === 'print' ? <LoaderCircle size={15} className="animate-spin" /> : <Printer size={15} />}<span className="t01-tool-label">Imprimir con mis datos</span></button>
            <a id="btn-descargar-pdf" className="t01-tool-button t01-toolbar__primary" href={EDITORIAL_PDF_URL} download={TOMO01_EDITORIAL_PDF_FILENAME} title="Descargar PDF editorial A4 preflightado"><Download size={15} /><span>PDF editorial</span></a>
          </div>
        </div>
        <div className="t01-toolbar__sub"><span><i />{notice}</span><span>A4 · 210×297 mm · 46/46</span><span>Texto vectorial + foto documental + SVG</span><a href={standalonePrintUrl} target="_blank" rel="noopener noreferrer">Pestaña limpia de impresión <ExternalLink size={10} style={{ verticalAlign: 'middle' }} /></a></div>
      </header>

      <main ref={readerRef} className="t01-reader magazine-scroll-container" aria-label="Lector de la revista Tomo 01">
        <div className="t01-reader-status no-print">{viewMode === 'continuous' ? 'DESPLAZÁ PARA LEER · EL CONTADOR SIGUE LA PÁGINA VISIBLE' : viewMode === 'single' ? 'PÁGINA INDIVIDUAL · USÁ ← → O EL SELECTOR' : 'DOBLE PÁGINA · TAPA Y CONTRATAPA SE MUESTRAN INDIVIDUALES'}</div>
        <div id="magazine-continuous-stack" ref={stackRef} className={`t01-stack t01-stack--${viewMode} continuous-editorial-stack`} data-print-container="true">
          {TOMO01_PAGES.map((page) => {
            const isCurrent = viewMode === 'spread' ? page.number === spreadStart : page.number === currentPage;
            const isSpreadNext = viewMode === 'spread' && spreadStart > 1 && spreadStart < 46 && page.number === spreadStart + 1;
            return <div key={page.number} className={`t01-page-slot page-print-wrapper ${isCurrent ? 'is-current' : ''} ${isSpreadNext ? 'is-spread-next' : ''}`} data-slot-page={page.number}><Tomo01Page page={page} onSelectPage={navigateTo} onOpenInteractive={onOpenInteractive} onDownloadPdf={downloadEditorialPdf} /></div>;
          })}
        </div>
      </main>

      <nav className="t01-bottom-nav no-print" aria-label="Navegación rápida de revista">
        <button type="button" className="t01-icon-button" onClick={() => stepPage(-1)} disabled={currentPage === 1} aria-label="Anterior"><ChevronLeft size={17} /></button>
        <span>{displayCount} / 46 · {TOMO01_PAGES[currentPage - 1].section}</span>
        <button type="button" className="t01-tool-button" onClick={() => navigateTo(7)}><BookOpen size={14} />Índice</button>
        {onOpenInteractive && <button type="button" className="t01-tool-button" onClick={onOpenInteractive}><FlaskConical size={14} />Academy</button>}
        {onOpenLab && <button type="button" className="t01-tool-button" onClick={onOpenLab}><Layers size={14} />Lab</button>}
        <button type="button" className="t01-icon-button" onClick={() => stepPage(1)} disabled={currentPage === 46} aria-label="Siguiente"><ChevronRight size={17} /></button>
      </nav>

      {drawerOpen && <NotebookDrawer onClose={() => setDrawerOpen(false)} onOffline={handleOffline} busy={busy === 'offline'} />}
    </div>
  );
};
