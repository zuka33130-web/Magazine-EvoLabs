import React, { useMemo, useState } from 'react';
import { AlertCircle, ArrowUpRight, CheckCircle2, Download, FileJson, Filter, GitMerge, Search, ShieldCheck } from 'lucide-react';
import { useEvoLearning } from '../../education/EvoLearningContext';
import type { CompetencyDomain, CompetencyStatus, LearningEvidence } from '../../education/contracts';
import { STATUS_LABELS, evidenceStatusLabel, statusTone } from './learningUi';

export const EvoCompetencyExplorer: React.FC<{
  initialCompetencyId?: string;
  onOpenActivity: (activityId: string) => void;
  onOpenGraph: (nodeId: string) => void;
}> = ({ initialCompetencyId, onOpenActivity, onOpenGraph }) => {
  const { curriculumEngine, evaluations, allEvidence, profile, storageError } = useEvoLearning();
  const [selectedId, setSelectedId] = useState(initialCompetencyId || 'comp-method-evidence');
  const [query, setQuery] = useState('');
  const [domain, setDomain] = useState<CompetencyDomain | 'ALL'>('ALL');
  const [status, setStatus] = useState<CompetencyStatus | 'ALL'>('ALL');
  const [selectedEvidence, setSelectedEvidence] = useState<LearningEvidence | null>(null);
  const domains = useMemo(() => [...new Set(curriculumEngine.curriculum.competencies.map(item => item.domain))], [curriculumEngine]);
  const filtered = curriculumEngine.curriculum.competencies.filter(item => {
    const evaluation = evaluations[item.id];
    return (domain === 'ALL' || item.domain === domain) && (status === 'ALL' || evaluation?.status === status)
      && `${item.title} ${item.description} ${item.id}`.toLowerCase().includes(query.toLowerCase());
  });
  const selected = curriculumEngine.getCompetency(selectedId) || filtered[0] || curriculumEngine.curriculum.competencies[0];
  const evaluation = evaluations[selected.id];
  const evidence = allEvidence.filter(item => item.competencyIds.includes(selected.id)).sort((a, b) => b.observedAtUtc.localeCompare(a.observedAtUtc));

  const exportDossier = () => {
    const payload = {
      schema: 'EVO_LEARNER_EVIDENCE_EXPORT_V1', exportedAtUtc: new Date().toISOString(),
      curriculumVersion: curriculumEngine.curriculum.version,
      learner: { id: profile.learnerId, activeSpecializationIds: profile.activeSpecializationIds },
      evaluations, evidence: allEvidence,
      note: 'Las evaluaciones EXAM_COMPREHENSION acreditan comprensión solamente. SIMULATED no equivale a validación física.',
    };
    const url = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `evo-evidencias-${new Date().toISOString().slice(0, 10)}.json`; anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return <div className="space-y-5" data-testid="competency-explorer">
    <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
      <div><span className="font-mono-tech text-[10px] uppercase tracking-widest text-cyan-300">Matriz de competencias · evidencia antes que porcentaje</span><h2 className="mt-2 font-display text-2xl font-black text-white">Qué sabés explicar, practicar y demostrar</h2><p className="mt-1 text-sm text-zinc-400">24 competencias canónicas; una misma evidencia puede reconocerse en varias especializaciones.</p></div>
      <button type="button" onClick={exportDossier} className="inline-flex items-center gap-2 self-start rounded-xl border border-zinc-700 bg-zinc-900 px-4 py-2.5 text-xs font-bold text-zinc-200 hover:border-cyan-400/50"><Download size={15} />EXPORTAR EXPEDIENTE JSON</button>
    </div>
    {storageError && <div role="alert" className="flex items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-3 text-xs text-amber-200"><AlertCircle size={16} />{storageError}</div>}
    <div className="grid gap-2 rounded-2xl border border-zinc-800 bg-[#0c1018] p-3 md:grid-cols-[1fr_180px_220px]">
      <label className="flex items-center gap-2 rounded-xl bg-zinc-950 px-3"><Search size={15} className="text-zinc-500" /><input value={query} onChange={event => setQuery(event.target.value)} placeholder="Buscar competencia…" className="w-full bg-transparent py-2.5 text-xs text-white outline-none" /></label>
      <label className="flex items-center gap-2 rounded-xl bg-zinc-950 px-3"><Filter size={14} className="text-zinc-500" /><select value={domain} onChange={event => setDomain(event.target.value as typeof domain)} className="w-full bg-transparent py-2.5 text-xs text-zinc-300 outline-none"><option value="ALL">Todos los dominios</option>{domains.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
      <select aria-label="Filtrar por estado" value={status} onChange={event => setStatus(event.target.value as typeof status)} className="rounded-xl bg-zinc-950 px-3 py-2.5 text-xs text-zinc-300 outline-none"><option value="ALL">Todos los estados</option>{Object.entries(STATUS_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
    </div>
    <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
      <div className="max-h-[720px] space-y-2 overflow-y-auto pr-1">
        {filtered.map(item => {
          const current = evaluations[item.id];
          const active = selected.id === item.id;
          return <button key={item.id} type="button" onClick={() => { setSelectedId(item.id); setSelectedEvidence(null); }} className={`w-full rounded-2xl border p-4 text-left transition ${active ? 'border-cyan-400/50 bg-cyan-400/[0.06]' : 'border-zinc-800 bg-[#0c1018] hover:border-zinc-700'}`}><div className="flex items-center justify-between gap-2"><span className="font-mono-tech text-[9px] text-zinc-500">{item.domain}{item.availability === 'PLANNED' ? ' · PLANIFICADA' : ''}</span><span className={`rounded-full border px-2 py-0.5 font-mono-tech text-[8px] ${statusTone(current?.status || 'UNKNOWN')}`}>{STATUS_LABELS[current?.status || 'UNKNOWN']}</span></div><div className="mt-2 text-sm font-bold text-zinc-100">{item.title}</div><div className="mt-2 flex flex-wrap gap-3 font-mono text-[10px] text-zinc-500"><span>Examen {current?.counts.comprehensionPassed || 0}</span><span>Prácticas {current?.counts.practicesPassed || 0}/{item.criteria.requiredPracticeCount}</span><span>Proyecto {current?.counts.projectsVerified || 0}</span></div></button>;
        })}
        {!filtered.length && <div className="rounded-2xl border border-zinc-800 p-6 text-center text-xs text-zinc-500">Sin resultados para estos filtros.</div>}
      </div>
      <article className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="font-mono-tech text-[10px] text-cyan-300">{selected.domain} · {selected.id}</span><h3 className="mt-2 text-xl font-black text-white">{selected.title}</h3></div><button type="button" onClick={() => onOpenGraph(selected.id)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-[11px] text-zinc-300 hover:border-cyan-400/40"><GitMerge size={14} />Ver en grafo</button></div>
        <p className="mt-3 text-sm leading-6 text-zinc-400">{selected.description}</p>
        <div className={`mt-5 rounded-2xl border p-4 ${statusTone(evaluation?.status || 'UNKNOWN')}`}><div className="font-mono-tech text-xs font-bold">{STATUS_LABELS[evaluation?.status || 'UNKNOWN']}</div><div className="mt-1 text-xs opacity-80">Alcance: {evaluation?.scope || 'NOT_APPLICABLE'} · Mejor comprensión: {evaluation?.bestComprehensionScorePct === null || evaluation?.bestComprehensionScorePct === undefined ? 'SIN EVIDENCIA' : `${evaluation.bestComprehensionScorePct}/100`}</div></div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <section><h4 className="mb-2 text-xs font-bold uppercase text-zinc-300">Brechas abiertas</h4>{evaluation?.gaps.length ? <div className="space-y-2">{evaluation.gaps.map(gap => <div key={`${gap.code}:${gap.activityId}`} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-xs text-zinc-400"><span className="mr-2 font-mono text-[9px] text-amber-400">{gap.code}</span>{gap.label}{gap.activityId && <button type="button" onClick={() => onOpenActivity(gap.activityId!)} className="ml-1 text-cyan-300 underline">Abrir actividad</button>}</div>)}</div> : <div className="flex items-center gap-2 rounded-xl border border-emerald-400/25 p-3 text-xs text-emerald-300"><CheckCircle2 size={16} />Criterios registrados satisfechos dentro del alcance indicado.</div>}</section>
          <section><h4 className="mb-2 text-xs font-bold uppercase text-zinc-300">Prerrequisitos y reconocimiento</h4><div className="space-y-2">{evaluation?.prerequisites.length ? evaluation.prerequisites.map(pre => <button key={pre.competencyId} type="button" onClick={() => setSelectedId(pre.competencyId)} className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left text-xs text-zinc-300 hover:border-zinc-600"><span>{pre.title}</span><ArrowUpRight size={14} /></button>) : <div className="rounded-xl border border-zinc-800 p-3 text-xs text-zinc-500">Competencia fundacional.</div>}<div className="rounded-xl border border-zinc-800 p-3 text-xs leading-5 text-zinc-400">Reconocida en <strong className="text-zinc-200">{evaluation?.recognizedAcrossSpecializationIds.length || 0}</strong> rutas.</div></div></section>
        </div>
        <section className="mt-6"><div className="mb-3 flex items-center justify-between"><h4 className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-300"><FileJson size={15} />Evidencias vinculadas ({evidence.length})</h4><span className="font-mono-tech text-[9px] text-zinc-500">HISTORIAL INMUTABLE POR INTENTO</span></div><div className="max-h-80 space-y-2 overflow-y-auto">{evidence.map(item => <button key={item.id} type="button" onClick={() => setSelectedEvidence(item)} className="grid w-full gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-left hover:border-zinc-700 sm:grid-cols-[1fr_auto]"><div><div className="text-xs font-bold text-zinc-200">{evidenceStatusLabel(item)} · {item.scorePct === null ? 'sin puntaje' : `${item.scorePct}/100`}</div><div className="mt-1 break-all font-mono text-[9px] text-zinc-500">{item.activityId} · {item.id}</div></div><div className="flex gap-2 font-mono text-[9px]"><span className="text-cyan-300">{item.provenance}</span><span className="text-zinc-500">{item.scope}</span></div></button>)}{!evidence.length && <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">Todavía no hay evidencias para esta competencia.</div>}</div></section>
      </article>
    </div>
    {selectedEvidence && <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Detalle de evidencia" onClick={() => setSelectedEvidence(null)}><div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-zinc-700 bg-[#0c1018] p-6" onClick={event => event.stopPropagation()}><div className="flex items-center justify-between"><h3 className="flex items-center gap-2 font-bold text-white"><ShieldCheck className="text-cyan-300" />Detalle de evidencia</h3><button type="button" onClick={() => setSelectedEvidence(null)} className="text-zinc-400">Cerrar ✕</button></div><pre className="mt-4 overflow-x-auto rounded-xl bg-zinc-950 p-4 font-mono text-[11px] leading-5 text-zinc-300">{JSON.stringify(selectedEvidence, null, 2)}</pre></div></div>}
  </div>;
};
