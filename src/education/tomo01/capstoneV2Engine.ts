import type { CurriculumProject, LearningEvidence } from '../contracts';
import type { Tomo01ModuleCode } from './packTypes';
import { evaluateTechnicalPassportReadiness, sanitizeTechnicalPassportV2, type TechnicalPassportV2 } from '../../services/technicalPassportV2';
import { canonicalReportJson, hashReportPayload } from '../../services/reportIntegrity';
import { createExamAttemptSeed } from '../assessmentEngine';
import { TOMO01_PRACTICES, TOMO_01_PACK_VERSION, TOMO_01_PROJECT_ID } from './tomo01Pack';
import { getTomo01Lab } from './labDefinitions';
import { replayTomo01LabExperimentEvidence, type LabExperimentArtifact } from './labExperimentEngine';

export const TOMO01_CAPSTONE_V2_SCHEMA = 'EVO_TOMO01_CAPSTONE_V2' as const;
export const TOMO01_CAPSTONE_V2_ENGINE_VERSION = '2.0.0' as const;
const MODULES: Tomo01ModuleCode[] = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'];
export const TOMO01_CAPSTONE_CAUSAL_SEQUENCE = ['WINDOWS_COMMIT_BUDGET', 'RAM_PRESSURE', 'STORAGE_STREAM_WAIT', 'TIMELINE_P95_SPIKE'] as const;
export const TOMO01_CAPSTONE_INVALIDATOR_IDS = ['CPU_NO_THERMAL_FLAG', 'GPU_55_NOT_COMPUTE_LIMIT', 'MEDIA_ERRORS_ZERO_NOT_ZERO_WAIT'] as const;
export const TOMO01_CAPSTONE_HANDOFF_IDS = ['PASSPORT_REVISION', 'NINE_RUN_HASHES', 'VISIBLE_UNKNOWN', 'ROLLBACK_PROFILE', 'FIVE_REPLICATES'] as const;
export const TOMO01_CAPSTONE_V2_RUBRIC = [
  { id: 'chain', points: 20, criterion: 'Cadena enlazada: nueve experimentos A–I + examen vigente, todos con replay' },
  { id: 'model', points: 10, criterion: 'Modelo funcional completo hardware + plataforma + Windows' },
  { id: 'sequence', points: 10, criterion: 'Secuencia causal ordenada desde presupuesto Windows hasta p95' },
  { id: 'alternatives', points: 10, criterion: 'Hipótesis rivales descartadas por datos y criterio de falsación' },
  { id: 'readout', points: 15, criterion: 'Lectura exacta de baseline, proxy, RAM y retorno desde Lab I' },
  { id: 'decision', points: 15, criterion: 'Criterio, réplicas y recomendación condicionada a los brazos que cumplen' },
  { id: 'recovery', points: 10, criterion: 'Rollback, puente Windows y checklist auditable de handoff' },
  { id: 'provenance', points: 10, criterion: 'Pasaporte listo, UNKNOWN preservados y alcance SIMULATION_VALIDATED' },
] as const;
export const TOMO01_CAPSTONE_V2_DEFINITION = {
  version: TOMO01_CAPSTONE_V2_ENGINE_VERSION,
  caseId: 'tomo01:integral-4k:parametric-handoff',
  rubric: TOMO01_CAPSTONE_V2_RUBRIC,
  causalSequence: TOMO01_CAPSTONE_CAUSAL_SEQUENCE,
  invalidatorIds: TOMO01_CAPSTONE_INVALIDATOR_IDS,
  handoffIds: TOMO01_CAPSTONE_HANDOFF_IDS,
  numericToleranceMs: 0.02,
  minimumScorePct: 80,
  physicalWindowsHardwareValidated: false,
} as const;

