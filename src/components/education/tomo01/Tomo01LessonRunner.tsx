import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, BookOpen, Check, CheckCircle2, Clock3, ExternalLink, FileCheck2, FlaskConical, Lightbulb, ListChecks, RotateCcw, ShieldAlert, Target, XCircle } from 'lucide-react';
import type { CurriculumLesson, CurriculumSourceRef, LearningEvidence } from '../../../education/contracts';
import { useEvoLearning } from '../../../education/EvoLearningContext';
import { tomo01CheckActivityId } from '../../../education/tomo01/tomo01Pack';
import { createSeededRandom } from '../../../evoLab/seededRandom';
import { Tomo01Diagram } from './Tomo01Diagram';
import { Tomo01LessonAppliedPanel } from './Tomo01LessonAppliedPanel';
import { replayTomo01LessonCheck } from '../../../education/tomo01/lessonCheckEngine';

export function InlineTechnical({ text }: { text: string }) {
  return <>{text.split(/(`[^`]+`)/g).map((part, index) => part.startsWith('`') && part.endsWith('`')
    ? <code key={index} className="rounded bg-zinc-800/80 px-1.5 py-0.5 font-mono text-[0.88em] text-cyan-200">{part.slice(1, -1)}</code>
    : <React.Fragment key={index}>{part}</React.Fragment>)}</>;
}

const calloutTone = {
  FACT: 'border-cyan-400/30 bg-cyan-400/[0.05] text-cyan-100', DERIVED: 'border-violet-400/30 bg-violet-400/[0.05] text-violet-100',
  APPROXIMATION: 'border-amber-400/30 bg-amber-400/[0.05] text-amber-100', SIMULATED: 'border-fuchsia-400/30 bg-fuchsia-400/[0.05] text-fuchsia-100',
  SAFETY: 'border-rose-400/35 bg-rose-400/[0.06] text-rose-100', RECOMMENDATION: 'border-emerald-400/30 bg-emerald-400/[0.05] text-emerald-100',
};

export const Tomo01LessonRunner: React.FC<{
  lesson: CurriculumLesson;
  onOpenSource: (ref: CurriculumSourceRef) => void;
  onPassed: () => void;
}> = ({ lesson, onOpenSource, onPassed }) => {
  const { profile, completeLesson, getActivityEvidence, submitTomo01LessonCheck, saveTomo01Draft } = useEvoLearning();
  const mode = profile.journey.tomo01.mode;
  const savedDraft = profile.journey.tomo01.drafts?.[lesson.id]?.payload;
  const [studyConfirmed, setStudyConfirmed] = useState(savedDraft?.studyConfirmed === true);
  const [selected, setSelected] = useState(typeof savedDraft?.checkSelected === 'string' ? savedDraft.checkSelected : '');
  const [showFullTheory, setShowFullTheory] = useState(mode !== 'PRACTICAL');
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LearningEvidence | null>(null);
  const content = lesson.content!;
  const check = lesson.knowledgeCheck!;
  const studyCompleted = getActivityEvidence(lesson.id).some(item => item.status === 'COMPLETED');
  const passedBefore = getActivityEvidence(tomo01CheckActivityId(lesson.id)).some(item => item.status === 'PASSED' && replayTomo01LessonCheck(item, lesson).valid);
  const options = useMemo(() => {
    const random = createSeededRandom(`${lesson.id}:options`);
    return [...check.options].map(option => ({ option, key: random() })).sort((a, b) => a.key - b.key).map(item => item.option);
  }, [lesson.id, check]);
  const draftHydrated = useRef(false);
  useEffect(() => {
    if (!draftHydrated.current) { draftHydrated.current = true; return; }
    const timer = window.setTimeout(() => { saveTomo01Draft(lesson.id, { studyConfirmed, checkSelected: selected }); }, 280);
    return () => window.clearTimeout(timer);
  }, [lesson.id, studyConfirmed, selected, saveTomo01Draft]);

  const submitCheck = () => {
    if (!selected) return;
    const evidence = submitTomo01LessonCheck(lesson.id, selected);
    if (evidence) setResult(evidence);
  };
  const passed = result?.status === 'PASSED' || passedBefore;

  return (
    <article className="space-y-6" data-testid="tomo01-lesson-runner" data-lesson-id={lesson.id} data-learner-mode={mode}>
      <header className="overflow-hidden rounded-3xl border border-zinc-800 bg-gradient-to-br from-amber-400/[0.09] via-[#0c1018] to-[#0c1018]">
        <div className="border-b border-zinc-800/80 px-5 py-3 flex flex-wrap items-center gap-3 font-mono-tech text-[9px] uppercase tracking-widest text-zinc-500">
          <span className="rounded-full border border-amber-400/30 px-2 py-1 text-amber-300">{lesson.methodStage}</span>
          <span className="inline-flex items-center gap-1"><Clock3 size={12} />{content.estimatedMinutes || 30} min</span>
          <span className="ml-auto">{lesson.id.split(':').pop()}</span>
        </div>
        <div className="p-5 sm:p-8">
          <h2 className="max-w-4xl font-display text-2xl font-black leading-tight text-white sm:text-3xl">{lesson.title}</h2>
          <p className="mt-4 flex max-w-4xl items-start gap-2 text-sm leading-6 text-zinc-300"><Target size={18} className="mt-1 shrink-0 text-amber-400" />{lesson.objective}</p>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/55 p-3 text-[11px] leading-5"><span className="text-zinc-300"><strong className="text-amber-300">Recorrido {mode === 'BEGINNER' ? 'PRINCIPIANTE' : mode === 'INTERMEDIATE' ? 'INTERMEDIO' : 'PRÁCTICO'}:</strong> {mode === 'BEGINNER' ? 'desarrollo completo, ejemplo guiado y secuencia protegida.' : mode === 'INTERMEDIATE' ? 'fundamentos visibles y navegación autónoma entre módulos.' : 'vista compacta orientada a aplicación; toda la teoría sigue disponible.'}</span><button type="button" onClick={() => setShowFullTheory(value => !value)} className="shrink-0 rounded-lg border border-cyan-400/30 px-3 py-1.5 font-bold text-cyan-300">{showFullTheory ? 'VISTA COMPACTA' : 'VER DESARROLLO COMPLETO'}</button></div>
          {content.objectives && <div className="mt-5 grid gap-2 md:grid-cols-3">{content.objectives.map((objective, index) => <div key={objective} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs leading-5 text-zinc-300"><span className="mr-2 font-mono text-amber-400">0{index + 1}</span>{objective}</div>)}</div>}
        </div>
      </header>

      <nav aria-label="Contenido de la lección" className="sticky top-2 z-10 flex gap-1 overflow-x-auto rounded-xl border border-zinc-800 bg-[#090c13]/95 p-1.5 backdrop-blur-xl">
        {[['modelo', 'Modelo'], ['ejemplo', 'Ejemplo'], ['caso', 'Caso'], ['errores', 'Errores'], ['check', 'Check'], ['aplicacion', 'Aplicación']].map(([id, label]) => <a key={id} href={`#${lesson.id}-${id}`} onClick={() => { if (id !== 'check' && id !== 'aplicacion') setShowFullTheory(true); }} className="shrink-0 rounded-lg px-3 py-2 font-mono-tech text-[9px] font-bold uppercase tracking-wider text-zinc-400 hover:bg-zinc-800 hover:text-white">{label}</a>)}
        {passed && <span className="ml-auto inline-flex shrink-0 items-center gap-1 px-3 text-[10px] font-bold text-emerald-300"><CheckCircle2 size={14} />CHECK ✓</span>}
      </nav>

      <div className={showFullTheory ? 'space-y-6' : 'hidden'} data-testid="tomo01-lesson-theory" data-expanded={showFullTheory}>
      <section id={`${lesson.id}-modelo`} className="scroll-mt-24 space-y-5 rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-8">
        <div className="flex items-center gap-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-amber-300"><BookOpen size={15} />Fundamento técnico</div>
        <p className="font-sans-editorial text-lg leading-8 text-zinc-100"><InlineTechnical text={content.explanation} /></p>
        {content.sections?.map(section => <section key={section.id} className="border-t border-zinc-800/80 pt-5">
          <h3 className="font-display text-lg font-black text-white">{section.title}</h3>
          <div className="mt-3 space-y-3">{section.paragraphs.map((paragraph, index) => <p key={index} className="text-[15px] leading-7 text-zinc-300"><InlineTechnical text={paragraph} /></p>)}</div>
          {section.bullets && <ul className="mt-3 space-y-2">{section.bullets.map(item => <li key={item} className="flex gap-2 text-sm leading-6 text-zinc-300"><Check size={15} className="mt-1 shrink-0 text-emerald-400" /><InlineTechnical text={item} /></li>)}</ul>}
          {section.callout && <aside className={`mt-4 rounded-xl border p-4 ${calloutTone[section.callout.tone]}`}><div className="flex items-center gap-2 font-mono-tech text-[9px] font-bold uppercase tracking-widest">{section.callout.tone === 'SAFETY' ? <ShieldAlert size={14} /> : <Lightbulb size={14} />}{section.callout.tone} · {section.callout.title}</div><p className="mt-2 text-sm leading-6 opacity-90"><InlineTechnical text={section.callout.text} /></p></aside>}
        </section>)}
        {content.diagram && <Tomo01Diagram diagram={content.diagram} />}
        {content.terminology && <div><h3 className="mb-3 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-zinc-400">Vocabulario de precisión</h3><div className="grid gap-2 sm:grid-cols-2">{content.terminology.map(item => <div key={item.term} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4"><dt className="text-xs font-black text-cyan-200">{item.term}</dt><dd className="mt-1.5 text-xs leading-5 text-zinc-400">{item.definition}{item.notToConfuseWith && <span className="mt-2 block text-amber-200/80">No confundir: {item.notToConfuseWith}</span>}</dd></div>)}</div></div>}
      </section>

      {content.workedExample && <section id={`${lesson.id}-ejemplo`} className="scroll-mt-24 rounded-3xl border border-cyan-400/20 bg-cyan-400/[0.025] p-5 sm:p-7">
        <div className="flex items-center gap-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-cyan-300"><FlaskConical size={15} />Ejemplo resuelto</div><h3 className="mt-2 font-display text-xl font-black text-white">{content.workedExample.title}</h3><p className="mt-2 text-sm leading-6 text-zinc-300">{content.workedExample.scenario}</p>
        <ol className="mt-4 space-y-2">{content.workedExample.steps.map((step, index) => <li key={step} className="flex gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-sm leading-6 text-zinc-300"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-cyan-400/10 font-mono text-[10px] text-cyan-300">{index + 1}</span><InlineTechnical text={step} /></li>)}</ol>
        <div className="mt-4 grid gap-3 md:grid-cols-2"><div className="rounded-xl border border-emerald-400/20 bg-emerald-400/[0.04] p-4 text-sm leading-6 text-emerald-100"><strong className="block text-xs uppercase text-emerald-300">Resultado</strong>{content.workedExample.result}</div><div className="rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-4 text-sm leading-6 text-amber-100"><strong className="block text-xs uppercase text-amber-300">Límite</strong>{content.workedExample.limit}</div></div>
      </section>}

      {content.caseStudy && <section id={`${lesson.id}-caso`} className="scroll-mt-24 rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-7">
        <div className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-amber-300">Expediente aplicado</div><h3 className="mt-2 font-display text-xl font-black text-white">{content.caseStudy.title}</h3><p className="mt-2 rounded-xl border-l-2 border-amber-400 bg-amber-400/[0.04] p-4 text-sm italic text-amber-50">{content.caseStudy.symptom}</p>
        <div className="mt-5 grid gap-5 md:grid-cols-2"><div><h4 className="text-xs font-bold uppercase text-zinc-400">Observaciones</h4><ul className="mt-2 space-y-2">{content.caseStudy.observations.map(item => <li key={item} className="flex gap-2 text-sm leading-6 text-zinc-300"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400" />{item}</li>)}</ul></div><div><h4 className="text-xs font-bold uppercase text-zinc-400">Razonamiento</h4><ol className="mt-2 space-y-2">{content.caseStudy.reasoning.map((item, index) => <li key={item} className="flex gap-2 text-sm leading-6 text-zinc-300"><span className="font-mono text-xs text-amber-400">{index + 1}.</span>{item}</li>)}</ol></div></div>
        <p className="mt-5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.04] p-4 text-sm leading-6 text-emerald-100"><strong>Resolución acotada: </strong>{content.caseStudy.resolution}</p><p className="mt-2 text-xs leading-5 text-zinc-500"><strong>No extrapolar: </strong>{content.caseStudy.limit}</p>
      </section>}

      {content.commonErrors && <section id={`${lesson.id}-errores`} className="scroll-mt-24 rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-7"><div className="flex items-center gap-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-rose-300"><AlertTriangle size={15} />Errores que invalidan un diagnóstico</div><div className="mt-4 space-y-3">{content.commonErrors.map((item, index) => <div key={item.error} className="grid gap-3 rounded-xl border border-zinc-800 bg-zinc-950/50 p-4 lg:grid-cols-3"><div className="text-sm text-rose-200"><span className="font-mono text-[10px] text-rose-400">ERROR 0{index + 1}</span><p className="mt-1">{item.error}</p></div><div className="text-sm leading-6 text-zinc-300"><strong className="text-xs text-emerald-300">Corrección · </strong>{item.correction}</div><div className="text-sm leading-6 text-zinc-400"><strong className="text-xs text-cyan-300">Verificación · </strong>{item.verification}</div></div>)}</div></section>}

      {content.comparisons?.map(table => <section key={table.title} className="overflow-hidden rounded-2xl border border-zinc-800 bg-[#0c1018]"><h3 className="border-b border-zinc-800 p-4 text-sm font-black text-white">{table.title}</h3><div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-xs"><thead className="bg-zinc-950/70 font-mono-tech text-[9px] uppercase tracking-wider text-zinc-500"><tr>{table.columns.map(column => <th key={column} className="px-4 py-3">{column}</th>)}</tr></thead><tbody className="divide-y divide-zinc-800/80">{table.rows.map(row => <tr key={row.label}><th className="px-4 py-3 font-bold text-zinc-200">{row.label}</th>{row.values.map((value, index) => <td key={index} className="px-4 py-3 leading-5 text-zinc-400"><InlineTechnical text={value} /></td>)}</tr>)}</tbody></table></div></section>)}

      </div>

      {!showFullTheory && <section className="rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.025] p-5"><div className="text-xs font-black uppercase text-cyan-300">Resumen técnico · recorrido práctico</div><ul className="mt-3 grid gap-2 md:grid-cols-3">{(content.synthesis || content.keyTakeaways).map(item => <li key={item} className="text-xs leading-5 text-zinc-300">✓ {item}</li>)}</ul><button type="button" onClick={() => setShowFullTheory(true)} className="mt-4 rounded-xl border border-cyan-400/35 px-4 py-2 text-xs font-bold text-cyan-300">ABRIR FUNDAMENTOS, EJEMPLO, CASO Y ERRORES</button></section>}

      <section className="rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5"><h3 className="flex items-center gap-2 text-xs font-bold uppercase text-zinc-300"><ListChecks size={15} className="text-emerald-400" />Síntesis operativa</h3><div className="mt-3 grid gap-2 md:grid-cols-3">{(content.synthesis || content.keyTakeaways).map(item => <div key={item} className="flex gap-2 text-xs leading-5 text-zinc-300"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-400" />{item}</div>)}</div>
        {content.references && <details className="mt-5 border-t border-zinc-800 pt-4"><summary className="cursor-pointer text-xs font-bold text-cyan-300">Fuentes primarias y notas de alcance ({content.references.length})</summary><div className="mt-3 space-y-2">{content.references.map(ref => <a key={ref.id} href={ref.url} target="_blank" rel="noreferrer" className="block rounded-xl border border-zinc-800 p-3 hover:border-cyan-400/40"><div className="flex items-start justify-between gap-3 text-xs"><span className="font-bold text-zinc-200">{ref.organization} · {ref.title}</span><ExternalLink size={13} className="shrink-0 text-cyan-400" /></div><div className="mt-1 font-mono text-[9px] text-zinc-500">{ref.version} · acceso {ref.accessedAtUtc.slice(0, 10)} · {ref.epistemicClass}</div><p className="mt-1 text-[11px] leading-5 text-zinc-500">{ref.scopeNote}</p></a>)}</div></details>}
        {content.legacySourceNote && <p className="mt-4 text-[11px] leading-5 text-zinc-500"><strong className="text-zinc-400">Trazabilidad editorial: </strong>{content.legacySourceNote}</p>}
        <div className="mt-4 flex flex-wrap gap-2">{lesson.sourceRefs.map(ref => <button key={`${ref.kind}:${ref.id}`} type="button" data-source-kind={ref.kind} data-source-id={ref.id} onClick={() => onOpenSource(ref)} className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 font-mono-tech text-[9px] text-zinc-300 hover:border-amber-400/50 hover:text-amber-300"><ExternalLink size={12} />{ref.label}</button>)}</div>
      </section>

      <section id={`${lesson.id}-check`} className="scroll-mt-24 overflow-hidden rounded-3xl border border-amber-400/25 bg-[#0c1018]" data-testid="tomo01-lesson-check">
        <div className="border-b border-zinc-800 bg-amber-400/[0.04] p-5 sm:p-6"><div className="flex items-center gap-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-amber-300"><FileCheck2 size={15} />Comprobación de comprensión · 1 ítem crítico</div><h3 className="mt-3 text-lg font-black leading-7 text-white">{check.prompt}</h3></div>
        <div className="p-5 sm:p-6">
          {!studyCompleted && !result && <div className="mb-5 rounded-xl border border-zinc-800 bg-zinc-950 p-4"><p className="text-xs leading-5 text-zinc-400">Primero registrá el estudio. Esta acción guarda <code>LESSON_COMPLETION</code>, no acredita dominio; el check de abajo sí emite evidencia verificable.</p><div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><label className="flex items-start gap-2 text-xs text-zinc-300"><input type="checkbox" checked={studyConfirmed} onChange={event => setStudyConfirmed(event.target.checked)} className="mt-0.5 accent-amber-400" />Leí el modelo, el caso y sus límites.</label><button type="button" disabled={!studyConfirmed} onClick={() => completeLesson(lesson.id)} className="rounded-lg border border-amber-400/40 px-3 py-2 text-xs font-bold text-amber-300 disabled:opacity-30">REGISTRAR ESTUDIO</button></div></div>}
          <fieldset disabled={!studyCompleted || passed} className="space-y-2 disabled:opacity-60"><legend className="sr-only">Opciones de respuesta</legend>{options.map(option => {
            const isSelected = selected === option.id;
            const showCorrect = result && option.id === check.correctOptionId;
            const showWrong = result && isSelected && result.status === 'FAILED';
            return <label key={option.id} className={`block cursor-pointer rounded-xl border p-4 transition ${showCorrect ? 'border-emerald-400/50 bg-emerald-400/[0.07]' : showWrong ? 'border-rose-400/50 bg-rose-400/[0.06]' : isSelected ? 'border-amber-400/60 bg-amber-400/[0.06]' : 'border-zinc-800 bg-zinc-950/60 hover:border-zinc-700'}`}><div className="flex items-start gap-3"><input type="radio" name={`check-${lesson.id}-${attempt}`} value={option.id} checked={isSelected} onChange={() => setSelected(option.id)} className="mt-1 accent-amber-400" /><span className="text-sm leading-6 text-zinc-200">{option.label}</span>{showCorrect && <CheckCircle2 size={17} className="ml-auto shrink-0 text-emerald-400" />}{showWrong && <XCircle size={17} className="ml-auto shrink-0 text-rose-400" />}</div>{result && (isSelected || showCorrect) && <p className="ml-6 mt-2 text-xs leading-5 text-zinc-400">{option.explanation}</p>}</label>;
          })}</fieldset>
          {result && <div className={`mt-4 rounded-xl border p-4 ${passed ? 'border-emerald-400/30 bg-emerald-400/[0.05]' : 'border-amber-400/30 bg-amber-400/[0.05]'}`} role="status"><div className={`text-xs font-black ${passed ? 'text-emerald-300' : 'text-amber-300'}`}>{passed ? 'PASSED · COMPRENSIÓN VERIFICADA POR REPLAY' : 'REFUERZO NECESARIO · TODAVÍA NO ACREDITA'}</div><p className="mt-2 text-sm leading-6 text-zinc-300">{check.rationale}</p>{!passed && <p className="mt-2 text-xs leading-5 text-amber-100"><strong>Ruta de recuperación: </strong>{check.remediation}</p>}<p className="mt-2 break-all font-mono text-[9px] text-zinc-500">{result.id} · {result.artifact.attemptSeed}</p></div>}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[9px] text-zinc-600">LESSON_CHECK · DERIVED · NOT_APPLICABLE · SHA-256 replay</span>
            {passed ? <a href={`#${lesson.id}-aplicacion`} className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-xs font-black text-zinc-950">CONTINUAR A APLICACIÓN <ArrowRight size={15} /></a>
              : result ? <button type="button" onClick={() => { setResult(null); setSelected(''); setAttempt(value => value + 1); }} className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 px-4 py-2.5 text-xs font-bold text-amber-300"><RotateCcw size={14} />REINTENTAR CHECK</button>
                : <button type="button" disabled={!studyCompleted || !selected} onClick={submitCheck} className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-black text-zinc-950 disabled:cursor-not-allowed disabled:opacity-30">VERIFICAR RESPUESTA</button>}
          </div>
        </div>
      </section>

      <Tomo01LessonAppliedPanel lesson={lesson} unlocked={passed} onOpenSource={onOpenSource} onPassed={onPassed} />
    </article>
  );
};
