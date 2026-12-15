import type { CurriculumLesson, LearnerMode } from '../contracts';
import type { TutorLocation } from '../../components/tutor/types';
import type { Tomo01LabDefinition } from './labDefinitions';
import type { Tomo01ActivityProgress, Tomo01Progress } from './journeyEngine';
import type { Tomo01JourneyStepSpec, Tomo01ModuleCode, Tomo01ModuleSpec } from './packTypes';
import { tomo01LessonId } from './tomo01Pack';

const MODULE_TERMS: Record<Tomo01ModuleCode, string[]> = {
  A: ['cpu', 'ram', 'motherboard'],
  B: ['cpu', 'thermal_throttling', 'frametime'],
  C: ['ram', 'dual_channel', 'kernel'],
  D: ['ssd_nvme', 'stuttering', 'ram'],
  E: ['gpu', 'frametime', 'stuttering'],
  F: ['motherboard', 'bios_uefi', 'multimeter'],
  G: ['kernel', 'driver', 'dism_sfc'],
  H: ['multimeter', 'power_good', 'bios_uefi'],
  I: ['frametime', 'thermal_throttling', 'power_good'],
};

const kindLabel: Record<Tomo01JourneyStepSpec['kind'], TutorLocation['activityType']> = {
  LESSON: 'lectura', CHECK: 'comprobacion', LAB: 'laboratorio', EXAM: 'examen', PROJECT: 'practica', TRANSITION: 'comprobacion',
};

function actionFor(input: {
  step: Tomo01JourneyStepSpec;
  state: Tomo01ActivityProgress;
  lesson?: CurriculumLesson | null;
  lab?: Tomo01LabDefinition | null;
  progress: Tomo01Progress;
}): { currentAction: string; whatToLookFor: string; nextStep: string; suggestedReview?: string } {
  const { step, state, lesson, lab, progress } = input;
  if (state.locked) {
    return {
      currentAction: `Esta actividad está bloqueada. ${state.lockReason || 'Completá primero el requisito indicado.'}`,
      whatToLookFor: 'El candado explica un requisito pedagógico o de evidencia; no es un error de carga ni una penalización.',
      nextStep: progress.nextStep ? `Abrí “${progress.nextStep.title}”. Cambiar el perfil de navegación no elimina los gates de acreditación.` : 'Revisá los ejes de cierre del Tomo 01.',
    };
  }
  if (state.status === 'REINFORCEMENT_REQUIRED') {
    const review = step.kind === 'LESSON' ? lesson?.knowledgeCheck?.remediation : step.kind === 'LAB' ? lab?.recovery : undefined;
    return {
      currentAction: review || 'Revisá la devolución del último intento, identificá qué supuesto falló y volvé a intentarlo sin copiar una respuesta.',
      whatToLookFor: step.kind === 'LESSON' ? 'Relacioná el enunciado con el ejemplo, la comparación y el límite de cada afirmación.' : 'Unidades, control de variables, procedencia y tareas críticas; una nota alta no compensa una tarea crítica inválida.',
      nextStep: step.kind === 'EXAM' ? 'Repasá los módulos de las consignas falladas y generá un nuevo intento con seed reproducible.' : 'Cuando puedas explicar el error con tus palabras, reintentá la actividad.',
      suggestedReview: review,
    };
  }
  if (step.kind === 'LESSON') {
    return {
      currentAction: 'Leé el objetivo, seguí el diagrama y el ejemplo resuelto; después respondé el check y leé la explicación de cada opción.',
      whatToLookFor: lesson?.content?.caseStudy.limit || 'Separá siempre qué demuestra el caso de aquello que todavía permanece UNKNOWN.',
      nextStep: 'Al obtener PASSED, continuá con la siguiente lección o con el laboratorio del módulo. Estudiar sin aprobar el check no acredita comprensión.',
    };
  }
  if (step.kind === 'LAB') {
    return {
      currentAction: 'Prepará el intento, registrá el escenario/seed y resolvé Workbench → Diagnóstico → Síntesis. El Tutor orienta el método, no calcula ni elige por vos.',
      whatToLookFor: `${lab?.scenario.limits.join(' ') || 'Conservá unidades y límites.'} Umbral ${lab?.passingScorePct || 80}% y tareas críticas válidas.`,
      nextStep: lab?.supportsRealSnapshot
        ? 'En SIMULATED el resultado acredita el modelo. El modo REAL de Lab G requiere snapshot nativo válido; un dato ausente queda UNKNOWN.'
        : 'Enviá una síntesis con procedencia y límite. Un lab SIMULATED aprobado no acredita una medición en tu PC física.',
    };
  }
  if (step.kind === 'EXAM') {
    return {
      currentAction: 'Verificá 18/18 lecciones con estudio + check + aplicación y 9/9 experimentos; luego abrí el examen v2 y respondé las 18 decisiones sin ayuda de respuestas.',
      whatToLookFor: 'Cada intento selecciona 2 ítems por módulo A–I con seed y replay. El corte es ≥80%; 70% pertenece a otros tomos, no a Tomo 01 v2.',
      nextStep: 'Aprobar acredita COMPREHENSION_ONLY. Después completá el Pasaporte V2 y el capstone integral.',
    };
  }
  if (step.kind === 'PROJECT') {
    return {
      currentAction: 'Integrá Pasaporte, sistema, límite primario, dos opciones, riesgos, UNKNOWN, retest y rollback antes de enviar el capstone.',
      whatToLookFor: 'Coherencia entre diagnóstico y propuesta, criterio medible de aceptación, procedencia y alcance declarado.',
      nextStep: 'El capstone debe quedar VERIFIED por replay. Si queda pendiente o requiere refuerzo, corregí las brechas indicadas.',
    };
  }
  return {
    currentAction: progress.tomo02Unlocked
      ? `Tomo 01 está PASSED con alcance ${progress.outcomeScope}. Revisá el handoff antes de entrar a Windows.`
      : 'Revisá los seis ejes de cierre y completá el primero que todavía no tenga evidencia válida.',
    whatToLookFor: 'SIMULATION_VALIDATED acredita método en escenarios reproducibles; no declara hardware físico medido o reparado.',
    nextStep: progress.tomo02Unlocked ? 'Entrá al Tomo 02 conservando Pasaporte, discrepancias y UNKNOWN.' : progress.nextStep ? `Continuá con “${progress.nextStep.title}”.` : 'Auditá los bloqueos de competencias y Pasaporte.',
  };
}