export interface Tomo01CapstoneV2Submission {
  passport: TechnicalPassportV2;
  labEvidenceByModule: Record<Tomo01ModuleCode, string>;
  examEvidenceId: string;
  systemModel: '' | 'CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS' | 'PSU_REDUCTIONIST_MODEL' | 'WINDOWS_IGNORED_MODEL';
  causalSequence: string[];
  invalidatorIds: string[];
  falsificationId: '' | 'CONTROLLED_CONTRADICTION' | 'BEST_SINGLE_RUN' | 'MORE_BUDGET_WITHOUT_TEST';
  baselineP95Ms: number | string | null;
  proxyP95Ms: number | string | null;
  ramP95Ms: number | string | null;
  returnP95Ms: number | string | null;
  acceptanceP95Ms: number | string | null;
  retestSamples: number | string | null;
  recommendedArm: '' | 'PROXY' | 'RAM' | 'INCONCLUSIVE';
  secondaryPlan: '' | 'RAM_IF_PROXY_UNSUSTAINED' | 'PROXY_AFTER_RAM' | 'REPROFILE_IO_BEFORE_PURCHASE' | 'STACK_BOTH_WITHOUT_ATTRIBUTION';
  unknownPolicy: '' | 'PRESERVE_AND_VERIFY' | 'REPLACE_WITH_CATALOG_DEFAULTS';
  rollback: '' | 'SNAPSHOT_AND_BASE_PROFILE' | 'NO_ROLLBACK';
  nextTomo02: '' | 'BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS' | 'SKIP_WINDOWS_MODEL';
  handoffChecklist: string[];
  acceptsScopeLimit: boolean;
  /** Professional free-text handoff note. Bound into the hash, deliberately not keyword-scored. */
  handoffNote: string;
}
export interface CapstoneV2ChainProjection {
  labs: Array<{ moduleCode: Tomo01ModuleCode; activityId: string; evidenceId: string; scorePct: number; artifactHash: string; runHashes: string[] }>;
  exam: { evidenceId: string; scorePct: number; artifactHash: string } | null;
  labIReadout: { baselineP95Ms: number; proxyP95Ms: number; ramP95Ms: number; returnP95Ms: number; acceptanceP95Ms: number; retestSamples: number } | null;
}
export interface CapstoneV2Grading {
  scorePct: number; rubricSatisfied: boolean; verified: boolean; pendingReasons: string[];
  criterionScores: Record<string, { earned: number; max: number; correct: boolean; feedback: string }>;
}
const sameSet = (actual: string[], expected: readonly string[]) => actual.length === expected.length && new Set(actual).size === actual.length && expected.every(id => actual.includes(id));
const numeric = (value: number | string | null): number => typeof value === 'number' ? value : typeof value === 'string' && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim().replace(',', '.')) ? Number(value.trim().replace(',', '.')) : NaN;
const close = (actual: number | string | null, expected: number | undefined, tolerance = 0.02) => expected !== undefined && Number.isFinite(numeric(actual)) && Math.abs(numeric(actual) - expected) <= tolerance + Number.EPSILON;
function validExamById(evidence: LearningEvidence[], id: string): LearningEvidence | null {
  return evidence.find(item => item.id === id && item.activityId === 'tomo-01' && item.kind === 'EXAM_COMPREHENSION' && item.status === 'PASSED'
    && item.artifact?.replayVerified === true && item.artifact?.bankVersion === TOMO_01_PACK_VERSION && item.artifact?.historicalOnly === false && item.error === null) || null;
}
function validLabById(evidence: LearningEvidence[], moduleCode: Tomo01ModuleCode, id: string): LearningEvidence | null {
  const practice = TOMO01_PRACTICES.find(item => getTomo01Lab(item.id)?.moduleCode === moduleCode)!;
  return evidence.find(item => item.id === id && item.activityId === practice.id && item.kind === 'PRACTICE_RESULT' && item.status === 'PASSED'
    && item.artifact?.schemaVersion === 'EVO_TOMO01_EXPERIMENT_V1' && replayTomo01LabExperimentEvidence(item).valid) || null;
}
const record = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value));
const oneOf = <T extends string>(value: unknown, allowed: readonly T[]): value is T => typeof value === 'string' && allowed.includes(value as T);
const uniqueIds = (value: unknown, allowed: readonly string[]): value is string[] => Array.isArray(value) && value.length <= allowed.length
  && value.every(item => typeof item === 'string' && allowed.includes(item)) && new Set(value).size === value.length;
