import { calculateRamLatency } from '../utils/ramLatencyUtils';
import type { MachineWorkspaceRecord, SimulationScenario } from '../evoLab/contracts';
import { cloneData, hashCanonicalValue, hashMachine, verifyOriginImmutability } from '../evoLab/machineWorkspace';
import type { UnifiedTelemetryFrame } from '../evoLab/telemetry';
import type { LearningEvidence } from './contracts';

export const CAUSAL_PRACTICE_DURATION_SECONDS = 120;

export interface PracticeContext {
  nowUtc: string;
  workspaceSessionId: string;
  attemptId?: string;
}

export interface RamAbInput {
  a: { mtS: number; cl: number };
  b: { mtS: number; cl: number };
  selectedLower: 'A' | 'B' | 'EQUAL' | '';
  acceptsTheoreticalLimit: boolean;
}

export function evaluateRamLatencyPractice(input: RamAbInput, context: PracticeContext): LearningEvidence {
  const a = calculateRamLatency({ frequencyMhz: input.a.mtS, cl: input.a.cl });
  const b = calculateRamLatency({ frequencyMhz: input.b.mtS, cl: input.b.cl });
  const valid = a.absoluteLatencyNs !== null && b.absoluteLatencyNs !== null;
  const expected: RamAbInput['selectedLower'] = !valid ? ''
    : a.absoluteLatencyNs === b.absoluteLatencyNs ? 'EQUAL' : a.absoluteLatencyNs! < b.absoluteLatencyNs! ? 'A' : 'B';
  const scorePct = !valid ? null : (input.selectedLower === expected ? 75 : 0) + (input.acceptsTheoreticalLimit ? 25 : 0);
  return {
    id: `practice:ram-latency-ab:${context.attemptId || hashCanonicalValue({ input, at: context.nowUtc }).slice(0, 16)}`,
    activityId: 'practice:ram-latency-ab', kind: 'PRACTICE_RESULT',
    status: !valid ? 'INCONCLUSIVE' : scorePct === 100 ? 'PASSED' : 'FAILED',
    scorePct, competencyIds: ['comp-memory-latency', 'comp-method-evidence'],
    provenance: 'DERIVED', scope: 'NOT_APPLICABLE', observedAtUtc: context.nowUtc,
    source: 'calculateRamLatency', verificationMethod: 'EVO_RAM_AB_DETERMINISTIC_V1',
    machineId: null, workspaceSessionId: context.workspaceSessionId, experimentId: null,
    artifact: { input: { a: input.a, b: input.b }, resultA: a, resultB: b, selectedLower: input.selectedLower, expectedLower: expected || 'UNKNOWN', acceptsTheoreticalLimit: input.acceptsTheoreticalLimit },
    error: valid ? (scorePct === 100 ? null : 'COMPARISON_OR_EPISTEMIC_LIMIT_INCORRECT') : 'RAM_INPUT_UNKNOWN_OR_INVALID',
  };
}

export interface CausalMetricSnapshot {
  sequence: number;
  scenarioHash: string;
  cpuTemperatureC: number | null;
  cpuClockMhz: number | null;
  cpuUsagePct: number | null;
  coolingFanPct: number | null;
  coolerCapacityW: number | null;
  limitingFactor: string | null;
  provenance: 'SIMULATED' | 'UNKNOWN';
}

export interface CausalCaptureSummary {
  machineId: string;
  originMachineId: string;
  originMachineHash: string;
  originSnapshotHash: string;
  seed: string;
  scenarioId: string;
  controlledScenarioHash: string;
  engineVersion: string;
  durationSeconds: number;
  baseline: CausalMetricSnapshot;
  intervention: CausalMetricSnapshot;
  deltaCpuTemperatureC: number | null;
  deltaCpuClockMhz: number | null;
}

function metricSnapshot(frame: UnifiedTelemetryFrame): CausalMetricSnapshot {
  const read = (id: 'cpu.temperature' | 'cpu.clock' | 'cpu.usage' | 'cooling.fan') => {
    const sample = frame.samples[id];
    return sample.validity === 'VALID' && sample.provenance === 'SIMULATED' && sample.value !== null && Number.isFinite(sample.value) ? sample.value : null;
  };
  const cooler = frame.digitalTwinFrame?.cooling.coolerCapacityW;
  return {
    sequence: frame.sequence, scenarioHash: frame.scenarioHash,
    cpuTemperatureC: read('cpu.temperature'), cpuClockMhz: read('cpu.clock'),
    cpuUsagePct: read('cpu.usage'), coolingFanPct: read('cooling.fan'),
    coolerCapacityW: typeof cooler === 'number' && Number.isFinite(cooler) ? cooler : null,
    limitingFactor: frame.digitalTwinFrame?.limitingFactor || null,
    provenance: frame.mode === 'SIMULATED' ? 'SIMULATED' : 'UNKNOWN',
  };
}

