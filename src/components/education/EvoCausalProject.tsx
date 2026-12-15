import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardCheck, FileCheck2, ShieldCheck } from 'lucide-react';
import { useEvoLearning } from '../../education/EvoLearningContext';
import { useEvoOperating } from '../../evoLab/EvoOperatingContext';
import { captureSummaryFromEvidence } from '../../education/practiceEngine';
import { bestEvidence } from './learningUi';

export const EvoCausalProject: React.FC<{ onContinue: () => void; onNavigatePractice: (id: string) => void }> = ({ onContinue, onNavigatePractice }) => {
  const { curriculumEngine, getActivityEvidence, submitCausalProject, storageError } = useEvoLearning();
  const operating = useEvoOperating();
  const project = curriculumEngine.curriculum.projects.find(item => item.id === 'project:hardware-causal-design')!;
  const [diagnosis, setDiagnosis] = useState<'COOLING_CAPACITY' | 'RAM_SPEED' | 'PSU_FAILURE' | 'UNKNOWN' | ''>('COOLING_CAPACITY');
  const [intervention, setIntervention] = useState<'RESTORE_COOLING_AND_RETEST' | 'INCREASE_RAM_SPEED' | 'REPLACE_PSU_WITHOUT_TEST' | ''>('RESTORE_COOLING_AND_RETEST');
  const [rationale, setRationale] = useState('');
  const [limitAccepted, setLimitAccepted] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const captures = getActivityEvidence('practice:twin-capture-causal').filter(item => item.status === 'PASSED');
  const activeCapture = captures.find(item => item.machineId === operating.activeRecord.ref.machineId) || null;
  const capture = captureSummaryFromEvidence(activeCapture);
  const checklist = useMemo(() => [
    { id: 'practice:twin-capture-causal', label: 'Captura control ↔ perturbación', evidence: activeCapture },
    { id: 'practice:twin-diagnose-causal', label: 'Diagnóstico justificado', evidence: getActivityEvidence('practice:twin-diagnose-causal').find(item => item.status === 'PASSED' && item.experimentId === activeCapture?.experimentId) },
    { id: 'practice:twin-verify-restoration', label: 'Restauración y control repetido', evidence: getActivityEvidence('practice:twin-verify-restoration').find(item => item.status === 'PASSED' && item.experimentId === activeCapture?.experimentId) },
  ], [activeCapture, getActivityEvidence]);
  const existing = submittedId
    ? getActivityEvidence(project.id).find(item => item.id === submittedId)
    : bestEvidence(getActivityEvidence(project.id).filter(item => item.experimentId === activeCapture?.experimentId && item.machineId === operating.activeRecord.ref.machineId));
  const ready = Boolean(activeCapture && checklist.every(item => item.evidence?.status === 'PASSED'));

  if (!activeCapture || !capture) return <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-8"><ClipboardCheck className="text-amber-400" /><h2 className="mt-4 text-xl font-bold text-white">Proyecto bloqueado por prerrequisito</h2><p className="mt-2 text-sm text-zinc-400">Seleccioná el clon con un experimento aprobado o completá la captura. No se combinan evidencias de máquinas distintas.</p><button type="button" onClick={() => onNavigatePractice('practice:twin-capture-causal')} className="mt-5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-zinc-950">IR A EXPERIMENTAR</button></section>;

  const submit = () => {
    const result = submitCausalProject({ experimentId: activeCapture.experimentId!, diagnosis, intervention, rationale, acceptsSimulationLimit: limitAccepted });
    if (result) setSubmittedId(result.id);
  };

  return <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-6 sm:p-8" data-testid="causal-project">
    <header><span className="font-mono-tech text-[10px] uppercase tracking-widest text-amber-400">DISEÑAR · PROYECTO INTEGRADOR</span><h2 className="mt-3 font-display text-2xl font-black text-white">{project.title}</h2><p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-400">{project.brief}</p></header>
    <div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5"><div className="mb-3 font-mono-tech text-[10px] uppercase tracking-widest text-zinc-500">Entradas verificables · {activeCapture.experimentId}</div><div className="grid gap-2">{checklist.map(item => <div key={item.id} className={`flex items-center justify-between gap-3 rounded-lg border p-3 text-xs ${item.evidence ? 'border-emerald-400/25 text-emerald-300' : 'border-amber-400/25 text-amber-300'}`}><span className="flex items-center gap-2">{item.evidence ? <CheckCircle2 size={15} /> : <FileCheck2 size={15} />}{item.label}</span>{!item.evidence && <button type="button" onClick={() => onNavigatePractice(item.id)} className="underline">Completar</button>}</div>)}</div></div>
    <div className="mt-6 grid gap-5 lg:grid-cols-2">
      <label className="block"><span className="mb-2 block text-xs font-bold text-zinc-300">Decisión de diagnóstico</span><select value={diagnosis} onChange={event => setDiagnosis(event.target.value as typeof diagnosis)} className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white"><option value="COOLING_CAPACITY">Capacidad de disipación dentro del modelo</option><option value="RAM_SPEED">Velocidad de memoria</option><option value="PSU_FAILURE">Falla física de PSU</option><option value="UNKNOWN">UNKNOWN · insuficiente</option></select></label>
      <label className="block"><span className="mb-2 block text-xs font-bold text-zinc-300">Diseño de intervención</span><select value={intervention} onChange={event => setIntervention(event.target.value as typeof intervention)} className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-xs text-white"><option value="RESTORE_COOLING_AND_RETEST">Restaurar disipación y repetir control idéntico</option><option value="INCREASE_RAM_SPEED">Aumentar MT/s sin repetir control</option><option value="REPLACE_PSU_WITHOUT_TEST">Reemplazar PSU sin instrumentación</option></select></label>
    </div>
    <label className="mt-5 block"><span className="mb-2 block text-xs font-bold text-zinc-300">Informe técnico (mínimo 80 caracteres; debe explicitar simulación/modelo y límite frente a una PC física/real)</span><textarea value={rationale} onChange={event => setRationale(event.target.value)} rows={5} className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-4 text-sm leading-6 text-white outline-none focus:border-amber-400/60" placeholder="Ej.: En el modelo simulado, mantener seed y carga… En una PC física esta observación sólo formularía una hipótesis…" /><span className="mt-1 block text-right font-mono text-[10px] text-zinc-500">{rationale.trim().length} caracteres</span></label>
    <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-zinc-400"><input type="checkbox" checked={limitAccepted} onChange={event => setLimitAccepted(event.target.checked)} className="mt-0.5 accent-amber-400" /><span>El alcance máximo de este proyecto es <strong className="text-cyan-300">DEMOSTRADA · SIMULACIÓN</strong>. No valida reparación ni sensores de hardware físico.</span></label>
    {project.deliverables.length > 0 && <div className="mt-5 rounded-xl border border-zinc-800 p-4"><div className="mb-2 text-xs font-bold text-zinc-300">Entregables del brief</div><ul className="space-y-1 text-xs text-zinc-500">{project.deliverables.map(item => <li key={item}>· {item}</li>)}</ul></div>}
    {existing && <div role="status" className={`mt-5 rounded-2xl border p-5 ${existing.status === 'VERIFIED' ? 'border-emerald-400/30 bg-emerald-400/[0.06]' : 'border-amber-400/30 bg-amber-400/[0.06]'}`}><div className={`flex items-center gap-2 font-bold ${existing.status === 'VERIFIED' ? 'text-emerald-300' : 'text-amber-300'}`}><ShieldCheck size={18} />{existing.status === 'VERIFIED' ? 'PROYECTO VERIFICADO · 100/100' : `ENTREGADO · ${existing.scorePct ?? 'UNKNOWN'}/100 · REVISAR BRECHAS`}</div>{existing.error && <p className="mt-2 font-mono text-[10px] text-zinc-400">{existing.error.split('|').join(' · ')}</p>}<div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{Object.entries((existing.artifact.rubricScores || {}) as Record<string, number>).map(([key, value]) => <div key={key} className="rounded-lg bg-zinc-950/60 p-2 text-center"><span className="block font-mono text-lg text-white">{value}/25</span><span className="font-mono-tech text-[9px] uppercase text-zinc-500">{key}</span></div>)}</div></div>}
    {storageError && <p role="alert" className="mt-4 text-xs text-amber-300">{storageError}</p>}
    <div className="mt-6 flex flex-wrap gap-3"><button type="button" disabled={!ready} onClick={submit} className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-zinc-950 disabled:opacity-30">EVALUAR CON RÚBRICA DETERMINISTA</button>{existing?.status === 'VERIFIED' && <button type="button" onClick={onContinue} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-2.5 text-xs font-black text-zinc-950">IR A DOMINAR <ArrowRight size={16} /></button>}</div>
  </section>;
};
