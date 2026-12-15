import {
  isChapter01Complete, isChapter02Complete, isChapter03Complete, isChapter04Complete,
  isChapter05Complete, isChapter06Complete, isChapter07Complete,
} from '../utils/tomo01Progress';
import { EVO_CURRICULUM } from './curriculumBlueprint';
import type { LearnerProfile, LearningEvidence } from './contracts';

export const TOMO01_LEGACY_COMPLETION_CHECKS = [
  isChapter01Complete, isChapter02Complete, isChapter03Complete, isChapter04Complete,
  isChapter05Complete, isChapter06Complete, isChapter07Complete,
];

/** Pure, idempotent projection. Legacy flags are read-only inputs and never become mastery evidence. */
export function projectLegacyTomo01Completions(
  profile: LearnerProfile,
  nowUtc: string,
  checks: ReadonlyArray<() => boolean> = TOMO01_LEGACY_COMPLETION_CHECKS,
): { profile: LearnerProfile; added: LearningEvidence[] } {
  const added = checks.flatMap((check, index): LearningEvidence[] => {
    let complete = false;
    try { complete = check(); } catch { complete = false; }
    if (!complete) return [];
    const number = String(index + 1).padStart(2, '0');
    const activityId = `unit:tomo-01:${number}:lesson:reader`;
    const id = `legacy-lesson:${activityId}`;
    if (profile.evidence.some(existing => existing.id === id)) return [];
    return [{
      id, activityId, kind: 'LESSON_COMPLETION', status: 'COMPLETED', scorePct: null,
      competencyIds: EVO_CURRICULUM.units.find(unit => unit.id === `unit:tomo-01:${number}`)?.competencyIds || ['comp-hardware-topology'],
      provenance: 'UNKNOWN', scope: 'NOT_APPLICABLE', observedAtUtc: nowUtc,
      source: 'legacy:tomo01Progress', verificationMethod: 'LEGACY_COMPLETION_FLAG_NO_TIMESTAMP',
      machineId: null, workspaceSessionId: null, experimentId: null,
      artifact: { historicalOnly: true, currentEligible: false, note: 'Lectura clásica histórica; no acredita ni desbloquea Academy ni conoce la fecha original.' }, error: null,
    }];
  });
  if (!added.length) return { profile, added };
  return { profile: { ...profile, evidence: [...added.reverse(), ...profile.evidence], updatedAtUtc: nowUtc }, added };
}
