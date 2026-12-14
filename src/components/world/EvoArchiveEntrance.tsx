import React from 'react';
import { ArchiveShelvesSvg } from '../../assets/evo-world/LabIllustrations';
import { Tome01DossierSummary } from '../../types';
import { CANONICAL_TOMES } from '../../data/evoCatalog';
import {
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Circle,
  ChevronLeft,
} from 'lucide-react';

interface EvoArchiveEntranceProps {
  onEnterTome01: () => void;
  onEnterMagazine?: () => void;
  onEnterTome?: (tomeId: string) => void;
  onEnterBootLab?: () => void;
  onBackToMap: () => void;
  dossierSummary: Tome01DossierSummary;
}

const ARCHIVE_TOME_STYLES: Record<string, { border: string; text: string; pill: string; button: string; badge: string }> = {
  '02': { border: 'border-cyan-500/30 hover:border-cyan-400', text: 'text-cyan-400', pill: 'bg-cyan-950 border-cyan-800', button: 'bg-cyan-400 hover:bg-cyan-300', badge: '40 TITULARES + 30 MÓDULOS' },
  '03': { border: 'border-emerald-500/30 hover:border-emerald-400', text: 'text-emerald-400', pill: 'bg-emerald-950 border-emerald-800', button: 'bg-emerald-400 hover:bg-emerald-300', badge: 'BANCO DE REPARACIÓN' },
  '04': { border: 'border-purple-500/30 hover:border-purple-400', text: 'text-purple-400', pill: 'bg-purple-950 border-purple-800', button: 'bg-purple-400 hover:bg-purple-300', badge: 'MICROMECÁNICA Y ELECTRÓNICA' },
  '05': { border: 'border-sky-500/30 hover:border-sky-400', text: 'text-sky-400', pill: 'bg-sky-950 border-sky-800', button: 'bg-sky-400 hover:bg-sky-300', badge: 'REDES Y FORENSIA' },
  '06': { border: 'border-rose-500/30 hover:border-rose-400', text: 'text-rose-400', pill: 'bg-rose-950 border-rose-800', button: 'bg-rose-400 hover:bg-rose-300', badge: 'DEFENSA Y ANÁLISIS' },
  '07': { border: 'border-amber-500/30 hover:border-amber-400', text: 'text-amber-400', pill: 'bg-amber-950 border-amber-800', button: 'bg-amber-400 hover:bg-amber-300', badge: 'METROLOGÍA Y RENDIMIENTO' },
  '08': { border: 'border-emerald-500/30 hover:border-emerald-400', text: 'text-emerald-400', pill: 'bg-emerald-950 border-emerald-800', button: 'bg-emerald-400 hover:bg-emerald-300', badge: 'REVISTA A4 + LAB' },
  '09': { border: 'border-blue-500/30 hover:border-blue-400', text: 'text-blue-400', pill: 'bg-blue-950 border-blue-800', button: 'bg-blue-400 hover:bg-blue-300', badge: 'FUNDAMENTOS DE CÓDIGO' },
  '10': { border: 'border-violet-500/30 hover:border-violet-400', text: 'text-violet-400', pill: 'bg-violet-950 border-violet-800', button: 'bg-violet-400 hover:bg-violet-300', badge: 'SISTEMAS DE IA' },
  '11': { border: 'border-orange-500/30 hover:border-orange-400', text: 'text-orange-400', pill: 'bg-orange-950 border-orange-800', button: 'bg-orange-400 hover:bg-orange-300', badge: 'ELECTRÓNICA APLICADA' },
  '12': { border: 'border-fuchsia-500/30 hover:border-fuchsia-400', text: 'text-fuchsia-400', pill: 'bg-fuchsia-950 border-fuchsia-800', button: 'bg-fuchsia-400 hover:bg-fuchsia-300', badge: 'EVO GAME FORGE' },
};

