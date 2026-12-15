import type { CurriculumLesson, LearnerMode, LearningEvidence } from '../contracts';
import { hashReportPayload, canonicalReportJson } from '../../services/reportIntegrity';
import { createExamAttemptSeed } from '../assessmentEngine';
import { TOMO_01_PACK_VERSION } from './tomo01Pack';
import { getTomo01LessonApplied, tomo01AppliedActivityId, type LessonAppliedDefinition } from './lessonAppliedDefinitions';

export const TOMO01_LESSON_APPLIED_SCHEMA = 'EVO_TOMO01_LESSON_APPLIED_V1' as const;
export interface Tomo01LessonAppliedResponses {
  observationOptionId: string;
  exerciseResponse: number | string | string[] | null;
  transferOptionId: string;
}
export interface LessonAppliedGrading {
  scorePct: number;
  passed: boolean;
  criteria: {
    observation: { earned: number; max: 30; correct: boolean; feedback: string };
    application: { earned: number; max: 35; correct: boolean; feedback: string };
    transfer: { earned: number; max: 35; correct: boolean; feedback: string };
  };
}

const setsEqual = (a: string[], b: string[]) => a.length === b.length && new Set(a).size === a.length && [...a].sort().every((value, index) => value === [...b].sort()[index]);
export function parseLearnerNumber(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || !value.trim()) return null;
  const normalized = value.trim().replace(/\s/g, '').replace(',', '.');
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

export function gradeTomo01LessonApplied(definition: LessonAppliedDefinition, responses: Tomo01LessonAppliedResponses): LessonAppliedGrading {
  const observationOption = definition.observation.options.find(option => option.id === responses.observationOptionId);
  const transferOption = definition.transfer.options.find(option => option.id === responses.transferOptionId);
  const observationCorrect = responses.observationOptionId === definition.observation.correctOptionId;
  const transferCorrect = responses.transferOptionId === definition.transfer.correctOptionId;
  let applicationCorrect = false;
  let applicationFeedback = '';
  const exercise = definition.exercise;
  if (exercise.kind === 'NUMERIC') {
    const parsed = parseLearnerNumber(Array.isArray(responses.exerciseResponse) ? null : responses.exerciseResponse);
    applicationCorrect = parsed !== null && Math.abs(parsed - exercise.expected) <= exercise.tolerance + 1e-9;
    applicationFeedback = applicationCorrect
      ? `Correcto. ${exercise.formula}`
      : parsed === null ? `Ingresá un número finito en ${exercise.unit}. ${exercise.formula}` : `Revisá unidades y operación. ${exercise.formula}`;
  } else {
    const selected = Array.isArray(responses.exerciseResponse) ? responses.exerciseResponse.filter(value => typeof value === 'string') : [];
    const valid = selected.every(id => exercise.options.some(option => option.id === id));
    applicationCorrect = valid && setsEqual(selected, exercise.correctOptionIds);
    applicationFeedback = applicationCorrect ? `Conjunto completo correcto. ${exercise.rule}` : `La corrección es por conjunto completo, sin omisiones ni elementos contraindicados. ${exercise.rule}`;
  }
  const scorePct = (observationCorrect ? 30 : 0) + (applicationCorrect ? 35 : 0) + (transferCorrect ? 35 : 0);
  return {
    scorePct, passed: scorePct >= 80,
    criteria: {
      observation: { earned: observationCorrect ? 30 : 0, max: 30, correct: observationCorrect, feedback: observationOption?.feedback || 'Seleccioná una interpretación registrada.' },
      application: { earned: applicationCorrect ? 35 : 0, max: 35, correct: applicationCorrect, feedback: applicationFeedback },
      transfer: { earned: transferCorrect ? 35 : 0, max: 35, correct: transferCorrect, feedback: transferOption?.feedback || 'Seleccioná una decisión registrada.' },
    },
  };
}

function validateResponses(definition: LessonAppliedDefinition, responses: Tomo01LessonAppliedResponses) {
  if (!responses || !definition.observation.options.some(option => option.id === responses.observationOptionId)
    || !definition.transfer.options.some(option => option.id === responses.transferOptionId)) throw new Error('LESSON_APPLIED_CHOICE_UNKNOWN');
  if (definition.exercise.kind === 'MULTI' && !Array.isArray(responses.exerciseResponse)) throw new Error('LESSON_APPLIED_SET_REQUIRED');
  if (definition.exercise.kind === 'NUMERIC' && responses.exerciseResponse !== null && typeof responses.exerciseResponse !== 'number' && typeof responses.exerciseResponse !== 'string') throw new Error('LESSON_APPLIED_NUMBER_REQUIRED');
}

