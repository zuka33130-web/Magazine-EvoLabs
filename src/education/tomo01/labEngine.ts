import type { LearningEvidence } from '../contracts';
import { createSeededRandom } from '../../evoLab/seededRandom';
import { canonicalReportJson, hashReportPayload } from '../../services/reportIntegrity';
import { createExamAttemptSeed } from '../assessmentEngine';
import { AGENT_PHYSICAL_MACHINE_ID_PATTERN } from '../../evoLab/physicalIdentity';
import {
  createSimulatedLabScenario, getTomo01Lab, type ChoiceLabTask, type MultiLabTask, type NumericLabTask,
  type Tomo01LabDefinition, type Tomo01LabResponse, type Tomo01LabScenario, type Tomo01LabTask,
} from './labDefinitions';
import { TOMO01_REAL_INVENTORY_MAX_AGE_MS } from './realLabAdapter';

export const TOMO01_LAB_EVIDENCE_SCHEMA = 'EVO_TOMO01_LAB_ATTEMPT_V1' as const;
export const TOMO01_LAB_ENGINE_VERSION = '1.0.0' as const;

export interface Tomo01LabTaskResult {
  taskId: string;
  earnedPoints: number;
  maxPoints: number;
  correct: boolean;
  critical: boolean;
  missingConcepts: string[];
  expectedDisplay: string;
  explanation: string;
}
export interface Tomo01LabGrading {
  scorePct: number;
  passed: boolean;
  criticalPassed: boolean;
  complete: boolean;
  results: Tomo01LabTaskResult[];
  errors: string[];
}
export interface Tomo01LabPreparedAttempt {
  attemptSeed: string;
  definitionHash: string;
  scenarioHash: string;
  taskOrder: string[];
  optionOrder: Record<string, string[]>;
}
export interface Tomo01LabAttemptArtifact {
  schemaVersion: typeof TOMO01_LAB_EVIDENCE_SCHEMA;
  engineVersion: typeof TOMO01_LAB_ENGINE_VERSION;
  labId: string;
  labVersion: string;
  definitionHash: string;
  attemptSeed: string;
  scenarioHash: string;
  scenario: Tomo01LabScenario;
  taskOrder: string[];
  optionOrder: Record<string, string[]>;
  responses: Record<string, Tomo01LabResponse>;
  grading: Tomo01LabGrading;
  replayAlgorithm: 'SHA256_CANONICAL_SCENARIO_AND_SEEDED_RUBRIC_V1';
}

function definitionProjection(lab: Tomo01LabDefinition) {
  return {
    ...lab,
    tasks: lab.tasks.map(task => {
      if (task.kind !== 'TEXT') return task;
      return {
        ...task,
        requiredConcepts: task.requiredConcepts.map(concept => ({
          label: concept.label,
          patterns: concept.patterns.map(pattern => ({ source: pattern.source, flags: pattern.flags })),
        })),
      };
    }),
  };
}
export function tomo01LabDefinitionHash(lab: Tomo01LabDefinition): string { return hashReportPayload(definitionProjection(lab)); }

