import type { CurriculumProject, LearningEvidence } from '../contracts';
import { evaluateTechnicalPassportReadiness, sanitizeTechnicalPassportV2, type TechnicalPassportV2 } from '../../services/technicalPassportV2';
import { canonicalReportJson, hashReportPayload } from '../../services/reportIntegrity';
import { createExamAttemptSeed } from '../assessmentEngine';
import { TOMO01_PRACTICES, TOMO_01_PACK_VERSION, TOMO_01_PROJECT_ID } from './tomo01Pack';
import { replayTomo01LabEvidence } from './labEngine';

export const TOMO01_CAPSTONE_SCHEMA = 'EVO_TOMO01_CAPSTONE_V1' as const;

export interface Tomo01CapstoneSubmission {
  passport: TechnicalPassportV2;
  systemModel: '' | 'CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS' | 'PSU_REDUCTIONIST_MODEL' | 'WINDOWS_IGNORED_MODEL';
  primaryLimit: '' | 'RAM_COMMIT_PRESSURE' | 'GPU_COMPUTE' | 'PCIE_LINK' | 'PSU_FAILURE';
  contributingResources: string[];
  optionA: '' | 'PROXY_WORKFLOW' | 'DISABLE_PAGE_FILE' | 'REPLACE_ALL_PARTS';
  optionB: '' | 'COMPATIBLE_RAM_UPGRADE' | 'MAXIMUM_OVERCLOCK' | 'RANDOM_WINDOWS_REINSTALL';
  unknownPolicy: '' | 'PRESERVE_AND_VERIFY' | 'REPLACE_WITH_CATALOG_DEFAULTS';
  acceptanceP95Ms: number | null;
  retestSamples: number | null;
  rollback: '' | 'SNAPSHOT_AND_BASE_PROFILE' | 'NO_ROLLBACK';
  nextTomo02: '' | 'BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS' | 'SKIP_WINDOWS_MODEL';
  rationale: string;
  acceptsScopeLimit: boolean;
}
export interface CapstoneGrading {
  scorePct: number;
  rubricSatisfied: boolean;
  verified: boolean;
  pendingReasons: string[];
  criterionScores: Record<string, { earned: number; max: number; feedback: string }>;
}

function validTomo01Exam(evidence: LearningEvidence[]): LearningEvidence | null {
  return evidence.find(item => item.activityId === 'tomo-01' && item.kind === 'EXAM_COMPREHENSION' && item.status === 'PASSED'
    && item.artifact?.replayVerified === true && item.artifact?.bankVersion === TOMO_01_PACK_VERSION && item.artifact?.historicalOnly === false) || null;
}
export function validTomo01LabChain(evidence: LearningEvidence[]): LearningEvidence[] {
  return TOMO01_PRACTICES.map(practice => evidence.find(item => item.activityId === practice.id && item.status === 'PASSED' && replayTomo01LabEvidence(item).valid)).filter((item): item is LearningEvidence => Boolean(item));
}

export function gradeTomo01Capstone(
  project: CurriculumProject,
  submission: Tomo01CapstoneSubmission,
  priorEvidence: LearningEvidence[],
  nowMs = Date.now(),
): CapstoneGrading {
  if (project.id !== TOMO_01_PROJECT_ID) throw new Error('CAPSTONE_PROJECT_MISMATCH');
  const passport = sanitizeTechnicalPassportV2(submission.passport, nowMs);
  const readiness = passport ? evaluateTechnicalPassportReadiness(passport, nowMs) : null;
  const labs = validTomo01LabChain(priorEvidence);
  const exam = validTomo01Exam(priorEvidence);
  const rationale = submission.rationale.trim();
  const concepts = [
    /edici|4k|timeline|stream/i,
    /procedencia|evidencia|unknown|pasaporte/i,
    /retest|a\/b|p95|criterio de aceptaci/i,
    /tomo\s*02|windows|kernel|driver/i,
    /simulad|f[ií]sico|real|alcance/i,
  ];
  const rationaleOk = rationale.length >= 220 && concepts.every(pattern => pattern.test(rationale));
  const resourcesOk = submission.contributingResources.length === 2 && ['RAM', 'STORAGE'].every(id => submission.contributingResources.includes(id));
  const criterionScores: CapstoneGrading['criterionScores'] = {
    model: { earned: submission.systemModel === 'CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS' ? 15 : 0, max: 15, feedback: 'El modelo debe conservar cómputo, memoria, presentación, almacenamiento, plataforma y Windows como cadena.' },
    subsystems: { earned: (submission.primaryLimit === 'RAM_COMMIT_PRESSURE' ? 10 : 0) + (resourcesOk ? 15 : 0), max: 25, feedback: 'El caso muestra presión RAM/commit con espera de almacenamiento asociada; GPU al 55% no sostiene límite de cómputo GPU.' },
    provenance: { earned: (readiness?.readyForSimulatedHandoff ? 10 : 0) + (submission.unknownPolicy === 'PRESERVE_AND_VERIFY' && submission.acceptsScopeLimit ? 10 : 0), max: 20, feedback: 'Pasaporte listo o UNKNOWN justificado, sin reemplazar ausencias por catálogo ni promover SIMULATED a físico.' },
    experiment: {
      earned: (submission.optionA === 'PROXY_WORKFLOW' && submission.optionB === 'COMPATIBLE_RAM_UPGRADE' ? 10 : 0)
        + (submission.acceptanceP95Ms === 2000 ? 5 : 0) + (Number.isInteger(submission.retestSamples) && (submission.retestSamples || 0) >= 5 ? 5 : 0)
        + (submission.rollback === 'SNAPSHOT_AND_BASE_PROFILE' ? 5 : 0),
      max: 25, feedback: 'Comparar flujo proxy vs upgrade compatible, p95≤2000 ms, ≥5 retests y rollback.',
    },
    transfer: { earned: (submission.nextTomo02 === 'BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS' ? 5 : 0) + (rationaleOk ? 10 : 0), max: 15, feedback: 'La síntesis (≥220 caracteres) conecta carga 4K, evidencia, retest, alcance y diagnóstico Windows del Tomo 02.' },
  };
  const scorePct = Object.values(criterionScores).reduce((sum, item) => sum + item.earned, 0);
  const rubricSatisfied = scorePct >= 80 && Object.values(criterionScores).every(item => item.earned >= item.max * 0.6);
  const pendingReasons = [
    ...(labs.length === TOMO01_PRACTICES.length ? [] : [`Faltan ${TOMO01_PRACTICES.length - labs.length} laboratorios con replay PASSED.`]),
    ...(exam ? [] : ['Falta examen Tomo 01 v2 con replay PASSED ≥80%.']),
    ...(readiness?.readyForSimulatedHandoff ? [] : ['Pasaporte V2 incompleto o sin UNKNOWN justificado.']),
  ];
  return { scorePct, rubricSatisfied, verified: rubricSatisfied && pendingReasons.length === 0, pendingReasons, criterionScores };
}

