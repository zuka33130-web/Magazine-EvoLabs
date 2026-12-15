import React, { useEffect, useMemo, useState } from 'react';
import { Archive, Award, BookOpen, ChevronLeft, Compass, GitBranch, GraduationCap, Laptop, Network, Route } from 'lucide-react';
import { EvoTomeExamEngine } from '../exam/EvoTomeExamEngine';
import { useEvoLearning } from '../../education/EvoLearningContext';
import { useEvoOperating } from '../../evoLab/EvoOperatingContext';
import type { CurriculumLesson, CurriculumPractice, CurriculumProject, CurriculumSourceRef } from '../../education/contracts';
import { HARDWARE_CAUSAL_CYCLE } from '../../education/curriculumBlueprint';
import { examModuleId, examTomeId, resolveExamCompetencyId, resolveExamContinueTarget, resolveExamReviewTarget } from '../../education/educationNavigation';
import { EvoIntegratedCycleView } from './EvoIntegratedCycleView';
import { EvoSpecializationMap } from './EvoSpecializationMap';
import { EvoKnowledgeGraphExplorer } from './EvoKnowledgeGraphExplorer';
import { EvoCompetencyExplorer } from './EvoCompetencyExplorer';
import { EvoLearningWorkspace } from './EvoLearningWorkspace';
import { EvoArchiveReserveView } from './EvoArchiveReserveView';
import { EvoModuleExplorer } from './EvoModuleExplorer';
import { EvoLessonView } from './EvoLessonView';
import { EvoTomo01Academy } from './tomo01/EvoTomo01Academy';
import { EvoDialog, EvoStatusPill, EvoTaskStrip } from '../system/EvoPrimitives';

type EducationTab = 'academy' | 'cycle' | 'paths' | 'graph' | 'competencies' | 'workspace' | 'archive';
const TABS: Array<{ id: EducationTab; label: string; short: string; icon: React.ReactNode }> = [
  { id: 'academy', label: 'Academy · Tomo 01', short: 'Academy', icon: <GraduationCap size={16} /> },
  { id: 'cycle', label: 'Ciclo integrado', short: 'Ciclo', icon: <Compass size={16} /> },
  { id: 'paths', label: 'Especializaciones', short: 'Rutas', icon: <Route size={16} /> },
  { id: 'graph', label: 'Grafo de conocimiento', short: 'Grafo', icon: <Network size={16} /> },
  { id: 'competencies', label: 'Competencias y evidencias', short: 'Dominio', icon: <Award size={16} /> },
  { id: 'workspace', label: 'Workspace Machine First', short: 'Workspace', icon: <Laptop size={16} /> },
  { id: 'archive', label: 'Archivo y Reserva', short: 'Archivo', icon: <Archive size={16} /> },
];
const validTab = (value: string | null): value is EducationTab => TABS.some(tab => tab.id === value);

export interface EvoEducationExperienceProps {
  onOpenLab: (labId: string) => void;
  onOpenTomo: (tomoId: string, chapterId?: string) => void;
  onOpenSurface: (surfaceId: string) => void;
  onOpenTool: (toolId: string) => void;
  onWorkspaceAction: (action: string) => void;
  onOpenEditorialArchive: () => void;
}