const validNumericInput = (value: unknown): value is number | string | null => {
  if (value === null) return true;
  if (typeof value !== 'number' && typeof value !== 'string') return false;
  const parsed = numeric(value as number | string);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 1e9;
};
const HEX64 = /^[a-f0-9]{64}$/;

/** Strict boundary for imported/localStorage Capstone payloads; unknown keys are never hashed as authority. */
export function sanitizeTomo01CapstoneV2Submission(value: unknown, nowMs = Date.now()): Tomo01CapstoneV2Submission | null {
  if (!record(value) || !record(value.labEvidenceByModule)) return null;
  const passport = sanitizeTechnicalPassportV2(value.passport, nowMs);
  const numericKeys = ['baselineP95Ms', 'proxyP95Ms', 'ramP95Ms', 'returnP95Ms', 'acceptanceP95Ms', 'retestSamples'] as const;
  if (!passport || !numericKeys.every(key => validNumericInput(value[key]))) return null;
  const retests = numeric(value.retestSamples as number | string | null);
  if (value.retestSamples !== null && (!Number.isInteger(retests) || retests > 1000)) return null;
  if (!oneOf(value.systemModel, ['', 'CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS', 'PSU_REDUCTIONIST_MODEL', 'WINDOWS_IGNORED_MODEL'])
    || !oneOf(value.falsificationId, ['', 'CONTROLLED_CONTRADICTION', 'BEST_SINGLE_RUN', 'MORE_BUDGET_WITHOUT_TEST'])
    || !oneOf(value.recommendedArm, ['', 'PROXY', 'RAM', 'INCONCLUSIVE'])
    || !oneOf(value.secondaryPlan, ['', 'RAM_IF_PROXY_UNSUSTAINED', 'PROXY_AFTER_RAM', 'REPROFILE_IO_BEFORE_PURCHASE', 'STACK_BOTH_WITHOUT_ATTRIBUTION'])
    || !oneOf(value.unknownPolicy, ['', 'PRESERVE_AND_VERIFY', 'REPLACE_WITH_CATALOG_DEFAULTS'])
    || !oneOf(value.rollback, ['', 'SNAPSHOT_AND_BASE_PROFILE', 'NO_ROLLBACK'])
    || !oneOf(value.nextTomo02, ['', 'BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS', 'SKIP_WINDOWS_MODEL'])
    || typeof value.acceptsScopeLimit !== 'boolean' || typeof value.examEvidenceId !== 'string' || value.examEvidenceId.length > 256
    || typeof value.handoffNote !== 'string' || value.handoffNote.length > 2000 || value.handoffNote !== value.handoffNote.trim()
    || !uniqueIds(value.causalSequence, TOMO01_CAPSTONE_CAUSAL_SEQUENCE)
    || !uniqueIds(value.invalidatorIds, TOMO01_CAPSTONE_INVALIDATOR_IDS)
    || !uniqueIds(value.handoffChecklist, TOMO01_CAPSTONE_HANDOFF_IDS)) return null;
  const labEvidenceByModule = {} as Record<Tomo01ModuleCode, string>;
  for (const code of MODULES) {
    const id = value.labEvidenceByModule[code];
    if (typeof id !== 'string' || id.length > 256) return null;
    labEvidenceByModule[code] = id;
  }
  return {
    passport, labEvidenceByModule, examEvidenceId: value.examEvidenceId,
    systemModel: value.systemModel, causalSequence: [...value.causalSequence], invalidatorIds: [...value.invalidatorIds],
    falsificationId: value.falsificationId,
    baselineP95Ms: value.baselineP95Ms as number | string | null, proxyP95Ms: value.proxyP95Ms as number | string | null,
    ramP95Ms: value.ramP95Ms as number | string | null, returnP95Ms: value.returnP95Ms as number | string | null,
    acceptanceP95Ms: value.acceptanceP95Ms as number | string | null, retestSamples: value.retestSamples as number | string | null,
    recommendedArm: value.recommendedArm, secondaryPlan: value.secondaryPlan, unknownPolicy: value.unknownPolicy,
    rollback: value.rollback, nextTomo02: value.nextTomo02, handoffChecklist: [...value.handoffChecklist],
    acceptsScopeLimit: value.acceptsScopeLimit, handoffNote: value.handoffNote,
  };
}

