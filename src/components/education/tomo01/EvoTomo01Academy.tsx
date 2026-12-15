import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Award, BookOpen, Check, CheckCircle2, ChevronRight, Circle, Clock3, Download, FileCheck2, FlaskConical, Fingerprint, GraduationCap, Layers3, LockKeyhole, Map, Play, RefreshCcw, Route, ShieldCheck, Sparkles, Trophy } from 'lucide-react';
import { useEvoLearning } from '../../../education/EvoLearningContext';
import type { CurriculumSourceRef, LearnerMode, LearningActivityStatus } from '../../../education/contracts';
import { getTomo01Lab } from '../../../education/tomo01/labDefinitions';
import type { Tomo01JourneyStepSpec, Tomo01ModuleCode } from '../../../education/tomo01/packTypes';
import { TOMO01_JOURNEY, TOMO_01_ASSESSMENT_ID, TOMO_01_MODULES, TOMO_01_PACK_VERSION, TOMO_01_PROJECT_ID } from '../../../education/tomo01/tomo01Pack';
import { isTomo01EvidenceCurrentEligible, isTomo01EvidenceValid } from '../../../education/tomo01/evidenceReplay';
import { EvoDialog } from '../../system/EvoPrimitives';
import { TechnicalPassportV2Editor } from './TechnicalPassportV2Editor';
import { Tomo01CapstoneRunner } from './Tomo01CapstoneRunner';
import { Tomo01LabRunner } from './Tomo01LabRunner';
import { Tomo01LessonRunner } from './Tomo01LessonRunner';
import { downloadJsonArtifact } from './artifactDownload';
import { useTutorEvo } from '../../tutor/TutorEvoContext';
import { buildTomo01TutorLocation } from '../../../education/tomo01/tutorGuidance';

const statusLabel: Record<LearningActivityStatus, string> = {
  NOT_STARTED: 'SIN INICIAR', IN_PROGRESS: 'EN CURSO', COMPLETED: 'ESTUDIADA', PASSED: 'PASSED',
  REINFORCEMENT_REQUIRED: 'REFUERZO', PENDING_VALIDATION: 'PENDIENTE', COMPETENCY_DEMONSTRATED: 'DOMINIO DEMOSTRADO',
};
const isCompleteStatus = (status: LearningActivityStatus) => ['COMPLETED', 'PASSED', 'COMPETENCY_DEMONSTRATED'].includes(status);
const modeCopy: Record<LearnerMode, { title: string; description: string }> = {
  BEGINNER: { title: 'Principiante guiado', description: 'Secuencia paso a paso, ejemplos desplegados y recuperación antes de avanzar.' },
  INTERMEDIATE: { title: 'Intermedio autónomo', description: 'Navegación libre entre módulos; mismos gates, umbrales y replay.' },
  PRACTICAL: { title: 'Práctico / técnico', description: 'Acceso directo a mesas de lab; checks, examen, capstone y competencias siguen siendo obligatorios.' },
};

