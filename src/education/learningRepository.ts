import { EVO_CURRICULUM } from './curriculumBlueprint';
import { EVO_EDUCATION_SCHEMA_VERSION, EVO_LEARNING_STORAGE_KEY, type EvoCurriculum, type LearnerProfile, type LearningEvidence } from './contracts';
import { createDefaultTomo01Journey, sanitizeTomo01Journey } from './tomo01/journeyEngine';

const MAX_EVIDENCE = 240;
const provenances = new Set(['SIMULATED', 'AGENT_REPORTED', 'BROWSER_REPORTED', 'USER_ENTERED', 'DERIVED', 'UNKNOWN']);
const statuses = new Set(['COMPLETED', 'PASSED', 'FAILED', 'INCONCLUSIVE', 'SUBMITTED', 'VERIFIED']);
const scopes = new Set(['NOT_APPLICABLE', 'SIMULATED', 'PHYSICAL']);
const kinds = new Set(['LESSON_COMPLETION', 'LESSON_CHECK', 'EXAM_COMPREHENSION', 'PRACTICE_RESULT', 'DIAGNOSTIC_RESULT', 'PROJECT_RESULT']);

export class LearningValidationError extends Error {}

export function validateLearningEvidence(evidence: LearningEvidence, curriculum: EvoCurriculum = EVO_CURRICULUM): void {
  if (!evidence || typeof evidence !== 'object' || !evidence.id?.trim() || !evidence.activityId?.trim()) throw new LearningValidationError('EVIDENCE_ID_REQUIRED');
  if (!kinds.has(evidence.kind) || !statuses.has(evidence.status) || !scopes.has(evidence.scope)) throw new LearningValidationError('EVIDENCE_ENUM_INVALID');
  if (typeof evidence.source !== 'string' || !evidence.source.trim() || typeof evidence.verificationMethod !== 'string' || !evidence.verificationMethod.trim()) throw new LearningValidationError('EVIDENCE_SOURCE_REQUIRED');
  if (!evidence.artifact || typeof evidence.artifact !== 'object' || Array.isArray(evidence.artifact)) throw new LearningValidationError('EVIDENCE_ARTIFACT_INVALID');
  if (!Array.isArray(evidence.competencyIds)) throw new LearningValidationError('EVIDENCE_COMPETENCY_REFERENCE_INVALID');
  if (!provenances.has(evidence.provenance)) throw new LearningValidationError('EVIDENCE_PROVENANCE_INVALID');
  if (evidence.scorePct !== null && (!Number.isFinite(evidence.scorePct) || evidence.scorePct < 0 || evidence.scorePct > 100)) throw new LearningValidationError('EVIDENCE_SCORE_INVALID');
  if (['PASSED', 'VERIFIED'].includes(evidence.status) && evidence.scorePct === null) throw new LearningValidationError('PASS_REQUIRES_NUMERIC_SCORE');
  if (evidence.scope === 'PHYSICAL' && !['AGENT_REPORTED', 'BROWSER_REPORTED'].includes(evidence.provenance)) throw new LearningValidationError('PHYSICAL_SCOPE_REQUIRES_PHYSICAL_PROVENANCE');
  if (evidence.provenance === 'SIMULATED' && evidence.scope === 'PHYSICAL') throw new LearningValidationError('SIMULATION_CANNOT_BECOME_PHYSICAL');
  if (!Number.isFinite(Date.parse(evidence.observedAtUtc))) throw new LearningValidationError('EVIDENCE_TIMESTAMP_INVALID');
  if (!evidence.competencyIds.length || evidence.competencyIds.some(id => !curriculum.competencies.some(item => item.id === id))) throw new LearningValidationError('EVIDENCE_COMPETENCY_REFERENCE_INVALID');
  const isLesson = curriculum.lessons.some(item => item.id === evidence.activityId);
  const isPractice = curriculum.practices.some(item => item.id === evidence.activityId);
  const isProject = curriculum.projects.some(item => item.id === evidence.activityId);
  const isExam = curriculum.assessments.some(item => item.examBankId === evidence.activityId);
  const isTomo01Check = evidence.activityId.startsWith('lesson:tomo-01:') && (evidence.activityId.endsWith(':check') || evidence.activityId.endsWith(':applied'))
    && curriculum.lessons.some(item => `${item.id}:check` === evidence.activityId || `${item.id}:applied` === evidence.activityId);
  if (isLesson && evidence.kind !== 'LESSON_COMPLETION') throw new LearningValidationError('EVIDENCE_KIND_ACTIVITY_MISMATCH');
  if (evidence.kind === 'LESSON_CHECK' && !isTomo01Check) throw new LearningValidationError('LESSON_CHECK_NOT_REGISTERED');
  if (isPractice && !['PRACTICE_RESULT', 'DIAGNOSTIC_RESULT'].includes(evidence.kind)) throw new LearningValidationError('EVIDENCE_KIND_ACTIVITY_MISMATCH');
  if (isProject && evidence.kind !== 'PROJECT_RESULT') throw new LearningValidationError('EVIDENCE_KIND_ACTIVITY_MISMATCH');
  if (evidence.kind === 'EXAM_COMPREHENSION' && (!isExam || evidence.scope !== 'NOT_APPLICABLE')) throw new LearningValidationError('EXAM_EVIDENCE_MUST_BE_COMPREHENSION_ONLY');
  if (!isLesson && !isPractice && !isProject && !isTomo01Check && !(evidence.kind === 'EXAM_COMPREHENSION' && isExam)) throw new LearningValidationError(`EVIDENCE_ACTIVITY_NOT_REGISTERED:${evidence.activityId}`);
}