export function buildTomo01TutorLocation(input: {
  step: Tomo01JourneyStepSpec;
  module: Tomo01ModuleSpec;
  state: Tomo01ActivityProgress;
  progress: Tomo01Progress;
  mode: LearnerMode;
  lesson?: CurriculumLesson | null;
  lab?: Tomo01LabDefinition | null;
}): TutorLocation {
  const { step, module, state, progress, mode, lesson, lab } = input;
  const guidance = actionFor(input);
  const lessonIndex = step.kind === 'LESSON' ? module.lessons.findIndex(item => tomo01LessonId(item.slug) === step.activityId) + 1 : 0;
  const whatIs = step.kind === 'LESSON'
    ? `${step.title}. ${lesson?.content?.explanation || lesson?.objective || module.summary}`
    : step.kind === 'LAB'
      ? `${lab?.title || step.title}. Mesa reproducible para ${lab?.objective || step.title}`
      : step.kind === 'EXAM'
        ? 'Evaluación integral v2 del Tomo 01: 18 consignas estratificadas desde un banco de 45, con replay local.'
        : step.kind === 'PROJECT'
          ? 'Proyecto integral de cierre: una decisión técnica auditable que conecta inventario, causalidad, intervención y retest.'
          : 'Frontera de progresión entre hardware/simulación del Tomo 01 y diagnóstico Windows del Tomo 02.';
  const modeHint = mode === 'BEGINNER'
    ? 'Perfil Principiante: secuencia guiada y recuperación antes de avanzar.'
    : mode === 'INTERMEDIATE'
      ? 'Perfil Intermedio: navegación libre con los mismos gates y umbrales.'
      : 'Perfil Práctico: acceso directo a mesas; checks, replay, examen y capstone siguen obligatorios.';
  return {
    academySection: 'EVO ACADEMY · TOMO 01 V2',
    tomoId: '01', tomoNumber: '01', tomoTitle: 'Arquitectura y diagnóstico de hardware',
    chapterNumber: module.code,
    chapterTitle: `Módulo ${module.code}${lessonIndex ? ` · Lección ${lessonIndex}/2` : ''} · ${module.title}`,
    activityTitle: step.title,
    activityType: kindLabel[step.kind],
    whatIs,
    whatFor: step.kind === 'LESSON' ? lesson?.objective || module.summary : step.kind === 'LAB' ? lab?.objective || module.summary : module.summary,
    ...guidance,
    whyItMatters: `${module.summary} ${modeHint}`,
    relatedTerms: MODULE_TERMS[module.code],
  };
}
