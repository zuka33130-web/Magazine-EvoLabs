import React, { useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, ExternalLink, FileWarning, Lightbulb, ShieldCheck, Target } from 'lucide-react';
import type { CurriculumLesson, CurriculumSourceRef } from '../../education/contracts';
import { useEvoLearning } from '../../education/EvoLearningContext';

export const EvoLessonView: React.FC<{
  lesson: CurriculumLesson;
  onOpenSource: (ref: CurriculumSourceRef) => void;
  onContinue: () => void;
}> = ({ lesson, onOpenSource, onContinue }) => {
  const { completeLesson, getActivityEvidence } = useEvoLearning();
  const [confirmed, setConfirmed] = useState(false);
  const completed = getActivityEvidence(lesson.id).some(item => item.status === 'COMPLETED');
  const content = lesson.content;
  if (lesson.availability === 'PLANNED' || !content) {
    return <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-8"><FileWarning className="text-amber-400" /><h2 className="mt-4 text-xl font-bold text-white">Contenido planificado</h2><p className="mt-2 text-sm text-zinc-400">La estructura y los prerrequisitos ya están en el grafo, pero esta lección aún no tiene contenido validado ni emite evidencia.</p></div>;
  }
  return (
    <article className="overflow-hidden rounded-3xl border border-zinc-800 bg-[#0c1018] shadow-2xl" data-testid="lesson-view" data-lesson-id={lesson.id}>
      <header className="border-b border-zinc-800 bg-gradient-to-r from-amber-400/[0.08] to-transparent p-6 sm:p-8">
        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[10px] uppercase tracking-widest">
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-amber-300">{lesson.methodStage}</span>
          <span className="text-zinc-500">{lesson.delivery === 'EMBEDDED' ? 'Lección integrada' : 'Puente al lector canónico'}</span>
          {completed && <span className="ml-auto inline-flex items-center gap-1 text-emerald-400"><CheckCircle2 size={14} /> Estudio registrado</span>}
        </div>
        <h2 className="mt-4 max-w-3xl font-display text-2xl font-black leading-tight text-white sm:text-3xl">{lesson.title}</h2>
        <p className="mt-3 flex items-start gap-2 text-sm text-zinc-400"><Target size={17} className="mt-0.5 shrink-0 text-amber-400" />{lesson.objective}</p>
      </header>
      <div className="space-y-6 p-6 sm:p-8">
        <section>
          <div className="mb-2 flex items-center gap-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-zinc-500"><BookOpen size={14} /> Modelo conceptual</div>
          <p className="font-sans-editorial text-base leading-8 text-zinc-200">{content.explanation}</p>
        </section>
        {content.technicalDetail && (
          <section className="rounded-2xl border border-cyan-400/15 bg-cyan-400/[0.04] p-5">
            <div className="mb-2 font-mono-tech text-[10px] font-bold uppercase tracking-widest text-cyan-300">Detalle técnico y alcance</div>
            <p className="text-sm leading-7 text-zinc-300">{content.technicalDetail}</p>
          </section>
        )}
        {content.keyTakeaways.length > 0 && (
          <div className="grid gap-2 sm:grid-cols-2">
            {content.keyTakeaways.map(item => <div key={item} className="flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-xs text-zinc-300"><CheckCircle2 size={14} className="mt-0.5 shrink-0 text-emerald-400" />{item}</div>)}
          </div>
        )}
        {content.application && <section className="rounded-2xl border border-zinc-800 bg-zinc-950/70 p-5"><div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase text-amber-300"><Lightbulb size={15} /> Comprobación / aplicación</div><p className="text-sm leading-7 text-zinc-300">{content.application}</p></section>}
        {content.decisionRule && <blockquote className="border-l-2 border-amber-400 pl-4 text-sm italic leading-7 text-amber-100/80">“{content.decisionRule}”</blockquote>}
        <div className="flex flex-wrap gap-2" aria-label="Fuentes editoriales, herramientas y superficies relacionadas">
          {lesson.sourceRefs.map(ref => {
            const actionLabel = ref.kind === 'CHAPTER' ? `LEER CAPÍTULO COMPLETO · ${ref.label}`
              : ref.kind === 'TOOL' ? `ABRIR HERRAMIENTA · ${ref.label}`
                : ref.kind === 'SURFACE' ? `ABRIR SUPERFICIE · ${ref.label}` : ref.label;
            return <button key={`${ref.kind}:${ref.id}`} data-source-kind={ref.kind} data-source-id={ref.id} type="button" onClick={() => onOpenSource(ref)} className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono-tech text-[10px] ${ref.kind === 'CHAPTER' ? 'border-amber-400/40 bg-amber-400/[0.06] text-amber-200 hover:border-amber-300' : 'border-zinc-700 text-zinc-300 hover:border-amber-400/50 hover:text-amber-300'}`}><ExternalLink size={13} />{actionLabel}</button>;
          })}
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
          <div className="flex items-start gap-2 text-xs leading-5 text-zinc-400"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-zinc-500" /><span>Registrar estudio guarda <strong className="text-zinc-200">LESSON_COMPLETION · USER_ENTERED</strong>. No equivale a aprobar una evaluación ni a dominar la competencia.</span></div>
          {!completed ? (
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex cursor-pointer items-start gap-2 text-xs text-zinc-300"><input type="checkbox" checked={confirmed} onChange={event => setConfirmed(event.target.checked)} className="mt-0.5 accent-amber-400" />Estudié el contenido y puedo explicar su límite principal.</label>
              <button type="button" disabled={!confirmed} onClick={() => { if (completeLesson(lesson.id)) onContinue(); }} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-zinc-950 disabled:cursor-not-allowed disabled:opacity-30">REGISTRAR ESTUDIO <ArrowRight size={15} /></button>
            </div>
          ) : <button type="button" onClick={onContinue} className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-2.5 text-xs font-bold text-emerald-300">CONTINUAR EL CICLO <ArrowRight size={15} /></button>}
        </div>
      </div>
    </article>
  );
};