export function createTomo01LessonAppliedEvidence(input: {
  lesson: CurriculumLesson;
  responses: Tomo01LessonAppliedResponses;
  mode: LearnerMode;
  workspaceSessionId: string;
  attemptSeed?: string;
  nowUtc?: string;
}): LearningEvidence {
  const definition = getTomo01LessonApplied(input.lesson.id);
  if (!definition) throw new Error('LESSON_APPLIED_NOT_REGISTERED');
  validateResponses(definition, input.responses);
  const definitionHash = hashReportPayload(definition);
  const attemptSeed = input.attemptSeed || createExamAttemptSeed(`${input.lesson.id}:applied`);
  const nowUtc = input.nowUtc || new Date().toISOString();
  const responses: Tomo01LessonAppliedResponses = {
    observationOptionId: input.responses.observationOptionId,
    exerciseResponse: Array.isArray(input.responses.exerciseResponse) ? [...new Set(input.responses.exerciseResponse)].sort() : input.responses.exerciseResponse,
    transferOptionId: input.responses.transferOptionId,
  };
  const grading = gradeTomo01LessonApplied(definition, responses);
  const activityId = tomo01AppliedActivityId(input.lesson.id);
  return {
    id: `tomo01-applied:${hashReportPayload({ activityId, definitionHash, attemptSeed, responses }).slice(0, 32)}`,
    activityId, kind: 'LESSON_CHECK', status: grading.passed ? 'PASSED' : 'FAILED', scorePct: grading.scorePct,
    competencyIds: input.lesson.competencyIds, provenance: 'DERIVED', scope: 'NOT_APPLICABLE', observedAtUtc: nowUtc,
    source: `EvoTomo01LessonApplied@${TOMO_01_PACK_VERSION}`, verificationMethod: 'LESSON_APPLIED_STRUCTURED_REPLAY_SHA256_V1',
    machineId: null, workspaceSessionId: input.workspaceSessionId, experimentId: null,
    artifact: {
      schemaVersion: TOMO01_LESSON_APPLIED_SCHEMA, packVersion: TOMO_01_PACK_VERSION, lessonId: input.lesson.id,
      definitionHash, attemptSeed, mode: input.mode, responses, grading, remediation: definition.remediation,
      evidenceCriteria: definition.evidenceCriteria, historicalOnly: false,
    },
    error: grading.passed ? null : 'LESSON_APPLIED_REINFORCEMENT_REQUIRED',
  };
}

export function replayTomo01LessonApplied(evidence: LearningEvidence, lesson: CurriculumLesson | null): { valid: boolean; error: string | null } {
  const definition = lesson ? getTomo01LessonApplied(lesson.id) : null;
  const activityId = lesson ? tomo01AppliedActivityId(lesson.id) : null;
  if (!lesson || !definition || evidence.kind !== 'LESSON_CHECK' || evidence.activityId !== activityId) return { valid: false, error: 'LESSON_APPLIED_ACTIVITY_MISMATCH' };
  const a = evidence.artifact as any;
  if (a.schemaVersion !== TOMO01_LESSON_APPLIED_SCHEMA || a.packVersion !== TOMO_01_PACK_VERSION || a.lessonId !== lesson.id
    || a.definitionHash !== hashReportPayload(definition) || typeof a.attemptSeed !== 'string' || !['BEGINNER', 'INTERMEDIATE', 'PRACTICAL'].includes(a.mode)) return { valid: false, error: 'LESSON_APPLIED_VERSION_OR_HASH_MISMATCH' };
  try { validateResponses(definition, a.responses); } catch { return { valid: false, error: 'LESSON_APPLIED_RESPONSE_INVALID' }; }
  const responses: Tomo01LessonAppliedResponses = {
    observationOptionId: a.responses.observationOptionId,
    exerciseResponse: Array.isArray(a.responses.exerciseResponse) ? [...new Set(a.responses.exerciseResponse)].sort() : a.responses.exerciseResponse,
    transferOptionId: a.responses.transferOptionId,
  };
  if (canonicalReportJson(a.responses) !== canonicalReportJson(responses)) return { valid: false, error: 'LESSON_APPLIED_RESPONSE_CANONICAL_MISMATCH' };
  const grading = gradeTomo01LessonApplied(definition, responses);
  const expectedId = `tomo01-applied:${hashReportPayload({ activityId, definitionHash: a.definitionHash, attemptSeed: a.attemptSeed, responses }).slice(0, 32)}`;
  if (evidence.id !== expectedId || evidence.status !== (grading.passed ? 'PASSED' : 'FAILED') || evidence.scorePct !== grading.scorePct
    || canonicalReportJson(a.grading) !== canonicalReportJson(grading)) return { valid: false, error: 'LESSON_APPLIED_RECOMPUTE_MISMATCH' };
  if (a.remediation !== definition.remediation || canonicalReportJson(a.evidenceCriteria) !== canonicalReportJson(definition.evidenceCriteria) || a.historicalOnly !== false
    || evidence.provenance !== 'DERIVED' || evidence.scope !== 'NOT_APPLICABLE' || evidence.machineId !== null || evidence.experimentId !== null
    || evidence.source !== `EvoTomo01LessonApplied@${TOMO_01_PACK_VERSION}` || evidence.verificationMethod !== 'LESSON_APPLIED_STRUCTURED_REPLAY_SHA256_V1'
    || evidence.error !== (grading.passed ? null : 'LESSON_APPLIED_REINFORCEMENT_REQUIRED')
    || canonicalReportJson(evidence.competencyIds) !== canonicalReportJson(lesson.competencyIds)) return { valid: false, error: 'LESSON_APPLIED_ENVELOPE_MISMATCH' };
  return { valid: true, error: null };
}
