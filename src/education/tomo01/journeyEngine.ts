import type {
  CompetencyEvaluation, EvoCurriculum, LearnerMode, LearnerProfile, LearningActivityStatus,
  LearningEvidence, Tomo01ActivityDraft, Tomo01JourneyState,
} from '../contracts';
import { evaluateTechnicalPassportReadiness, type TechnicalPassportV2 } from '../../services/technicalPassportV2';
import { isTomo01EvidenceCurrentEligible, isTomo01EvidenceValid } from './evidenceReplay';
import { replayTomo01CapstoneEvidence } from './capstoneEngine';
import { replayTomo01CapstoneV2Evidence } from './capstoneV2Engine';
import {
  TOMO01_JOURNEY, TOMO01_UNIT_BY_CODE, TOMO_01_MODULES, TOMO_01_MODULE_ID, TOMO_01_PROJECT_ID,
  tomo01CheckActivityId, tomo01LessonId,
} from './tomo01Pack';
import type { Tomo01JourneyStepSpec, Tomo01ModuleCode } from './packTypes';
import { tomo01AppliedActivityId } from './lessonAppliedDefinitions';

export function createDefaultTomo01Journey(nowUtc = new Date().toISOString(), mode: LearnerMode = 'BEGINNER'): Tomo01JourneyState {
  return {
    version: 1, mode, currentModuleId: TOMO_01_MODULE_ID,
    currentActivityId: tomo01LessonId(TOMO_01_MODULES[0].lessons[0].slug),
    openedActivityIds: [], recoveryActivityIds: [], updatedAtUtc: nowUtc,
  };
}

export function sanitizeTomo01Journey(value: unknown, nowUtc = new Date().toISOString()): Tomo01JourneyState {
  const fallback = createDefaultTomo01Journey(nowUtc);
  if (!value || typeof value !== 'object') return fallback;
  const raw = value as any;
  const validActivities = new Set([...TOMO01_JOURNEY.map(step => step.activityId), ...TOMO01_JOURNEY.filter(step => step.kind === 'LESSON').map(step => tomo01CheckActivityId(step.activityId))]);
  const cleanIds = (input: unknown) => Array.isArray(input) ? [...new Set(input.filter((id): id is string => typeof id === 'string' && validActivities.has(id)))].slice(-120) : [];
  const mode: LearnerMode = ['BEGINNER', 'INTERMEDIATE', 'PRACTICAL'].includes(raw.mode) ? raw.mode : 'BEGINNER';
  const draftEntries: Array<[string, Tomo01ActivityDraft]> = [];
  if (raw.drafts && typeof raw.drafts === 'object' && !Array.isArray(raw.drafts)) {
    for (const [activityId, candidate] of Object.entries(raw.drafts)) {
      if (!TOMO01_JOURNEY.some(step => step.activityId === activityId) || !candidate || typeof candidate !== 'object') continue;
      const item = candidate as any;
      if (item.schemaVersion !== 'EVO_TOMO01_DRAFT_V1' || item.activityId !== activityId || !item.payload || typeof item.payload !== 'object' || Array.isArray(item.payload)) continue;
      try {
        const serialized = JSON.stringify(item.payload);
        if (serialized.length > 180_000 || /"(?:__proto__|prototype|constructor)"\s*:/.test(serialized)) continue;
        draftEntries.push([activityId, {
          schemaVersion: 'EVO_TOMO01_DRAFT_V1', activityId, payload: JSON.parse(serialized),
          updatedAtUtc: typeof item.updatedAtUtc === 'string' && Number.isFinite(Date.parse(item.updatedAtUtc)) ? item.updatedAtUtc : nowUtc,
        }]);
      } catch { /* malformed draft is ignored without invalidating evidence */ }
    }
  }
  draftEntries.sort((a, b) => Date.parse(a[1].updatedAtUtc) - Date.parse(b[1].updatedAtUtc));
  const drafts = Object.fromEntries(draftEntries.slice(-40));
  return {
    version: 1, mode,
    currentModuleId: raw.currentModuleId === TOMO_01_MODULE_ID || TOMO01_UNIT_BY_CODE[raw.currentModuleId as Tomo01ModuleCode] ? raw.currentModuleId : fallback.currentModuleId,
    currentActivityId: typeof raw.currentActivityId === 'string' && validActivities.has(raw.currentActivityId) ? raw.currentActivityId : fallback.currentActivityId,
    openedActivityIds: cleanIds(raw.openedActivityIds), recoveryActivityIds: cleanIds(raw.recoveryActivityIds),
    ...(Object.keys(drafts).length ? { drafts } : {}),
    updatedAtUtc: typeof raw.updatedAtUtc === 'string' && Number.isFinite(Date.parse(raw.updatedAtUtc)) ? raw.updatedAtUtc : nowUtc,
  };
}