function shuffled<T>(items: readonly T[], seed: string): T[] {
  const random = createSeededRandom(seed);
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

export function prepareTomo01LabAttempt(
  lab: Tomo01LabDefinition,
  scenario: Tomo01LabScenario,
  attemptSeed = createExamAttemptSeed(lab.id),
): Tomo01LabPreparedAttempt {
  const phases = ['WORKBENCH', 'DIAGNOSIS', 'SYNTHESIS'] as const;
  const taskOrder = phases.flatMap(phase => shuffled(lab.tasks.filter(task => task.phase === phase), `${attemptSeed}|phase|${phase}`).map(task => task.id));
  const optionOrder = Object.fromEntries(lab.tasks.flatMap(task => task.kind === 'CHOICE' || task.kind === 'MULTI'
    ? [[task.id, shuffled(task.options.map(option => option.id), `${attemptSeed}|options|${task.id}`)]] : []));
  const definitionHash = tomo01LabDefinitionHash(lab);
  return {
    attemptSeed, definitionHash, taskOrder, optionOrder,
    scenarioHash: hashReportPayload({ labId: lab.id, labVersion: lab.version, definitionHash, attemptSeed, scenario }),
  };
}

export function expectedNumeric(task: NumericLabTask, scenario: Tomo01LabScenario): number | null {
  if (task.formulaKey === 'ramTotalGiB') {
    const bytes = Number(scenario.values.ramTotalBytes);
    return Number.isFinite(bytes) && bytes > 0 ? bytes / (1024 ** 3) : null;
  }
  if (task.formulaKey === 'cpuThreads') {
    const threads = Number(scenario.values.cpuThreads);
    return Number.isInteger(threads) && threads > 0 ? threads : null;
  }
  return task.expected ?? null;
}
export function sameSet(actual: string[], expected: string[]): boolean {
  return actual.length === expected.length && new Set(actual).size === actual.length && expected.every(id => actual.includes(id));
}
function isPermutation(actual: string[], expected: string[]): boolean { return sameSet(actual, expected); }

export function gradeTomo01LabTask(task: Tomo01LabTask, scenario: Tomo01LabScenario, response: Tomo01LabResponse): Tomo01LabTaskResult {
  let correct = false;
  let missingConcepts: string[] = [];
  let expectedDisplay = '';
  if (task.kind === 'NUMERIC') {
    const expected = expectedNumeric(task, scenario);
    const actual = typeof response === 'number' ? response : typeof response === 'string' && response.trim() ? Number(response.replace(',', '.')) : NaN;
    correct = expected !== null && Number.isFinite(actual) && Math.abs(actual - expected) <= task.tolerance + Number.EPSILON;
    expectedDisplay = expected === null ? 'UNKNOWN' : `${Number(expected.toFixed(4))} ${task.unit}`;
  } else if (task.kind === 'CHOICE') {
    correct = typeof response === 'string' && response === task.correctOptionId;
    expectedDisplay = task.options.find(option => option.id === task.correctOptionId)?.label || task.correctOptionId;
  } else if (task.kind === 'MULTI') {
    correct = Array.isArray(response) && response.every(item => typeof item === 'string') && sameSet(response, task.correctOptionIds);
    expectedDisplay = task.options.filter(option => task.correctOptionIds.includes(option.id)).map(option => option.label).join(' · ');
  } else {
    const value = typeof response === 'string' ? response.trim() : '';
    missingConcepts = task.requiredConcepts.filter(concept => !concept.patterns.some(pattern => pattern.test(value))).map(concept => concept.label);
    correct = value.length >= task.minLength && missingConcepts.length === 0;
    expectedDisplay = `≥${task.minLength} caracteres + ${task.requiredConcepts.map(concept => concept.label).join(', ')}`;
  }
  return {
    taskId: task.id, earnedPoints: correct ? task.points : 0, maxPoints: task.points, correct,
    critical: Boolean(task.critical), missingConcepts, expectedDisplay, explanation: task.explanation,
  };
}

export function gradeTomo01Lab(
  lab: Tomo01LabDefinition,
  scenario: Tomo01LabScenario,
  prepared: Pick<Tomo01LabPreparedAttempt, 'attemptSeed' | 'taskOrder' | 'optionOrder'>,
  responses: Record<string, Tomo01LabResponse>,
): Tomo01LabGrading {
  const errors: string[] = [];
  const expectedPrepared = prepareTomo01LabAttempt(lab, scenario, prepared.attemptSeed);
  if (!isPermutation(prepared.taskOrder, expectedPrepared.taskOrder) || prepared.taskOrder.some((id, index) => id !== expectedPrepared.taskOrder[index])) errors.push('LAB_TASK_ORDER_REPLAY_MISMATCH');
  for (const [taskId, order] of Object.entries(expectedPrepared.optionOrder)) {
    const actual = prepared.optionOrder[taskId] || [];
    if (actual.length !== order.length || actual.some((id, index) => id !== order[index])) errors.push(`LAB_OPTION_ORDER_REPLAY_MISMATCH:${taskId}`);
  }
  const results = lab.tasks.map(task => gradeTomo01LabTask(task, scenario, responses[task.id]));
  const scorePct = results.reduce((sum, result) => sum + result.earnedPoints, 0);
  const criticalPassed = results.filter(result => result.critical).every(result => result.correct);
  const complete = lab.tasks.every(task => {
    const response = responses[task.id];
    return typeof response === 'number' || (typeof response === 'string' && Boolean(response.trim())) || (Array.isArray(response) && response.length > 0);
  });
  if (!complete) errors.push('LAB_INCOMPLETE_RESPONSES');
  return { scorePct, passed: complete && !errors.length && scorePct >= lab.passingScorePct && criticalPassed, criticalPassed, complete, results, errors };
}

export function createTomo01LabEvidence(input: {
  lab: Tomo01LabDefinition;
  scenario: Tomo01LabScenario;
  prepared: Tomo01LabPreparedAttempt;
  responses: Record<string, Tomo01LabResponse>;
  workspaceSessionId: string;
  nowUtc?: string;
}): LearningEvidence {
  const { lab, scenario, prepared, responses } = input;
  const nowUtc = input.nowUtc || new Date().toISOString();
  const grading = gradeTomo01Lab(lab, scenario, prepared, responses);
  const idHash = hashReportPayload({ labId: lab.id, attemptSeed: prepared.attemptSeed, scenarioHash: prepared.scenarioHash, responses });
  const artifact: Tomo01LabAttemptArtifact = {
    schemaVersion: TOMO01_LAB_EVIDENCE_SCHEMA, engineVersion: TOMO01_LAB_ENGINE_VERSION,
    labId: lab.id, labVersion: lab.version, definitionHash: prepared.definitionHash,
    attemptSeed: prepared.attemptSeed, scenarioHash: prepared.scenarioHash, scenario,
    taskOrder: prepared.taskOrder, optionOrder: prepared.optionOrder, responses, grading,
    replayAlgorithm: 'SHA256_CANONICAL_SCENARIO_AND_SEEDED_RUBRIC_V1',
  };
  const physical = scenario.mode === 'REAL' && scenario.provenance === 'AGENT_REPORTED';
  return {
    id: `tomo01-lab:${lab.moduleCode}:${idHash.slice(0, 32)}`,
    activityId: lab.id, kind: 'PRACTICE_RESULT', status: grading.passed ? 'PASSED' : 'FAILED', scorePct: grading.scorePct,
    competencyIds: lab.competencyIds, provenance: physical ? 'AGENT_REPORTED' : 'SIMULATED', scope: physical ? 'PHYSICAL' : 'SIMULATED',
    observedAtUtc: nowUtc, source: `EvoTomo01LabEngine@${TOMO01_LAB_ENGINE_VERSION}`,
    verificationMethod: 'SEEDED_LAB_RUBRIC_REPLAY_SHA256_V1',
    machineId: scenario.machineId, workspaceSessionId: input.workspaceSessionId,
    experimentId: `tomo01:${lab.moduleCode}:${prepared.scenarioHash.slice(0, 20)}`,
    artifact: { ...artifact, includesDiagnostic: lab.includesDiagnostic },
    error: grading.passed ? null : grading.errors.concat(grading.criticalPassed ? [] : ['CRITICAL_LAB_CRITERION_NOT_MET']).join('|') || 'LAB_SCORE_BELOW_80',
  };
}

export interface ReplayVerification { valid: boolean; error: string | null; grading: Tomo01LabGrading | null }

export function replayTomo01LabEvidence(evidence: LearningEvidence): ReplayVerification {
  const fail = (error: string): ReplayVerification => ({ valid: false, error, grading: null });
  const lab = getTomo01Lab(evidence.activityId);
  if (!lab || evidence.kind !== 'PRACTICE_RESULT') return fail('LAB_NOT_REGISTERED_OR_KIND_MISMATCH');
  const artifact = evidence.artifact as unknown as Partial<Tomo01LabAttemptArtifact>;
  if (artifact.schemaVersion !== TOMO01_LAB_EVIDENCE_SCHEMA || artifact.engineVersion !== TOMO01_LAB_ENGINE_VERSION) return fail('LAB_ARTIFACT_SCHEMA_UNSUPPORTED');
  if (!artifact.scenario || !artifact.responses || !artifact.optionOrder || !artifact.taskOrder || typeof artifact.attemptSeed !== 'string' || artifact.attemptSeed.length < 8 || artifact.attemptSeed.length > 180) return fail('LAB_REPLAY_PAYLOAD_INCOMPLETE');
  if (artifact.labVersion !== lab.version || artifact.definitionHash !== tomo01LabDefinitionHash(lab)) return fail('LAB_DEFINITION_VERSION_OR_HASH_MISMATCH');
  const responseKeys = Object.keys(artifact.responses);
  if (responseKeys.length !== lab.tasks.length || lab.tasks.some(task => !Object.prototype.hasOwnProperty.call(artifact.responses, task.id))) return fail('LAB_RESPONSE_SET_MISMATCH');
  const isRealClaim = artifact.scenario.mode === 'REAL' || artifact.scenario.provenance === 'AGENT_REPORTED';
  if (!isRealClaim && canonicalReportJson(artifact.scenario) !== canonicalReportJson(createSimulatedLabScenario(lab))) return fail('LAB_SIMULATED_SCENARIO_NOT_REGISTERED');
  const prepared = prepareTomo01LabAttempt(lab, artifact.scenario, artifact.attemptSeed);
  if (artifact.scenarioHash !== prepared.scenarioHash || artifact.definitionHash !== prepared.definitionHash) return fail('LAB_SCENARIO_INTEGRITY_MISMATCH');
  if (canonicalReportJson(artifact.taskOrder) !== canonicalReportJson(prepared.taskOrder)) return fail('LAB_TASK_ORDER_REPLAY_MISMATCH');
  if (canonicalReportJson(artifact.optionOrder) !== canonicalReportJson(prepared.optionOrder)) return fail('LAB_OPTION_ORDER_REPLAY_MISMATCH');
  const grading = gradeTomo01Lab(lab, artifact.scenario, prepared, artifact.responses);
  const expectedId = `tomo01-lab:${lab.moduleCode}:${hashReportPayload({ labId: lab.id, attemptSeed: prepared.attemptSeed, scenarioHash: prepared.scenarioHash, responses: artifact.responses }).slice(0, 32)}`;
  if (evidence.id !== expectedId) return fail('LAB_ATTEMPT_ID_RECOMPUTE_MISMATCH');
  if (evidence.scorePct !== grading.scorePct || evidence.status !== (grading.passed ? 'PASSED' : 'FAILED')) return fail('LAB_RUBRIC_RECOMPUTE_MISMATCH');
  if (canonicalReportJson(artifact.grading) !== canonicalReportJson(grading)) return fail('LAB_BREAKDOWN_RECOMPUTE_MISMATCH');
  const physical = artifact.scenario.mode === 'REAL' && artifact.scenario.provenance === 'AGENT_REPORTED';
  const coherentSimulated = artifact.scenario.mode === 'SIMULATED' && artifact.scenario.provenance === 'SIMULATED';
  if ((!physical && !coherentSimulated) || evidence.scope !== (physical ? 'PHYSICAL' : 'SIMULATED') || evidence.provenance !== (physical ? 'AGENT_REPORTED' : 'SIMULATED')) return fail('LAB_PROVENANCE_PROMOTION_OR_DOWNGRADE');
  if (physical) {
    const age = Date.parse(evidence.observedAtUtc) - Date.parse(artifact.scenario.capturedAtUtc);
    const scenario = artifact.scenario;
    if (!lab.supportsRealSnapshot || !scenario.machineId || !AGENT_PHYSICAL_MACHINE_ID_PATTERN.test(scenario.machineId)
      || !scenario.snapshotId || !scenario.sessionId || scenario.source !== `EVO_DATACORE:${scenario.snapshotId}`
      || scenario.scenarioId !== `${lab.scenario.scenarioId}:real:${scenario.snapshotId}`
      || scenario.values.gpuAdapterRamRaw !== null
      || evidence.machineId !== scenario.machineId || !Number.isFinite(age) || age < -30_000 || age > TOMO01_REAL_INVENTORY_MAX_AGE_MS) return fail('LAB_PHYSICAL_BINDING_OR_FRESHNESS_INVALID');
  } else if (artifact.scenario.machineId !== null || artifact.scenario.snapshotId !== null || artifact.scenario.sessionId !== null) return fail('LAB_SIMULATED_PHYSICAL_BINDING_PRESENT');
  if ((artifact as LearningEvidence['artifact'] & { includesDiagnostic?: boolean }).includesDiagnostic !== lab.includesDiagnostic) return fail('LAB_DIAGNOSTIC_FLAG_RECOMPUTE_MISMATCH');
  if (canonicalReportJson(evidence.competencyIds) !== canonicalReportJson(lab.competencyIds)) return fail('LAB_COMPETENCY_MAP_MISMATCH');
  if (evidence.source !== `EvoTomo01LabEngine@${TOMO01_LAB_ENGINE_VERSION}` || evidence.verificationMethod !== 'SEEDED_LAB_RUBRIC_REPLAY_SHA256_V1'
    || evidence.experimentId !== `tomo01:${lab.moduleCode}:${prepared.scenarioHash.slice(0, 20)}`
    || evidence.error !== (grading.passed ? null : grading.errors.concat(grading.criticalPassed ? [] : ['CRITICAL_LAB_CRITERION_NOT_MET']).join('|') || 'LAB_SCORE_BELOW_80')) return fail('LAB_ENVELOPE_RECOMPUTE_MISMATCH');
  return { valid: true, error: null, grading };
}

export function orderedLabTasks(lab: Tomo01LabDefinition, prepared: Tomo01LabPreparedAttempt): Tomo01LabTask[] {
  return prepared.taskOrder.map(id => lab.tasks.find(task => task.id === id)!).filter(Boolean);
}
export function orderedTaskOptions(task: ChoiceLabTask | MultiLabTask, prepared: Tomo01LabPreparedAttempt) {
  const order = prepared.optionOrder[task.id] || task.options.map(option => option.id);
  return order.map(id => task.options.find(option => option.id === id)!).filter(Boolean);
}