function validStoredChainProjection(value: unknown): value is CapstoneV2ChainProjection {
  if (!record(value) || !Array.isArray(value.labs) || value.labs.length > MODULES.length) return false;
  const modules = new Set<string>();
  for (const item of value.labs) {
    if (!record(item) || !oneOf(item.moduleCode, MODULES) || modules.has(item.moduleCode) || typeof item.activityId !== 'string'
      || typeof item.evidenceId !== 'string' || typeof item.scorePct !== 'number' || !Number.isFinite(item.scorePct)
      || !HEX64.test(String(item.artifactHash)) || !Array.isArray(item.runHashes) || item.runHashes.length < 2 || item.runHashes.length > 16
      || !item.runHashes.every(hash => typeof hash === 'string' && HEX64.test(hash))) return false;
    modules.add(item.moduleCode);
  }
  if (value.exam !== null && (!record(value.exam) || typeof value.exam.evidenceId !== 'string' || typeof value.exam.scorePct !== 'number'
    || !Number.isFinite(value.exam.scorePct) || !HEX64.test(String(value.exam.artifactHash)))) return false;
  if (value.labIReadout !== null) {
    if (!record(value.labIReadout)) return false;
    const keys = ['baselineP95Ms', 'proxyP95Ms', 'ramP95Ms', 'returnP95Ms', 'acceptanceP95Ms'] as const;
    if (!keys.every(key => typeof value.labIReadout![key] === 'number' && Number.isFinite(value.labIReadout![key]) && value.labIReadout![key] >= 0)) return false;
    if (!Number.isInteger(value.labIReadout.retestSamples) || (value.labIReadout.retestSamples as number) < 0) return false;
  }
  return true;
}

export function projectTomo01CapstoneV2Chain(submission: Pick<Tomo01CapstoneV2Submission, 'labEvidenceByModule' | 'examEvidenceId'>, priorEvidence: LearningEvidence[]): CapstoneV2ChainProjection {
  const labs: CapstoneV2ChainProjection['labs'] = [];
  let labIReadout: CapstoneV2ChainProjection['labIReadout'] = null;
  for (const moduleCode of MODULES) {
    const id = submission.labEvidenceByModule?.[moduleCode]; const evidence = typeof id === 'string' ? validLabById(priorEvidence, moduleCode, id) : null;
    if (!evidence) continue;
    const artifact = evidence.artifact as unknown as LabExperimentArtifact;
    labs.push({ moduleCode, activityId: evidence.activityId, evidenceId: evidence.id, scorePct: evidence.scorePct!, artifactHash: hashReportPayload(evidence), runHashes: artifact.runs.map(run => run.runHash) });
    if (moduleCode === 'I') {
      const get = (condition: string) => Number(artifact.runs.find(run => run.condition === condition)?.metrics.p95Ms);
      const a = artifact.runs.find(run => run.condition === 'A');
      labIReadout = { baselineP95Ms: get('A'), proxyP95Ms: get('B'), ramP95Ms: get('C'), returnP95Ms: get('A2'), acceptanceP95Ms: Number(a?.parameters.acceptanceP95Ms), retestSamples: Math.min(...artifact.runs.map(run => run.sampleCount)) };
    }
  }
  const examEvidence = validExamById(priorEvidence, submission.examEvidenceId);
  return { labs, exam: examEvidence ? { evidenceId: examEvidence.id, scorePct: examEvidence.scorePct!, artifactHash: hashReportPayload(examEvidence) } : null, labIReadout };
}
export function expectedTomo01CapstoneArm(readout: CapstoneV2ChainProjection['labIReadout']): { recommended: 'PROXY' | 'RAM' | 'INCONCLUSIVE'; secondary: 'RAM_IF_PROXY_UNSUSTAINED' | 'PROXY_AFTER_RAM' | 'REPROFILE_IO_BEFORE_PURCHASE' } {
  if (!readout) return { recommended: 'INCONCLUSIVE', secondary: 'REPROFILE_IO_BEFORE_PURCHASE' };
  if (readout.proxyP95Ms <= readout.acceptanceP95Ms) return { recommended: 'PROXY', secondary: 'RAM_IF_PROXY_UNSUSTAINED' };
  if (readout.ramP95Ms <= readout.acceptanceP95Ms) return { recommended: 'RAM', secondary: 'PROXY_AFTER_RAM' };
  return { recommended: 'INCONCLUSIVE', secondary: 'REPROFILE_IO_BEFORE_PURCHASE' };
}