function validProfile(value: unknown, learnerId: string): value is LearnerProfile {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<LearnerProfile>;
  return item.schemaVersion === EVO_EDUCATION_SCHEMA_VERSION && item.learnerId === learnerId
    && Array.isArray(item.activeSpecializationIds) && Array.isArray(item.evidence);
}

export class EvoLearningRepository {
  constructor(private readonly storage: Storage | null = typeof localStorage !== 'undefined' ? localStorage : null) {}
  keyFor(learnerId: string) { return `${EVO_LEARNING_STORAGE_KEY}:${learnerId}`; }

  load(learnerId: string, onError?: (message: string) => void): LearnerProfile {
    const nowUtc = new Date().toISOString();
    const empty: LearnerProfile = { schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, learnerId, activeSpecializationIds: ['spec-hardware-engineering'], evidence: [], updatedAtUtc: nowUtc, journey: { tomo01: createDefaultTomo01Journey(nowUtc) } };
    if (!this.storage) return empty;
    const key = this.keyFor(learnerId);
    try {
      const raw = this.storage.getItem(key);
      if (!raw) return empty;
      const parsed: unknown = JSON.parse(raw);
      if (!validProfile(parsed, learnerId)) throw new Error('LEARNING_SCHEMA_OR_LEARNER_MISMATCH');
      const evidence = parsed.evidence.filter(item => {
        try { validateLearningEvidence(item); return true; } catch { return false; }
      });
      if (evidence.length !== parsed.evidence.length) onError?.('Se descartaron evidencias con contrato inválido; el original se preservó en cuarentena.');
      if (evidence.length !== parsed.evidence.length) this.storage.setItem(`${key}:quarantine`, raw);
      const activeSpecializationIds = parsed.activeSpecializationIds.filter(id => typeof id === 'string' && EVO_CURRICULUM.specializations.some(spec => spec.id === id));
      return { ...parsed, activeSpecializationIds: activeSpecializationIds.length ? [...new Set(activeSpecializationIds)] : ['spec-hardware-engineering'], evidence: evidence.slice(0, MAX_EVIDENCE), journey: { tomo01: sanitizeTomo01Journey(parsed.journey?.tomo01) } };
    } catch (error) {
      try { this.storage.setItem(`${key}:quarantine`, this.storage.getItem(key) || ''); } catch {}
      onError?.(error instanceof Error ? error.message : 'LEARNING_STORAGE_CORRUPT');
      return empty;
    }
  }

  save(profile: LearnerProfile): void {
    if (!this.storage) return;
    profile.evidence.forEach(item => validateLearningEvidence(item));
    this.storage.setItem(this.keyFor(profile.learnerId), JSON.stringify({ ...profile, evidence: profile.evidence.slice(0, MAX_EVIDENCE) }));
  }

  upsertEvidence(profile: LearnerProfile, evidence: LearningEvidence, nowUtc = new Date().toISOString()): LearnerProfile {
    validateLearningEvidence(evidence);
    const existing = profile.evidence.findIndex(item => item.id === evidence.id);
    const list = [...profile.evidence];
    if (existing >= 0) list[existing] = evidence;
    else list.unshift(evidence);
    const next: LearnerProfile = { ...profile, evidence: list.slice(0, MAX_EVIDENCE), updatedAtUtc: nowUtc };
    this.save(next);
    return next;
  }
}