export const EvoArchiveEntrance: React.FC<EvoArchiveEntranceProps> = ({
  onEnterTome01,
  onEnterMagazine,
  onEnterTome,
  onEnterBootLab,
  onBackToMap,
  dossierSummary,
}) => {
  const chapters = [
    { num: '01', title: 'Pasaporte de Hardware', field: 'passport' },
    { num: '02', title: 'Mapa de Flujo de Recursos', field: 'flowMap' },
    { num: '03', title: 'Perfil de Fluidez & Frametimes', field: 'fluidezProfile' },
    { num: '04', title: 'Matriz de Limitaciones Físicas', field: 'limitMatrix' },
    { num: '05', title: 'Mapa de Actividad Oculta', field: 'activityMap' },
    { num: '06', title: 'Bitácora de Optimización Medida', field: 'optimizationLog' },
    { num: '07', title: 'Diagnóstico de Caso Anómalo', field: 'diagnosticCase' },
  ];

  const completedCount = chapters.filter(
    (c) => (dossierSummary as any)[c.field]
  ).length;

  return (
    <div className="w-full max-w-5xl mx-auto py-6 px-4 sm:px-6 select-none font-sans-editorial">
      {/* Breadcrumb Navigation */}
      <div className="flex items-center gap-2 mb-6 font-mono-tech text-xs text-zinc-500">
        <button
          onClick={onBackToMap}
          className="flex items-center gap-1 text-zinc-400 hover:text-amber-400 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>EVO LABS</span>
        </button>
        <span>/</span>
        <span className="text-zinc-300">ARCHIVO EVO</span>
        <span>/</span>
        <span className="text-amber-400 font-bold">TOMOS DE INVESTIGACIÓN</span>
      </div>

      {/* Hero Sector Presentation Header */}
      <div className="relative rounded-2xl border border-zinc-800 bg-zinc-950/90 p-6 sm:p-8 mb-8 overflow-hidden shadow-2xl">
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-400/5 rounded-full blur-3xl pointer-events-none" />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-8 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-amber-400/30 bg-amber-400/10 font-mono-tech text-xs text-amber-400">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              SECTOR 03 // ARCHIVO TÉCNICO VIVO
            </div>

            <h1 className="evo-page-title text-3xl sm:text-4xl font-black">
              ARCHIVO EVO
            </h1>

            <div className="font-mono-tech text-sm sm:text-base font-bold text-amber-400 uppercase tracking-wide">
              "TODO LO QUE DESCUBRIMOS QUEDA ACÁ."
            </div>

            <p className="text-zinc-400 text-sm leading-relaxed max-w-2xl">
              La biblioteca documental de metodologías, pruebas periciales y arquitectura de hardware.
              En este sector reside la colección oficial de tomos. Tu propia PC es el sujeto de análisis en cada lección práctica.
            </p>
          </div>

          <div className="md:col-span-4 flex justify-center">
            <div className="w-48 sm:w-56 p-3 rounded-xl border border-zinc-800 bg-zinc-900/60 shadow-lg">
              <ArchiveShelvesSvg isHovered />
            </div>
          </div>
        </div>
      </div>

      {/* Available Tomes Shelf */}
      <div className="space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-400" />
            <h2 className="font-display font-bold text-xl text-white tracking-tight">
              TOMO DISPONIBLE
            </h2>
          </div>
          <span className="font-mono-tech text-xs text-zinc-500">
            TOMO 01 · {completedCount}/7 CAPÍTULOS
          </span>
        </div>

        {/* TOMO 01 Primary Entrance Card */}
        <div className="relative rounded-xl border-2 border-amber-400/80 bg-zinc-950 p-6 sm:p-8 shadow-[0_0_30px_rgba(234,179,8,0.15)] transition-all hover:border-amber-400">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="flex items-center gap-3">
                <span className="px-2.5 py-1 rounded bg-amber-400 text-zinc-950 font-mono-tech text-xs font-black uppercase">
                  TOMO 01
                </span>
                <span className="font-mono-tech text-xs text-amber-400 uppercase font-semibold">
                  EDICIÓN MAESTRA // DISPONIBLE
                </span>
              </div>

              <h3 className="text-2xl sm:text-3xl font-display font-black text-white tracking-tight uppercase">
                CONOCÉ TU PC
              </h3>

              <p className="text-zinc-300 text-sm leading-relaxed">
                Plataforma editorial interactiva para aprender arquitectura de computadoras, flujo de buses, telemetría y diagnóstico forense utilizando tu propia PC como laboratorio sin trucos de magia.
              </p>

              {/* Progress summary pill bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-2 pt-2">
                {chapters.map((chap) => {
                  const isDone = (dossierSummary as any)[chap.field];
                  return (
                    <div
                      key={chap.num}
                      className={`p-2 rounded border text-center font-mono-tech text-[10px] ${
                        isDone
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-zinc-800 bg-zinc-900/60 text-zinc-500'
                      }`}
                    >
                      <div className="font-bold flex items-center justify-center gap-1">
                        {isDone ? <CheckCircle2 className="w-3 h-3 text-emerald-400" /> : <Circle className="w-2.5 h-2.5" />}
                        <span>CAP {chap.num}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Launch CTA Button */}
            <div className="flex flex-col gap-2.5 min-w-[240px]">
              <button
                id="evo-btn-enter-tomo-01"
                onClick={onEnterTome01}
                className="group w-full py-3.5 px-6 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-display font-black text-base uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(234,179,8,0.35)] cursor-pointer"
              >
                <span>ENTRAR AL TOMO 01</span>
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
              </button>

              {onEnterMagazine && (
                <button
                  id="evo-btn-enter-magazine-a4"
                  onClick={onEnterMagazine}
                  className="w-full py-2.5 px-4 rounded-lg bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/50 text-yellow-300 font-mono-tech text-xs uppercase font-bold tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-yellow-400" />
                  <span>REVISTA A4 (PDF READY)</span>
                </button>
              )}

              <button
                onClick={onBackToMap}
                className="w-full py-2 px-4 rounded border border-zinc-800 hover:border-zinc-700 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200 font-mono-tech text-xs transition-colors cursor-pointer text-center"
              >
                VOLVER AL MAPA GENERAL
              </button>
            </div>
          </div>
        </div>

        {/* Colección canónica 02–12: una sola fuente editorial, sin estantería parcial. */}
        <div className="pt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-mono-tech text-xs font-bold uppercase tracking-widest text-zinc-400">COLECCIÓN CANÓNICA // TOMOS 02–12</h3>
            <span className="font-mono-tech text-[10px] text-zinc-500">11 LECTORES COMPLETOS</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {CANONICAL_TOMES.filter(tome => tome.id !== '01').map(tome => {
              const style = ARCHIVE_TOME_STYLES[tome.id];
              return (
                <article key={tome.id} data-testid={`archive-tome-${tome.id}`} className={`p-5 rounded-xl border bg-zinc-950/80 transition-all flex flex-col justify-between space-y-4 ${style.border}`}>
                  <div className="space-y-2">
                    <div className={`flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[10px] uppercase ${style.text}`}>
                      <span className="font-bold whitespace-nowrap">TOMO {tome.id} // DISPONIBLE</span>
                      <span className={`px-1.5 py-0.5 rounded border text-[9px] text-right ${style.pill}`}>{style.badge}</span>
                    </div>
                    <h4 className="font-display font-bold text-lg text-white uppercase">{tome.title}</h4>
                    <p className="font-sans-editorial text-xs text-zinc-300 leading-relaxed">{tome.subtitle}</p>
                    <p className="font-sans-editorial text-[11px] text-zinc-500 leading-relaxed">{tome.description}</p>
                  </div>
                  <div className={tome.id === '08' ? 'flex flex-col sm:flex-row gap-2' : ''}>
                    {onEnterTome && (
                      <button
                        type="button"
                        data-testid={`archive-open-tome-${tome.id}`}
                        onClick={() => onEnterTome(tome.id)}
                        className={`${tome.id === '08' ? 'flex-1' : 'w-full'} py-2 px-3 rounded-lg text-black font-mono-tech text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${style.button}`}
                      >
                        <span>ABRIR TOMO {tome.id}</span><ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {tome.id === '08' && onEnterBootLab && (
                      <button type="button" onClick={onEnterBootLab} className="flex-1 py-2 px-3 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-emerald-500/40 text-emerald-300 font-mono-tech text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer">
                        <span>LABORATORIO</span><ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