export function gradeTomo01CapstoneV2(
  submission: Tomo01CapstoneV2Submission,
  chain: CapstoneV2ChainProjection,
  nowMs = Date.now(),
): CapstoneV2Grading {
  const passport = sanitizeTechnicalPassportV2(submission.passport, nowMs);
  const readiness = passport ? evaluateTechnicalPassportReadiness(passport, nowMs) : null;
  const chainOk = chain.labs.length === 9 && MODULES.every(code => chain.labs.some(item => item.moduleCode === code && submission.labEvidenceByModule[code] === item.evidenceId)) && chain.exam?.evidenceId === submission.examEvidenceId;
  const sequenceOk = canonicalReportJson(submission.causalSequence) === canonicalReportJson(TOMO01_CAPSTONE_CAUSAL_SEQUENCE);
  const invalidatorsOk = sameSet(submission.invalidatorIds, TOMO01_CAPSTONE_INVALIDATOR_IDS);
  const falsificationOk = submission.falsificationId === 'CONTROLLED_CONTRADICTION';
  const readout = chain.labIReadout;
  const readoutParts = [close(submission.baselineP95Ms, readout?.baselineP95Ms), close(submission.proxyP95Ms, readout?.proxyP95Ms), close(submission.ramP95Ms, readout?.ramP95Ms), close(submission.returnP95Ms, readout?.returnP95Ms)];
  const readoutOk = readoutParts.every(Boolean);
  const expectedArm = expectedTomo01CapstoneArm(readout);
  const acceptanceOk = close(submission.acceptanceP95Ms, readout?.acceptanceP95Ms, 0.01);
  const retestsOk = Number.isInteger(numeric(submission.retestSamples)) && numeric(submission.retestSamples) === readout?.retestSamples && numeric(submission.retestSamples) >= 5;
  const armOk = submission.recommendedArm === expectedArm.recommended && submission.secondaryPlan === expectedArm.secondary;
  const handoffOk = sameSet(submission.handoffChecklist, TOMO01_CAPSTONE_HANDOFF_IDS);
  const criterionScores: CapstoneV2Grading['criterionScores'] = {
    chain: { earned: chainOk ? 20 : 0, max: 20, correct: chainOk, feedback: chainOk ? 'Nueve experimentos y examen enlazados por ID + hash; cada runHash queda en la cadena.' : `Cadena incompleta: ${chain.labs.length}/9 experimentos y ${chain.exam ? 1 : 0}/1 examen elegibles. Seleccioná evidencia PASSED actual, no histórico V1.` },
    model: { earned: submission.systemModel === 'CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS' ? 10 : 0, max: 10, correct: submission.systemModel === 'CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS', feedback: 'Conservá CPU + RAM + GPU + almacenamiento + plataforma + Windows; ni PSU ni pagefile explican todo por sí solos.' },
    sequence: { earned: sequenceOk ? 10 : 0, max: 10, correct: sequenceOk, feedback: sequenceOk ? 'Orden causal explícito y auditable.' : 'Orden esperado: presupuesto commit Windows → presión RAM → espera de streaming/almacenamiento → pico p95 en timeline.' },
    alternatives: { earned: (invalidatorsOk ? 5 : 0) + (falsificationOk ? 5 : 0), max: 10, correct: invalidatorsOk && falsificationOk, feedback: invalidatorsOk && falsificationOk ? 'Rivales y falsación quedan definidos sin puntuar palabras clave.' : 'Seleccioná los tres controles que descartan CPU térmica/GPU cómputo/ausencia de espera por media errors y una contradicción controlada como falsación.' },
    readout: { earned: readoutOk ? 15 : 0, max: 15, correct: readoutOk, feedback: readoutOk ? 'Los cuatro brazos coinciden con el artefacto Lab I enlazado (±0,02 ms).' : readout ? `Releé la tabla Lab I: A=${readout.baselineP95Ms} ms, B(proxy)=${readout.proxyP95Ms} ms, C(RAM)=${readout.ramP95Ms} ms, A2=${readout.returnP95Ms} ms.` : 'Falta un Lab I elegible con brazos A/B/C/A2.' },
    decision: { earned: (acceptanceOk ? 5 : 0) + (retestsOk ? 5 : 0) + (armOk ? 5 : 0), max: 15, correct: acceptanceOk && retestsOk && armOk, feedback: acceptanceOk && retestsOk && armOk ? 'La recomendación prioriza la alternativa reversible de menor riesgo entre las que cumplen; no apila intervenciones.' : `Criterio y N deben coincidir con Lab I. Con estos datos corresponde ${expectedArm.recommended} y plan secundario ${expectedArm.secondary}.` },
    recovery: { earned: (submission.rollback === 'SNAPSHOT_AND_BASE_PROFILE' ? 4 : 0) + (submission.nextTomo02 === 'BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS' ? 3 : 0) + (handoffOk ? 3 : 0), max: 10, correct: submission.rollback === 'SNAPSHOT_AND_BASE_PROFILE' && submission.nextTomo02 === 'BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS' && handoffOk, feedback: 'Exige snapshot + perfil base + A2, seguimiento proceso/VMM→kernel/driver→dispositivo y checklist completo sin ocultar fallos ni promover simulación.' },
    provenance: { earned: (readiness?.readyForSimulatedHandoff ? 5 : 0) + (submission.unknownPolicy === 'PRESERVE_AND_VERIFY' ? 3 : 0) + (submission.acceptsScopeLimit ? 2 : 0), max: 10, correct: Boolean(readiness?.readyForSimulatedHandoff && submission.unknownPolicy === 'PRESERVE_AND_VERIFY' && submission.acceptsScopeLimit), feedback: 'Pasaporte listo/UNKNOWN justificado, sin catálogo como medición; SIMULATION_VALIDATED no repara ni estabiliza hardware físico.' },
  };
  const scorePct = Object.values(criterionScores).reduce((sum, item) => sum + item.earned, 0);
  const rubricSatisfied = scorePct >= 80 && Object.values(criterionScores).every(item => item.correct);
  const pendingReasons = [
    ...(chain.labs.length === 9 ? [] : [`Faltan ${9 - chain.labs.length} experimentos paramétricos enlazados con replay PASSED.`]),
    ...(chain.exam ? [] : ['Falta enlazar el examen Tomo 01 vigente con replay PASSED.']),
    ...(readiness?.readyForSimulatedHandoff ? [] : ['Pasaporte V2 incompleto o sin UNKNOWN justificado.']),
  ];
  return { scorePct, rubricSatisfied, verified: rubricSatisfied && pendingReasons.length === 0, pendingReasons, criterionScores };
}

