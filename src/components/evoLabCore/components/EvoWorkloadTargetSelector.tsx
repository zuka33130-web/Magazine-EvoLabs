// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — WORKLOAD TARGETS & SUITABILITY SELECTOR
// Principle: "¿PARA QUÉ LA QUERÉS? NO INVENTAR RENDIMIENTO. SEPARAR COMPATIBILIDAD DE IDONEIDAD."
// ============================================================================

import React from 'react';
import {
  Gamepad2,
  Video,
  Box,
  Layers,
  Terminal,
  Briefcase,
  Tv,
  Check,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  ShieldCheck,
  Zap,
  Activity,
  Cpu,
} from 'lucide-react';
import { WorkloadTarget, BuildComponentItem, MachineDisplayDetailed, CompatibilityReport } from '../types';
import {
  PRESET_WORKLOAD_TARGETS,
  WorkloadEngine,
  WorkloadAuditReport,
  CategorizedSystemEvaluation,
} from '../services/workloadEngine';

interface EvoWorkloadTargetSelectorProps {
  selectedTargets: WorkloadTarget[];
  onToggleTarget: (target: WorkloadTarget) => void;
  components: {
    cpu?: BuildComponentItem;
    gpu?: BuildComponentItem;
    ram?: BuildComponentItem;
    storage?: BuildComponentItem;
    motherboard?: BuildComponentItem;
    psu?: BuildComponentItem;
  };
  compatibility: CompatibilityReport;
  display?: MachineDisplayDetailed;
}