export const EvoTomo01Academy: React.FC<{
  initialActivityId?: string | null;
  onOpenExam: (bankId: string) => void;
  onOpenSource: (ref: CurriculumSourceRef) => void;
  onOpenTomo: (tomoId: string, chapterId?: string) => void;
  onOpenTool: (toolId: string) => void;
  onOpenSurface: (surfaceId: string) => void;
  onOpenCycle: () => void;
}> = ({ initialActivityId, onOpenExam, onOpenSource, onOpenTomo, onOpenTool, onOpenSurface, onOpenCycle }) => {
  const {
    profile, curriculumEngine, evaluations, allEvidence, tomo01Progress: progress, passport, passportReadiness,
    setTomo01Mode, openTomo01Activity, getActivityEvidence,
  } = useEvoLearning();
  const { updateLocation, openTutorWithTab, saveCurrentLocationHistory } = useTutorEvo();
  const journey = profile.journey.tomo01;
  const requested = initialActivityId && TOMO01_JOURNEY.some(step => step.activityId === initialActivityId) ? initialActivityId : null;
  const [selectedId, setSelectedId] = useState(requested || progress.nextStep?.activityId || journey.currentActivityId);
  const [passportOpen, setPassportOpen] = useState(false);
  const [showCompetencies, setShowCompetencies] = useState(false);
  const selected = TOMO01_JOURNEY.find(step => step.activityId === selectedId) || TOMO01_JOURNEY[0];
  const selectedModule = TOMO_01_MODULES.find(module => module.code === selected.moduleCode)!;
  const selectedProgress = progress.activities[selected.activityId];
  const completedMilestones = TOMO01_JOURNEY.filter(step => isCompleteStatus(progress.activities[step.activityId]?.status)).length;
  const tutorLocation = useMemo(() => buildTomo01TutorLocation({
    step: selected, module: selectedModule, state: selectedProgress, progress, mode: journey.mode,
    lesson: selected.kind === 'LESSON' ? curriculumEngine.getLesson(selected.activityId) : null,
    lab: selected.kind === 'LAB' ? getTomo01Lab(selected.activityId) : null,
  }), [selected, selectedModule, selectedProgress, progress, journey.mode, curriculumEngine]);

  useEffect(() => {
    updateLocation(tutorLocation);
    saveCurrentLocationHistory(`academy:${selected.activityId}`, '01', tutorLocation.chapterTitle);
  }, [tutorLocation, selected.activityId, updateLocation, saveCurrentLocationHistory]);
  useEffect(() => { if (requested) setSelectedId(requested); }, [requested]);
  useEffect(() => {
    const state = progress.activities[selected.activityId];
    if (!state?.locked) openTomo01Activity(selected.activityId);
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'learning'); url.searchParams.set('tab', 'academy');
    url.searchParams.set('module', selected.moduleCode); url.searchParams.set('activity', selected.activityId);
    window.history.replaceState(window.history.state, '', url);
    // Canonicalize direct Academy entry once; subsequent steps use selectStep.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const selectStep = (step: Tomo01JourneyStepSpec, force = false) => {
    const state = progress.activities[step.activityId];
    if (!force && state?.locked) return;
    setSelectedId(step.activityId); openTomo01Activity(step.activityId);
    const url = new URL(window.location.href);
    url.searchParams.set('view', 'learning'); url.searchParams.set('tab', 'academy');
    url.searchParams.set('module', step.moduleCode); url.searchParams.set('activity', step.activityId);
    url.searchParams.delete('node'); url.searchParams.delete('competency');
    window.history.replaceState(window.history.state, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const nextAfter = (activityId: string) => {
    const index = TOMO01_JOURNEY.findIndex(step => step.activityId === activityId);
    const next = TOMO01_JOURNEY.slice(index + 1).find(step => step.kind !== 'TRANSITION' && !isCompleteStatus(progress.activities[step.activityId]?.status) && !progress.activities[step.activityId]?.locked)
      || TOMO01_JOURNEY[index + 1];
    if (next) selectStep(next, true);
  };
  const selectModule = (code: Tomo01ModuleCode) => {
    const steps = TOMO01_JOURNEY.filter(step => step.moduleCode === code && step.kind !== 'TRANSITION');
    const target = journey.mode === 'PRACTICAL' ? steps.find(step => step.kind === 'LAB') || steps[0]
      : steps.find(step => !isCompleteStatus(progress.activities[step.activityId]?.status) && !progress.activities[step.activityId]?.locked) || steps[0];
    selectStep(target);
  };
  const changeMode = (mode: LearnerMode) => {
    setTomo01Mode(mode);
    if (mode === 'PRACTICAL') {
      const lab = TOMO01_JOURNEY.find(step => step.moduleCode === selected.moduleCode && step.kind === 'LAB');
      if (lab) window.setTimeout(() => selectStep(lab, true), 0);
    }
  };
  const openToolAction = (action: string, id: string) => {
    if (action === 'RAM_CALCULATOR') onOpenTool('med-latency-calc');
    else if (action === 'LATENCY_CALCULATOR') onOpenCycle();
    else if (action === 'DIGITAL_TWIN') onOpenSurface('digital-twin');
    else if (action === 'PC_BUILDER') onOpenSurface('tool-builder');
    else if (action === 'CLASSIC_CHAPTER') onOpenTomo('01', id.replace('chapter-', ''));
  };

  const examEvidence = getActivityEvidence('tomo-01').filter(item => isTomo01EvidenceValid(item, curriculumEngine.curriculum, allEvidence)).sort((a, b) => (b.scorePct || 0) - (a.scorePct || 0))[0];
  const renderSelected = () => {
    if (selected.kind === 'LESSON') {
      const lesson = curriculumEngine.getLesson(selected.activityId)!;
      return <Tomo01LessonRunner key={lesson.id} lesson={lesson} onOpenSource={onOpenSource} onPassed={() => nextAfter(lesson.id)} />;
    }
    if (selected.kind === 'LAB') {
      const lab = getTomo01Lab(selected.activityId)!;
      return <Tomo01LabRunner key={lab.id} lab={lab} onPassed={() => nextAfter(lab.id)} onOpenPassport={() => setPassportOpen(true)} onTool={openToolAction} />;
    }
    if (selected.kind === 'PROJECT') return <Tomo01CapstoneRunner onOpenPassport={() => setPassportOpen(true)} onOpenTomo02={() => onOpenTomo('02')} />;
    if (selected.kind === 'EXAM') {
      const state = progress.activities[selected.activityId];
      return <section className="overflow-hidden rounded-3xl border border-zinc-800 bg-[#0c1018]" data-testid="tomo01-exam-gate"><div className="bg-gradient-to-r from-violet-400/[0.09] to-transparent p-6 sm:p-8"><div className="font-mono-tech text-[10px] uppercase tracking-widest text-violet-300">Evaluación integral · Banco v{TOMO_01_PACK_VERSION}</div><h2 className="mt-3 font-display text-3xl font-black text-white">18 decisiones técnicas · 2 por módulo A–I</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-300">Selección estratificada con seed, orden reproducible y replay de respuestas. Umbral 80%. Acredita <strong>COMPREHENSION_ONLY</strong>: no reemplaza labs, Pasaporte ni capstone.</p></div><div className="p-6 sm:p-8">
        <div className="grid gap-3 sm:grid-cols-3"><GateFact label="Lecciones: estudio + check + aplicación" value={`${progress.counts.lessonsPassed}/${progress.counts.lessonsTotal}`} ok={progress.counts.lessonsPassed === progress.counts.lessonsTotal} /><GateFact label="Laboratorios con replay" value={`${progress.counts.labsPassed}/${progress.counts.labsTotal}`} ok={progress.counts.labsPassed === progress.counts.labsTotal} /><GateFact label="Mejor examen v2" value={examEvidence?.status === 'PASSED' ? `${examEvidence.scorePct}% · PASSED` : examEvidence ? `${examEvidence.scorePct ?? '—'}% · REINTENTAR` : 'SIN INTENTO'} ok={examEvidence?.status === 'PASSED'} /></div>
        {state.locked && <div className="mt-5 flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-400/[0.05] p-4 text-xs leading-5 text-amber-100"><LockKeyhole size={16} className="mt-0.5 shrink-0" />{state.lockReason}</div>}
        {examEvidence?.status === 'PASSED' && <div className="mt-5 rounded-xl border border-emerald-400/30 bg-emerald-400/[0.05] p-4 text-xs text-emerald-100"><strong>COMPRENSIÓN VERIFICADA · </strong>{examEvidence.id} · seed {String(examEvidence.artifact?.attemptSeed)}</div>}
        <div className="mt-6 flex flex-wrap justify-between gap-3"><span className="font-mono text-[9px] text-zinc-600">45 ítems en banco · 18 por intento · replay SHA-256 · sin banco legacy acreditativo</span><div className="flex gap-2">{examEvidence?.status === 'PASSED' && <button type="button" onClick={() => nextAfter(selected.activityId)} className="rounded-xl border border-emerald-400/40 px-4 py-3 text-xs font-bold text-emerald-300">IR AL CAPSTONE</button>}<button type="button" disabled={state.locked} onClick={() => onOpenExam('tomo-01')} className="inline-flex items-center gap-2 rounded-xl bg-violet-400 px-5 py-3 text-xs font-black text-zinc-950 disabled:cursor-not-allowed disabled:opacity-30"><Play size={15} />{examEvidence ? 'NUEVO INTENTO · NUEVA SEED' : 'INICIAR EXAMEN INTEGRAL'}</button></div></div>
      </div></section>;
    }
    return <TransitionPanel onOpenTomo02={() => onOpenTomo('02')} />;
  };

  function TransitionPanel({ onOpenTomo02 }: { onOpenTomo02: () => void }) {
    const checks = [
      ['18 lecciones con estudio + check + aplicación', progress.counts.lessonsPassed === 18, `${progress.counts.lessonsPassed}/18`],
      ['9 laboratorios con replay', progress.counts.labsPassed === 9, `${progress.counts.labsPassed}/9`],
      ['Examen integral v2 ≥80%', progress.counts.examPassed, progress.counts.examPassed ? 'PASSED' : 'PENDIENTE'],
      ['Pasaporte V2 listo', progress.counts.passportReady, passportReadiness.scope],
      ['Capstone VERIFIED', progress.counts.capstoneVerified, progress.counts.capstoneVerified ? 'VERIFIED' : 'PENDIENTE'],
      ['12 competencias demostradas', progress.counts.competenciesDemonstrated === 12, `${progress.counts.competenciesDemonstrated}/12`],
    ] as const;
    return <section className={`rounded-3xl border p-6 sm:p-8 ${progress.tomo02Unlocked ? 'border-emerald-400/35 bg-gradient-to-br from-emerald-400/[0.08] to-[#0c1018]' : 'border-zinc-800 bg-[#0c1018]'}`} data-testid="tomo01-transition-panel"><div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-widest text-emerald-300"><Route size={16} />PROGRESAR · Frontera Tomo 01 → Tomo 02</div><h2 className="mt-3 font-display text-3xl font-black text-white">{progress.tomo02Unlocked ? `PASSED · ${progress.outcomeScope}` : 'Tomo 02 permanece bloqueado'}</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-300">{progress.tomo02Unlocked ? 'El handoff conserva Pasaporte, discrepancias, UNKNOWN y evidencias. El siguiente tomo parte del modelo Windows: procesos, memoria virtual, kernel, drivers, almacenamiento y red.' : 'No basta con recorrer pantallas ni con una nota aislada. La frontera se abre cuando todos los ejes requeridos tienen evidencia válida.'}</p><div className="mt-6 grid gap-2 sm:grid-cols-2">{checks.map(([label, ok, value]) => <div key={label} className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-xs ${ok ? 'border-emerald-400/25 bg-emerald-400/[0.04] text-emerald-100' : 'border-zinc-800 bg-zinc-950/50 text-zinc-400'}`}><span className="flex items-center gap-2">{ok ? <CheckCircle2 size={15} className="text-emerald-400" /> : <Circle size={15} />}{label}</span><strong className="font-mono text-[10px]">{value}</strong></div>)}</div><div className="mt-6 flex flex-wrap gap-3"><button type="button" disabled={!progress.tomo02Unlocked} onClick={onOpenTomo02} className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-5 py-3 text-xs font-black text-zinc-950 disabled:cursor-not-allowed disabled:opacity-30">{progress.tomo02Unlocked ? <ArrowRight size={15} /> : <LockKeyhole size={15} />}ENTRAR AL TOMO 02 · WINDOWS</button><button type="button" onClick={() => downloadJsonArtifact(`EVO-Tomo01-handoff-${new Date().toISOString().slice(0, 10)}.json`, { schemaVersion: 'EVO_TOMO01_HANDOFF_V2', physicalWindowsHardwareValidated: false, generatedAtUtc: new Date().toISOString(), curriculumVersion: TOMO_01_PACK_VERSION, status: progress.overallStatus, outcomeScope: progress.outcomeScope, tomo02Unlocked: progress.tomo02Unlocked, counts: progress.counts, passport, passportReadiness, evidence: allEvidence.filter(item => isTomo01EvidenceCurrentEligible(item, curriculumEngine.curriculum, allEvidence) && (item.activityId.includes('tomo-01') || item.activityId === 'tomo-01')), historicalEvidence: allEvidence.filter(item => isTomo01EvidenceValid(item, curriculumEngine.curriculum, allEvidence) && !isTomo01EvidenceCurrentEligible(item, curriculumEngine.curriculum, allEvidence) && (item.activityId.includes('tomo-01') || item.activityId === 'tomo-01')).map(item => ({ ...item, currentEligible: false })) })} className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 px-4 py-3 text-xs text-zinc-300"><Download size={15} />EXPORTAR HANDOFF LOCAL</button></div>{progress.outcomeScope === 'SIMULATION_VALIDATED' && <p className="mt-4 text-xs leading-5 text-amber-200/80"><ShieldCheck size={14} className="mr-1 inline" />SIMULATION_VALIDATED acredita dominio del método en escenarios reproducibles. No declara hardware físico reparado, estable ni medido.</p>}</section>;
  }

  return <div className="space-y-6" data-testid="tomo01-academy" data-tomo01-status={progress.overallStatus} data-tomo02-unlocked={progress.tomo02Unlocked}>
    <section className="relative overflow-hidden rounded-3xl border border-amber-400/20 bg-[#0b0e15]">
      <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'linear-gradient(rgba(251,191,36,.08) 1px,transparent 1px),linear-gradient(90deg,rgba(251,191,36,.08) 1px,transparent 1px)', backgroundSize: '32px 32px' }} />
      <div className="relative p-5 sm:p-8"><div className="flex flex-col justify-between gap-6 xl:flex-row xl:items-end"><div className="max-w-3xl"><div className="flex items-center gap-2 font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-amber-400"><GraduationCap size={17} />EVO Academy · Tomo 01 · Pack {TOMO_01_PACK_VERSION}</div><h1 className="mt-3 font-display text-3xl font-black leading-tight text-white sm:text-4xl">Arquitectura de computadoras y diagnóstico de hardware</h1><p className="mt-3 text-sm leading-6 text-zinc-400">De bits y unidades a Windows/CIM, metrología y una decisión auditable. Nueve módulos, dieciocho lecciones, nueve laboratorios y un único estado de progresión.</p><div className="mt-4 flex flex-wrap gap-2 font-mono text-[9px] text-zinc-500"><span className="rounded border border-zinc-800 bg-zinc-950/70 px-2 py-1">{completedMilestones}/{TOMO01_JOURNEY.length} hitos verificables</span><span className="rounded border border-zinc-800 bg-zinc-950/70 px-2 py-1">umbral invariante ≥80%</span><span className={`rounded border px-2 py-1 ${progress.tomo02Unlocked ? 'border-emerald-400/40 text-emerald-300' : 'border-amber-400/30 text-amber-300'}`}>{progress.outcomeScope || statusLabel[progress.overallStatus]}</span></div></div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row xl:flex-col">{progress.nextStep && <button type="button" onClick={() => selectStep(progress.nextStep!)} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-black text-zinc-950"><Play size={15} />{progress.recoveryStep ? 'RETOMAR REFUERZO' : completedMilestones ? 'CONTINUAR RECORRIDO' : 'COMENZAR TOMO 01'}<ArrowRight size={15} /></button>}<button type="button" onClick={() => setPassportOpen(true)} className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold ${passportReadiness.readyForSimulatedHandoff ? 'border-emerald-400/35 text-emerald-300' : 'border-zinc-700 text-zinc-300'}`}><Fingerprint size={15} />PASAPORTE V2 · {passportReadiness.readyForSimulatedHandoff ? 'LISTO' : `${passportReadiness.missing.length} PENDIENTES`}</button><button type="button" data-testid="tomo01-contextual-tutor" onClick={() => openTutorWithTab('explain')} className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-400/[0.05] px-4 py-3 text-xs font-bold text-cyan-200"><Sparkles size={15} />TUTOR · {selectedModule.code} · {selected.kind}</button></div></div>
      <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-label="Hitos verificables del Tomo 01" aria-valuemin={0} aria-valuemax={TOMO01_JOURNEY.length} aria-valuenow={completedMilestones}><div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400 transition-all" style={{ width: `${completedMilestones / TOMO01_JOURNEY.length * 100}%` }} /></div></div>
    </section>

    <section className="grid gap-3 lg:grid-cols-3" aria-label="Perfil de andamiaje">{(['BEGINNER', 'INTERMEDIATE', 'PRACTICAL'] as LearnerMode[]).map(mode => <button key={mode} type="button" onClick={() => changeMode(mode)} aria-pressed={journey.mode === mode} className={`rounded-2xl border p-4 text-left transition ${journey.mode === mode ? 'border-amber-400/50 bg-amber-400/[0.06]' : 'border-zinc-800 bg-[#0c1018] hover:border-zinc-700'}`}><div className="flex items-center justify-between text-xs font-black"><span className={journey.mode === mode ? 'text-amber-300' : 'text-zinc-200'}>{modeCopy[mode].title}</span>{journey.mode === mode && <Check size={15} className="text-amber-400" />}</div><p className="mt-1.5 text-[11px] leading-5 text-zinc-500">{modeCopy[mode].description}</p></button>)}</section>

    <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"><Metric icon={<BookOpen size={15} />} value={`${progress.counts.lessonsPassed}/18`} label="Lecciones acreditadas" /><Metric icon={<FlaskConical size={15} />} value={`${progress.counts.labsPassed}/9`} label="Labs con replay" /><Metric icon={<FileCheck2 size={15} />} value={progress.counts.examPassed ? 'PASSED' : '—'} label="Examen v2" /><Metric icon={<Trophy size={15} />} value={progress.counts.capstoneVerified ? 'VERIFIED' : '—'} label="Capstone" /><Metric icon={<Award size={15} />} value={`${progress.counts.competenciesDemonstrated}/12`} label="Competencias" /><Metric icon={<Fingerprint size={15} />} value={passportReadiness.physicalLiveEligible ? 'LIVE' : passportReadiness.readyForSimulatedHandoff ? 'READY' : 'SETUP'} label="Pasaporte" /></section>

    {progress.recoveryStep && <button type="button" onClick={() => selectStep(progress.recoveryStep!)} className="flex w-full items-center justify-between gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/[0.05] p-4 text-left"><span className="flex items-start gap-3"><RefreshCcw size={17} className="mt-0.5 shrink-0 text-amber-400" /><span><strong className="block text-xs text-amber-200">Ruta de refuerzo activa · no perdiste intentos anteriores</strong><span className="mt-1 block text-xs text-zinc-400">Repasá “{progress.recoveryStep.title}” y luego reintentá con una nueva seed.</span></span></span><ChevronRight size={17} className="shrink-0 text-amber-400" /></button>}

    <div className="grid items-start gap-6 xl:grid-cols-[310px_minmax(0,1fr)]">
      <aside className="space-y-4 xl:sticky xl:top-4">
        <section className="rounded-2xl border border-zinc-800 bg-[#0c1018] p-3"><div className="mb-2 flex items-center justify-between px-2 py-1"><span className="flex items-center gap-2 font-mono-tech text-[9px] font-bold uppercase tracking-widest text-zinc-400"><Map size={13} />Mapa A–I</span><button type="button" onClick={() => setShowCompetencies(value => !value)} className="text-[9px] font-bold text-cyan-300">{showCompetencies ? 'OCULTAR DOMINIO' : 'VER DOMINIO'}</button></div><div className="grid grid-cols-3 gap-1.5 xl:grid-cols-1">{TOMO_01_MODULES.map(module => { const mp = progress.modules.find(item => item.code === module.code)!; const active = module.code === selected.moduleCode; return <button key={module.code} type="button" onClick={() => selectModule(module.code)} data-academy-module={module.code} data-module-status={mp.status} className={`flex min-w-0 items-center gap-2 rounded-xl border p-2.5 text-left transition ${active ? 'border-amber-400/50 bg-amber-400/[0.07]' : 'border-transparent hover:bg-zinc-900'}`}><span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-display text-sm font-black ${isCompleteStatus(mp.status) ? 'bg-emerald-400/15 text-emerald-300' : active ? 'bg-amber-400 text-zinc-950' : 'bg-zinc-800 text-zinc-400'}`}>{isCompleteStatus(mp.status) ? <Check size={16} /> : module.code}</span><span className="hidden min-w-0 xl:block"><strong className="block truncate text-[11px] text-zinc-200">{module.title}</strong><span className="mt-0.5 block font-mono text-[8px] text-zinc-500">{mp.lessonsCompleted}/2 lecciones · lab {mp.labStatus ? statusLabel[mp.labStatus] : '—'}</span></span><span className="font-mono text-[8px] text-zinc-500 xl:hidden">{mp.lessonsCompleted}/2</span></button>; })}</div></section>
        <section className="rounded-2xl border border-zinc-800 bg-[#0c1018] p-3"><div className="px-2 py-1"><span className="font-mono-tech text-[9px] uppercase tracking-widest text-amber-300">Módulo {selectedModule.code}</span><h3 className="mt-1 text-xs font-black leading-5 text-white">{selectedModule.title}</h3></div><ol className="mt-2 space-y-1">{TOMO01_JOURNEY.filter(step => step.moduleCode === selected.moduleCode).map((step, index) => { const state = progress.activities[step.activityId]; const active = step.activityId === selected.activityId; const complete = isCompleteStatus(state.status); return <li key={step.id}><button type="button" disabled={state.locked} onClick={() => selectStep(step)} data-activity-id={step.activityId} data-activity-status={state.status} title={state.lockReason || step.title} className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left disabled:cursor-not-allowed ${active ? 'border-amber-400/40 bg-amber-400/[0.06]' : 'border-transparent hover:bg-zinc-900'} ${state.locked ? 'opacity-45' : ''}`}><span className="mt-0.5 shrink-0">{state.locked ? <LockKeyhole size={14} /> : complete ? <CheckCircle2 size={15} className="text-emerald-400" /> : step.kind === 'LAB' ? <FlaskConical size={15} className="text-cyan-400" /> : step.kind === 'PROJECT' ? <Trophy size={15} className="text-amber-400" /> : step.kind === 'EXAM' ? <FileCheck2 size={15} className="text-violet-400" /> : <BookOpen size={15} className="text-zinc-500" />}</span><span className="min-w-0"><span className="block font-mono text-[8px] uppercase text-zinc-500">{step.stage} · {step.kind}</span><span className="mt-0.5 block text-[11px] font-bold leading-4 text-zinc-200">{step.title}</span>{state.status !== 'NOT_STARTED' && <span className={`mt-1 block font-mono text-[8px] ${state.status === 'REINFORCEMENT_REQUIRED' ? 'text-amber-300' : state.status === 'PENDING_VALIDATION' ? 'text-violet-300' : 'text-emerald-300'}`}>{statusLabel[state.status]}{state.bestScorePct !== null ? ` · ${state.bestScorePct}%` : ''}</span>}</span></button>{active && state.lockReason && <p className="mt-1 px-3 text-[10px] leading-4 text-amber-300">{state.lockReason}</p>}</li>; })}</ol></section>
        <button type="button" data-testid="tomo01-open-transition" onClick={() => selectStep(TOMO01_JOURNEY[TOMO01_JOURNEY.length - 1], true)} className={`flex w-full items-center justify-between rounded-2xl border p-4 text-left ${progress.tomo02Unlocked ? 'border-emerald-400/35 bg-emerald-400/[0.05]' : 'border-zinc-800 bg-[#0c1018]'}`}><span><span className="font-mono text-[9px] text-zinc-500">SIGUIENTE FRONTERA</span><strong className={`mt-1 block text-xs ${progress.tomo02Unlocked ? 'text-emerald-300' : 'text-zinc-300'}`}>Tomo 02 · Windows</strong></span>{progress.tomo02Unlocked ? <ArrowRight size={16} className="text-emerald-400" /> : <LockKeyhole size={16} className="text-zinc-600" />}</button>
      </aside>

      <main className="min-w-0">
        <div className="mb-4 rounded-2xl border border-zinc-800 bg-[#0c1018] p-4 sm:p-5"><div className="flex flex-wrap items-center gap-2 font-mono text-[9px] text-zinc-500"><span className="text-amber-400">MÓDULO {selectedModule.code}</span><span>·</span><span>{selectedModule.subtitle}</span><span className="ml-auto inline-flex items-center gap-1"><Clock3 size={11} />{selectedModule.estimatedMinutes} min totales</span></div><p className="mt-2 text-xs leading-5 text-zinc-400">{selectedModule.summary}</p>{selectedProgress?.locked && <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-400/25 bg-amber-400/[0.04] p-3 text-xs text-amber-100"><LockKeyhole size={14} className="mt-0.5 shrink-0" />{selectedProgress.lockReason} {journey.mode === 'BEGINNER' && 'Podés cambiar a Intermedio para explorar; los gates de acreditación no cambian.'}</div>}</div>
        {selectedProgress?.locked && selected.kind !== 'TRANSITION' ? <div className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-10 text-center"><LockKeyhole className="mx-auto text-amber-400" size={34} /><h2 className="mt-4 text-xl font-black text-white">Actividad bloqueada por el recorrido actual</h2><p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-zinc-400">{selectedProgress.lockReason}</p>{progress.nextStep && <button type="button" onClick={() => selectStep(progress.nextStep!)} className="mt-5 rounded-xl bg-amber-400 px-5 py-3 text-xs font-black text-zinc-950">IR AL PASO HABILITADO</button>}</div> : renderSelected()}
      </main>
    </div>

    {showCompetencies && <section className="rounded-3xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-7"><div className="flex items-center gap-2"><Layers3 size={18} className="text-cyan-400" /><div><h2 className="text-lg font-black text-white">Matriz de dominio del Tomo 01</h2><p className="text-xs text-zinc-500">Cada competencia exige comprensión + práctica/diagnóstico según contrato + capstone VERIFIED.</p></div></div><div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{curriculumEngine.getModule('module:tomo-01')!.competencyIds.map(id => { const competency = curriculumEngine.getCompetency(id)!; const evaluation = evaluations[id]; const done = ['DEMONSTRATED_SIMULATED', 'VALIDATED_REAL'].includes(evaluation?.status); return <div key={id} className={`rounded-xl border p-4 ${done ? 'border-emerald-400/25 bg-emerald-400/[0.03]' : 'border-zinc-800 bg-zinc-950/50'}`} data-competency-id={id} data-competency-status={evaluation?.status}><div className="flex items-start justify-between gap-2"><h3 className="text-xs font-black text-zinc-200">{competency.title}</h3>{done ? <CheckCircle2 size={15} className="shrink-0 text-emerald-400" /> : <Circle size={15} className="shrink-0 text-zinc-600" />}</div><div className="mt-1 font-mono text-[8px] text-cyan-300">{evaluation?.status || 'NOT_STARTED'}</div>{!done && <ul className="mt-2 space-y-1">{evaluation?.gaps.filter(gap => gap.code !== 'CONTENT_PLANNED').map(gap => <li key={gap.code} className="text-[10px] leading-4 text-zinc-500">· {gap.label}</li>)}</ul>}</div>; })}</div></section>}

    <EvoDialog open={passportOpen} onClose={() => setPassportOpen(false)} title="Pasaporte Técnico V2" eyebrow="EVO ACADEMY · INVENTARIO + PROCEDENCIA + READINESS" size="full"><TechnicalPassportV2Editor /></EvoDialog>
  </div>;
};

function Metric({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) { return <div className="rounded-2xl border border-zinc-800 bg-[#0c1018] p-3.5"><div className="flex items-center gap-1.5 text-[9px] uppercase text-zinc-500">{icon}{label}</div><div className="mt-1.5 truncate font-display text-xl font-black text-white" title={value}>{value}</div></div>; }
function GateFact({ label, value, ok }: { label: string; value: string; ok: boolean }) { return <div className={`rounded-xl border p-4 ${ok ? 'border-emerald-400/30 bg-emerald-400/[0.04]' : 'border-zinc-800 bg-zinc-950/60'}`}><div className="text-[10px] uppercase text-zinc-500">{label}</div><div className={`mt-1 font-mono text-sm font-bold ${ok ? 'text-emerald-300' : 'text-zinc-200'}`}>{value}</div></div>; }