export function createTomo01CapstoneEvidence(input: {
  project: CurriculumProject;
  submission: Tomo01CapstoneSubmission;
  priorEvidence: LearningEvidence[];
  workspaceSessionId: string;
  attemptSeed?: string;
  nowUtc?: string;
}): LearningEvidence {
  const nowUtc = input.nowUtc || new Date().toISOString();
  const attemptSeed = input.attemptSeed || createExamAttemptSeed(input.project.id);
  const passport = sanitizeTechnicalPassportV2(input.submission.passport, Date.parse(nowUtc));
  if (!passport) throw new Error('CAPSTONE_PASSPORT_INVALID');
  const submission = { ...input.submission, passport };
  const grading = gradeTomo01Capstone(input.project, submission, input.priorEvidence, Date.parse(nowUtc));
  const labs = validTomo01LabChain(input.priorEvidence);
  const exam = validTomo01Exam(input.priorEvidence);
  const readiness = evaluateTechnicalPassportReadiness(passport, Date.parse(nowUtc));
  const physical = readiness.physicalLiveEligible && labs.length === TOMO01_PRACTICES.length && labs.every(item => item.scope === 'PHYSICAL');
  const submissionHash = hashReportPayload(submission);
  const prerequisiteEvidenceIds = [...labs.map(item => item.id), ...(exam ? [exam.id] : [])];
  return {
    id: `tomo01-capstone:${hashReportPayload({ attemptSeed, submissionHash }).slice(0, 32)}`,
    activityId: input.project.id, kind: 'PROJECT_RESULT', status: grading.verified ? 'VERIFIED' : 'SUBMITTED', scorePct: grading.scorePct,
    competencyIds: input.project.competencyIds, provenance: physical ? 'AGENT_REPORTED' : 'SIMULATED', scope: physical ? 'PHYSICAL' : 'SIMULATED',
    observedAtUtc: nowUtc, source: `EvoTomo01Capstone@${TOMO_01_PACK_VERSION}`,
    verificationMethod: 'TOMO01_CAPSTONE_RUBRIC_REPLAY_SHA256_V1', machineId: physical ? passport.identity.machineId : null,
    workspaceSessionId: input.workspaceSessionId, experimentId: `tomo01-capstone:${submissionHash.slice(0, 20)}`,
    artifact: {
      schemaVersion: TOMO01_CAPSTONE_SCHEMA, packVersion: TOMO_01_PACK_VERSION, attemptSeed, submissionHash,
      definitionHash: hashReportPayload(input.project), submission, grading, prerequisiteEvidenceIds,
      passportReadiness: readiness,
      outcomeScope: physical ? 'PHYSICAL_VALIDATED' : 'SIMULATION_VALIDATED',
    },
    error: grading.verified ? null : [...grading.pendingReasons, ...(grading.rubricSatisfied ? [] : ['CAPSTONE_RUBRIC_OR_CRITICAL_CRITERION_BELOW_THRESHOLD'])].join('|') || null,
  };
}

