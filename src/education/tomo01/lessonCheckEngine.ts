import type { CurriculumLesson, LearningEvidence } from '../contracts';
import { hashReportPayload } from '../../services/reportIntegrity';
import { createExamAttemptSeed } from '../assessmentEngine';
import { TOMO_01_PACK_VERSION, tomo01CheckActivityId } from './tomo01Pack';

export const TOMO01_LESSON_CHECK_SCHEMA = 'EVO_TOMO01_LESSON_CHECK_V1' as const;

export function submitTomo01LessonCheck(
  lesson: CurriculumLesson,
  selectedOptionId: string,
  context: { workspaceSessionId: string; attemptSeed?: string; nowUtc?: string },
): LearningEvidence {
  const check = lesson.knowledgeCheck;
  if (!check || !lesson.id.startsWith('lesson:tomo-01:')) throw new Error('TOMO01_LESSON_CHECK_NOT_REGISTERED');
  if (!check.options.some(option => option.id === selectedOptionId)) throw new Error('LESSON_CHECK_OPTION_UNKNOWN');
  const attemptSeed = context.attemptSeed || createExamAttemptSeed(check.id);
  const nowUtc = context.nowUtc || new Date().toISOString();
  const correct = selectedOptionId === check.correctOptionId;
  const checkHash = hashReportPayload(check);
  return {
    id: `tomo01-check:${hashReportPayload({ lessonId: lesson.id, checkHash, attemptSeed, selectedOptionId }).slice(0, 32)}`,
    activityId: tomo01CheckActivityId(lesson.id), kind: 'LESSON_CHECK', status: correct ? 'PASSED' : 'FAILED', scorePct: correct ? 100 : 0,
    competencyIds: lesson.competencyIds, provenance: 'DERIVED', scope: 'NOT_APPLICABLE', observedAtUtc: nowUtc,
    source: `EvoTomo01LessonCheck@${TOMO_01_PACK_VERSION}`, verificationMethod: 'LESSON_CHECK_REPLAY_SHA256_V1',
    machineId: null, workspaceSessionId: context.workspaceSessionId, experimentId: null,
    artifact: {
      schemaVersion: TOMO01_LESSON_CHECK_SCHEMA, packVersion: TOMO_01_PACK_VERSION, lessonId: lesson.id,
      checkId: check.id, checkHash, attemptSeed, selectedOptionId, correct,
      rationale: check.rationale, remediation: check.remediation,
      selectedExplanation: check.options.find(option => option.id === selectedOptionId)?.explanation || null,
    },
    error: correct ? null : 'LESSON_REINFORCEMENT_REQUIRED',
  };
}

export function replayTomo01LessonCheck(evidence: LearningEvidence, lesson: CurriculumLesson | null): { valid: boolean; error: string | null } {
  if (!lesson?.knowledgeCheck || evidence.kind !== 'LESSON_CHECK' || evidence.activityId !== tomo01CheckActivityId(lesson.id)) return { valid: false, error: 'LESSON_CHECK_ACTIVITY_MISMATCH' };
  const a = evidence.artifact as any;
  if (a.schemaVersion !== TOMO01_LESSON_CHECK_SCHEMA || a.packVersion !== TOMO_01_PACK_VERSION || a.checkId !== lesson.knowledgeCheck.id) return { valid: false, error: 'LESSON_CHECK_VERSION_MISMATCH' };
  const checkHash = hashReportPayload(lesson.knowledgeCheck);
  if (a.checkHash !== checkHash || a.lessonId !== lesson.id || typeof a.attemptSeed !== 'string') return { valid: false, error: 'LESSON_CHECK_HASH_MISMATCH' };
  const option = lesson.knowledgeCheck.options.find(item => item.id === a.selectedOptionId);
  if (!option) return { valid: false, error: 'LESSON_CHECK_OPTION_UNKNOWN' };
  const correct = option.id === lesson.knowledgeCheck.correctOptionId;
  const expectedId = `tomo01-check:${hashReportPayload({ lessonId: lesson.id, checkHash, attemptSeed: a.attemptSeed, selectedOptionId: option.id }).slice(0, 32)}`;
  if (evidence.id !== expectedId || evidence.status !== (correct ? 'PASSED' : 'FAILED') || evidence.scorePct !== (correct ? 100 : 0) || a.correct !== correct) return { valid: false, error: 'LESSON_CHECK_RECOMPUTE_MISMATCH' };
  if (a.rationale !== lesson.knowledgeCheck.rationale || a.remediation !== lesson.knowledgeCheck.remediation || a.selectedExplanation !== option.explanation
    || evidence.provenance !== 'DERIVED' || evidence.scope !== 'NOT_APPLICABLE' || evidence.machineId !== null || evidence.experimentId !== null
    || evidence.source !== `EvoTomo01LessonCheck@${TOMO_01_PACK_VERSION}` || evidence.verificationMethod !== 'LESSON_CHECK_REPLAY_SHA256_V1'
    || evidence.error !== (correct ? null : 'LESSON_REINFORCEMENT_REQUIRED')
    || JSON.stringify(evidence.competencyIds) !== JSON.stringify(lesson.competencyIds)) return { valid: false, error: 'LESSON_CHECK_ENVELOPE_RECOMPUTE_MISMATCH' };
  return { valid: true, error: null };
}