export const EvoEducationExperience: React.FC<EvoEducationExperienceProps> = ({ onOpenLab, onOpenTomo, onOpenSurface, onOpenTool, onWorkspaceAction, onOpenEditorialArchive }) => {
  const initial = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const module = params.get('module');
    const tomo01Alias = module === 'module:tomo-01';
    const requestedTab = validTab(params.get('tab')) ? params.get('tab') as EducationTab : 'academy';
    return { tab: tomo01Alias ? 'academy' as EducationTab : requestedTab, node: params.get('node'), competency: params.get('competency'), module: !tomo01Alias && module?.startsWith('module:') ? module : null, activity: params.get('activity') };
  }, []);
  const { curriculumEngine, evaluations, cycleState } = useEvoLearning();
  const operating = useEvoOperating();
  const [tab, setTab] = useState<EducationTab>(initial.tab);
  const [cycleStepId, setCycleStepId] = useState<string | undefined>();
  const [graphNodeId, setGraphNodeId] = useState(initial.node || 'comp-method-evidence');
  const [competencyId, setCompetencyId] = useState(initial.competency || 'comp-method-evidence');
  const [moduleId, setModuleId] = useState<string | null>(initial.module);
  const [lesson, setLesson] = useState<CurriculumLesson | null>(null);
  const [project, setProject] = useState<CurriculumProject | null>(null);
  const [examBankId, setExamBankId] = useState<string | null>(null);
  const [examOrigin, setExamOrigin] = useState<'academy' | null>(null);
  useEffect(() => { if (!examBankId && examOrigin) setExamOrigin(null); }, [examBankId, examOrigin]);
  const [academyActivityId, setAcademyActivityId] = useState<string | null>(initial.activity);
  const demonstrated = Object.values(evaluations).filter(item => ['DEMONSTRATED_SIMULATED', 'VALIDATED_REAL'].includes(item.status)).length;

  const navigateTab = (next: EducationTab) => {
    setTab(next); setModuleId(null);
    const url = new URL(window.location.href); url.searchParams.set('view', 'learning'); url.searchParams.set('tab', next);
    url.searchParams.delete('module'); url.searchParams.delete('node'); url.searchParams.delete('competency');
    window.history.replaceState(window.history.state, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openCompetency = (id: string) => { setCompetencyId(id); navigateTab('competencies'); };
  const openGraph = (id: string) => { setGraphNodeId(id); navigateTab('graph'); };
  const openCycleStep = (nodeId?: string) => {
    const target = nodeId ? HARDWARE_CAUSAL_CYCLE.steps.find(step => step.nodeId === nodeId) : null;
    setCycleStepId(target?.id); navigateTab('cycle');
  };
  const openModule = (id: string) => {
    if (id === 'module:tomo-01') { openAcademyActivity(); return; }
    setModuleId(id); setTab('paths');
    const url = new URL(window.location.href); url.searchParams.set('view', 'learning'); url.searchParams.set('tab', 'paths'); url.searchParams.set('module', id);
    window.history.replaceState(window.history.state, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openSource = (ref: CurriculumSourceRef) => {
    if (ref.kind === 'LAB' && ref.id.startsWith('practice:tomo-01:')) openAcademyActivity(ref.id);
    else if (ref.kind === 'LAB') onOpenLab(ref.id);
    else if (ref.kind === 'EXAM' && ref.tomoId) setExamBankId(ref.id);
    else if (ref.kind === 'EXAM') setExamBankId(ref.id);
    else if (ref.kind === 'CHAPTER' || ref.kind === 'TOME') onOpenTomo(ref.tomoId || ref.id.replace(/\D/g, '').padStart(2, '0'), ref.kind === 'CHAPTER' ? ref.chapterId : undefined);
    else if (ref.kind === 'SURFACE') onOpenSurface(ref.id);
    else if (ref.kind === 'TOOL') onOpenTool(ref.id);
  };
  const openAcademyActivity = (activityId?: string) => {
    setAcademyActivityId(activityId || null); setModuleId(null); setTab('academy');
    const url = new URL(window.location.href); url.searchParams.set('view', 'learning'); url.searchParams.set('tab', 'academy');
    if (activityId) url.searchParams.set('activity', activityId); else url.searchParams.delete('activity');
    url.searchParams.delete('module'); window.history.replaceState(window.history.state, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openPractice = (practice: CurriculumPractice) => {
    if (practice.adapter === 'TOMO01_GUIDED_LAB') { openAcademyActivity(practice.id); return; }
    if (HARDWARE_CAUSAL_CYCLE.steps.some(step => step.nodeId === practice.id)) openCycleStep(practice.id);
    else if (practice.labId) onOpenLab(practice.labId);
    else onOpenSurface(practice.surfaceId);
  };
  const openProject = (projectId: string) => {
    if (projectId === 'project:tomo-01-integral') { openAcademyActivity(projectId); return; }
    if (projectId === 'project:hardware-causal-design') openCycleStep(projectId);
    else setProject(curriculumEngine.getProject(projectId));
  };
  const openActivity = (activityId: string) => {
    if (activityId.startsWith('lesson:tomo-01:') || activityId === 'tomo-01' || activityId === 'project:tomo-01-integral') { openAcademyActivity(activityId); return; }
    const foundLesson = curriculumEngine.getLesson(activityId); if (foundLesson) { setLesson(foundLesson); return; }
    const practice = curriculumEngine.getPractice(activityId); if (practice) { openPractice(practice); return; }
    const assessment = curriculumEngine.getAssessment(activityId); if (assessment) { if (assessment.examBankId) setExamBankId(assessment.examBankId); return; }
    const foundProject = curriculumEngine.getProject(activityId); if (foundProject) { openProject(foundProject.id); return; }
    if (activityId === 'vertical-hw-causal' || activityId.startsWith('tomo-')) setExamBankId(activityId);
  };

  const reviewExamReference = (reference: { chapterNumber?: string; moduleIndex?: number }) => {
    if (!examBankId) return;
    const target = resolveExamReviewTarget(examBankId, reference);
    setExamBankId(null);
    if (!target) return;
    if (target.openDirectReader) { onOpenTomo(target.tomeId, target.chapterId || undefined); return; }
    openModule(target.moduleId);
    setLesson(target.lessonId ? curriculumEngine.getLesson(target.lessonId) || null : null);
  };
  const continueFromExam = () => {
    if (!examBankId) return;
    if (examOrigin === 'academy') { setExamBankId(null); setExamOrigin(null); openAcademyActivity('project:tomo-01-integral'); return; }
    const target = resolveExamContinueTarget(examBankId);
    setExamBankId(null);
    if (target.kind === 'CYCLE_STEP') openCycleStep(target.nodeId);
    else if (target.kind === 'PRACTICE') {
      const practice = curriculumEngine.getPractice(target.practiceId);
      if (practice) openPractice(practice);
    }
  };

  if (examBankId) {
    const isIntegrative = examBankId === 'vertical-hw-causal';
    const tomeId = examTomeId(examBankId);
    const moduleIdForExam = examModuleId(examBankId);
    const continueTarget = resolveExamContinueTarget(examBankId);
    const completionCompetencyId = resolveExamCompetencyId(examBankId);
    return (
      <div className="relative" data-testid="education-exam-workspace" data-exam-bank-id={examBankId}>
        <div className="sticky top-0 z-40 flex items-center justify-between border-b border-zinc-800 bg-[#090c13]/95 px-4 py-3 backdrop-blur-xl sm:px-8">
          <button type="button" onClick={() => setExamBankId(null)} className="inline-flex items-center gap-2 text-xs font-bold text-amber-300"><ChevronLeft size={16} />VOLVER A EVO EDUCATION</button>
          <span className="hidden font-mono-tech text-[9px] uppercase tracking-widest text-zinc-500 sm:block">Assessment Engine · intentos reproducibles · COMPREHENSION_ONLY</span>
        </div>
        <EvoTomeExamEngine
          tomoId={examBankId}
          onBackToTomoCover={() => {
            setExamBankId(null);
            if (examOrigin === 'academy') { setExamOrigin(null); setTab('academy'); return; }
            if (isIntegrative || !tomeId) openCycleStep();
            else onOpenTomo(tomeId);
          }}
          onBackToIndex={() => {
            setExamBankId(null);
            if (examOrigin === 'academy') { setExamOrigin(null); setTab('academy'); return; }
            if (moduleIdForExam) openModule(moduleIdForExam);
            else if (isIntegrative) openCycleStep();
          }}
          onGoToChapter={chapterNumber => reviewExamReference({ chapterNumber })}
          onGoToModule={moduleIndex => reviewExamReference({ moduleIndex })}
          onContinueToLab={examOrigin === 'academy' || continueTarget.kind !== 'NONE' ? continueFromExam : undefined}
          continueLabel={examOrigin === 'academy' ? 'Volver a Academy · revisar Capstone' : undefined}
          backToCoverLabel={examOrigin === 'academy' ? 'Volver a Academy · Examen integral' : undefined}
          backToIndexLabel={examOrigin === 'academy' ? 'Volver al recorrido Academy A–I' : undefined}
          onOpenCompletionScreen={completionCompetencyId ? () => { setExamBankId(null); openCompetency(completionCompetencyId); } : undefined}
        />
      </div>
    );
  }

  return <div className="min-h-[60vh] bg-[#07090e] pb-20 text-zinc-100" data-testid="evo-education-experience">
    <header className="border-b border-zinc-800/80 bg-[#090c13]">
      <div className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center"><div><div className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.22em] text-amber-400"><GitBranch size={14} />EVO EDUCATION V2 · SISTEMA CURRICULAR VIVO</div><p className="mt-1 text-xs text-zinc-500">Fundamentos → práctica → evidencia → especialización. {curriculumEngine.curriculum.modules.filter(item => item.availability === 'AVAILABLE').length} módulos disponibles + {curriculumEngine.curriculum.modules.filter(item => item.availability === 'PLANNED').length} extensiones planificadas.</p></div><div className="flex flex-wrap gap-2 font-mono text-[10px]"><span className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-zinc-400">Ciclo <strong className="text-white">{cycleState.completedSteps}/{cycleState.steps.length}</strong></span><span className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-zinc-400">Dominio <strong className="text-cyan-300">{demonstrated}/{Object.keys(evaluations).length}</strong></span><span className="rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-2 text-zinc-400">PC <strong className="text-purple-300">{operating.mode}</strong></span></div></div>
        <nav aria-label="Secciones de EVO Education" className="mt-5 flex gap-1 overflow-x-auto rounded-2xl border border-zinc-800 bg-zinc-950/70 p-1.5">{TABS.map(item => <button key={item.id} type="button" onClick={() => navigateTab(item.id)} aria-current={tab === item.id ? 'page' : undefined} className={`flex shrink-0 items-center gap-2 rounded-xl px-3 py-2.5 font-mono-tech text-[10px] font-bold uppercase tracking-wider transition ${tab === item.id ? 'bg-amber-400 text-zinc-950 shadow-lg shadow-amber-400/10' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'}`}>{item.icon}<span className="hidden md:inline">{item.label}</span><span className="md:hidden">{item.short}</span></button>)}</nav>
      </div>
    </header>
    <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <EvoTaskStrip
        className="mb-6"
        location={`Rutas EVO / ${TABS.find(item => item.id === tab)?.label}`}
        objective={tab === 'academy' ? 'Seguí el recorrido A–I y construí evidencia verificable hasta el handoff al Tomo 02.' : tab === 'cycle' ? 'Completá una cadena causal desde el concepto hasta la evaluación.' : tab === 'paths' ? 'Elegí una especialización y revisá sus prerrequisitos.' : tab === 'graph' ? 'Explorá cómo se conectan conceptos, actividades y evidencias.' : tab === 'competencies' ? 'Distinguí comprensión, simulación demostrada y validación física.' : tab === 'workspace' ? 'Trabajá sobre una máquina declarada antes de ejecutar acciones.' : 'Consultá el archivo editorial y la Reserva sin alterar el currículo activo.'}
        next={tab === 'academy' ? 'Abrí el próximo paso habilitado; estudio, checks, labs, examen y dominio no son intercambiables.' : tab === 'cycle' ? 'Abrí el próximo paso habilitado y registrá su evidencia.' : tab === 'paths' ? 'Entrá a una lección, práctica o comprobación.' : tab === 'competencies' ? 'Revisá qué evidencia falta para avanzar.' : 'Elegí un recurso para continuar.'}
        step={tab === 'cycle' ? cycleState.completedSteps : undefined}
        total={tab === 'cycle' ? cycleState.steps.length : undefined}
        status={<EvoStatusPill tone={operating.mode === 'REAL' ? 'success' : 'warning'}>{operating.mode}</EvoStatusPill>}
      />
      {tab === 'academy' && <EvoTomo01Academy initialActivityId={academyActivityId} onOpenExam={id => { setExamOrigin('academy'); setExamBankId(id); }} onOpenSource={openSource} onOpenTomo={onOpenTomo} onOpenTool={onOpenTool} onOpenSurface={onOpenSurface} onOpenCycle={() => openCycleStep()} />}
      {tab === 'cycle' && <EvoIntegratedCycleView key={cycleStepId || 'default-cycle'} initialStepId={cycleStepId} onOpenSource={openSource} onOpenLab={onOpenLab} onOpenExam={setExamBankId} onOpenCompetencies={() => navigateTab('competencies')} />}
      {tab === 'paths' && (moduleId ? <EvoModuleExplorer moduleId={moduleId} onBack={() => setModuleId(null)} onOpenLesson={setLesson} onOpenPractice={openPractice} onOpenExam={setExamBankId} onOpenProject={openProject} /> : <EvoSpecializationMap onOpenModule={openModule} onOpenCompetency={openCompetency} onOpenCycle={() => openCycleStep()} />)}
      {tab === 'graph' && <EvoKnowledgeGraphExplorer key={graphNodeId} initialNodeId={graphNodeId} onOpenActivity={openActivity} onOpenCompetency={openCompetency} />}
      {tab === 'competencies' && <EvoCompetencyExplorer key={competencyId} initialCompetencyId={competencyId} onOpenActivity={openActivity} onOpenGraph={openGraph} />}
      {tab === 'workspace' && <EvoLearningWorkspace onOpenCycle={() => openCycleStep()} onOpenLabAction={onWorkspaceAction} onOpenSurface={onOpenSurface} />}
      {tab === 'archive' && <EvoArchiveReserveView onOpenEditorialArchive={onOpenEditorialArchive} />}
    </main>
    <EvoDialog open={Boolean(lesson)} onClose={() => setLesson(null)} title={lesson?.title || ''} eyebrow="EVO EDUCATION · LECCIÓN" size="xl">
      {lesson && <EvoLessonView lesson={lesson} onOpenSource={ref => { setLesson(null); openSource(ref); }} onContinue={() => setLesson(null)} />}
    </EvoDialog>
    <EvoDialog open={Boolean(project)} onClose={() => setProject(null)} title={project?.title || ''} eyebrow={project ? `PROYECTO · ${project.verification}` : undefined} size="lg">
      {project && <div>
        <p className="text-sm leading-6 text-zinc-300">{project.brief}</p>
        <div className="mt-5 rounded-xl border border-amber-400/25 bg-amber-400/[0.05] p-4 text-xs leading-5 text-amber-100">Este proyecto requiere revisión experta con artefactos reales del alumno. La plataforma todavía no tiene un revisor vinculado a esta entrega; no se habilita un botón de “aprobar” ni se fabrica estado VERIFIED.</div>
        <h4 className="mt-5 text-xs font-bold uppercase text-zinc-300">Rúbrica publicada</h4>
        <div className="mt-2 space-y-2">{project.rubric.map(item => <div key={item.id} className="flex justify-between gap-3 rounded-lg border border-zinc-800 p-3 text-xs text-zinc-400"><span>{item.criterion}</span><strong className="text-white">{item.points} pts</strong></div>)}</div>
        <div className="mt-5 flex items-center gap-2 text-xs text-zinc-500"><BookOpen size={14} />Entregables: {project.deliverables.join(' · ')}</div>
      </div>}
    </EvoDialog>
  </div>;
};
