import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft, BookOpen, ChevronLeft, ChevronRight, Columns2, Download, ExternalLink,
  FlaskConical, Layers, LoaderCircle,
  NotebookPen, Printer, Route as RouteIcon, Rows3, Square,
} from 'lucide-react';
import { TOMO01_PAGE_COUNT, TOMO01_PAGES, validateTomo01Matrix } from './tomo01/content';
import { TOMO01_BACK_COVER_PAGE, TOMO01_INDEX_PAGE, resolveTomo01Location } from './tomo01/curriculum';
import { TOMO01_NOTEBOOK_EVENT } from './tomo01/evidenceStore';
import { downloadOfflineMagazine } from './tomo01/offlineExport';
import { Tomo01Page } from './tomo01/Tomo01Page';
import { LearningRouteDrawer, type LearningDrawerTab } from './tomo01/LearningRouteDrawer';
import { learningStore, useLearningStore } from './tomo01/learning/learningStore';
import { resetEvaluationSessions } from './tomo01/EvaluationPages';
import { PRINT_HANDOFF_CHANNEL, restoreLearningDrafts, snapshotLearningDrafts } from './tomo01/learning/draftSession';
import './tomo01/learning-drawer.css';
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
const pad = (n: number) => String(n).padStart(3, '0');

async function waitForEditorialAssets(root: HTMLElement | null) {
  if (document.fonts?.ready) await document.fonts.ready;
  const images = root ? Array.from(root.querySelectorAll('img')) : [];
  // Las páginas fuera de viewport conservan lazy-loading al leer, pero impresión/offline
  // necesitan materializarlas todas antes de esperar load/decode.
  images.forEach((image) => { image.loading = 'eager'; });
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

export const EvoMagazineView: React.FC<EvoMagazineViewProps> = ({ onBackToApp, onBackToTomo01, onOpenInteractive, onOpenLab, initialPage = 1 }) => {
  const [initialLocation] = useState(() => resolveTomo01Location(window.location.search, window.location.hash, initialPage));
  const [currentPage, setCurrentPage] = useState(initialLocation.page);
  const [viewMode, setViewMode] = useState<ViewMode>('continuous');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<LearningDrawerTab>('route');
  const learning = useLearningStore();
  const [busy, setBusy] = useState<'print' | 'offline' | null>(null);
  const [notice, setNotice] = useState(() => initialLocation.source === 'invalid-canonical'
    ? `El ID “${initialLocation.invalidId}” no existe; se abrió la página ${initialLocation.page}.`
    : initialLocation.legacyPage ? `Folio legacy ${initialLocation.legacyPage} → página ${initialLocation.page} · enlace actualizado a ID estable.`
      : `${TOMO01_PAGE_COUNT} páginas · fuentes locales · progreso guardado sólo en este navegador`);
  const stackRef = useRef<HTMLDivElement>(null);
  const readerRef = useRef<HTMLElement>(null);
  const autoPrintRan = useRef(false);
  const wideSpread = useWideSpread();
  const isInIframe = useMemo(() => { try { return window.self !== window.top; } catch { return true; } }, []);
  const [handoffToken] = useState(() => new URLSearchParams(window.location.search).get('printHandoff'));
  const [handoffReady, setHandoffReady] = useState(!handoffToken);
  const lifecycleRef = useRef<string>();

  useEffect(() => {
    if (!handoffToken || handoffReady) return;
    let channel: BroadcastChannel | undefined;
    let timer = 0;
    const finish = () => {
      window.clearTimeout(timer); channel?.close();
      try { const url = new URL(window.location.href); url.searchParams.delete('printHandoff'); window.history.replaceState(window.history.state, '', url); } catch { /* embedded */ }
      setHandoffReady(true);
    };
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(PRINT_HANDOFF_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        if (event.data?.type !== 'payload' || event.data.token !== handoffToken || !event.data.drafts) return;
        restoreLearningDrafts(event.data.drafts);
        finish();
      };
      channel.postMessage({ type: 'request', token: handoffToken });
    }
    timer = window.setTimeout(finish, 5000);
    return () => { window.clearTimeout(timer); channel?.close(); };
  }, [handoffReady, handoffToken]);

  useEffect(() => {
    if (!learning.ready) return;
    const last = learning.profile.events.at(-1);
    const key = last ? `${last.revision}|${last.timestamp}|${last.type}` : 'empty';
    if (lifecycleRef.current === undefined) { lifecycleRef.current = key; return; }
    if (lifecycleRef.current === key) return;
    lifecycleRef.current = key;
    if (last?.type === 'profile-reset' || last?.type === 'profile-replaced') resetEvaluationSessions();
  }, [learning.ready, learning.profile.events]);

  const updatePageQuery = useCallback((page: number) => {
    try { const url = new URL(window.location.href); url.searchParams.set('p', TOMO01_PAGES[page - 1].id); url.searchParams.delete('page'); url.hash = ''; window.history.replaceState(window.history.state, '', url); } catch { /* embedded */ }
  }, []);

  const scrollToPage = useCallback((page: number, behavior: ScrollBehavior = 'smooth') => {
    // `auto` hereda html{scroll-behavior:smooth}: un deep link lejano recorría decenas de
    // páginas y el scroll spy reescribía ?p= con folios intermedios antes de llegar.
    const resolvedBehavior: ScrollBehavior = behavior === 'auto' ? 'instant' : behavior;
    window.setTimeout(() => document.getElementById(`magazine-page-${pad(page)}`)?.scrollIntoView({ behavior: resolvedBehavior, block: 'start' }), 30);
  }, []);

  const navigateTo = useCallback((page: number, behavior: ScrollBehavior = 'smooth') => {
    const target = clampPage(page);
    setCurrentPage(target); updatePageQuery(target);
    if (viewMode === 'continuous') scrollToPage(target, behavior);
    else readerRef.current?.scrollIntoView({ behavior, block: 'start' });
  }, [scrollToPage, updatePageQuery, viewMode]);

  const spreadStart = currentPage === 1 || currentPage === TOMO01_BACK_COVER_PAGE ? currentPage : currentPage % 2 === 0 ? currentPage : currentPage - 1;
  const stepPage = useCallback((direction: -1 | 1) => {
    const base = viewMode === 'spread' ? spreadStart : currentPage;
    navigateTo(base + direction * (viewMode === 'spread' ? 2 : 1));
  }, [currentPage, navigateTo, spreadStart, viewMode]);

  useEffect(() => { if (!wideSpread && viewMode === 'spread') setViewMode('single'); }, [viewMode, wideSpread]);
  useEffect(() => { updatePageQuery(currentPage); }, [currentPage, updatePageQuery]);
  useEffect(() => {
    const syncFromLocation = () => {
      const resolved = resolveTomo01Location(window.location.search, window.location.hash, currentPage);
      setCurrentPage(resolved.page);
      if (viewMode === 'continuous') scrollToPage(resolved.page, 'auto');
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => { window.removeEventListener('popstate', syncFromLocation); window.removeEventListener('hashchange', syncFromLocation); };
  }, [currentPage, scrollToPage, viewMode]);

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
    const open = (event: Event) => {
      const requested = (event as CustomEvent<{ tab?: LearningDrawerTab }>).detail?.tab;
      setDrawerTab(requested || 'route');
      setDrawerOpen(true);
    };
    window.addEventListener(TOMO01_NOTEBOOK_EVENT, open);
    return () => window.removeEventListener(TOMO01_NOTEBOOK_EVENT, open);
  }, []);

  const standalonePrintUrl = useMemo(() => {
    const url = new URL(window.location.href); url.searchParams.set('mode', 'magazine'); url.searchParams.set('print', 'true'); url.searchParams.delete('page'); url.searchParams.delete('p'); url.hash = ''; return url.toString();
  }, []);

  const openStandalonePrint = useCallback(() => {
    const token = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    const url = new URL(standalonePrintUrl); url.searchParams.set('printHandoff', token);
    const drafts = snapshotLearningDrafts();
    let channel: BroadcastChannel | undefined;
    let timer = 0;
    if (Object.keys(drafts).length && 'BroadcastChannel' in window) {
      channel = new BroadcastChannel(PRINT_HANDOFF_CHANNEL);
      channel.onmessage = (event: MessageEvent) => {
        if (event.data?.type !== 'request' || event.data.token !== token) return;
        channel?.postMessage({ type: 'payload', token, drafts });
        window.clearTimeout(timer); timer = window.setTimeout(() => channel?.close(), 500);
      };
      timer = window.setTimeout(() => channel?.close(), 15000);
    }
    // Con la feature `noopener`, window.open devuelve null incluso cuando abre la pestaña:
    // interpretarlo como bloqueo cerraba el canal antes de transferir los borradores.
    // La URL es same-origin; anular opener de inmediato evita reverse-tabnabbing y conserva el handle real.
    const popup = window.open(url.toString(), '_blank');
    if (popup) {
      try { popup.opener = null; } catch { /* el destino same-origin no necesita acceso al opener */ }
    } else {
      window.clearTimeout(timer); channel?.close();
      setNotice('El navegador bloqueó la pestaña de impresión. Permití ventanas emergentes para conservar los borradores no guardados.');
    }
  }, [standalonePrintUrl]);

  const printWithData = useCallback(async () => {
    if (isInIframe) { openStandalonePrint(); return; }
    setBusy('print');
    const title = document.title;
    document.title = 'EVO_TOMO_01_CONOCE_TU_PC_CON_MIS_DATOS_A4';
    try { await learningStore.init(); await waitForEditorialAssets(stackRef.current); window.print(); setNotice(`Impresión preparada con ${TOMO01_PAGE_COUNT} páginas y tus campos actuales.`); }
    catch { setDrawerTab('backup'); setDrawerOpen(true); }
    finally { setBusy(null); window.setTimeout(() => { document.title = title; }, 1500); }
  }, [isInIframe, openStandalonePrint]);

  useEffect(() => {
    if (!handoffReady) return;
    const params = new URLSearchParams(window.location.search);
    if ((params.get('print') === 'true' || params.get('pdf') === 'true') && !autoPrintRan.current) {
      autoPrintRan.current = true;
      void printWithData();
    }
    const after = () => setBusy(null);
    window.addEventListener('afterprint', after);
    return () => window.removeEventListener('afterprint', after);
  }, [handoffReady, printWithData]);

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
      setDrawerTab('backup'); setDrawerOpen(true);
    } finally { setBusy(null); }
  };

  const downloadEditorialPdf = () => {
    const anchor = document.createElement('a'); anchor.href = TOMO01_EDITORIAL_PDF; anchor.download = TOMO01_EDITORIAL_PDF_FILENAME; document.body.appendChild(anchor); anchor.click(); anchor.remove();
  };

  if (!handoffReady) return <div className="t01-shell t01-print-handoff" role="status"><LoaderCircle size={20} className="animate-spin" /><strong>Preparando tus borradores locales para imprimir…</strong><span>Sin red · sólo esta sesión del navegador</span></div>;

  const displayCount = viewMode === 'spread' && spreadStart < TOMO01_BACK_COVER_PAGE && spreadStart > 1 ? `${pad(spreadStart)}–${pad(spreadStart + 1)}` : pad(currentPage);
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
            <span className="t01-toolbar__count" aria-live="polite"><b>{displayCount}</b> / {TOMO01_PAGE_COUNT}</span>
            <button type="button" className="t01-icon-button" onClick={() => stepPage(1)} disabled={viewMode === 'spread' ? spreadStart >= TOMO01_BACK_COVER_PAGE : currentPage === TOMO01_BACK_COVER_PAGE} aria-label="Página siguiente" title="Página siguiente"><ChevronRight size={17} /></button>
          </div>
          <div className="t01-toolbar__actions">
            <button type="button" className="t01-tool-button" onClick={() => { setDrawerTab('route'); setDrawerOpen(true); }} title="Abrir Mi ruta y progreso"><RouteIcon size={15} /><span className="t01-tool-label">Mi ruta</span></button>
            <button type="button" className="t01-tool-button" onClick={() => { setDrawerTab('legacy'); setDrawerOpen(true); }} title="Abrir bitácora y exportaciones"><NotebookPen size={15} /><span className="t01-tool-label">Bitácora</span></button>
            <button id="btn-imprimir-datos" type="button" className="t01-tool-button" onClick={printWithData} disabled={busy !== null} title="Imprimir con mis datos">{busy === 'print' ? <LoaderCircle size={15} className="animate-spin" /> : <Printer size={15} />}<span className="t01-tool-label">Imprimir con mis datos</span></button>
            <a id="btn-descargar-pdf" className="t01-tool-button t01-toolbar__primary" href={TOMO01_EDITORIAL_PDF} download={TOMO01_EDITORIAL_PDF_FILENAME} title="Descargar PDF editorial A4 preflightado"><Download size={15} /><span>PDF editorial</span></a>
          </div>
        </div>
        <div className="t01-toolbar__sub"><span role="status"><i />{notice}</span><span>A4 · 210×297 mm · {TOMO01_PAGE_COUNT}/{TOMO01_PAGE_COUNT}</span><span>Texto vectorial + foto documental + SVG</span><button type="button" className="t01-print-tab-link" onClick={openStandalonePrint}>Pestaña limpia de impresión <ExternalLink size={10} style={{ verticalAlign: 'middle' }} /></button></div>
      </header>

      <main ref={readerRef} className="t01-reader magazine-scroll-container" aria-label="Lector de la revista Tomo 01">
        <div className="t01-reader-status no-print">{viewMode === 'continuous' ? 'DESPLAZÁ PARA LEER · EL CONTADOR SIGUE LA PÁGINA VISIBLE' : viewMode === 'single' ? 'PÁGINA INDIVIDUAL · USÁ ← → O EL SELECTOR' : 'DOBLE PÁGINA · TAPA Y CONTRATAPA SE MUESTRAN INDIVIDUALES'}</div>
        <div id="magazine-continuous-stack" ref={stackRef} className={`t01-stack t01-stack--${viewMode} continuous-editorial-stack`} data-print-container="true">
          {TOMO01_PAGES.map((page) => {
            const isCurrent = viewMode === 'spread' ? page.number === spreadStart : page.number === currentPage;
            const isSpreadNext = viewMode === 'spread' && spreadStart > 1 && spreadStart < TOMO01_BACK_COVER_PAGE && page.number === spreadStart + 1;
            return <div key={page.number} className={`t01-page-slot page-print-wrapper ${isCurrent ? 'is-current' : ''} ${isSpreadNext ? 'is-spread-next' : ''}`} data-slot-page={page.number}><Tomo01Page page={page} onSelectPage={navigateTo} onOpenInteractive={onOpenInteractive} onDownloadPdf={downloadEditorialPdf} /></div>;
          })}
        </div>
      </main>

      <nav className="t01-bottom-nav no-print" aria-label="Navegación rápida de revista">
        <button type="button" className="t01-icon-button" onClick={() => stepPage(-1)} disabled={currentPage === 1} aria-label="Anterior"><ChevronLeft size={17} /></button>
        <span>{displayCount} / {TOMO01_PAGE_COUNT} · {TOMO01_PAGES[currentPage - 1].section}</span>
        <button type="button" className="t01-tool-button" onClick={() => navigateTo(TOMO01_INDEX_PAGE)}><BookOpen size={14} />Índice</button>
        {onOpenInteractive && <button type="button" className="t01-tool-button" onClick={onOpenInteractive}><FlaskConical size={14} />Academy</button>}
        {onOpenLab && <button type="button" className="t01-tool-button" onClick={onOpenLab}><Layers size={14} />Lab</button>}
        <button type="button" className="t01-icon-button" onClick={() => stepPage(1)} disabled={currentPage === TOMO01_BACK_COVER_PAGE} aria-label="Siguiente"><ChevronRight size={17} /></button>
      </nav>

      {drawerOpen && <LearningRouteDrawer initialTab={drawerTab} learning={learning} onClose={() => setDrawerOpen(false)} onNavigate={navigateTo} onOffline={handleOffline} busy={busy === 'offline'} />}
    </div>
  );
};
