import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Sparkles,
  Layers,
  Award,
  ArrowLeft,
  Search,
  ExternalLink,
  HelpCircle,
  AlertTriangle,
  Lightbulb,
  FileText,
  Sliders,
  Maximize2
} from 'lucide-react';
import { EvoTomeExamEngine } from '../exam/EvoTomeExamEngine';
import { resolveEditorialChapterIndex } from '../../education/editorialNavigation';
import { EvoStatusPill, EvoTaskStrip } from '../system/EvoPrimitives';
import { EvoTomeKeyArt } from '../system/EvoTomeKeyArt';
import { FlaskConical } from 'lucide-react';

export interface GenericTomeChapter {
  id: string;
  moduleNumber?: string;
  chapterNumber?: string;
  title: string;
  subtitle?: string;
  readTime?: string;
  topicsCovered?: string[];
  capa1Explicacion: string;
  capa2DetalleTecnico: string;
  capa3PracticaMedicion: string;
  microformatos?: {
    mito?: string;
    errorComun?: string;
    comprobalo?: string;
    paraTecnicos?: string;
    conclusionEvo?: string;
  };
  decisionRule?: string;
  benchTarget?: {
    labView: string;
    scenario: string;
    badgeLabel: string;
  };
}

export interface GenericCaseStudy {
  id: string;
  title: string;
  symptom: string;
  diagnosticLayer: string;
  telemetryMeasured: string;
  discardedHypothesis: string;
  rootCause: string;
  fixAction: string;
  verificationCmd?: string;
}

export interface GenericGlossaryItem {
  term: string;
  rfcOrStandard?: string;
  definition: string;
  practicalTip?: string;
}

export interface GenericSourceItem {
  name?: string;
  title?: string;
  url?: string;
  description?: string;
}

export interface GenericTomeMeta {
  number: string;
  title: string;
  subtitle?: string;
  tagline?: string;
  themeColor?: string;
  accentColor?: string;
  secondaryColor?: string;
  badge?: string;
  edition?: string;
  totalPages?: number;
  totalChapters?: number;
  systemStandard?: string;
  manifestoPhrase?: string;
  description?: string;
}

export interface EvoTechnicalTomeReaderProps {
  tomeId: string;
  meta: GenericTomeMeta;
  chapters: GenericTomeChapter[];
  cases?: GenericCaseStudy[];
  glossary?: GenericGlossaryItem[];
  sources?: GenericSourceItem[] | string[];
  themeColor?: string;
  accentColor?: string;
  onBack?: () => void;
  onOpenLab?: (labTarget?: any) => void;
  customLabAction?: {
    label: string;
    onClick: () => void;
  };
  initialChapterId?: string;
}

