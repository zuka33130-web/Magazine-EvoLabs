// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — REVERSIBLE A/B PROTOCOL VIEW
// UI planning only: no OS/BIOS mutation and no fabricated BEFORE/AFTER capture.
// ============================================================================

import React, { useEffect, useState } from 'react';
import { ArrowLeft, Sliders, ClipboardCheck, RotateCcw, AlertTriangle, BookOpen, FlaskConical } from 'lucide-react';
import { Machine } from '../types';
import { OptimizationEngine, OptimizationExperiment } from '../services/optimizationEngine';
import { EvoMachinePreparedCard } from '../components/EvoMachinePreparedCard';

interface EvoLabCoreOptimizationViewProps {
  machine: Machine;
  onNavigateHome: () => void;
  onNavigateToTomo?: (tomoId: '01' | '02' | '03' | '04') => void;
  onChangeMachineRequested?: () => void;
}

export const EvoLabCoreOptimizationView: React.FC<EvoLabCoreOptimizationViewProps> = ({
  machine,
  onNavigateHome,
  onNavigateToTomo,
  onChangeMachineRequested,
}) => {
  const [experiments, setExperiments] = useState<OptimizationExperiment[]>(() =>
    OptimizationEngine.getAvailableExperiments(machine)
  );

  useEffect(() => {
    setExperiments(OptimizationEngine.getAvailableExperiments(machine));
  }, [machine.id, machine.updatedAt]);

  const updateExperiment = (id: string, update: (experiment: OptimizationExperiment) => OptimizationExperiment) => {
    setExperiments(previous => previous.map(experiment => experiment.id === id ? update(experiment) : experiment));
  };

  return (
    <div className="space-y-6 font-mono-tech select-none animate-in fade-in duration-200">
      <div className="flex items-center justify-between pb-2 border-b border-zinc-800 gap-3">
        <button
          type="button"
          onClick={onNavigateHome}
          className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-300 hover:text-white transition-all flex items-center gap-2 cursor-pointer shadow-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>VOLVER AL LABORATORIO</span>
        </button>
        <span className="text-xs font-bold text-cyan-400 text-right">
          PROTOCOLOS A/B · NO EJECUTAN WINDOWS/BIOS
        </span>
      </div>

      <EvoMachinePreparedCard
        machine={machine}
        onChangeMachineRequested={onChangeMachineRequested}
        compact
      />

      <div className="p-5 rounded-2xl border border-cyan-500/30 bg-[#0d1017] space-y-2">
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-cyan-400" />
          <h3 className="font-display font-black text-white text-base uppercase">
            PREPARAR EL ENSAYO ANTES DE CAMBIAR EL SISTEMA
          </h3>
        </div>
        <p className="text-xs text-zinc-400 font-sans-editorial leading-relaxed">
          Esta superficie prepara hipótesis, variables e instrumentación. No aplica planes de energía, XMP/EXPO ni cambios de drivers, y no inventa valores BEFORE/AFTER. Un ajuste ejecutado manualmente fuera de EVO sólo se evalúa al importar series comparables con procedencia, mediana y dispersión.
        </p>
      </div>

      <div className="space-y-4">
        {experiments.map(exp => {
          const ready = exp.status === 'PROTOCOL_READY';
          return (
            <article
              key={exp.id}
              className={`p-5 rounded-2xl border transition-all ${ready ? 'border-cyan-500/45 bg-[#0b1418]' : 'border-zinc-800 bg-[#0d1017]'}`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-800">
                <div>
                  <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider block mb-0.5">
                    {exp.mode} • SUBSISTEMA: {exp.targetSubsystem.toUpperCase()} • RIESGO: {exp.riskLevel}
                  </span>
                  <h4 className="font-display font-bold text-white text-sm sm:text-base">{exp.name}</h4>
                </div>
                <span className={`self-start px-2.5 py-1 rounded text-[10px] font-black border ${ready ? 'bg-cyan-500/15 text-cyan-300 border-cyan-500/40' : 'bg-zinc-900 text-zinc-300 border-zinc-700'}`}>
                  {ready ? 'PROTOCOLO PREPARADO · SÓLO UI' : 'PENDIENTE'}
                </span>
              </div>

              <p className="pt-3 text-xs text-zinc-300 font-sans-editorial leading-relaxed">{exp.descriptionEs}</p>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-3">
                <section className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-zinc-400">
                    <span>{exp.beforeEvidence.provenance === 'DERIVED' ? 'REFERENCIA INICIAL · NO ES MEDICIÓN' : 'BASELINE FÍSICO (BEFORE)'}</span>
                    <span className="font-mono text-zinc-500">{exp.beforeEvidence.provenance}</span>
                  </div>
                  <div className="text-sm font-bold text-white">
                    {exp.beforeEvidence.metricName}: <span className="text-amber-400">{exp.beforeEvidence.value} {exp.beforeEvidence.unit}</span>
                  </div>
                  <p className="text-[11px] text-zinc-500 font-sans-editorial">{exp.beforeEvidence.verdictNote}</p>
                </section>

                <section className="p-3.5 rounded-xl bg-zinc-950/80 border border-zinc-800/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-zinc-400">
                    <span>MEDICIÓN DESPUÉS (AFTER)</span>
                    <span className="font-mono text-zinc-500">UNKNOWN · NO CAPTURADO</span>
                  </div>
                  <div className="text-sm font-bold text-zinc-300">Sin resultado A/B</div>
                  <p className="text-[11px] text-zinc-500 font-sans-editorial">
                    Preparar el protocolo no modifica el host. El AFTER aparecerá únicamente cuando exista una captura externa válida y comparable.
                  </p>
                </section>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-3">
                <section className="p-3.5 rounded-xl bg-black/30 border border-zinc-800">
                  <h5 className="text-[10px] font-black text-cyan-300 uppercase mb-2">Pasos del protocolo</h5>
                  <ol className="space-y-1.5 text-[11px] text-zinc-300 font-sans-editorial list-decimal pl-4">
                    {exp.protocolSteps.map(step => <li key={step}>{step}</li>)}
                  </ol>
                </section>
                <section className="p-3.5 rounded-xl bg-black/30 border border-zinc-800">
                  <h5 className="text-[10px] font-black text-amber-300 uppercase mb-2">Instrumentación / datos requeridos</h5>
                  <ul className="space-y-1.5 text-[11px] text-zinc-300 font-sans-editorial list-disc pl-4">
                    {exp.requiredInstrumentation.map(item => <li key={item}>{item}</li>)}
                  </ul>
                </section>
              </div>

              {exp.verdictExplanationEs && (
                <div role="status" className="mt-3 p-3 rounded-xl bg-amber-950/20 border border-amber-500/35 text-xs text-amber-200 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400 mt-0.5" />
                  <span>{exp.verdictExplanationEs}</span>
                </div>
              )}

              <div className="pt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/60 mt-3">
                <div className="text-[11px] text-zinc-500 max-w-2xl">
                  Reversión manual documentada: <strong>{exp.reversibility.howToRevert}</strong>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {!ready ? (
                    <button
                      type="button"
                      onClick={() => updateExperiment(exp.id, OptimizationEngine.prepareProtocol)}
                      className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-black text-xs cursor-pointer transition-all flex items-center gap-1.5 shadow-md"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>PREPARAR PROTOCOLO (SÓLO UI)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => updateExperiment(exp.id, OptimizationEngine.resetProtocolChecklist)}
                      className="px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-300 hover:text-white cursor-pointer transition-colors flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
                      <span>LIMPIAR CHECKLIST UI · NO REVIERTE HOST</span>
                    </button>
                  )}
                  {onNavigateToTomo && (
                    <button
                      type="button"
                      onClick={() => onNavigateToTomo('02')}
                      className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <BookOpen className="w-3.5 h-3.5 text-cyan-400" />
                      <span>TOMO 02</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <div className="p-3 rounded-xl border border-zinc-800 text-[11px] text-zinc-500 flex items-center gap-2">
        <FlaskConical className="w-4 h-4 text-cyan-400 shrink-0" />
        Veredicto inicial: INCONCLUSO hasta disponer de mediciones BEFORE/AFTER repetidas y comparables.
      </div>
    </div>
  );
};
