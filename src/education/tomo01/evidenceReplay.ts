import type { EvoCurriculum, LearningEvidence } from '../contracts';
import { replayTomo01LabEvidence, TOMO01_LAB_EVIDENCE_SCHEMA } from './labEngine';
import { replayTomo01LabExperimentEvidence, TOMO01_EXPERIMENT_SCHEMA } from './labExperimentEngine';
import { replayTomo01LessonCheck } from './lessonCheckEngine';
import { replayTomo01LessonApplied, TOMO01_LESSON_APPLIED_SCHEMA } from './lessonAppliedEngine';
import { replayTomo01ToolEvidence, TOMO01_TOOL_RESULT_SCHEMA } from './toolResultEngine';
import { replayTomo01CapstoneEvidence, TOMO01_CAPSTONE_SCHEMA } from './capstoneEngine';
import { replayTomo01CapstoneV2Evidence, TOMO01_CAPSTONE_V2_SCHEMA } from './capstoneV2Engine';
import { TOMO_01_PACK_VERSION } from './tomo01Pack';

/** Historical integrity gate: recomputes the artifact under its own registered schema. */
export function isTomo01EvidenceValid(
  evidence: LearningEvidence,
  curriculum: EvoCurriculum,
  allEvidence: LearningEvidence[] = [evidence],
): boolean {
  if (evidence.kind === 'EXAM_COMPREHENSION' && evidence.activityId === 'tomo-01') {
    return evidence.artifact?.replayVerified === true && evidence.artifact?.bankVersion === TOMO_01_PACK_VERSION
      && evidence.artifact?.historicalOnly === false && evidence.error === null;
  }
  if (evidence.kind === 'LESSON_CHECK' && evidence.activityId.startsWith('lesson:tomo-01:')) {
    if (evidence.activityId.endsWith(':applied')) {
      const lessonId = evidence.activityId.replace(/:applied$/, '');
      return replayTomo01LessonApplied(evidence, curriculum.lessons.find(item => item.id === lessonId) || null).valid;
    }
    const lessonId = evidence.activityId.replace(/:check$/, '');
    return replayTomo01LessonCheck(evidence, curriculum.lessons.find(item => item.id === lessonId) || null).valid;
  }
  if (evidence.kind === 'DIAGNOSTIC_RESULT' && evidence.artifact?.schemaVersion === TOMO01_TOOL_RESULT_SCHEMA) return replayTomo01ToolEvidence(evidence).valid;
  if (evidence.kind === 'PRACTICE_RESULT' && evidence.activityId.startsWith('practice:tomo-01:')) {
    if (evidence.artifact?.schemaVersion === TOMO01_EXPERIMENT_SCHEMA) return replayTomo01LabExperimentEvidence(evidence).valid;
    if (evidence.artifact?.schemaVersion === TOMO01_LAB_EVIDENCE_SCHEMA) return replayTomo01LabEvidence(evidence).valid;
    return false;
  }
  if (evidence.kind === 'PROJECT_RESULT' && evidence.activityId === 'project:tomo-01-integral') {
    if (evidence.artifact?.schemaVersion === TOMO01_CAPSTONE_V2_SCHEMA) return replayTomo01CapstoneV2Evidence(evidence, curriculum.projects.find(item => item.id === evidence.activityId) || null, allEvidence).valid;
    return replayTomo01CapstoneEvidence(evidence, curriculum.projects.find(item => item.id === evidence.activityId) || null, allEvidence).valid;
  }
  return true;
}

/**
 * Current-curriculum eligibility is deliberately stricter than historical readability.
 * V1 static labs and V1 capstones remain replayable/exportable, but cannot satisfy the
 * parametric A/B protocol or the nine-experiment chain introduced by the current mandate.
 */
export function isTomo01EvidenceCurrentEligible(
  evidence: LearningEvidence,
  curriculum: EvoCurriculum,
  allEvidence: LearningEvidence[] = [evidence],
): boolean {
  if (!isTomo01EvidenceValid(evidence, curriculum, allEvidence)) return false;
  if (evidence.source === 'legacy:tomo01Progress' || evidence.artifact?.historicalOnly === true) return false;
  if (evidence.kind === 'PRACTICE_RESULT' && evidence.activityId.startsWith('practice:tomo-01:')) {
    return evidence.artifact?.schemaVersion === TOMO01_EXPERIMENT_SCHEMA && evidence.status === 'PASSED' && evidence.artifact?.accreditsPractice === true;
  }
  if (evidence.kind === 'PROJECT_RESULT' && evidence.activityId === 'project:tomo-01-integral') {
    return evidence.artifact?.schemaVersion === TOMO01_CAPSTONE_V2_SCHEMA;
  }
  if (evidence.kind === 'LESSON_CHECK' && evidence.activityId.endsWith(':applied')) {
    return evidence.artifact?.schemaVersion === TOMO01_LESSON_APPLIED_SCHEMA;
  }
  if (evidence.kind === 'PROJECT_RESULT' && evidence.artifact?.schemaVersion === TOMO01_CAPSTONE_SCHEMA) return false;
  return true;
}

export function tomo01EvidenceEligibilityLabel(evidence: LearningEvidence): string | null {
  if (evidence.source === 'legacy:tomo01Progress') return 'Lectura clásica histórica · no acredita ni desbloquea Academy';
  if (evidence.artifact?.schemaVersion === TOMO01_LAB_EVIDENCE_SCHEMA) return 'Histórico V1 íntegro · no acredita el banco paramétrico actual';
  if (evidence.artifact?.schemaVersion === TOMO01_CAPSTONE_SCHEMA) return 'Histórico V1 íntegro · no acredita el Capstone V2 actual';
  return null;
}