export function openTomo01JourneyActivity(journey: Tomo01JourneyState, activityId: string, nowUtc = new Date().toISOString()): Tomo01JourneyState {
  const step = TOMO01_JOURNEY.find(item => item.activityId === activityId || (item.kind === 'LESSON' && tomo01CheckActivityId(item.activityId) === activityId));
  if (!step) return journey;
  return {
    ...journey, currentActivityId: step.activityId, currentModuleId: TOMO01_UNIT_BY_CODE[step.moduleCode],
    openedActivityIds: [...new Set([...journey.openedActivityIds, step.activityId])].slice(-120), updatedAtUtc: nowUtc,
  };
}

export interface Tomo01ActivityProgress {
  activityId: string;
  status: LearningActivityStatus;
  locked: boolean;
  lockReason: string | null;
  bestScorePct: number | null;
  attemptCount: number;
  evidenceIds: string[];
  visited: boolean;
  studyCompleted: boolean | null;
  checkPassed: boolean | null;
  appliedPassed: boolean | null;
}
export interface Tomo01ModuleProgress {
  code: Tomo01ModuleCode;
  unitId: string;
  status: LearningActivityStatus;
  lessonsCompleted: number;
  lessonsTotal: number;
  labStatus: LearningActivityStatus | null;
  competenciesDemonstrated: number;
  competenciesTotal: number;
}
export interface Tomo01Progress {
  overallStatus: LearningActivityStatus;
  outcomeScope: 'SIMULATION_VALIDATED' | 'PHYSICAL_VALIDATED' | null;
  tomo02Unlocked: boolean;
  activities: Record<string, Tomo01ActivityProgress>;
  modules: Tomo01ModuleProgress[];
  nextStep: Tomo01JourneyStepSpec | null;
  recoveryStep: Tomo01JourneyStepSpec | null;
  counts: { lessonsPassed: number; lessonsTotal: number; labsPassed: number; labsTotal: number; examPassed: boolean; capstoneVerified: boolean; competenciesDemonstrated: number; competenciesTotal: number; passportReady: boolean };
  blockingCompetencies: Array<{ id: string; title: string; gaps: string[] }>;
}

const rank = (item: LearningEvidence) => (item.status === 'VERIFIED' ? 4 : item.status === 'PASSED' ? 3 : item.status === 'COMPLETED' ? 2 : item.status === 'SUBMITTED' ? 1 : 0) * 1000 + (item.scorePct ?? -1);

