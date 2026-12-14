import React from 'react';
import { Database, ShieldCheck, FileText, ArrowRight } from 'lucide-react';
import { EvidenceSchema } from '../schema';

interface EvoEvidenceResultTemplateProps {
  evidence: EvidenceSchema;
  onOpenEvidenceWorkspace?: () => void;
  onOpenSourceActivity?: (source: { sourceId: string; sourceType: EvidenceSchema['sourceType'] }) => void;
}

export const EvoEvidenceResultTemplate: React.FC<EvoEvidenceResultTemplateProps> = ({
  evidence,
  onOpenEvidenceWorkspace,
  onOpenSourceActivity,
}) => {
  const isExample = evidence.origin === 'TEMPLATE_EXAMPLE';
  return (
    <div className="p-5 rounded-2xl bg-gradient-to-r from-emerald-950/30 via-zinc-900 to-zinc-950 border border-emerald-500/40 text-zinc-100 font-sans space-y-4 my-4 shadow-xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
            <Database className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[9px] font-mono font-bold uppercase text-emerald-400 block">
              {isExample ? 'EJEMPLO DE ARTEFACTO · NO ACREDITATIVO' : 'DEFINICIÓN DE ARTEFACTO DE EVIDENCIA'}
            </span>
            <span className="text-xs font-mono text-zinc-400">{evidence.id}</span>
          </div>
        </div>

        <span className="px-2.5 py-0.5 text-[9px] font-mono font-bold rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 uppercase">
          PROVENANCE: {evidence.provenance}
        </span>
      </div>

      {/* Body */}
      <div className="space-y-2">
        <h4 className="text-sm font-bold text-white font-mono">{evidence.title}</h4>
        <p className="text-xs text-zinc-300 leading-relaxed font-sans">{evidence.description}</p>
      </div>

      {/* Expected Artifacts & Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="p-3 rounded-xl bg-black/40 border border-zinc-800 space-y-1">
          <span className="text-[10px] font-mono text-zinc-400 uppercase font-bold">Artefactos esperados:</span>
          <ul className="text-xs text-zinc-200 list-disc pl-4 space-y-0.5 font-mono">
            {evidence.expectedArtifacts.map((art, i) => (
              <li key={i}>{art}</li>
            ))}
          </ul>
        </div>

        <div className="p-3 rounded-xl bg-black/40 border border-zinc-800 space-y-1">
          <span className="text-[10px] font-mono text-zinc-400 uppercase font-bold">Competencia vinculada:</span>
          <div className="text-xs font-mono font-bold text-cyan-300 pt-1">
            {evidence.skillId}
          </div>
          <p className="text-[11px] text-zinc-400 font-sans italic pt-1">{evidence.whyExplanation}</p>
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-zinc-800 bg-black/30 p-3 text-[11px] leading-5 text-zinc-400"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" /><span>Esta tarjeta es una <strong className="text-zinc-200">definición de requisitos</strong>, no una LearningEvidence. Sólo el adaptador de la actividad puede registrar un artefacto; las acciones de navegación no cambian el progreso por sí mismas.</span></div>

      {/* Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-zinc-800/80">
        <span className="text-[10px] font-mono text-zinc-500">
          Fuente: {evidence.sourceType} #{evidence.sourceId} • v{evidence.version}
        </span>

        <div className="flex flex-wrap items-center justify-end gap-2">
          {onOpenSourceActivity && !isExample && (
            <button type="button" onClick={() => onOpenSourceActivity({ sourceId: evidence.sourceId, sourceType: evidence.sourceType })} className="px-3 py-1.5 rounded-xl border border-zinc-700 text-zinc-200 hover:border-cyan-400/50 font-mono text-[10px] font-bold transition-all flex items-center gap-1.5 cursor-pointer">
              <FileText className="w-3.5 h-3.5" /><span>ABRIR ACTIVIDAD DE ORIGEN</span>
            </button>
          )}
          {onOpenEvidenceWorkspace && (
            <button type="button" onClick={onOpenEvidenceWorkspace} className="px-4 py-1.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-black font-mono text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-md">
              <span>{isExample ? 'ABRIR EXPEDIENTE REAL · NO COPIAR EJEMPLO' : 'ABRIR EXPEDIENTE · REGISTRAR EN LA ACTIVIDAD'}</span><ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