function controlledProjection(scenario: SimulationScenario) {
  return {
    seed: scenario.seed, workloadStack: scenario.workloadStack, stressMultiplier: scenario.stressMultiplier,
    ambientTemperatureC: scenario.ambientTemperatureC, ambientProvenance: scenario.ambientProvenance, software: scenario.software,
  };
}
export function causalControlledHash(scenario: SimulationScenario): string {
  return hashCanonicalValue(controlledProjection(scenario));
}

export function createCausalScenarioPair(base: SimulationScenario): { baseline: SimulationScenario; intervention: SimulationScenario } {
  const baseline: SimulationScenario = {
    ...cloneData(base), scenarioId: 'edu-hardware-causal-v1', title: 'Educación · control térmico SIMULATED',
    stressMultiplier: 1, faults: [],
    software: { ...cloneData(base.software), stoppedServices: base.software.stoppedServices.filter(name => name.toLowerCase() !== 'ncsi') },
  };
  const intervention: SimulationScenario = {
    ...cloneData(baseline), title: 'Educación · disipación degradada SIMULATED',
    faults: [{ id: 'COOLING_DEGRADED', targetNodeId: 'cooling', enabled: true, severity: 0.8 }],
  };
  return { baseline, intervention };
}

export function causalContextForExperiment(summary: CausalCaptureSummary) {
  return {
    controlledVariable: 'COOLING_DEGRADED',
    controlledScenarioHash: summary.controlledScenarioHash,
    baselineScenarioHash: summary.baseline.scenarioHash,
    interventionScenarioHash: summary.intervention.scenarioHash,
    baselineSequence: summary.baseline.sequence,
    interventionSequence: summary.intervention.sequence,
    durationSeconds: summary.durationSeconds,
  };
}

export function captureSummaryFromEvidence(evidence: LearningEvidence | null | undefined): CausalCaptureSummary | null {
  const value = evidence?.artifact?.capture;
  if (!value || typeof value !== 'object') return null;
  const candidate = value as CausalCaptureSummary;
  return typeof candidate.machineId === 'string' && typeof candidate.controlledScenarioHash === 'string' && candidate.baseline && candidate.intervention ? candidate : null;
}

export function scenariosFromCaptureEvidence(evidence: LearningEvidence | null | undefined): { baseline: SimulationScenario; intervention: SimulationScenario } | null {
  const scenarios = evidence?.artifact?.scenarios as { baseline?: SimulationScenario; intervention?: SimulationScenario } | null | undefined;
  return scenarios?.baseline && scenarios.intervention ? { baseline: cloneData(scenarios.baseline), intervention: cloneData(scenarios.intervention) } : null;
}