export function evaluateTomo01Progress(input: {
  profile: LearnerProfile;
  curriculum: EvoCurriculum;
  allEvidence: LearningEvidence[];
  evaluations: Record<string, CompetencyEvaluation>;
  passport: TechnicalPassportV2;
  nowMs?: number;
}): Tomo01Progress {
  const { profile, curriculum, allEvidence, evaluations } = input;
  const journey = sanitizeTomo01Journey(profile.journey?.tomo01);
  const validEvidence = allEvidence.filter(item => isTomo01EvidenceCurrentEligible(item, curriculum, allEvidence));
  const passportReadiness = evaluateTechnicalPassportReadiness(input.passport, input.nowMs);
  const evidenceFor = (step: Tomo01JourneyStepSpec) => {
    const activityIds = step.kind === 'LESSON' ? [tomo01CheckActivityId(step.activityId), tomo01AppliedActivityId(step.activityId)] : [step.activityId];
    return allEvidence.filter(item => activityIds.includes(item.activityId)).sort((a, b) => rank(b) - rank(a));
  };
  const lessonState = (lessonId: string) => ({
    studyCompleted: validEvidence.some(item => item.activityId === lessonId && item.kind === 'LESSON_COMPLETION' && item.status === 'COMPLETED'),
    checkPassed: validEvidence.some(item => item.activityId === tomo01CheckActivityId(lessonId) && item.status === 'PASSED'),
    appliedPassed: validEvidence.some(item => item.activityId === tomo01AppliedActivityId(lessonId) && item.status === 'PASSED'),
  });
  const completeActivity = (step: Tomo01JourneyStepSpec): boolean => {
    if (step.kind === 'LESSON') {
      const state = lessonState(step.activityId);
      return state.studyCompleted && state.checkPassed && state.appliedPassed;
    }
    return validEvidence.some(item => item.activityId === step.activityId && (
      step.kind === 'PROJECT' || step.kind === 'TRANSITION' ? item.status === 'VERIFIED' : item.status === 'PASSED'
    ));
  };
  const lessonSteps = TOMO01_JOURNEY.filter(step => step.kind === 'LESSON');
  const labSteps = TOMO01_JOURNEY.filter(step => step.kind === 'LAB');
  const lessonsPassed = lessonSteps.filter(completeActivity).length;
  const labsPassed = labSteps.filter(completeActivity).length;
  const examStep = TOMO01_JOURNEY.find(step => step.kind === 'EXAM')!;
  const projectStep = TOMO01_JOURNEY.find(step => step.kind === 'PROJECT')!;
  const examPassed = completeActivity(examStep);
  const capstoneVerified = completeActivity(projectStep);
  const module = curriculum.modules.find(item => item.id === TOMO_01_MODULE_ID)!;
  const demonstrated = module.competencyIds.filter(id => ['DEMONSTRATED_SIMULATED', 'VALIDATED_REAL'].includes(evaluations[id]?.status));
  const allCompetencies = demonstrated.length === module.competencyIds.length;
  const tomoPassed = lessonsPassed === lessonSteps.length && labsPassed === labSteps.length && examPassed && capstoneVerified && passportReadiness.readyForSimulatedHandoff && allCompetencies;

  const activities: Record<string, Tomo01ActivityProgress> = {};
  for (const [index, step] of TOMO01_JOURNEY.entries()) {
    const attempts = evidenceFor(step);
    const validAttempts = attempts.filter(item => isTomo01EvidenceCurrentEligible(item, curriculum, allEvidence));
    const best = validAttempts[0] || null;
    const opened = journey.openedActivityIds.includes(step.activityId);
    const complete = step.kind === 'TRANSITION' ? tomoPassed : completeActivity(step);
    let locked = false;
    let lockReason: string | null = null;
    if (step.kind === 'EXAM' && (lessonsPassed < lessonSteps.length || labsPassed < labSteps.length)) {
      locked = true; lockReason = `Exige 18/18 lecciones con estudio + check + aplicación (${lessonsPassed}/18) y ${labSteps.length}/${labSteps.length} laboratorios (${labsPassed}/${labSteps.length}).`;
    } else if (step.kind === 'PROJECT' && (!examPassed || !passportReadiness.readyForSimulatedHandoff)) {
      locked = true; lockReason = !examPassed ? 'Primero aprobá el examen integral v2 con replay.' : 'Completá el Pasaporte V2 o justificá sus campos UNKNOWN.';
    } else if (step.kind === 'TRANSITION' && !tomoPassed) {
      locked = true; lockReason = 'Se habilita al alcanzar PASSED en Tomo 01 con Pasaporte listo.';
    } else if (journey.mode === 'BEGINNER' && index > 0 && step.kind !== 'TRANSITION') {
      const priorIncomplete = TOMO01_JOURNEY.slice(0, index).find(prior => prior.kind !== 'TRANSITION' && !completeActivity(prior));
      if (priorIncomplete) { locked = true; lockReason = `Perfil principiante secuencial: antes completá “${priorIncomplete.title}”.`; }
    }
    const lesson = step.kind === 'LESSON' ? lessonState(step.activityId) : null;
    let status: LearningActivityStatus = 'NOT_STARTED';
    if (complete) status = step.kind === 'PROJECT' ? 'COMPETENCY_DEMONSTRATED' : step.kind === 'LESSON' ? 'COMPLETED' : 'PASSED';
    else if (step.kind === 'PROJECT' && (best || attempts[0]) && ['SUBMITTED', 'VERIFIED'].includes((best || attempts[0]).status)) {
      const candidate = best || attempts[0];
      const project = curriculum.projects.find(item => item.id === TOMO_01_PROJECT_ID) || null;
      const replay = candidate.artifact?.schemaVersion === 'EVO_TOMO01_CAPSTONE_V2'
        ? replayTomo01CapstoneV2Evidence(candidate, project, allEvidence)
        : replayTomo01CapstoneEvidence(candidate, project, allEvidence);
      status = replay.pending ? 'PENDING_VALIDATION' : 'REINFORCEMENT_REQUIRED';
    } else if (validAttempts.some(item => item.status === 'FAILED') || attempts.some(item => item.status === 'FAILED' || item.status === 'INCONCLUSIVE')) status = 'REINFORCEMENT_REQUIRED';
    else if (opened || attempts.length) status = locked ? 'NOT_STARTED' : 'IN_PROGRESS';
    activities[step.activityId] = {
      activityId: step.activityId, status, locked: locked && !complete, lockReason: complete ? null : lockReason,
      bestScorePct: best?.scorePct ?? null, attemptCount: attempts.length, evidenceIds: attempts.map(item => item.id),
      visited: opened, studyCompleted: lesson?.studyCompleted ?? null, checkPassed: lesson?.checkPassed ?? null, appliedPassed: lesson?.appliedPassed ?? null,
    };
  }

  const modules = TOMO_01_MODULES.map(spec => {
    const steps = TOMO01_JOURNEY.filter(step => step.moduleCode === spec.code && step.kind !== 'TRANSITION');
    const statuses = steps.map(step => activities[step.activityId].status);
    const completeCount = steps.filter(step => ['COMPLETED', 'PASSED', 'COMPETENCY_DEMONSTRATED'].includes(activities[step.activityId].status)).length;
    const competenciesDemonstrated = spec.competencyIds.filter(id => ['DEMONSTRATED_SIMULATED', 'VALIDATED_REAL'].includes(evaluations[id]?.status)).length;
    let status: LearningActivityStatus = 'NOT_STARTED';
    if (tomoPassed) status = 'PASSED';
    else if (completeCount === steps.length && competenciesDemonstrated === spec.competencyIds.length) status = 'COMPETENCY_DEMONSTRATED';
    else if (completeCount === steps.length) status = 'COMPLETED';
    else if (statuses.includes('PENDING_VALIDATION')) status = 'PENDING_VALIDATION';
    else if (statuses.includes('REINFORCEMENT_REQUIRED')) status = 'REINFORCEMENT_REQUIRED';
    else if (statuses.some(value => value !== 'NOT_STARTED') || steps.some(step => journey.openedActivityIds.includes(step.activityId))) status = 'IN_PROGRESS';
    const lab = steps.find(step => step.kind === 'LAB');
    return {
      code: spec.code, unitId: TOMO01_UNIT_BY_CODE[spec.code], status,
      lessonsCompleted: steps.filter(step => step.kind === 'LESSON' && activities[step.activityId].status === 'COMPLETED').length,
      lessonsTotal: 2, labStatus: lab ? activities[lab.activityId].status : null,
      competenciesDemonstrated, competenciesTotal: spec.competencyIds.length,
    };
  });
  const recoveryStep = journey.recoveryActivityIds.map(id => TOMO01_JOURNEY.find(step => step.activityId === id)).find((step): step is Tomo01JourneyStepSpec => Boolean(step && !completeActivity(step) && !activities[step.activityId].locked)) || null;
  const nextStep = recoveryStep || TOMO01_JOURNEY.find(step => step.kind !== 'TRANSITION' && !completeActivity(step) && !activities[step.activityId].locked)
    || TOMO01_JOURNEY.find(step => step.kind !== 'TRANSITION' && !completeActivity(step)) || null;
  const anyActivity = Object.values(activities).some(item => item.status !== 'NOT_STARTED') || journey.openedActivityIds.length > 0;
  const anyPending = Object.values(activities).some(item => item.status === 'PENDING_VALIDATION') || (capstoneVerified && !allCompetencies);
  const anyRecovery = Object.values(activities).some(item => item.status === 'REINFORCEMENT_REQUIRED');
  const capstone = validEvidence.find(item => item.activityId === TOMO_01_PROJECT_ID && item.status === 'VERIFIED');
  const physical = tomoPassed && passportReadiness.physicalLiveEligible && capstone?.scope === 'PHYSICAL'
    && labSteps.every(step => validEvidence.some(item => item.activityId === step.activityId && item.status === 'PASSED' && item.scope === 'PHYSICAL'));
  return {
    overallStatus: tomoPassed ? 'PASSED' : anyPending ? 'PENDING_VALIDATION' : anyRecovery ? 'REINFORCEMENT_REQUIRED' : anyActivity ? 'IN_PROGRESS' : 'NOT_STARTED',
    outcomeScope: tomoPassed ? (physical ? 'PHYSICAL_VALIDATED' : 'SIMULATION_VALIDATED') : null,
    tomo02Unlocked: tomoPassed, activities, modules, nextStep, recoveryStep,
    counts: {
      lessonsPassed, lessonsTotal: lessonSteps.length, labsPassed, labsTotal: labSteps.length,
      examPassed, capstoneVerified, competenciesDemonstrated: demonstrated.length, competenciesTotal: module.competencyIds.length,
      passportReady: passportReadiness.readyForSimulatedHandoff,
    },
    blockingCompetencies: module.competencyIds.filter(id => !['DEMONSTRATED_SIMULATED', 'VALIDATED_REAL'].includes(evaluations[id]?.status)).map(id => ({
      id, title: curriculum.competencies.find(item => item.id === id)?.title || id,
      gaps: (evaluations[id]?.gaps || []).map(gap => gap.label),
    })),
  };
}