export function createTomo01CapstoneV2Evidence(input: {
  project: CurriculumProject; submission: Tomo01CapstoneV2Submission; priorEvidence: LearningEvidence[];
  workspaceSessionId: string; attemptSeed?: string; nowUtc?: string;
}): LearningEvidence {
  if (input.project.id !== TOMO_01_PROJECT_ID) throw new Error('CAPSTONE_V2_PROJECT_MISMATCH');
  const nowUtc = input.nowUtc || new Date().toISOString(); const nowMs = Date.parse(nowUtc);
  if (!Number.isFinite(nowMs)) throw new Error('CAPSTONE_V2_TIMESTAMP_INVALID');
  const rawSubmission = record(input.submission) ? { ...input.submission, handoffNote: typeof input.submission.handoffNote === 'string' ? input.submission.handoffNote.trim() : input.submission.handoffNote } : input.submission;
  const submission = sanitizeTomo01CapstoneV2Submission(rawSubmission, nowMs);
  if (!submission) throw new Error('CAPSTONE_V2_SUBMISSION_INVALID');
  const passport = submission.passport;
  const chainProjection = projectTomo01CapstoneV2Chain(submission, input.priorEvidence);
  const grading = gradeTomo01CapstoneV2(submission, chainProjection, nowMs);
  const attemptSeed = input.attemptSeed || createExamAttemptSeed(`${input.project.id}:v2`);
  const submissionHash = hashReportPayload(submission); const chainHash = hashReportPayload(chainProjection);
  const idHash = hashReportPayload({ attemptSeed, submissionHash, chainHash, schema: TOMO01_CAPSTONE_V2_SCHEMA });
  const error = grading.verified ? null : [...grading.pendingReasons, ...(grading.rubricSatisfied ? [] : ['CAPSTONE_V2_STRUCTURED_RUBRIC_NOT_MET'])].join('|') || null;
  return {
    id: `tomo01-capstone-v2:${idHash.slice(0, 32)}`, activityId: input.project.id, kind: 'PROJECT_RESULT',
    status: grading.verified ? 'VERIFIED' : 'SUBMITTED', scorePct: grading.scorePct, competencyIds: input.project.competencyIds,
    provenance: 'SIMULATED', scope: 'SIMULATED', observedAtUtc: nowUtc,
    source: `EvoTomo01CapstoneV2@${TOMO01_CAPSTONE_V2_ENGINE_VERSION}`, verificationMethod: 'TOMO01_CAPSTONE_V2_LINKED_CHAIN_REPLAY_SHA256',
    machineId: null, workspaceSessionId: input.workspaceSessionId, experimentId: `tomo01-capstone-v2:${chainHash.slice(0, 20)}`,
    artifact: {
      schemaVersion: TOMO01_CAPSTONE_V2_SCHEMA, engineVersion: TOMO01_CAPSTONE_V2_ENGINE_VERSION, attemptSeed,
      definitionHash: hashReportPayload(TOMO01_CAPSTONE_V2_DEFINITION), submissionHash, chainHash, submission, chainProjection, grading,
      prerequisiteEvidenceIds: [...chainProjection.labs.map(item => item.evidenceId), ...(chainProjection.exam ? [chainProjection.exam.evidenceId] : [])],
      passportReadiness: evaluateTechnicalPassportReadiness(passport, nowMs), outcomeScope: 'SIMULATION_VALIDATED',
      scoringMethod: 'STRUCTURED_RUBRIC_NO_KEYWORD_MATCHING', physicalWindowsHardwareValidated: false,
    },
    error,
  };
}