export function evaluateCausalCapture(input: {
  record: MachineWorkspaceRecord;
  originRecord: MachineWorkspaceRecord | null;
  baselineScenario: SimulationScenario;
  interventionScenario: SimulationScenario;
  baselineFrame: UnifiedTelemetryFrame;
  interventionFrame: UnifiedTelemetryFrame;
  experimentId: string;
  durationSeconds: number;
}, context: PracticeContext): LearningEvidence {
  const errors: string[] = [];
  const { record, originRecord, baselineScenario, interventionScenario, baselineFrame, interventionFrame, durationSeconds } = input;
  if (record.ref.kind !== 'CLONE' || !record.origin || !verifyOriginImmutability(record)) errors.push('CLONE_OR_ORIGIN_SNAPSHOT_INVALID');
  if (!originRecord || !record.ref.originMachineId || originRecord.ref.machineId !== record.ref.originMachineId) errors.push('ORIGIN_RECORD_NOT_LINKED');
  if (baselineFrame.mode !== 'SIMULATED' || interventionFrame.mode !== 'SIMULATED') errors.push('PHYSICAL_FRAME_NOT_VALID_FOR_MODEL_PRACTICE');
  if (baselineFrame.machineId !== record.ref.machineId || interventionFrame.machineId !== record.ref.machineId) errors.push('CLONE_FRAME_IDENTITY_MISMATCH');
  if (baselineFrame.seed !== interventionFrame.seed || baselineFrame.seed !== baselineScenario.seed) errors.push('SEED_MISMATCH');
  if (baselineFrame.engineVersion !== interventionFrame.engineVersion) errors.push('ENGINE_VERSION_MISMATCH');
  if (causalControlledHash(baselineScenario) !== causalControlledHash(interventionScenario)) errors.push('MORE_THAN_ONE_CONTROLLED_VARIABLE_CHANGED');
  if (!interventionScenario.faults.some(fault => fault.id === 'COOLING_DEGRADED' && fault.enabled) || baselineScenario.faults.length) errors.push('CONTROLLED_FAULT_CONFIGURATION_INVALID');
  if (baselineFrame.scenarioHash !== hashCanonicalValue(baselineScenario) || interventionFrame.scenarioHash !== hashCanonicalValue(interventionScenario)) errors.push('SCENARIO_FRAME_HASH_MISMATCH');
  if (baselineFrame.sequence !== durationSeconds || interventionFrame.sequence !== durationSeconds) errors.push('DURATION_OR_CONTINUITY_MISMATCH');
  const baseline = metricSnapshot(baselineFrame);
  const intervention = metricSnapshot(interventionFrame);
  const deltaTemp = baseline.cpuTemperatureC !== null && intervention.cpuTemperatureC !== null ? +(intervention.cpuTemperatureC - baseline.cpuTemperatureC).toFixed(2) : null;
  const deltaClock = baseline.cpuClockMhz !== null && intervention.cpuClockMhz !== null ? +(intervention.cpuClockMhz - baseline.cpuClockMhz).toFixed(2) : null;
  if (deltaTemp === null) errors.push('CPU_THERMAL_SAMPLES_UNKNOWN');
  const capacityReduced = baseline.coolerCapacityW !== null && intervention.coolerCapacityW !== null && intervention.coolerCapacityW < baseline.coolerCapacityW;
  if (!capacityReduced) errors.push('COOLING_PERTURBATION_NOT_OBSERVED_IN_MODEL');
  const causalResponse = deltaTemp !== null && deltaTemp >= 0.5 && (deltaClock === null || deltaClock <= 0.5);
  const capture: CausalCaptureSummary | null = errors.length ? null : {
    machineId: record.ref.machineId, originMachineId: record.ref.originMachineId!,
    originMachineHash: originRecord ? hashMachine(originRecord.draft) : 'UNKNOWN',
    originSnapshotHash: record.ref.originSnapshotHash || 'UNKNOWN',
    seed: baselineFrame.seed!, scenarioId: baselineFrame.scenarioId,
    controlledScenarioHash: causalControlledHash(baselineScenario), engineVersion: baselineFrame.engineVersion,
    durationSeconds, baseline, intervention, deltaCpuTemperatureC: deltaTemp, deltaCpuClockMhz: deltaClock,
  };
  const passed = Boolean(capture && causalResponse);
  return {
    id: `practice:twin-capture-causal:${input.experimentId}`, activityId: 'practice:twin-capture-causal', kind: 'PRACTICE_RESULT',
    status: errors.length || !causalResponse ? 'INCONCLUSIVE' : 'PASSED', scorePct: passed ? 100 : null,
    competencyIds: ['comp-method-evidence', 'comp-thermal-causal-diagnosis'], provenance: 'SIMULATED', scope: 'SIMULATED',
    observedAtUtc: context.nowUtc, source: baselineFrame.engineId, verificationMethod: 'EVO_CAUSAL_CAPTURE_CONTRACT_V1',
    machineId: record.ref.machineId, workspaceSessionId: context.workspaceSessionId, experimentId: input.experimentId,
    artifact: { capture, scenarios: capture ? { baseline: cloneData(baselineScenario), intervention: cloneData(interventionScenario) } : null, errors, causalResponse, provenance: 'SIMULATED' },
    error: errors.length ? errors.join('|') : !causalResponse ? 'MODEL_RESPONSE_INCONCLUSIVE_NO_PASS' : null,
  };
}

export function evaluateCausalDiagnosis(input: {
  captureEvidence: LearningEvidence | null;
  diagnosis: 'COOLING_CAPACITY' | 'RAM_SPEED' | 'PSU_FAILURE' | 'UNKNOWN' | '';
  rationale: string;
  acceptsSimulationLimit: boolean;
}, context: PracticeContext): LearningEvidence {
  const capture = captureSummaryFromEvidence(input.captureEvidence || undefined);
  const validCapture = input.captureEvidence?.status === 'PASSED' && Boolean(capture);
  const correct = input.diagnosis === 'COOLING_CAPACITY';
  const rationaleValid = input.rationale.trim().length >= 50;
  const scorePct = !validCapture ? null : (correct ? 50 : 0) + (rationaleValid ? 25 : 0) + (input.acceptsSimulationLimit ? 25 : 0);
  return {
    id: `practice:twin-diagnose-causal:${capture?.machineId || 'unknown'}:${input.captureEvidence?.experimentId || context.attemptId || context.nowUtc}`,
    activityId: 'practice:twin-diagnose-causal', kind: 'DIAGNOSTIC_RESULT',
    status: !validCapture ? 'INCONCLUSIVE' : scorePct === 100 ? 'PASSED' : 'FAILED', scorePct,
    competencyIds: ['comp-thermal-causal-diagnosis', 'comp-method-evidence'], provenance: 'DERIVED', scope: 'SIMULATED', observedAtUtc: context.nowUtc,
    source: 'EvoPracticeEngine', verificationMethod: 'EVO_CAUSAL_DIAGNOSIS_RUBRIC_V1',
    machineId: capture?.machineId || null, workspaceSessionId: context.workspaceSessionId, experimentId: input.captureEvidence?.experimentId || null,
    artifact: { diagnosis: input.diagnosis, rationale: input.rationale, acceptsSimulationLimit: input.acceptsSimulationLimit, observedDeltaCpuTemperatureC: capture?.deltaCpuTemperatureC ?? null },
    error: !validCapture ? 'VALID_CAUSAL_CAPTURE_REQUIRED' : scorePct === 100 ? null : 'DIAGNOSIS_RATIONALE_OR_SCOPE_INCOMPLETE',
  };
}

