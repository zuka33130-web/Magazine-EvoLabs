import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CheckCircle2, ClipboardCheck, ExternalLink, LockKeyhole, RotateCcw, Wrench } from 'lucide-react';
import type { CurriculumLesson, CurriculumSourceRef, LearningEvidence } from '../../../education/contracts';
import { useEvoLearning } from '../../../education/EvoLearningContext';
import { getTomo01LessonApplied, tomo01AppliedActivityId } from '../../../education/tomo01/lessonAppliedDefinitions';
import { replayTomo01LessonApplied, type LessonAppliedGrading, type Tomo01LessonAppliedResponses } from '../../../education/tomo01/lessonAppliedEngine';

const EMPTY: Tomo01LessonAppliedResponses = { observationOptionId: '', exerciseResponse: null, transferOptionId: '' };

export const Tomo01LessonAppliedPanel: React.FC<{
  lesson: CurriculumLesson;
  unlocked: boolean;
  onOpenSource: (ref: CurriculumSourceRef) => void;
  onPassed: () => void;
}> = ({ lesson, unlocked, onOpenSource, onPassed }) => {
  const { profile, allEvidence, getActivityEvidence, submitTomo01LessonApplied, saveTomo01Draft, storageError } = useEvoLearning();
  const definition = getTomo01LessonApplied(lesson.id)!;
  const activityId = tomo01AppliedActivityId(lesson.id);
  const savedDraft = profile.journey.tomo01.drafts?.[lesson.id]?.payload?.appliedResponses as Tomo01LessonAppliedResponses | undefined;
  const [responses, setResponses] = useState<Tomo01LessonAppliedResponses>(() => savedDraft ? { ...EMPTY, ...savedDraft } : EMPTY);
  const prior = useMemo(() => getActivityEvidence(activityId).filter(item => replayTomo01LessonApplied(item, lesson).valid)
    .sort((a, b) => (b.scorePct || 0) - (a.scorePct || 0) || Date.parse(b.observedAtUtc) - Date.parse(a.observedAtUtc))[0] || null,
  [getActivityEvidence, activityId, lesson, allEvidence]);
  const [result, setResult] = useState<LearningEvidence | null>(null);
  const [showPrior, setShowPrior] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const hydrated = useRef(false);
  useEffect(() => {
    if (!hydrated.current) { hydrated.current = true; return; }
    const timer = window.setTimeout(() => { saveTomo01Draft(lesson.id, { appliedResponses: responses }); }, 280);
    return () => window.clearTimeout(timer);
  }, [responses, lesson.id, saveTomo01Draft]);

  const grading = (result?.artifact?.grading || prior?.artifact?.grading) as LessonAppliedGrading | undefined;
  const shownResult = result || (showPrior ? prior : null);
  const displayPassed = shownResult?.status === 'PASSED' && replayTomo01LessonApplied(shownResult, lesson).valid;
  const accredited = prior?.status === 'PASSED' && replayTomo01LessonApplied(prior, lesson).valid;
  const exerciseReady = definition.exercise.kind === 'MULTI'
    ? Array.isArray(responses.exerciseResponse) && responses.exerciseResponse.length > 0
    : responses.exerciseResponse !== null && String(responses.exerciseResponse).trim() !== '';
  const complete = Boolean(responses.observationOptionId && exerciseReady && responses.transferOptionId);
  const set = (patch: Partial<Tomo01LessonAppliedResponses>) => { setResponses(current => ({ ...current, ...patch })); setResult(null); setShowPrior(false); setError(null); };
  const submit = () => {
    setError(null);
    const evidence = submitTomo01LessonApplied(lesson.id, responses);
    if (!evidence) { setError(storageError || 'No se pudo guardar la actividad aplicada.'); return; }
    setResult(evidence);
  };
  const reset = () => { setResult(null); setShowPrior(false); setResponses({ ...EMPTY }); setError(null); };
  const mode = profile.journey.tomo01.mode;
  const tools = lesson.sourceRefs.filter(ref => ref.kind === 'TOOL');
  const magazines = lesson.sourceRefs.filter(ref => ref.kind === 'CHAPTER');
  const labs = lesson.sourceRefs.filter(ref => ref.kind === 'LAB');

  return <>
    <section id={`${lesson.id}-aplicacion`} data-testid="tomo01-lesson-applied" data-applied-status={accredited ? 'PASSED' : shownResult?.status || 'NOT_STARTED'} className="scroll-mt-24 overflow-hidden rounded-3xl border border-cyan-400/25 bg-[#0c1018]">
      <div className="border-b border-zinc-800 bg-cyan-400/[0.035] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-cyan-300"><span className="inline-flex items-center gap-2"><ClipboardCheck size={15} />APLICAR · Actividad estructurada verificable</span><span className="text-zinc-500">30 + 35 + 35 · corte ≥80%</span></div>
        <h3 className="mt-3 font-display text-xl font-black text-white">{definition.title}</h3>
        <p className="mt-2 text-sm leading-6 text-zinc-300">{definition.scenario}</p>
        <div className="mt-3 flex flex-wrap gap-2">{definition.evidenceCriteria.map(item => <span key={item} className="rounded-full border border-zinc-700 px-2.5 py-1 text-[9px] text-zinc-400">{item}</span>)}</div>
        {mode === 'BEGINNER' && <p className="mt-3 rounded-xl border border-cyan-400/20 bg-zinc-950/60 p-3 text-xs leading-5 text-cyan-100"><strong>Guía principiante:</strong> 1) interpretá el escenario; 2) resolvé con unidades; 3) elegí una acción que no afirme más que la evidencia.</p>}
      </div>
      <div className="p-5 sm:p-6">
        {!unlocked && <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.04] p-3 text-xs text-amber-100"><LockKeyhole size={15} className="mt-0.5 shrink-0" />Aprobá primero la comprobación conceptual. Podés leer la actividad, pero su envío queda habilitado después del check.</div>}
        <fieldset disabled={!unlocked || displayPassed} className="space-y-5 disabled:opacity-65">
          <AppliedChoiceGroup name={`observation-${lesson.id}`} number="1" title="Interpretación y datos" prompt={definition.observation.prompt} options={definition.observation.options} value={responses.observationOptionId} correctId={shownResult ? definition.observation.correctOptionId : null} onChange={value => set({ observationOptionId: value })} />
          <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4">
            <div className="text-[10px] font-mono uppercase text-cyan-300">2 · Cálculo / selección de evidencia · 35 pts</div>
            <p className="mt-2 text-sm font-bold leading-6 text-zinc-200">{definition.exercise.prompt}</p>
            {definition.exercise.kind === 'NUMERIC' ? <label className="mt-3 block max-w-md text-xs text-zinc-400">Valor en {definition.exercise.unit}<div className="mt-1.5 flex items-center gap-2"><input data-testid="applied-numeric" type="text" inputMode="decimal" autoComplete="off" value={responses.exerciseResponse === null || Array.isArray(responses.exerciseResponse) ? '' : String(responses.exerciseResponse)} onChange={event => set({ exerciseResponse: event.target.value })} placeholder="Ingresá un valor con unidades" className="w-full rounded-xl border border-zinc-700 bg-[#080b11] px-3 py-3 font-mono text-sm text-white outline-none focus:border-cyan-400" /><span className="shrink-0 font-mono text-xs text-cyan-300">{definition.exercise.unit}</span></div></label>
              : <div className="mt-3 grid gap-2">{definition.exercise.options.map(option => { const selected = Array.isArray(responses.exerciseResponse) && responses.exerciseResponse.includes(option.id); return <label key={option.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-xs leading-5 ${selected ? 'border-cyan-400/50 bg-cyan-400/[0.06] text-cyan-50' : 'border-zinc-800 text-zinc-300'}`}><input type="checkbox" value={option.id} checked={selected} onChange={() => { const current = Array.isArray(responses.exerciseResponse) ? responses.exerciseResponse : []; set({ exerciseResponse: selected ? current.filter(id => id !== option.id) : [...current, option.id] }); }} className="mt-0.5 accent-cyan-400" />{option.label}</label>; })}</div>}
            {grading && <p className={`mt-3 rounded-xl border p-3 text-xs leading-5 ${grading.criteria.application.correct ? 'border-emerald-400/25 text-emerald-200' : 'border-amber-400/25 text-amber-100'}`}>{grading.criteria.application.earned}/35 · {grading.criteria.application.feedback}</p>}
          </div>
          <AppliedChoiceGroup name={`transfer-${lesson.id}`} number="3" title="Decisión, límite y transferencia" prompt={definition.transfer.prompt} options={definition.transfer.options} value={responses.transferOptionId} correctId={shownResult ? definition.transfer.correctOptionId : null} onChange={value => set({ transferOptionId: value })} />
        </fieldset>

        {shownResult && grading && <div role="status" className={`mt-5 rounded-2xl border p-4 ${displayPassed ? 'border-emerald-400/30 bg-emerald-400/[0.04]' : 'border-amber-400/30 bg-amber-400/[0.04]'}`}>
          <div className={`text-sm font-black ${displayPassed ? 'text-emerald-300' : 'text-amber-300'}`}>{grading.scorePct}% · {displayPassed ? 'APLICACIÓN PASSED' : 'APLICACIÓN · REFUERZO REQUERIDO'}</div>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">{Object.entries(grading.criteria).map(([key, item]) => <div key={key} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs"><strong className="uppercase text-zinc-300">{key}</strong><span className={`ml-2 font-mono ${item.correct ? 'text-emerald-300' : 'text-amber-300'}`}>{item.earned}/{item.max}</span><p className="mt-1.5 leading-5 text-zinc-400">{item.feedback}</p></div>)}</div>
          {!displayPassed && <p className="mt-3 text-xs leading-5 text-amber-100"><strong>Recuperación: </strong>{definition.remediation}</p>}
          <p className="mt-3 break-all font-mono text-[9px] text-zinc-500">{shownResult.id} · replay estructurado · sin evaluación por longitud/keywords</p>
        </div>}
        {error && <div role="alert" className="mt-4 rounded-xl border border-rose-400/30 p-3 text-xs text-rose-200">{error}</div>}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="font-mono text-[9px] text-zinc-500">Borrador automático en perfil V2 · mismos umbrales en los 3 recorridos</span>
          {displayPassed ? <div className="flex flex-wrap gap-2"><button type="button" onClick={reset} className="rounded-xl border border-zinc-700 px-3 py-2.5 text-xs text-zinc-300">NUEVA APLICACIÓN</button><button type="button" onClick={onPassed} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black text-zinc-950">SIGUIENTE ACTIVIDAD <ArrowRight size={15} /></button></div>
            : shownResult ? <button type="button" onClick={() => { setResult(null); setShowPrior(false); }} className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 px-4 py-2.5 text-xs font-bold text-amber-300"><RotateCcw size={14} />CORREGIR Y REINTENTAR</button>
              : <button type="button" disabled={!unlocked || !complete} onClick={submit} className="rounded-xl bg-cyan-400 px-5 py-2.5 text-xs font-black text-zinc-950 disabled:cursor-not-allowed disabled:opacity-30">EVALUAR ACTIVIDAD APLICADA</button>}
        </div>
      </div>
    </section>

    <section aria-label="Puente Magazine, herramientas y laboratorio" className="rounded-3xl border border-amber-400/20 bg-gradient-to-br from-amber-400/[0.04] to-[#0c1018] p-5 sm:p-6" data-testid="tomo01-lesson-bridge">
      <div className="flex items-center gap-2 text-xs font-black uppercase text-amber-300"><Wrench size={15} />Puente de transferencia · {accredited ? 'listo para practicar' : 'recursos del mismo recorrido'}</div>
      <p className="mt-2 text-xs leading-5 text-zinc-400">La lección no termina en una pantalla aislada: contrastá el concepto en Magazine, usá una herramienta canónica y transferí el criterio al Lab {definition.moduleCode}.</p>
      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        <BridgeGroup title="MAGAZINE" refs={magazines} onOpenSource={onOpenSource} />
        <BridgeGroup title="HERRAMIENTAS CANÓNICAS" refs={tools} onOpenSource={onOpenSource} />
        <BridgeGroup title={`LABORATORIO ${definition.moduleCode}`} refs={labs} onOpenSource={onOpenSource} />
      </div>
    </section>
  </>;
};

function AppliedChoiceGroup({ name, number, title, prompt, options, value, correctId, onChange }: {
  name: string; number: string; title: string; prompt: string;
  options: Array<{ id: string; label: string; feedback: string }>;
  value: string; correctId: string | null; onChange: (value: string) => void;
}) {
  return <fieldset className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-4"><legend className="px-1 font-mono text-[10px] uppercase text-cyan-300">{number} · {title}</legend><p className="mb-3 mt-1 text-sm font-bold leading-6 text-zinc-200">{prompt}</p><div className="grid gap-2">{options.map(option => { const selected = value === option.id; const correct = correctId === option.id; return <label key={option.id} className={`block cursor-pointer rounded-xl border p-3.5 ${correct ? 'border-emerald-400/45 bg-emerald-400/[0.05]' : selected && correctId ? 'border-amber-400/45 bg-amber-400/[0.05]' : selected ? 'border-cyan-400/50 bg-cyan-400/[0.06]' : 'border-zinc-800 hover:border-zinc-700'}`}><span className="flex items-start gap-3 text-xs leading-5 text-zinc-200"><input type="radio" name={name} value={option.id} checked={selected} onChange={() => onChange(option.id)} className="mt-1 accent-cyan-400" />{option.label}{correct && <CheckCircle2 size={15} className="ml-auto shrink-0 text-emerald-300" />}</span>{correctId && (selected || correct) && <span className="ml-6 mt-2 block text-[11px] leading-5 text-zinc-400">{option.feedback}</span>}</label>; })}</div></fieldset>;
}

function BridgeGroup({ title, refs, onOpenSource }: { title: string; refs: CurriculumSourceRef[]; onOpenSource: (ref: CurriculumSourceRef) => void }) {
  return <div className="rounded-2xl border border-zinc-800 bg-zinc-950/50 p-3"><div className="font-mono text-[9px] text-zinc-500">{title}</div><div className="mt-2 space-y-1.5">{refs.map(ref => <button key={`${ref.kind}:${ref.id}`} type="button" data-bridge-kind={ref.kind} data-bridge-id={ref.id} onClick={() => onOpenSource(ref)} className="flex w-full items-center justify-between gap-2 rounded-lg px-2 py-2 text-left text-[11px] leading-4 text-zinc-300 hover:bg-zinc-900 hover:text-amber-300">{ref.label}<ExternalLink size={12} className="shrink-0" /></button>)}</div></div>;
}
