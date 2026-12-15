import React from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, CheckCircle2, ClipboardCheck, FlaskConical, LockKeyhole } from 'lucide-react';
import { useEvoLearning } from '../../education/EvoLearningContext';
import type { CurriculumLesson, CurriculumPractice } from '../../education/contracts';
import { bestEvidence, evidenceStatusLabel } from './learningUi';

export const EvoModuleExplorer: React.FC<{
  moduleId: string;
  onBack: () => void;
  onOpenLesson: (lesson: CurriculumLesson) => void;
  onOpenPractice: (practice: CurriculumPractice) => void;
  onOpenExam: (bankId: string) => void;
  onOpenProject: (projectId: string) => void;
}> = ({ moduleId, onBack, onOpenLesson, onOpenPractice, onOpenExam, onOpenProject }) => {
  const { curriculumEngine, getActivityEvidence } = useEvoLearning();
  const module = curriculumEngine.getModule(moduleId);
  if (!module) return null;
  const units = curriculumEngine.getModuleUnits(module.id);
  const prerequisites = module.prerequisiteModuleIds.map(id => curriculumEngine.getModule(id)).filter(Boolean);
  return <div className="space-y-5" data-testid="module-explorer">
    <button type="button" onClick={onBack} className="inline-flex items-center gap-2 text-xs text-zinc-400 hover:text-amber-300"><ArrowLeft size={15} />VOLVER AL MAPA</button>
    <header className="rounded-3xl border border-zinc-800 bg-gradient-to-r from-amber-400/[0.07] to-[#0c1018] p-6 sm:p-8"><div className="flex flex-wrap items-center gap-2 font-mono-tech text-[10px] uppercase tracking-widest"><span className="text-amber-300">{module.tomeId ? `TOMO ${module.tomeId}` : 'EXTENSIÓN CURRICULAR'}</span><span className={module.availability === 'PLANNED' ? 'text-amber-400' : 'text-emerald-400'}>{module.availability === 'PLANNED' ? 'PLANIFICADO' : 'DISPONIBLE'}</span></div><h2 className="mt-3 font-display text-3xl font-black text-white">{module.title}</h2><p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-400">{module.summary}</p>{prerequisites.length > 0 && <div className="mt-4 text-xs text-zinc-500">Prerrequisitos: {prerequisites.map(item => item!.title).join(' · ')}</div>}</header>
    {module.availability === 'PLANNED' && <div className="flex items-start gap-3 rounded-2xl border border-amber-400/30 bg-amber-400/[0.05] p-5 text-sm text-amber-100"><LockKeyhole className="shrink-0 text-amber-400" /><div><strong>Nivel estructural publicado; contenido aún planificado.</strong><p className="mt-1 text-xs leading-5 text-amber-100/70">Las unidades y prerrequisitos permiten planificar la ruta. No hay lecciones completas, adaptadores ni evidencias de dominio disponibles hasta su validación editorial y técnica.</p></div></div>}
    <div className="space-y-4">{units.map((unit, unitIndex) => {
      const lessons = curriculumEngine.getUnitLessons(unit.id);
      const practices = curriculumEngine.getUnitPractices(unit.id);
      const assessments = unit.assessmentIds.map(id => curriculumEngine.getAssessment(id)!).filter(Boolean);
      const projects = unit.projectIds.map(id => curriculumEngine.getProject(id)!).filter(Boolean);
      return <section key={unit.id} data-unit-id={unit.id} className="rounded-2xl border border-zinc-800 bg-[#0c1018] p-5 sm:p-6"><div className="flex items-start gap-3"><span className="font-mono text-xs text-zinc-600">{String(unitIndex + 1).padStart(2, '0')}</span><div><h3 className="text-lg font-black text-white">{unit.title}</h3><p className="mt-1 text-xs text-zinc-500">{unit.subtitle}</p></div></div>
        <div className="mt-5 grid gap-4 lg:grid-cols-2"><div><h4 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase text-zinc-400"><BookOpen size={14} />Lecciones</h4><div className="space-y-2">{lessons.map(lesson => { const done = getActivityEvidence(lesson.id).some(item => item.status === 'COMPLETED'); return <button key={lesson.id} data-lesson-id={lesson.id} type="button" onClick={() => onOpenLesson(lesson)} className="flex w-full items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-left hover:border-amber-400/30"><div><div className="font-mono-tech text-[8px] text-amber-400">{lesson.methodStage} · {lesson.delivery}</div><div className="mt-1 text-xs font-bold text-zinc-200">{lesson.title}</div></div>{done ? <CheckCircle2 size={16} className="shrink-0 text-emerald-400" /> : <ArrowUpRight size={15} className="shrink-0 text-zinc-600" />}</button>; })}</div></div>
        <div className="space-y-4">{practices.length > 0 && <div><h4 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase text-zinc-400"><FlaskConical size={14} />Prácticas ({practices.length})</h4><div className="space-y-2">{practices.map(practice => { const best = bestEvidence(getActivityEvidence(practice.id)); return <button key={practice.id} type="button" onClick={() => onOpenPractice(practice)} className="w-full rounded-xl border border-zinc-800 bg-zinc-950/60 p-3 text-left hover:border-cyan-400/30"><div className="flex items-center justify-between gap-2"><span className="text-xs font-bold text-zinc-200">{practice.title}</span>{best && <span className="font-mono text-[9px] text-cyan-300">{evidenceStatusLabel(best)}</span>}</div><div className="mt-1 font-mono text-[9px] text-zinc-500">{practice.surfaceId} · {practice.adapter}</div></button>; })}</div></div>}
        {assessments.map(assessment => <button key={assessment.id} type="button" onClick={() => assessment.examBankId && onOpenExam(assessment.examBankId)} className="flex w-full items-center justify-between rounded-xl border border-amber-400/20 bg-amber-400/[0.04] p-3 text-left"><div><div className="text-xs font-bold text-amber-200">{assessment.title}</div><div className="mt-1 font-mono text-[9px] text-zinc-500">{assessment.scope} · mínimo {assessment.passingScorePercent}/100</div></div><ArrowUpRight size={15} className="text-amber-400" /></button>)}
        {projects.map(project => <button key={project.id} type="button" onClick={() => onOpenProject(project.id)} className="flex w-full items-start gap-3 rounded-xl border border-cyan-400/20 bg-cyan-400/[0.04] p-3 text-left"><ClipboardCheck size={16} className="mt-0.5 shrink-0 text-cyan-300" /><div><div className="text-xs font-bold text-cyan-100">{project.title}</div><div className="mt-1 text-[10px] text-zinc-500">{project.verification === 'EXPERT_REVIEW_REQUIRED' ? 'Revisión experta requerida · sin autoacreditación' : project.verification}</div></div></button>)}</div></div>
      </section>;
    })}</div>
  </div>;
};
