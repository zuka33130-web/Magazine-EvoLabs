import React, { useState } from 'react';
import { ArrowRight, Award, BookOpenCheck, Check, CheckCircle2, Circle, FlaskConical, LockKeyhole, Play, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';
import { HARDWARE_CAUSAL_CYCLE } from '../../education/curriculumBlueprint';
import { useEvoLearning } from '../../education/EvoLearningContext';
import type { CurriculumSourceRef } from '../../education/contracts';
import { EvoLessonView } from './EvoLessonView';
import { EvoRamPractice } from './EvoRamPractice';
import { EvoCausalTwinPractice } from './EvoCausalTwinPractice';
import { EvoCausalProject } from './EvoCausalProject';
import { STATUS_LABELS, bestEvidence, statusTone } from './learningUi';

export const EvoIntegratedCycleView: React.FC<{
  initialStepId?: string;
  onOpenSource: (ref: CurriculumSourceRef) => void;
  onOpenLab: (labId: string) => void;
  onOpenExam: (bankId: string) => void;
  onOpenCompetencies: () => void;
}> = ({ initialStepId, onOpenSource, onOpenLab, onOpenExam, onOpenCompetencies }) => {
  const { cycleState, curriculumEngine, getActivityEvidence } = useEvoLearning();
  const [selectedStepId, setSelectedStepId] = useState(initialStepId || cycleState.nextStep?.id || HARDWARE_CAUSAL_CYCLE.steps[0].id);
  const selectedIndex = Math.max(0, cycleState.steps.findIndex(step => step.id === selectedStepId));
  const step = cycleState.steps[selectedIndex];
  const goNext = () => { const next = cycleState.steps[selectedIndex + 1]; if (next) { setSelectedStepId(next.id); window.scrollTo({ top: 0, behavior: 'smooth' }); } else onOpenCompetencies(); };
  const navigatePractice = (practiceId: string) => {
    const target = cycleState.steps.find(item => item.nodeId === practiceId);
    if (target) setSelectedStepId(target.id);
  };
  const completed = cycleState.completedSteps;
  const allStepsComplete = completed === cycleState.steps.length;

  return <div className="space-y-6" data-testid="integrated-cycle-view">
    <section className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-gradient-to-br from-amber-400/[0.09] via-[#0c1018] to-cyan-400/[0.05] p-6 sm:p-8">
      <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end"><div className="max-w-3xl"><span className="inline-flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-widest text-amber-300"><FlaskConical size={14} />Ciclo vertical EVO Education V1</span><h1 className="mt-3 font-display text-3xl font-black leading-tight text-white sm:text-4xl">{HARDWARE_CAUSAL_CYCLE.title}</h1><p className="mt-3 text-sm leading-6 text-zinc-300">{HARDWARE_CAUSAL_CYCLE.description}</p><div className="mt-4 flex flex-wrap gap-2">{HARDWARE_CAUSAL_CYCLE.specializationIds.map(id => <span key={id} className="rounded-full border border-zinc-700 bg-zinc-950/50 px-2.5 py-1 text-[10px] text-zinc-400">{curriculumEngine.getSpecialization(id)?.shortTitle}</span>)}</div></div><div className="shrink-0 rounded-2xl border border-zinc-700/70 bg-zinc-950/60 p-5 lg:min-w-[230px]"><div className="font-mono text-3xl font-black text-white">{completed}<span className="text-lg text-zinc-600"> / {cycleState.steps.length}</span></div><div className="mt-1 font-mono-tech text-[10px] uppercase text-zinc-500">pasos con evidencia suficiente</div><div className="mt-3 flex gap-1">{cycleState.steps.map(item => <span key={item.id} className={`h-1.5 flex-1 rounded-full ${item.complete ? 'bg-emerald-400' : item.submitted ? 'bg-amber-400' : 'bg-zinc-800'}`} />)}</div>{cycleState.nextStep && <button type="button" onClick={() => setSelectedStepId(cycleState.nextStep!.id)} className="mt-4 inline-flex items-center gap-1 text-[11px] font-bold text-amber-300">IR AL PRÓXIMO PASO <ArrowRight size={13} /></button>}</div></div>
    </section>
    {allStepsComplete && <section className="rounded-3xl border border-emerald-400/30 bg-emerald-400/[0.05] p-5 sm:p-6"><div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"><div className="flex items-start gap-3"><Award className="mt-1 shrink-0 text-emerald-400" size={26} /><div><h2 className="font-display text-xl font-black text-white">Ciclo completado con alcance SIMULATED</h2><p className="mt-1 text-sm text-zinc-400">La evaluación acredita comprensión; las prácticas, el diagnóstico y el proyecto sostienen la demostración en modelo. Ningún paso certifica hardware físico.</p></div></div><button type="button" onClick={onOpenCompetencies} className="shrink-0 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-black text-zinc-950">VER COMPETENCIAS</button></div></section>}
    <div className="grid items-start gap-5 xl:grid-cols-[320px_1fr]">
      <aside className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-3 xl:sticky xl:top-24">
        <div className="px-3 py-3 font-mono-tech text-[10px] uppercase tracking-widest text-zinc-500">Método EVO · expediente continuo</div>
        <ol className="space-y-1">{cycleState.steps.map((item, index) => {
          const active = item.id === step.id;
          const priorIncomplete = cycleState.steps.slice(0, index).some(previous => !previous.complete);
          return <li key={item.id}><button type="button" onClick={() => setSelectedStepId(item.id)} className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${active ? 'border-amber-400/45 bg-amber-400/[0.07]' : 'border-transparent hover:bg-zinc-900'}`}><span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${item.complete ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-400' : active ? 'border-amber-400/50 text-amber-400' : 'border-zinc-700 text-zinc-600'}`}>{item.complete ? <Check size={14} /> : <span className="font-mono text-[9px]">{index + 1}</span>}</span><span className="min-w-0"><span className={`block font-mono-tech text-[9px] uppercase tracking-wider ${active ? 'text-amber-300' : 'text-zinc-500'}`}>{item.methodStage}</span><span className={`mt-1 block text-xs font-bold leading-5 ${active ? 'text-white' : 'text-zinc-300'}`}>{item.title}</span>{item.submitted && <span className="mt-1 block text-[9px] text-amber-400">Entregado · requiere revisión</span>}{priorIncomplete && !item.complete && <span className="mt-1 flex items-center gap-1 text-[9px] text-zinc-600"><LockKeyhole size={10} />prerrequisito pendiente</span>}</span></button></li>;
        })}</ol>
        <div className="m-2 mt-4 rounded-xl border border-zinc-800 bg-zinc-950 p-3 text-[10px] leading-5 text-zinc-500"><ShieldCheck size={14} className="mb-1 text-cyan-400" />Podés inspeccionar cualquier paso. Los motores rechazan evidencia si falta una captura o identidad previa válida.</div>
      </aside>
      <div className="min-w-0">
        {step.nodeKind === 'LESSON' && (() => { const lesson = curriculumEngine.getLesson(step.nodeId)!; return <EvoLessonView lesson={lesson} onOpenSource={onOpenSource} onContinue={goNext} />; })()}
        {step.nodeId === 'practice:ram-latency-ab' && <EvoRamPractice onContinue={goNext} onOpenLab={onOpenLab} />}
        {step.nodeId === 'practice:twin-capture-causal' && <EvoCausalTwinPractice operation="CAPTURE_CAUSAL" onContinue={goNext} onNavigatePractice={navigatePractice} />}
        {step.nodeId === 'practice:twin-diagnose-causal' && <EvoCausalTwinPractice operation="DIAGNOSE_CAUSAL" onContinue={goNext} onNavigatePractice={navigatePractice} />}
        {step.nodeId === 'practice:twin-verify-restoration' && <EvoCausalTwinPractice operation="VERIFY_RESTORATION" onContinue={goNext} onNavigatePractice={navigatePractice} />}
        {step.nodeId === 'project:hardware-causal-design' && <EvoCausalProject onContinue={goNext} onNavigatePractice={navigatePractice} />}
        {step.nodeKind === 'ASSESSMENT' && <AssessmentStep evidence={bestEvidence(getActivityEvidence(step.completionEvidenceActivityId))} onOpenExam={() => onOpenExam('vertical-hw-causal')} onContinue={goNext} />}
        <section className="mt-5 rounded-2xl border border-zinc-800 bg-[#0c1018] p-5"><div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase text-zinc-300"><Sparkles size={15} className="text-cyan-300" />Estado de las tres competencias del ciclo</div><div className="grid gap-2 md:grid-cols-3">{cycleState.mastery.map(item => <div key={item.competencyId} className="rounded-xl border border-zinc-800 bg-zinc-950 p-3"><div className="line-clamp-2 min-h-8 text-xs font-bold text-zinc-200">{curriculumEngine.getCompetency(item.competencyId)?.title}</div><span className={`mt-2 inline-block rounded-full border px-2 py-1 font-mono-tech text-[8px] ${statusTone(item.status)}`}>{STATUS_LABELS[item.status]}</span></div>)}</div></section>
      </div>
    </div>
  </div>;
};

function AssessmentStep({ evidence, onOpenExam, onContinue }: { evidence?: ReturnType<typeof bestEvidence>; onOpenExam: () => void; onContinue: () => void }) {
  const passed = evidence?.status === 'PASSED';
  return <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-6 sm:p-8" data-testid="cycle-assessment-step"><div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-300"><BookOpenCheck /></div><span className="mt-5 block font-mono-tech text-[10px] uppercase tracking-widest text-amber-400">DOMINAR · EVALUACIÓN INTEGRADORA</span><h2 className="mt-2 font-display text-2xl font-black text-white">Memoria, procedencia y causalidad térmica</h2><p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-400">Banco versionado con preguntas y secuencias reproducibles por seed. Umbral: 75/100. El intento conserva IDs de preguntas y respuestas para replay.</p><div className="mt-5 rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.04] p-4 text-xs leading-5 text-cyan-100/80"><strong>Alcance COMPREHENSION_ONLY:</strong> incluso 100/100 verifica comprensión teórica. El estado demostrado depende además de prácticas y proyecto; nunca se convierte en validación física.</div>{evidence && <div className={`mt-5 rounded-2xl border p-4 ${passed ? 'border-emerald-400/30 bg-emerald-400/[0.05]' : 'border-amber-400/30 bg-amber-400/[0.05]'}`}><div className={`flex items-center gap-2 text-sm font-bold ${passed ? 'text-emerald-300' : 'text-amber-300'}`}>{passed ? <CheckCircle2 size={18} /> : <RotateCcw size={18} />}{passed ? `MEJOR INTENTO APROBADO · ${evidence.scorePct}/100` : `MEJOR INTENTO · ${evidence.scorePct ?? 'UNKNOWN'}/100 · REINTENTO DISPONIBLE`}</div><div className="mt-1 font-mono text-[10px] text-zinc-500">{evidence.verificationMethod} · {evidence.observedAtUtc}</div></div>}<div className="mt-6 flex flex-wrap gap-3"><button type="button" onClick={onOpenExam} className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-black text-zinc-950"><Play size={15} />{evidence ? 'NUEVO INTENTO / ABRIR EXAMEN' : 'INICIAR EVALUACIÓN'}</button>{passed && <button type="button" onClick={onContinue} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-xs font-black text-zinc-950">VER MATRIZ DE DOMINIO <ArrowRight size={15} /></button>}</div></section>;
}
