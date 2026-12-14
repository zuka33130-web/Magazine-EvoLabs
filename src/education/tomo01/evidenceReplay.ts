import type { EvoCurriculum, LearningEvidence } from '../contracts';
import { replayTomo01LabEvidence } from './labEngine';
import { replayTomo01LessonCheck } from './lessonCheckEngine';
import { replayTomo01CapstoneEvidence } from './capstoneEngine';
import { TOMO_01_PACK_VERSION } from './tomo01Pack';

/** Gate used by both the journey and EvoLearningEngine: stored flags never bypass recomputation. */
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
    const lessonId = evidence.activityId.replace(/:check$/, '');
    return replayTomo01LessonCheck(evidence, curriculum.lessons.find(item => item.id === lessonId) || null).valid;
  }
  if (evidence.kind === 'PRACTICE_RESULT' && evidence.activityId.startsWith('practice:tomo-01:')) return replayTomo01LabEvidence(evidence).valid;
  if (evidence.kind === 'PROJECT_RESULT' && evidence.activityId === 'project:tomo-01-integral') {
    return replayTomo01CapstoneEvidence(evidence, curriculum.projects.find(item => item.id === evidence.activityId) || null, allEvidence).valid;
  }
  return true;
}