export function replayTomo01CapstoneEvidence(evidence: LearningEvidence, project: CurriculumProject | null, currentEvidence: LearningEvidence[]): { valid: boolean; error: string | null; pending?: boolean } {
  if (!project || project.id !== TOMO_01_PROJECT_ID || evidence.kind !== 'PROJECT_RESULT') return { valid: false, error: 'CAPSTONE_PROJECT_NOT_REGISTERED' };
  const a = evidence.artifact as any;
  if (a.schemaVersion !== TOMO01_CAPSTONE_SCHEMA || a.packVersion !== TOMO_01_PACK_VERSION || a.definitionHash !== hashReportPayload(project)) return { valid: false, error: 'CAPSTONE_VERSION_OR_DEFINITION_MISMATCH' };
  const submission = a.submission as Tomo01CapstoneSubmission | undefined;
  if (!submission || typeof a.attemptSeed !== 'string') return { valid: false, error: 'CAPSTONE_REPLAY_PAYLOAD_INCOMPLETE' };
  const submissionHash = hashReportPayload(submission);
  if (a.submissionHash !== submissionHash || evidence.id !== `tomo01-capstone:${hashReportPayload({ attemptSeed: a.attemptSeed, submissionHash }).slice(0, 32)}`) return { valid: false, error: 'CAPSTONE_SUBMISSION_INTEGRITY_MISMATCH' };
  // Recompute the intrinsic rubric against the artifact; current prerequisites are evaluated separately below.
  const intrinsic = gradeTomo01Capstone(project, submission, [], Date.parse(evidence.observedAtUtc));
  const historicalLabs = validTomo01LabChain(currentEvidence);
  const historicalExam = validTomo01Exam(currentEvidence);
  const pendingReasons = [
    ...(historicalLabs.length === TOMO01_PRACTICES.length ? [] : [`Faltan ${TOMO01_PRACTICES.length - historicalLabs.length} laboratorios con replay PASSED.`]),
    ...(historicalExam ? [] : ['Falta examen Tomo 01 v2 con replay PASSED ≥80%.']),
    ...intrinsic.pendingReasons.filter(reason => !reason.startsWith('Faltan ') && !reason.startsWith('Falta examen ')),
  ];
  const recomputed: CapstoneGrading = { ...intrinsic, pendingReasons, verified: intrinsic.rubricSatisfied && pendingReasons.length === 0 };
  if (evidence.scorePct !== recomputed.scorePct || canonicalReportJson(a.grading) !== canonicalReportJson(recomputed)) return { valid: false, error: 'CAPSTONE_RUBRIC_RECOMPUTE_MISMATCH' };
  const expectedIds = [...historicalLabs.map(item => item.id), ...(historicalExam ? [historicalExam.id] : [])];
  if (canonicalReportJson(a.prerequisiteEvidenceIds) !== canonicalReportJson(expectedIds)) return { valid: false, error: 'CAPSTONE_PREREQUISITE_CHAIN_CHANGED' };
  const expectedStatus = recomputed.verified ? 'VERIFIED' : 'SUBMITTED';
  if (evidence.status !== expectedStatus) return { valid: false, error: evidence.status === 'VERIFIED' ? 'CAPSTONE_VERIFIED_WITHOUT_CURRENT_PREREQUISITES' : 'CAPSTONE_STATUS_STALE', pending: intrinsic.rubricSatisfied && !recomputed.verified };
  const expectedReadiness = evaluateTechnicalPassportReadiness(submission.passport, Date.parse(evidence.observedAtUtc));
  const physical = expectedReadiness.physicalLiveEligible && historicalLabs.length === TOMO01_PRACTICES.length && historicalLabs.every(item => item.scope === 'PHYSICAL');
  const expectedError = recomputed.verified ? null : [...recomputed.pendingReasons, ...(recomputed.rubricSatisfied ? [] : ['CAPSTONE_RUBRIC_OR_CRITICAL_CRITERION_BELOW_THRESHOLD'])].join('|') || null;
  if (canonicalReportJson(a.passportReadiness) !== canonicalReportJson(expectedReadiness)
    || a.outcomeScope !== (physical ? 'PHYSICAL_VALIDATED' : 'SIMULATION_VALIDATED')
    || evidence.scope !== (physical ? 'PHYSICAL' : 'SIMULATED') || evidence.provenance !== (physical ? 'AGENT_REPORTED' : 'SIMULATED')
    || evidence.machineId !== (physical ? submission.passport.identity.machineId : null)
    || evidence.experimentId !== `tomo01-capstone:${submissionHash.slice(0, 20)}`
    || evidence.source !== `EvoTomo01Capstone@${TOMO_01_PACK_VERSION}` || evidence.verificationMethod !== 'TOMO01_CAPSTONE_RUBRIC_REPLAY_SHA256_V1'
    || canonicalReportJson(evidence.competencyIds) !== canonicalReportJson(project.competencyIds) || evidence.error !== expectedError) return { valid: false, error: 'CAPSTONE_ENVELOPE_RECOMPUTE_MISMATCH' };
  return { valid: true, error: null, pending: !recomputed.verified && intrinsic.rubricSatisfied };
}