export function replayTomo01CapstoneV2Evidence(evidence: LearningEvidence, project: CurriculumProject | null, currentEvidence: LearningEvidence[]): { valid: boolean; error: string | null; pending?: boolean } {
 try {
  const fail = (error: string, pending = false) => ({ valid: false, error, pending });
  if (!project || project.id !== TOMO_01_PROJECT_ID || evidence.kind !== 'PROJECT_RESULT') return fail('CAPSTONE_V2_PROJECT_NOT_REGISTERED');
  if (!record(evidence) || !record(evidence.artifact) || !Array.isArray(currentEvidence)) return fail('CAPSTONE_V2_PAYLOAD_INCOMPLETE');
  const a = evidence.artifact as any;
  if (a.schemaVersion !== TOMO01_CAPSTONE_V2_SCHEMA || a.engineVersion !== TOMO01_CAPSTONE_V2_ENGINE_VERSION || a.definitionHash !== hashReportPayload(TOMO01_CAPSTONE_V2_DEFINITION)) return fail('CAPSTONE_V2_VERSION_OR_DEFINITION_MISMATCH');
  if (typeof a.attemptSeed !== 'string' || !Number.isFinite(Date.parse(evidence.observedAtUtc))) return fail('CAPSTONE_V2_PAYLOAD_INCOMPLETE');
  const rawSubmission = a.submission as unknown; const storedChain = a.chainProjection as unknown;
  if (!validStoredChainProjection(storedChain)) return fail('CAPSTONE_V2_CHAIN_PROJECTION_INVALID');
  const submission = sanitizeTomo01CapstoneV2Submission(rawSubmission, Date.parse(evidence.observedAtUtc));
  if (!submission || canonicalReportJson(submission) !== canonicalReportJson(rawSubmission)) return fail('CAPSTONE_V2_SUBMISSION_INVALID');
  const submissionHash = hashReportPayload(submission); const chainHash = hashReportPayload(storedChain);
  const idHash = hashReportPayload({ attemptSeed: a.attemptSeed, submissionHash, chainHash, schema: TOMO01_CAPSTONE_V2_SCHEMA });
  if (a.submissionHash !== submissionHash || a.chainHash !== chainHash || evidence.id !== `tomo01-capstone-v2:${idHash.slice(0, 32)}`) return fail('CAPSTONE_V2_SUBMISSION_OR_CHAIN_HASH_MISMATCH');
  const currentChain = projectTomo01CapstoneV2Chain(submission, currentEvidence);
  const intrinsic = gradeTomo01CapstoneV2(submission, storedChain, Date.parse(evidence.observedAtUtc));
  const pendingReasons = [
    ...(currentChain.labs.length === 9 ? [] : [`Faltan ${9 - currentChain.labs.length} experimentos paramétricos enlazados con replay PASSED.`]),
    ...(currentChain.exam ? [] : ['Falta enlazar el examen Tomo 01 vigente con replay PASSED.']),
    ...intrinsic.pendingReasons.filter(reason => reason.startsWith('Pasaporte')),
  ];
  const recomputed: CapstoneV2Grading = { ...intrinsic, pendingReasons, verified: intrinsic.rubricSatisfied && pendingReasons.length === 0 };
  if (canonicalReportJson(a.grading) !== canonicalReportJson(recomputed) || evidence.scorePct !== recomputed.scorePct || evidence.status !== (recomputed.verified ? 'VERIFIED' : 'SUBMITTED')) {
    return fail(evidence.status === 'VERIFIED' ? 'CAPSTONE_V2_VERIFIED_WITHOUT_CURRENT_REFERENCED_CHAIN' : 'CAPSTONE_V2_RUBRIC_RECOMPUTE_MISMATCH', intrinsic.rubricSatisfied && !recomputed.verified);
  }
  if (currentChain.labs.length === 9 && currentChain.exam && canonicalReportJson(currentChain) !== canonicalReportJson(storedChain)) return fail('CAPSTONE_V2_CHAIN_PROJECTION_CHANGED');
  const readiness = evaluateTechnicalPassportReadiness(submission.passport, Date.parse(evidence.observedAtUtc));
  const expectedIds = [...storedChain.labs.map(item => item.evidenceId), ...(storedChain.exam ? [storedChain.exam.evidenceId] : [])];
  const expectedError = recomputed.verified ? null : [...recomputed.pendingReasons, ...(recomputed.rubricSatisfied ? [] : ['CAPSTONE_V2_STRUCTURED_RUBRIC_NOT_MET'])].join('|') || null;
  if (canonicalReportJson(a.prerequisiteEvidenceIds) !== canonicalReportJson(expectedIds) || canonicalReportJson(a.passportReadiness) !== canonicalReportJson(readiness)
    || a.outcomeScope !== 'SIMULATION_VALIDATED' || a.scoringMethod !== 'STRUCTURED_RUBRIC_NO_KEYWORD_MATCHING' || a.physicalWindowsHardwareValidated !== false
    || evidence.scope !== 'SIMULATED' || evidence.provenance !== 'SIMULATED' || evidence.machineId !== null
    || evidence.experimentId !== `tomo01-capstone-v2:${chainHash.slice(0, 20)}` || evidence.source !== `EvoTomo01CapstoneV2@${TOMO01_CAPSTONE_V2_ENGINE_VERSION}`
    || evidence.verificationMethod !== 'TOMO01_CAPSTONE_V2_LINKED_CHAIN_REPLAY_SHA256' || canonicalReportJson(evidence.competencyIds) !== canonicalReportJson(project.competencyIds)
    || evidence.error !== expectedError) return fail('CAPSTONE_V2_ENVELOPE_RECOMPUTE_MISMATCH');
  return { valid: true, error: null, pending: !recomputed.verified && intrinsic.rubricSatisfied };
 } catch { return { valid: false, error: 'CAPSTONE_V2_REPLAY_REJECTED_MALFORMED_PAYLOAD' }; }
}