export const EvoWorkloadTargetSelector: React.FC<EvoWorkloadTargetSelectorProps> = ({
  selectedTargets,
  onToggleTarget,
  components,
  compatibility,
  display,
}) => {
  const auditReports = React.useMemo(() => {
    return WorkloadEngine.evaluateWorkloads(components, selectedTargets, display);
  }, [components, selectedTargets, display]);

  const categorizedEval: CategorizedSystemEvaluation = React.useMemo(() => {
    return WorkloadEngine.categorizeSystemEvaluation(compatibility, auditReports, components);
  }, [compatibility, auditReports, components]);

  const getTargetIcon = (cat: string) => {
    switch (cat) {
      case 'ESPORTS_GAMING':
      case 'AAA_GAMING':
        return <Gamepad2 className="w-4 h-4" />;
      case 'VIDEO_EDITING':
        return <Video className="w-4 h-4" />;
      case '3D_CAD':
        return <Box className="w-4 h-4" />;
      case 'PROGRAMMING':
        return <Terminal className="w-4 h-4" />;
      default:
        return <Briefcase className="w-4 h-4" />;
    }
  };

  return (
    <div className="space-y-6 font-mono-tech select-none">
      {/* SECTION HEADER */}
      <div className="p-5 rounded-2xl bg-[#0d1017] border border-zinc-800 space-y-2 shadow-xl">
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded text-[10px] font-black bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 uppercase tracking-wider">
            REFERENCIAS EDITORIALES DE CARGA
          </span>
          <span className="text-xs text-zinc-500 font-mono">WORKLOAD TARGETS ENGINE</span>
        </div>
        <h2 className="font-display font-black text-xl sm:text-2xl text-white uppercase tracking-tight">
          ¿PARA QUÉ VAS A USAR ESTA COMPUTADORA?
        </h2>
        <p className="text-xs text-zinc-400 font-sans-editorial">
          Elegí objetivos para comparar especificaciones declaradas. EVO no certifica encendido físico ni potencia real sostenida: FPS, 1% lows y tiempos de aplicación exigen benchmark en la escena/proyecto concreto.
        </p>
      </div>

      {/* TARGETS GRID */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {PRESET_WORKLOAD_TARGETS.map((target) => {
          const isSelected = selectedTargets.some((t) => t.id === target.id);
          return (
            <button
              type="button"
              key={target.id}
              aria-pressed={isSelected}
              onClick={() => onToggleTarget(target)}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2.5 ${
                isSelected
                  ? 'border-cyan-400 bg-cyan-950/25 shadow-[0_0_15px_rgba(6,182,212,0.15)]'
                  : 'border-zinc-800 bg-[#0d1017] hover:border-zinc-700 hover:bg-[#111520]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 text-white font-bold text-xs sm:text-sm">
                  <span className={isSelected ? 'text-cyan-400' : 'text-zinc-400'}>
                    {getTargetIcon(target.category)}
                  </span>
                  <span>{target.name}</span>
                </div>

                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                    isSelected
                      ? 'border-cyan-400 bg-cyan-500 text-black'
                      : 'border-zinc-700 bg-zinc-900 text-transparent'
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </div>
              </div>

              <div className="space-y-1 text-[11px] text-zinc-400 font-sans-editorial">
                <div className="flex justify-between">
                  <span>Meta de Salida:</span>
                  <span className="font-mono text-zinc-200 font-bold">
                    {target.targetFps === null ? 'BENCHMARK DE APLICACIÓN / PROYECTO' : `${target.targetResolution} @ ${target.targetFps} FPS`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Referencia editorial EVO:</span>
                  <span className="font-mono text-zinc-300">
                    {target.minimumCpuCores}c • {target.minimumRamGb}GB RAM{target.minimumVramGb !== null ? ` • ${target.minimumVramGb}GB VRAM` : ''}{target.requiresDedicatedGpu ? ' • dGPU requerida' : ''}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* CATEGORIZED EVALUATION BREAKDOWN (PHYSICAL, ELECTRICAL, FIRMWARE, WORKLOAD, PERFORMANCE ESTIMATE) */}
      {selectedTargets.length > 0 && (
        <div className="space-y-4 pt-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
              EVALUACIÓN CATEGORIZADA DE CATÁLOGO:
            </span>
            <span className="text-[10px] text-zinc-500 font-mono">
              {auditReports.length} Objetivo(s) Evaluado(s)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* 1. PHYSICAL COMPATIBILITY */}
            <div className="p-4 rounded-2xl bg-[#0d1017] border border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-zinc-400 font-mono uppercase font-bold">
                  1. COMPATIBILIDAD FÍSICA
                </span>
                <span
                  className={`text-[9px] px-2 py-0.5 rounded font-black uppercase ${
                    categorizedEval.physicalCompatibility.status === 'COMPATIBLE'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : categorizedEval.physicalCompatibility.status === 'INCOMPATIBLE' ? 'bg-red-500/20 text-red-400 border border-red-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {categorizedEval.physicalCompatibility.status}
                </span>
              </div>
              <p className="text-[11px] text-zinc-300 font-sans-editorial leading-tight">
                {categorizedEval.physicalCompatibility.summary}
              </p>
            </div>

            {/* 2. ELECTRICAL COMPATIBILITY */}
            <div className="p-4 rounded-2xl bg-[#0d1017] border border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-zinc-400 font-mono uppercase font-bold">
                  2. COMPATIBILIDAD ELÉCTRICA
                </span>
                <span
                  className={`text-[9px] px-2 py-0.5 rounded font-black uppercase ${
                    categorizedEval.electricalCompatibility.status === 'COMPATIBLE'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  }`}
                >
                  {categorizedEval.electricalCompatibility.status}
                </span>
              </div>
              <p className="text-[11px] text-zinc-300 font-sans-editorial leading-tight">
                {categorizedEval.electricalCompatibility.summary}
              </p>
            </div>

            {/* 3. FIRMWARE COMPATIBILITY */}
            <div className="p-4 rounded-2xl bg-[#0d1017] border border-zinc-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] text-zinc-400 font-mono uppercase font-bold">
                  3. COMPATIBILIDAD FIRMWARE
                </span>
                <span
                  className={`text-[9px] px-2 py-0.5 rounded font-black uppercase ${
                    categorizedEval.firmwareCompatibility.status === 'COMPATIBLE'
                      ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                      : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  }`}
                >
                  {categorizedEval.firmwareCompatibility.status}
                </span>
              </div>
              <p className="text-[11px] text-zinc-300 font-sans-editorial leading-tight">
                {categorizedEval.firmwareCompatibility.summary}
              </p>
            </div>
          </div>

          {/* AUDIT OF EACH SELECTED TARGET WITH ESTIMATED PERFORMANCE TIER */}
          <div className="space-y-3 pt-2">
            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider block">
              4. REFERENCIAS DECLARADAS · RENDIMIENTO REAL NO MEDIDO:
            </span>

            {auditReports.map((report) => (
              <div
                key={report.target.id}
                className="p-4 rounded-2xl bg-[#0d1017] border border-zinc-800 space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-white text-xs sm:text-sm">
                        {report.target.name}
                      </span>
                      <span className="text-[10px] text-zinc-500 font-mono">
                        ({report.target.targetResolution} @ {report.target.targetFps} FPS)
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400 font-sans-editorial block">
                      Rendimiento: <strong className="text-zinc-300">{report.performanceEstimateLabel}</strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] px-2.5 py-0.5 rounded font-black uppercase ${
                        report.suitabilityStatus === 'MEETS_DECLARED_REFERENCES'
                          ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                          : report.suitabilityStatus === 'BELOW_DECLARED_REFERENCES'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-zinc-800 text-zinc-300 border border-zinc-700'
                      }`}
                      title="Porcentaje de referencias con datos suficientes; no es score de FPS ni idoneidad física"
                    >
                      {report.suitabilityStatus} · cobertura {report.referenceCoveragePct}%
                    </span>
                  </div>
                </div>

                <p className="text-[11px] text-zinc-300 font-sans-editorial leading-relaxed pl-1 border-l-2 border-cyan-500/40">
                  {report.technicalJustification}
                </p>

                {/* Spec checks bar */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 pt-2 border-t border-zinc-900 text-[10px]">
                  {report.specChecks.map((chk, i) => (
                    <div
                      key={i}
                      className={`p-2 rounded-xl border space-y-0.5 ${
                        chk.status === 'PASS'
                          ? 'border-cyan-500/30 bg-cyan-950/10 text-cyan-300'
                          : chk.status === 'BELOW_REFERENCE' ? 'border-amber-500/30 bg-amber-950/10 text-amber-300'
                          : 'border-zinc-700 bg-zinc-900/40 text-zinc-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span>{chk.name}</span>
                        {chk.status === 'PASS' ? (
                          <CheckCircle2 className="w-3 h-3 text-cyan-400 shrink-0" />
                        ) : chk.status === 'BELOW_REFERENCE' ? (
                          <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : (
                          <HelpCircle className="w-3 h-3 text-zinc-400 shrink-0" />
                        )}
                      </div>
                      <span className="text-[9px] block text-zinc-400 truncate" title={chk.present}>
                        {chk.present}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