export function evaluateCausalRestoration(input: {
  captureEvidence: LearningEvidence | null;
  diagnosisEvidence: LearningEvidence | null;
  record: MachineWorkspaceRecord;
  originRecord: MachineWorkspaceRecord | null;
  restoredScenario: SimulationScenario;
  restoredFrame: UnifiedTelemetryFrame;
}, context: PracticeContext): LearningEvidence {
  const capture = captureSummaryFromEvidence(input.captureEvidence || undefined);
  const errors: string[] = [];
  if (!capture || input.captureEvidence?.status !== 'PASSED') errors.push('VALID_CAPTURE_REQUIRED');
  if (input.diagnosisEvidence?.status !== 'PASSED' || input.diagnosisEvidence.experimentId !== input.captureEvidence?.experimentId) errors.push('LINKED_DIAGNOSIS_REQUIRED');
  if (capture) {
    const restored = metricSnapshot(input.restoredFrame);
    if (input.record.ref.machineId !== capture.machineId || input.restoredFrame.machineId !== capture.machineId) errors.push('RESTORATION_CLONE_MISMATCH');
    if (!verifyOriginImmutability(input.record) || input.record.ref.originSnapshotHash !== capture.originSnapshotHash) errors.push('ORIGIN_SNAPSHOT_CHANGED');
    if (!input.originRecord || hashMachine(input.originRecord.draft) !== capture.originMachineHash) errors.push('ORIGINAL_MACHINE_WAS_MODIFIED');
    if (input.restoredScenario.faults.length) errors.push('VIRTUAL_FAULT_STILL_ACTIVE');
    if (causalControlledHash(input.restoredScenario) !== capture.controlledScenarioHash) errors.push('RESTORATION_CONTROL_VARIABLES_DIFFER');
    if (input.restoredFrame.seed !== capture.seed || input.restoredFrame.engineVersion !== capture.engineVersion) errors.push('RESTORATION_SEED_OR_ENGINE_MISMATCH');
    if (input.restoredFrame.scenarioHash !== hashCanonicalValue(input.restoredScenario)) errors.push('RESTORATION_SCENARIO_HASH_MISMATCH');
    if (restored.sequence !== capture.durationSeconds) errors.push('RESTORATION_DURATION_MISMATCH');
    if (restored.cpuTemperatureC === null || capture.baseline.cpuTemperatureC === null) errors.push('RESTORATION_TEMPERATURE_UNKNOWN');
    else if (Math.abs(restored.cpuTemperatureC - capture.baseline.cpuTemperatureC) > 0.05) errors.push('CONTROL_NOT_REPRODUCED_TEMPERATURE');
    if (restored.cpuClockMhz !== null && capture.baseline.cpuClockMhz !== null && Math.abs(restored.cpuClockMhz - capture.baseline.cpuClockMhz) > 0.05) errors.push('CONTROL_NOT_REPRODUCED_CLOCK');
  }
  const passed = errors.length === 0 && Boolean(capture);
  return {
    id: `practice:twin-verify-restoration:${input.captureEvidence?.experimentId || context.attemptId || context.nowUtc}`,
    activityId: 'practice:twin-verify-restoration', kind: 'PRACTICE_RESULT', status: passed ? 'PASSED' : 'INCONCLUSIVE', scorePct: passed ? 100 : null,
    competencyIds: ['comp-thermal-causal-diagnosis', 'comp-method-evidence'], provenance: 'SIMULATED', scope: 'SIMULATED', observedAtUtc: context.nowUtc,
    source: input.restoredFrame.engineId, verificationMethod: 'EVO_DETERMINISTIC_RESTORATION_REPLAY_V1',
    machineId: capture?.machineId || input.record.ref.machineId, workspaceSessionId: context.workspaceSessionId, experimentId: input.captureEvidence?.experimentId || null,
    artifact: { errors, restored: metricSnapshot(input.restoredFrame), expectedControl: capture?.baseline || null },
    error: passed ? null : errors.join('|'),
  };
}