export const EvoTechnicalTomeReader: React.FC<EvoTechnicalTomeReaderProps> = ({
  tomeId,
  meta,
  chapters,
  cases = [],
  glossary = [],
  sources = [],
  themeColor,
  accentColor,
  onBack,
  onOpenLab,
  customLabAction,
  initialChapterId,
}) => {
  const primaryColor = themeColor || meta.themeColor || meta.accentColor || '#38BDF8';
  const [initialChapterIndex] = useState(() => resolveEditorialChapterIndex(chapters, initialChapterId));
  const [activeTab, setActiveTab] = useState<'portada' | 'capitulos' | 'casos' | 'glosario' | 'fuentes' | 'examen'>(initialChapterIndex >= 0 ? 'capitulos' : 'portada');
  const [selectedChapterIndex, setSelectedChapterIndex] = useState<number>(Math.max(0, initialChapterIndex));
  const [activeChapterLayer, setActiveChapterLayer] = useState<'capa1' | 'capa2' | 'capa3'>('capa1');
  const [glossaryFilter, setGlossaryFilter] = useState('');

  const currentChapter = chapters[selectedChapterIndex] || chapters[0];

  if (activeTab === 'examen') {
    return (
      <div className="evo-exam-surface bg-[#07090e] text-zinc-100">
        <EvoTomeExamEngine
          tomoId={tomeId}
          onBackToTomoCover={() => setActiveTab('portada')}
          onBackToIndex={() => setActiveTab('capitulos')}
          onContinueToLab={() => {
            if (customLabAction) {
              customLabAction.onClick();
            } else if (onOpenLab) {
              onOpenLab();
            }
          }}
        />
      </div>
    );
  }

  return (
    <div data-testid={`technical-tome-reader-${tomeId}`} data-active-tab={activeTab} data-chapter-id={currentChapter?.id || ''} data-chapter-index={selectedChapterIndex} className="evo-reader-surface bg-[#06080d] text-zinc-200 selection:bg-cyan-500/20 selection:text-cyan-200">
      <header className="evo-reader-header">
        <div className="evo-reader-header__inner">
          <div className="evo-reader-header__identity">
            {onBack && <button type="button" onClick={onBack} className="evo-reader-back"><ArrowLeft aria-hidden="true" /><span>Volver</span></button>}
            <div className="min-w-0"><span>TOMO {meta.number}</span><strong title={meta.title}>{meta.title}</strong></div>
          </div>
          {customLabAction && <button type="button" onClick={customLabAction.onClick} className="evo-reader-lab-button"><FlaskConical aria-hidden="true" /><span>{customLabAction.label}</span></button>}
        </div>
        <nav aria-label={`Secciones del Tomo ${meta.number}`} className="evo-reader-tabs">
          {[
            { id: 'portada', label: 'Portada' },
            { id: 'capitulos', label: `Capítulos (${chapters.length})` },
            { id: 'casos', label: `Casos (${cases.length})` },
            { id: 'glosario', label: `Glosario (${glossary.length})` },
            { id: 'fuentes', label: 'Fuentes' },
            { id: 'examen', label: 'Examen final' },
          ].map(tab => <button key={tab.id} type="button" aria-current={activeTab === tab.id ? 'page' : undefined} onClick={() => { setActiveTab(tab.id as typeof activeTab); window.scrollTo({ top: 0, behavior: 'smooth' }); }} className={activeTab === tab.id ? 'is-active' : ''}>{tab.label}</button>)}
        </nav>
      </header>

      {/* Main Content Area */}
      <main className="evo-reader-main">
        <EvoTaskStrip
          className={`evo-reader-task evo-reader-task--${activeTab}`}
          location={`Tomos / Tomo ${meta.number} / ${activeTab === 'capitulos' ? `Capítulo ${selectedChapterIndex + 1}` : activeTab}`}
          objective={activeTab === 'capitulos' ? currentChapter?.title || 'Elegí un capítulo' : activeTab === 'portada' ? `Recorré ${meta.title} por capas de comprensión` : activeTab === 'casos' ? 'Contrastá síntoma, hipótesis y evidencia del caso' : activeTab === 'glosario' ? 'Precisá el vocabulario antes de interpretar' : 'Verificá las fuentes primarias'}
          next={activeTab === 'capitulos' ? (activeChapterLayer === 'capa1' ? 'Profundizá el detalle técnico en la Capa 2.' : activeChapterLayer === 'capa2' ? 'Abrí la Capa 3 y llevá la hipótesis al banco.' : 'Registrá el resultado y su límite antes de concluir.') : 'Elegí un capítulo para comenzar el recorrido.'}
          step={activeTab === 'capitulos' ? selectedChapterIndex + 1 : undefined}
          total={activeTab === 'capitulos' ? chapters.length : undefined}
          status={<EvoStatusPill tone="blue">{activeTab === 'capitulos' ? `Capa ${activeChapterLayer.slice(-1)} de 3` : `${chapters.length} capítulos`}</EvoStatusPill>}
        />
        {/* ======================================================== */}
        {/* VIEW 1: PORTADA                                          */}
        {/* ======================================================== */}
        {activeTab === 'portada' && (
          <div className="space-y-8 animate-in fade-in duration-200">
            {/* Hero Cover Card */}
            <div className="evo-reader-cover">
              <div
                className="absolute -top-32 -right-32 w-96 h-96 rounded-full blur-3xl opacity-20 pointer-events-none"
                style={{ background: primaryColor }}
              />

              <div className="evo-reader-cover__copy">
                <div className="flex items-center gap-2">
                  <span
                    className="px-2.5 py-0.5 rounded text-[10px] font-mono font-bold tracking-widest uppercase border"
                    style={{
                      borderColor: `${primaryColor}60`,
                      background: `${primaryColor}15`,
                      color: primaryColor,
                    }}
                  >
                    TOMO {meta.number} // {meta.badge || 'INGENIERÍA APLICADA'}
                  </span>
                  <span className="text-zinc-500 font-mono text-xs">
                    {meta.edition || 'Edición Oficial 2026'}
                  </span>
                </div>

                <h1 className="text-4xl sm:text-6xl font-black font-display tracking-tight text-white uppercase leading-none">
                  {meta.title}
                </h1>

                <p className="text-base sm:text-lg text-zinc-300 font-sans leading-relaxed">
                  {meta.subtitle || meta.description}
                </p>

                {meta.manifestoPhrase && (
                  <div className="p-4 rounded-xl bg-black/40 border-l-4 border-l-cyan-400 border border-zinc-800 text-xs font-mono text-cyan-200">
                    "{meta.manifestoPhrase}"
                  </div>
                )}

                {/* Actions */}
                <div className="pt-4 flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setActiveTab('capitulos')}
                    className="px-5 py-2.5 rounded-xl font-mono font-bold text-xs tracking-wider uppercase text-black bg-gradient-to-r from-cyan-400 to-sky-300 hover:brightness-110 shadow-lg transition-all cursor-pointer flex items-center gap-2"
                    style={{
                      background: primaryColor,
                    }}
                  >
                    <BookOpen className="w-4 h-4 text-black" />
                    <span>LEER CAPÍTULOS ({chapters.length})</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('examen')}
                    className="px-4 py-2.5 rounded-xl font-mono font-bold text-xs tracking-wider uppercase text-white bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 transition-all cursor-pointer flex items-center gap-2"
                  >
                    <Award className="w-4 h-4 text-amber-400" />
                    <span>EVALUAR COMPRENSIÓN</span>
                  </button>
                </div>
              </div>
              <EvoTomeKeyArt tomeNumber={meta.number} title={meta.title} subtitle={meta.subtitle} className="evo-reader-cover__art" eager />
            </div>

            {/* Quick Index Grid */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400">
                  ESTRUCTURA DE CAPÍTULOS & INVESTIGACIONES
                </h2>
                <span className="text-xs font-mono text-zinc-500">
                  {chapters.length} MÓDULOS DE ESTUDIO
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {chapters.map((chap, idx) => (
                  <button
                    type="button"
                    key={chap.id || idx}
                    onClick={() => {
                      setSelectedChapterIndex(idx);
                      setActiveChapterLayer('capa1');
                      setActiveTab('capitulos');
                    }}
                    className="evo-reader-index-card"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-mono text-zinc-500">
                        <span style={{ color: primaryColor }}>CAP 0{idx + 1}</span>
                        <span>{chap.readTime || '15 min'}</span>
                      </div>
                      <h3 className="font-bold text-sm text-white group-hover:text-cyan-300 transition-colors line-clamp-2">
                        {chap.title}
                      </h3>
                      {chap.subtitle && (
                        <p className="text-xs text-zinc-400 line-clamp-2">{chap.subtitle}</p>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-zinc-900 flex items-center justify-between text-[11px] font-mono text-zinc-500">
                      <span>{chap.topicsCovered?.length || 3} temas clave</span>
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-600 group-hover:text-cyan-400 transition-colors" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 2: CAPÍTULOS CON 3 CAPAS TÉCNICAS                    */}
        {/* ======================================================== */}
        {activeTab === 'capitulos' && currentChapter && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-in fade-in duration-200">
            {/* Left Column: Sidebar Chapters List */}
            <aside aria-label="Índice de capítulos" className="hidden lg:block lg:col-span-4 space-y-3">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-zinc-400 px-1">
                ÍNDICE DE CAPÍTULOS
              </div>
              <div className="space-y-1.5 max-h-[75vh] overflow-y-auto pr-1">
                {chapters.map((chap, idx) => {
                  const isSelected = idx === selectedChapterIndex;
                  return (
                    <button
                      key={chap.id || idx}
                      onClick={() => { setSelectedChapterIndex(idx); setActiveChapterLayer('capa1'); }}
                      className={`w-full text-left p-3 rounded-xl transition-all cursor-pointer flex items-start gap-3 border ${
                        isSelected
                          ? 'bg-[#101624] border-cyan-500/50 shadow-md text-white'
                          : 'bg-[#090c12] border-zinc-800/70 hover:bg-[#0d121c] text-zinc-400'
                      }`}
                    >
                      <span
                        className="font-mono text-xs font-bold px-1.5 py-0.5 rounded shrink-0"
                        style={{
                          background: isSelected ? `${primaryColor}20` : '#18181b',
                          color: isSelected ? primaryColor : '#71717a',
                        }}
                      >
                        0{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-bold truncate text-zinc-200">
                          {chap.title}
                        </div>
                        {chap.subtitle && (
                          <div className="text-[11px] text-zinc-500 truncate">{chap.subtitle}</div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Right Column: Chapter Detail with 3 Layers */}
            <article className="lg:col-span-8 space-y-6" aria-live="polite">
              <div className="evo-reader-mobile-index">
                <label htmlFor="reader-chapter-select">Capítulo actual · {selectedChapterIndex + 1} de {chapters.length}</label>
                <select id="reader-chapter-select" value={selectedChapterIndex} onChange={event => { setSelectedChapterIndex(Number(event.target.value)); setActiveChapterLayer('capa1'); }}>{chapters.map((chapter, index) => <option key={chapter.id || index} value={index}>{String(index + 1).padStart(2, '0')} · {chapter.title}</option>)}</select>
              </div>
              {/* Chapter Header */}
              <div className="p-6 rounded-2xl bg-[#090c14] border border-zinc-800/90 space-y-3">
                <div className="flex items-center justify-between text-xs font-mono text-zinc-500">
                  <span style={{ color: primaryColor }}>
                    CAPÍTULO 0{selectedChapterIndex + 1} // {currentChapter.moduleNumber || 'MÓDULO'}
                  </span>
                  <span>{currentChapter.readTime || '15 min de lectura'}</span>
                </div>

                <h2 className="text-2xl sm:text-3xl font-black font-display text-white uppercase">
                  {currentChapter.title}
                </h2>

                {currentChapter.subtitle && (
                  <p className="text-sm text-zinc-300 font-sans leading-relaxed">
                    {currentChapter.subtitle}
                  </p>
                )}

                {/* Topics Tags */}
                {currentChapter.topicsCovered && currentChapter.topicsCovered.length > 0 && (
                  <div className="pt-2 flex flex-wrap gap-1.5">
                    {currentChapter.topicsCovered.map((topic, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded text-[10px] font-mono bg-zinc-900 border border-zinc-800 text-zinc-400"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                )}

                {/* 3 Technical Layers Switcher */}
                <div className="evo-reader-layers" role="tablist" aria-label="Capas de lectura">
                  {[
                    { id: 'capa1', short: '1. Entender', label: '1. ENTENDER (Fundamentos)' },
                    { id: 'capa2', short: '2. Profundizar', label: '2. PROFUNDIZAR (Rigor Técnico)' },
                    { id: 'capa3', short: '3. Practicar', label: '3. PRACTICAR (Medición)' },
                  ].map((layer) => (
                    <button
                      key={layer.id}
                      id={`reader-layer-tab-${layer.id}`}
                      role="tab"
                      aria-selected={activeChapterLayer === layer.id}
                      aria-controls="reader-layer-panel"
                      tabIndex={activeChapterLayer === layer.id ? 0 : -1}
                      onKeyDown={(event) => {
                        const parent = event.currentTarget.parentElement as HTMLElement | null;
                        const tabs = Array.from(parent?.querySelectorAll('[role="tab"]') || []) as HTMLButtonElement[];
                        const current = tabs.indexOf(event.currentTarget);
                        let next = current;
                        if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
                        else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
                        else if (event.key === 'Home') next = 0;
                        else if (event.key === 'End') next = tabs.length - 1;
                        else return;
                        event.preventDefault();
                        tabs[next]?.click();
                        tabs[next]?.focus();
                      }}
                      onClick={() => setActiveChapterLayer(layer.id as typeof activeChapterLayer)}
                      className={`${
                        activeChapterLayer === layer.id
                          ? 'bg-zinc-800 text-white border border-zinc-600 shadow-sm'
                          : 'bg-zinc-900/60 text-zinc-400 hover:text-zinc-200'
                      }`}
                      style={{
                        borderColor: activeChapterLayer === layer.id ? primaryColor : undefined,
                        color: activeChapterLayer === layer.id ? primaryColor : undefined,
                      }}
                    >
                      <span className="hidden sm:inline">{layer.label}</span><span className="sm:hidden">{layer.short}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Layer Content */}
              <div id="reader-layer-panel" role="tabpanel" aria-labelledby={`reader-layer-tab-${activeChapterLayer}`} className="evo-reader-chapter-body">
                {activeChapterLayer === 'capa1' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-xs font-mono font-bold text-cyan-400 uppercase">
                      <Lightbulb className="w-4 h-4" />
                      <span>CAPA 1: EXPLICACIÓN CONCEPTUAL & MODELO MENTAL</span>
                    </div>
                    <div className="evo-reader-prose">
                      {currentChapter.capa1Explicacion}
                    </div>
                  </div>
                )}

                {activeChapterLayer === 'capa2' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-xs font-mono font-bold text-emerald-400 uppercase">
                      <Layers className="w-4 h-4" />
                      <span>CAPA 2: DETALLE TÉCNICO, ARQUITECTURA & ESTÁNDARES</span>
                    </div>
                    <div className="evo-reader-prose bg-black/30 p-4 sm:p-6 rounded-xl border border-zinc-800/70">
                      {currentChapter.capa2DetalleTecnico}
                    </div>
                  </div>
                )}

                {activeChapterLayer === 'capa3' && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 text-xs font-mono font-bold text-amber-400 uppercase">
                      <Sliders className="w-4 h-4" />
                      <span>CAPA 3: PRÁCTICA DE MEDICIÓN, INSTRUMENTOS & COMPROBACIÓN</span>
                    </div>
                    <div className="evo-reader-prose">
                      {currentChapter.capa3PracticaMedicion}
                    </div>
                  </div>
                )}

                {/* Microformatos Periciales */}
                {currentChapter.microformatos && (
                  <div className="mt-6 pt-6 border-t border-zinc-800/80 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {currentChapter.microformatos.mito && (
                      <div className="p-3 rounded-xl bg-red-950/20 border border-red-500/30 text-xs">
                        <div className="font-mono font-bold text-red-400 text-[10px] uppercase mb-1">
                          MITO DESMENTIDO
                        </div>
                        <p className="text-zinc-300">{currentChapter.microformatos.mito}</p>
                      </div>
                    )}
                    {currentChapter.microformatos.errorComun && (
                      <div className="p-3 rounded-xl bg-amber-950/20 border border-amber-500/30 text-xs">
                        <div className="font-mono font-bold text-amber-400 text-[10px] uppercase mb-1">
                          ERROR COMÚN
                        </div>
                        <p className="text-zinc-300">{currentChapter.microformatos.errorComun}</p>
                      </div>
                    )}
                    {currentChapter.microformatos.comprobalo && (
                      <div className="p-3 rounded-xl bg-cyan-950/20 border border-cyan-500/30 text-xs">
                        <div className="font-mono font-bold text-cyan-400 text-[10px] uppercase mb-1">
                          COMPROBALO EN TU PC
                        </div>
                        <p className="text-zinc-300">{currentChapter.microformatos.comprobalo}</p>
                      </div>
                    )}
                    {currentChapter.microformatos.paraTecnicos && (
                      <div className="p-3 rounded-xl bg-violet-950/20 border border-violet-500/30 text-xs">
                        <div className="font-mono font-bold text-violet-300 text-[10px] uppercase mb-1">NOTA PARA TÉCNICOS</div>
                        <p className="text-zinc-300">{currentChapter.microformatos.paraTecnicos}</p>
                      </div>
                    )}
                    {currentChapter.microformatos.conclusionEvo && (
                      <div className="p-3 rounded-xl bg-emerald-950/20 border border-emerald-500/30 text-xs">
                        <div className="font-mono font-bold text-emerald-400 text-[10px] uppercase mb-1">
                          CONCLUSIÓN EVO
                        </div>
                        <p className="text-zinc-300">{currentChapter.microformatos.conclusionEvo}</p>
                      </div>
                    )}
                  </div>
                )}

                {/* Decision Rule */}
                {currentChapter.decisionRule && (
                  <div className="p-4 rounded-xl bg-black/60 border border-zinc-700/80 text-xs font-mono text-zinc-300 flex items-start gap-2.5">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-amber-300 block mb-0.5">REGLA DE DECISIÓN TÉCNICA:</span>
                      {currentChapter.decisionRule}
                    </div>
                  </div>
                )}
                {activeChapterLayer === 'capa3' && (onOpenLab || customLabAction) && (
                  <div className="evo-reader-bench-cta">
                    <div><span>PASO AL BANCO</span><strong>{currentChapter.benchTarget?.scenario || 'Contrastá el modelo en una estación controlada.'}</strong><small>Los escenarios se identifican como SIMULATED; no equivalen a una medición de tu PC física.</small></div>
                    <button type="button" className="evo-button evo-button--primary" onClick={() => currentChapter.benchTarget && onOpenLab ? onOpenLab(currentChapter.benchTarget.labView) : customLabAction ? customLabAction.onClick() : onOpenLab?.()}>Abrir laboratorio<FlaskConical aria-hidden="true" /></button>
                  </div>
                )}
              </div>
              <nav className="evo-reader-chapter-nav" aria-label="Navegación entre capítulos">
                <button type="button" disabled={selectedChapterIndex === 0} onClick={() => { setSelectedChapterIndex(index => Math.max(0, index - 1)); setActiveChapterLayer('capa1'); }}><ArrowLeft aria-hidden="true" /><span><small>Anterior</small>{selectedChapterIndex > 0 ? chapters[selectedChapterIndex - 1].title : 'Inicio del tomo'}</span></button>
                {selectedChapterIndex < chapters.length - 1 ? <button type="button" onClick={() => { setSelectedChapterIndex(index => Math.min(chapters.length - 1, index + 1)); setActiveChapterLayer('capa1'); }}><span><small>Siguiente capítulo</small>{chapters[selectedChapterIndex + 1].title}</span><ChevronRight aria-hidden="true" /></button> : <button type="button" onClick={() => setActiveTab('examen')}><span><small>Último paso</small>Evaluar comprensión</span><Award aria-hidden="true" /></button>}
              </nav>
            </article>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 3: CASOS DE ESTUDIO PERICIALES                      */}
        {/* ======================================================== */}
        {activeTab === 'casos' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-white font-display uppercase">
                  CASOS DE ESTUDIO & INVESTIGACIONES
                </h2>
                <p className="text-xs text-zinc-400">
                  Recorridos editoriales: síntoma, datos disponibles, hipótesis descartadas y verificación dentro del alcance del caso.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded text-xs font-mono bg-zinc-900 border border-zinc-800 text-zinc-300">
                {cases.length} CASOS DOCUMENTADOS
              </span>
            </div>

            {cases.length === 0 && <div className="evo-reader-empty"><FileText aria-hidden="true" /><h3>No hay casos publicados en este tomo.</h3><p>Usá los capítulos y el glosario para continuar el estudio.</p></div>}
            <div className="space-y-4">
              {cases.map((c, idx) => (
                <div
                  key={c.id || idx}
                  className="p-5 rounded-2xl bg-[#090c14] border border-zinc-800/80 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950/60 border border-cyan-500/40 text-cyan-300">
                        CASO 0{idx + 1}
                      </span>
                      <h3 className="font-bold text-sm text-white">{c.title}</h3>
                    </div>
                    <span className="text-[11px] font-mono text-zinc-500">
                      {c.diagnosticLayer}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-xl bg-black/40 border border-zinc-800/70 space-y-1">
                      <span className="font-mono text-[10px] text-red-400 uppercase font-bold block">
                        SÍNTOMA REPORTADO:
                      </span>
                      <p className="text-zinc-300">{c.symptom}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-black/40 border border-zinc-800/70 space-y-1">
                      <span className="font-mono text-[10px] text-cyan-400 uppercase font-bold block">
                        MEDICIÓN / DATOS DEL CASO:
                      </span>
                      <p className="text-zinc-300 font-mono text-[11px]">{c.telemetryMeasured}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-black/40 border border-zinc-800/70 space-y-1">
                      <span className="font-mono text-[10px] text-amber-400 uppercase font-bold block">
                        HIPÓTESIS DESCARTADAS:
                      </span>
                      <p className="text-zinc-300">{c.discardedHypothesis}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-black/40 border border-zinc-800/70 space-y-1">
                      <span className="font-mono text-[10px] text-emerald-400 uppercase font-bold block">
                        CAUSA RAÍZ DEL CASO:
                      </span>
                      <p className="text-zinc-300">{c.rootCause}</p>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-emerald-950/20 border border-emerald-500/30 flex items-start justify-between gap-4 text-xs">
                    <div>
                      <span className="font-mono text-[10px] text-emerald-300 uppercase font-bold block mb-0.5">
                        ACCIÓN CORRECTIVA:
                      </span>
                      <p className="text-zinc-200">{c.fixAction}</p>
                    </div>
                    {c.verificationCmd && (
                      <div className="shrink-0 font-mono text-[10px] text-zinc-400 bg-black/60 px-3 py-1.5 rounded border border-zinc-800">
                        {c.verificationCmd}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 4: GLOSARIO TÉCNICO PERICIAL                         */}
        {/* ======================================================== */}
        {activeTab === 'glosario' && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white font-display uppercase">
                  GLOSARIO DE TÉRMINOS & ESTÁNDARES
                </h2>
                <p className="text-xs text-zinc-400">
                  Conceptos fundamentales con su referencia a normas y recomendaciones prácticas.
                </p>
              </div>

              {/* Filter */}
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={glossaryFilter}
                  onChange={(e) => setGlossaryFilter(e.target.value)}
                  placeholder="Buscar término o RFC..."
                  className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-xs text-white focus:outline-none focus:border-cyan-500 font-mono"
                />
              </div>
            </div>

            {glossary.length === 0 && <div className="evo-reader-empty"><BookOpen aria-hidden="true" /><h3>Este tomo todavía no publica un glosario separado.</h3></div>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {glossary
                .filter(
                  (item) =>
                    item.term.toLowerCase().includes(glossaryFilter.toLowerCase()) ||
                    item.definition.toLowerCase().includes(glossaryFilter.toLowerCase()) ||
                    (item.rfcOrStandard && item.rfcOrStandard.toLowerCase().includes(glossaryFilter.toLowerCase()))
                )
                .map((item, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#090c14] border border-zinc-800/80 space-y-2 flex flex-col justify-between"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <h3 className="font-bold font-mono text-sm text-white" style={{ color: primaryColor }}>
                          {item.term}
                        </h3>
                        {item.rfcOrStandard && (
                          <span className="text-[10px] font-mono text-zinc-500 uppercase px-1.5 py-0.5 rounded bg-zinc-900">
                            {item.rfcOrStandard}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed font-sans">{item.definition}</p>
                    </div>

                    {item.practicalTip && (
                      <div className="mt-2 pt-2 border-t border-zinc-900 text-[11px] font-mono text-zinc-400 flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{item.practicalTip}</span>
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* ======================================================== */}
        {/* VIEW 5: FUENTES TÉCNICAS & REFERENCIAS                    */}
        {/* ======================================================== */}
        {activeTab === 'fuentes' && (
          <div className="space-y-6 animate-in fade-in duration-200 max-w-3xl">
            <div>
              <h2 className="text-lg font-bold text-white font-display uppercase">
                FUENTES OFICIALES & ESTÁNDARES DE INGENIERÍA
              </h2>
              <p className="text-xs text-zinc-400">
                Documentación primaria, especificaciones RFC, JEDEC, PCI-SIG, IEEE y Whitepapers de respaldo.
              </p>
            </div>

            {sources.length === 0 && <div className="evo-reader-empty"><ExternalLink aria-hidden="true" /><h3>No hay referencias externas registradas.</h3><p>Las afirmaciones sin fuente publicada no deben tratarse como especificación normativa.</p></div>}
            <div className="space-y-3">
              {sources.map((src: any, idx) => {
                const title = typeof src === 'string' ? src : src.title || src.name || `Fuente ${idx + 1}`;
                const desc = typeof src === 'object' ? src.description : undefined;
                const url = typeof src === 'object' ? src.url : undefined;

                return (
                  <div
                    key={idx}
                    className="p-4 rounded-xl bg-[#090c14] border border-zinc-800/80 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-xs text-white font-mono flex items-center gap-2">
                        <span className="text-cyan-400">[{idx + 1}]</span>
                        <span>{title}</span>
                      </div>
                      {desc && <p className="text-xs text-zinc-400 leading-relaxed">{desc}</p>}
                    </div>

                    {url && (
                      <a
                        href={url}
                        target="_blank"
                        rel="noreferrer"
                        aria-label={`Abrir fuente: ${title}`}
                        className="p-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white transition-colors"
                      >
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
