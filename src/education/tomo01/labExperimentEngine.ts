import type { LearningEvidence } from '../contracts';
import { canonicalReportJson, hashReportPayload } from '../../services/reportIntegrity';
import { deterministicNoise } from '../../evoLab/seededRandom';
import { AGENT_PHYSICAL_MACHINE_ID_PATTERN } from '../../evoLab/physicalIdentity';
import { getTomo01Lab } from './labDefinitions';
import {
  getTomo01LabExperiment, requiredLabRunConditions, TOMO01_LAB_SCOPE_OPTIONS,
  type LabArm, type LabExperimentDefinition, type LabParameterValue, type LabRunCondition,
} from './labExperimentDefinitions';

export const TOMO01_EXPERIMENT_SCHEMA = 'EVO_TOMO01_EXPERIMENT_V1' as const;
export const TOMO01_EXPERIMENT_ENGINE_VERSION = '1.0.0' as const;
export type LabMetricValue = number | string | boolean | null;
export interface LabExperimentRun {
  sequenceIndex: number;
  condition: LabRunCondition;
  arm: LabArm;
  label: string;
  parameters: Record<string, LabParameterValue>;
  runSeed: string;
  metrics: Record<string, LabMetricValue>;
  sampleCount: number;
  dispersion: { metric: string; iqr: number; min: number; max: number };
  rollbackTarget: 'BASELINE_A' | 'RAW_SNAPSHOT_A';
  valid: boolean;
  errors: string[];
  runHash: string;
}
export interface LabExperimentResponses {
  evidenceMetricIds: string[];
  effectValue: number | string;
  observationId: string;
  hypothesisId: string;
  decisionId: string;
  recoveryId: string;
  nextEvidenceId: string;
  scopeOptionId: string;
}
export interface LabExperimentCriterion {
  id: 'protocol' | 'evidence' | 'effect' | 'observation' | 'hypothesis' | 'decision' | 'recovery' | 'nextEvidence' | 'scope';
  label: string; earnedPoints: number; maxPoints: number; critical: boolean; correct: boolean;
  expectedDisplay: string; feedback: string;
}
export interface LabExperimentGrading {
  scorePct: number; passed: boolean; criticalPassed: boolean; complete: boolean;
  criteria: LabExperimentCriterion[]; errors: string[];
}
export interface Tomo01RealInventoryBinding {
  machineId: string; snapshotId: string; sessionId: string; capturedAtUtc: string;
  snapshotHash: string;
  parameters: Record<string, LabParameterValue>;
}
export interface LabExperimentArtifact {
  schemaVersion: typeof TOMO01_EXPERIMENT_SCHEMA;
  engineVersion: typeof TOMO01_EXPERIMENT_ENGINE_VERSION;
  labId: string; labVersion: string; definitionHash: string;
  protocolSeed: string;
  sourceMode: 'SIMULATED' | 'REAL_INVENTORY';
  runs: LabExperimentRun[];
  responses: LabExperimentResponses;
  grading: LabExperimentGrading;
  replayAlgorithm: 'SHA256_CANONICAL_PARAMETRIC_ABAB_RUBRIC_V1';
}

export function labExperimentDefinitionHash(definition: LabExperimentDefinition): string {
  return hashReportPayload(definition);
}
const round = (value: number, digits = 4) => Number(value.toFixed(digits));
function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return NaN;
  return sorted[Math.min(sorted.length - 1, Math.max(0, Math.ceil(q * sorted.length) - 1))];
}
function summarizeSamples(samples: number[], metric: string, digits = 4): { median: number; p95: number; dispersion: LabExperimentRun['dispersion'] } {
  const sorted = [...samples].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25); const median = quantile(sorted, 0.5); const q3 = quantile(sorted, 0.75);
  return { median: round(median, digits), p95: round(quantile(sorted, 0.95), digits), dispersion: { metric, iqr: round(q3 - q1, digits), min: round(sorted[0], digits), max: round(sorted[sorted.length - 1], digits) } };
}
function seededSamples(seed: string, center: number, amplitude: number, count: number): number[] {
  return Array.from({ length: count }, (_, index) => center * (1 + deterministicNoise(seed, `replicate:${index}`, index, amplitude)));
}
function thermalModel(parameters: Record<string, LabParameterValue>, power = 65, burst = 4) {
  const airflow = Number(parameters.airflowPct); const ambient = Number(parameters.ambientC);
  const deficit = Math.max(0, 70 - airflow) / 60;
  const temperatureC = ambient + power * 0.5 + deficit * 58;
  const thermalFlag = temperatureC >= 78;
  const effectiveClockGHz = burst * (thermalFlag ? Math.max(0.55, 1 - Math.max(0, temperatureC - 74) * 0.025) : 1);
  return { temperatureC, thermalFlag, effectiveClockGHz };
}
function validateParameters(definition: LabExperimentDefinition, parameters: Record<string, LabParameterValue>): string[] {
  const errors: string[] = [];
  if (Object.keys(parameters).sort().join('|') !== definition.parameters.map(item => item.key).sort().join('|')) errors.push('PARAMETER_SET_MISMATCH');
  for (const parameter of definition.parameters) {
    const value = parameters[parameter.key];
    if (parameter.kind === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value) || value < (parameter.min ?? -Infinity) || value > (parameter.max ?? Infinity)) errors.push(`INVALID_PARAMETER:${parameter.key}`);
    } else if (typeof value !== 'string' || !parameter.options?.some(option => option.value === value)) errors.push(`INVALID_PARAMETER:${parameter.key}`);
  }
  for (const key of ['cl', 'channels', 'queueDepth', 'blockKiB', 'lanes', 'gpuNegotiatedLanes', 'dimm1Bytes', 'dimm2Bytes', 'dimm2Clock', 'adapterRamRaw', 'cpuCores', 'cpuThreads', 'diskBytes']) {
    if (key in parameters && !Number.isInteger(parameters[key])) errors.push(`INTEGER_PARAMETER_REQUIRED:${key}`);
  }
  if (definition.moduleCode === 'C' && Number(parameters.committedGiB) >= Number(parameters.commitLimitGiB)) errors.push('COMMIT_CHARGE_MUST_BE_BELOW_LIMIT');
  if (definition.moduleCode === 'I' && Number(parameters.committedGiB) >= Number(parameters.commitLimitGiB)) errors.push('COMMIT_CHARGE_MUST_BE_BELOW_LIMIT');
  return [...new Set(errors)];
}

function computeMetrics(definition: LabExperimentDefinition, condition: LabRunCondition, parameters: Record<string, LabParameterValue>, runSeed: string): { metrics: Record<string, LabMetricValue>; sampleCount: number; dispersion: LabExperimentRun['dispersion'] } {
  const arm: LabArm = condition === 'A' || condition === 'A2' ? 'A' : condition === 'C' ? 'C' : 'B';
  const replicationIndex = condition === 'B2' || condition === 'A2' ? 2 : 1;
  const sampleCount = definition.moduleCode === 'I' ? 5 : 3;
  if (definition.moduleCode === 'A') {
    const capacityGiB = Number(parameters.decimalGb) * 1e9 / (1024 ** 3);
    const networkRoofMBs = Number(parameters.networkGbps) * 1000 / 8;
    return { sampleCount, dispersion: { metric: 'capacityGiB', iqr: 0, min: round(capacityGiB), max: round(capacityGiB) }, metrics: {
      capacityGiB: round(capacityGiB), networkRoofMBs: round(networkRoofMBs), physicalTemperature: 'UNKNOWN', twinTemperatureC: round(Number(parameters.twinTempC), 2),
    } };
  }
  if (definition.moduleCode === 'B') {
    const thermal = thermalModel(parameters, Number(parameters.powerLimitW), Number(parameters.burstClockGHz));
    const temperature = thermal.temperatureC + deterministicNoise(runSeed, 'temperature', replicationIndex, 0.2);
    const throughputSamples = seededSamples(runSeed, thermal.effectiveClockGHz * 100, 0.006, sampleCount);
    const summary = summarizeSamples(throughputSamples, 'sustainedThroughput');
    const idealCpuTimeS = Number(parameters.instructionsBillions) * Number(parameters.cpi) / thermal.effectiveClockGHz;
    return { sampleCount, dispersion: summary.dispersion, metrics: {
      sustainedThroughput: summary.median, effectiveClockGHz: round(thermal.effectiveClockGHz), temperatureC: round(temperature, 2), thermalFlag: thermal.thermalFlag,
      lossFromBurstPct: round(Math.max(0, (1 - thermal.effectiveClockGHz / Number(parameters.burstClockGHz)) * 100), 2), idealCpuTimeS: round(idealCpuTimeS),
    } };
  }
  if (definition.moduleCode === 'C') {
    const bandwidthGBs = Number(parameters.mts) * 8 * Number(parameters.channels) / 1000;
    const casNs = Number(parameters.cl) * 2000 / Number(parameters.mts);
    const headroom = Number(parameters.commitLimitGiB) - Number(parameters.committedGiB);
    const usage = Number(parameters.committedGiB) / Number(parameters.commitLimitGiB) * 100;
    return { sampleCount, dispersion: { metric: 'casNs', iqr: 0, min: round(casNs), max: round(casNs) }, metrics: {
      bandwidthGBs: round(bandwidthGBs), casNs: round(casNs), commitHeadroomGiB: round(headroom, 3), commitUsagePct: round(usage, 2),
      memoryPressure: usage >= 95 || Number(parameters.availableGiB) < 1 ? 'HIGH_PRESSURE' : usage >= 85 || Number(parameters.availableGiB) < 2 ? 'ELEVATED' : 'WITHIN_BUDGET',
    } };
  }
  if (definition.moduleCode === 'D') {
    const base = Number(parameters.baseFrameMs); const shader = Number(parameters.shaderCompileMs); const storage = Number(parameters.storageWaitMs);
    const frames = Array.from({ length: 32 }, (_, index) => {
      const event = [16, 17, 18].includes(index) ? shader : index === 19 ? storage : 0;
      return Math.max(0.1, base * (1 + deterministicNoise(runSeed, `frame:${index}`, replicationIndex, 0.006)) + event);
    });
    const summary = summarizeSamples(frames, 'p95Ms');
    const mean = frames.reduce((sum, value) => sum + value, 0) / frames.length;
    return { sampleCount, dispersion: summary.dispersion, metrics: {
      averageFps: round(1000 / mean, 2), p95Ms: summary.p95, p99Ms: round(quantile([...frames].sort((a, b) => a - b), 0.99), 3), maxMs: summary.dispersion.max,
      localMemoryOverflowGiB: round(Math.max(0, Number(parameters.workingSetGiB) - Number(parameters.dedicatedBudgetGiB)), 3), residualStorageWaitMs: round(storage, 2),
    } };
  }
  if (definition.moduleCode === 'E') {
    const qd = Number(parameters.queueDepth); const iops = Math.min(180000, Math.pow(qd, 0.78) * Number(parameters.iopsPerWorker));
    const throughput = iops * Number(parameters.blockKiB) / 1024;
    const latency = qd / iops * 1e6;
    const warning = parameters.criticalWarning !== '0x00'; const backedUp = parameters.backupVerified === 'YES';
    return { sampleCount, dispersion: { metric: 'meanLatencyUs', iqr: 0, min: round(latency, 3), max: round(latency, 3) }, metrics: {
      throughput4kMBs: round(throughput, 3), effectiveIops: Math.round(iops), meanLatencyUs: round(latency, 3),
      cacheDropPct: round(Math.max(0, (3500 - Number(parameters.sustainedCopyMBs)) / 3500 * 100), 2),
      dataRisk: warning ? (backedUp ? 'BACKUP_VERIFIED_REPLACE_PLAN' : 'PRESERVE_DATA_IMMEDIATE') : 'ROUTINE_MONITORING',
    } };
  }
  if (definition.moduleCode === 'F') {
    const rate = parameters.generation === 'PCIE_5' ? 32 : parameters.generation === 'PCIE_4' ? 16 : 8;
    const codedLinkGBs = rate * (128 / 130) / 8 * Number(parameters.lanes);
    const expectedGpuLanes = parameters.slot2Populated === 'YES' ? 8 : 16;
    return { sampleCount, dispersion: { metric: 'codedLinkGBs', iqr: 0, min: round(codedLinkGBs), max: round(codedLinkGBs) }, metrics: {
      codedLinkGBs: round(codedLinkGBs), payload85GBs: round(codedLinkGBs * 0.85),
      topologyStatus: Number(parameters.gpuNegotiatedLanes) === expectedGpuLanes ? 'MATCHES_MANUAL_X8_X8_OR_X16' : 'TOPOLOGY_MISMATCH',
      secureBootStatus: parameters.secureBootCapable === 'YES' ? (parameters.secureBootEnabled === 'YES' ? 'CAPABLE_AND_ENABLED' : 'CAPABLE_NOT_ENABLED') : 'NOT_CAPABLE',
    } };
  }
  if (definition.moduleCode === 'G') {
    const raw = arm === 'A';
    const totalBytes = Number(parameters.dimm1Bytes) + Number(parameters.dimm2Bytes);
    const media = parameters.mediaType === 'UNSPECIFIED' ? 'UNKNOWN' : parameters.mediaType;
    const bus = parameters.busType === 'UNKNOWN' ? 'UNKNOWN' : parameters.busType;
    return { sampleCount, dispersion: { metric: 'ramGiB', iqr: 0, min: raw ? 0 : round(totalBytes / (1024 ** 3)), max: raw ? 0 : round(totalBytes / (1024 ** 3)) }, metrics: {
      ramGiB: raw ? `RAW_${totalBytes}_BYTES` : round(totalBytes / (1024 ** 3)),
      logicalThreads: Number(parameters.cpuThreads),
      dimm2Speed: raw ? `RAW_CLOCK_${parameters.dimm2Clock}` : Number(parameters.dimm2Clock) > 0 ? `${parameters.dimm2Clock} MT/s AGENT_REPORTED` : 'UNKNOWN',
      dedicatedVram: raw ? (Number(parameters.adapterRamRaw) < 0 ? 'RAW_UNAVAILABLE_IN_DATACORE' : `RAW_UINT32_${parameters.adapterRamRaw}`) : 'UNKNOWN',
      diskDecimalGB: raw ? `RAW_${parameters.diskBytes}_BYTES` : round(Number(parameters.diskBytes) / 1e9, 3),
      mediaAndBus: raw ? `RAW_${parameters.mediaType}/${parameters.busType}` : `${media}/${bus}`,
    } };
  }
  if (definition.moduleCode === 'H') {
    const thermal = thermalModel(parameters, 70, 4);
    const driverFactor = parameters.driverChanged === 'YES' && arm === 'B' ? 0.92 : 1;
    const buildFactor = parameters.buildChanged === 'YES' && arm === 'B' ? 1.07 : 1;
    const center = 260 * (4 / thermal.effectiveClockGHz) * driverFactor * buildFactor;
    const summary = summarizeSamples(seededSamples(runSeed, center, 0.01, sampleCount), 'medianExportSeconds', 3);
    return { sampleCount, dispersion: summary.dispersion, metrics: {
      medianExportSeconds: summary.median, iqrSeconds: summary.dispersion.iqr, temperatureC: round(thermal.temperatureC, 2),
      effectiveClockGHz: round(thermal.effectiveClockGHz), thermalFlag: thermal.thermalFlag, replicateCount: sampleCount,
    } };
  }
  const target = arm === 'A' ? Number(parameters.baselineP95Ms) : arm === 'B' ? Number(parameters.proxyP95Ms) : Number(parameters.ramUpgradeP95Ms);
  const confounderFactor = parameters.confounder === 'NONE' ? 1 : arm === 'B' ? 0.9 : arm === 'C' ? 1.04 : 1;
  const summary = summarizeSamples(seededSamples(runSeed, target * confounderFactor, 0.008, 5), 'p95Ms', 3);
  const addedRam = arm === 'C' ? 16 : 0;
  const headroom = Number(parameters.commitLimitGiB) + addedRam - Number(parameters.committedGiB);
  return { sampleCount: 5, dispersion: summary.dispersion, metrics: {
    p95Ms: summary.p95, committedGiB: round(Number(parameters.committedGiB), 2), commitHeadroomGiB: round(headroom, 3),
    storageWait: arm === 'B' ? 'LOW_AFTER_PROXY' : arm === 'C' ? 'MEDIUM_SCRUB_IO_REMAINS' : 'HIGH_STREAMING_WAIT',
    criterionMet: summary.p95 <= Number(parameters.acceptanceP95Ms), replicateCount: 5,
  } };
}

export function executeTomo01LabRun(
  definition: LabExperimentDefinition,
  condition: LabRunCondition,
  parameters: Record<string, LabParameterValue>,
  protocolSeed: string,
  sequenceIndex: number,
): LabExperimentRun {
  const required = requiredLabRunConditions(definition);
  const errors = validateParameters(definition, parameters);
  if (!Number.isInteger(sequenceIndex) || sequenceIndex < 0 || sequenceIndex >= required.length || required[sequenceIndex] !== condition) errors.push('RUN_CONDITION_OUT_OF_PROTOCOL');
  const arm: LabArm = condition === 'A' || condition === 'A2' ? 'A' : condition === 'C' ? 'C' : 'B';
  const runSeed = `${protocolSeed}|${definition.moduleCode}|${condition}|${sequenceIndex}`;
  const computed = errors.some(error => error.startsWith('INVALID_PARAMETER') || error.startsWith('PARAMETER_SET'))
    ? { metrics: {}, sampleCount: 0, dispersion: { metric: 'UNKNOWN', iqr: 0, min: 0, max: 0 } }
    : computeMetrics(definition, condition, parameters, runSeed);
  const label = definition.runLabels[condition];
  const rollbackTarget = definition.moduleCode === 'G' ? 'RAW_SNAPSHOT_A' : 'BASELINE_A';
  const runHash = hashReportPayload({ labId: definition.labId, definitionHash: labExperimentDefinitionHash(definition), sequenceIndex, condition, arm, parameters, runSeed, metrics: computed.metrics, sampleCount: computed.sampleCount, dispersion: computed.dispersion, rollbackTarget, valid: errors.length === 0, errors });
  return { sequenceIndex, condition, arm, label, parameters: { ...parameters }, runSeed, ...computed, rollbackTarget, valid: errors.length === 0, errors, runHash };
}

function medianRun(runs: LabExperimentRun[], conditions: LabRunCondition[], metric: string): number {
  const values = runs.filter(run => conditions.includes(run.condition)).map(run => Number(run.metrics[metric])).filter(Number.isFinite).sort((a, b) => a - b);
  return values.length ? quantile(values, 0.5) : NaN;
}
export function expectedLabExperimentEffect(definition: LabExperimentDefinition, runs: LabExperimentRun[]): number | null {
  const a = runs.find(run => run.condition === 'A'); const b = runs.find(run => run.condition === 'B');
  if (!a || !b || !a.valid || !b.valid) return null;
  if (definition.moduleCode === 'A') return round(Number(b.metrics.capacityGiB) - Number(a.metrics.capacityGiB));
  if (definition.moduleCode === 'B') return round((medianRun(runs, ['B', 'B2'], 'sustainedThroughput') - medianRun(runs, ['A', 'A2'], 'sustainedThroughput')) / medianRun(runs, ['A', 'A2'], 'sustainedThroughput') * 100);
  if (definition.moduleCode === 'C') return round(Number(b.metrics.casNs) - Number(a.metrics.casNs));
  if (definition.moduleCode === 'D') return round((Number(a.metrics.p95Ms) - Number(b.metrics.p95Ms)) / Number(a.metrics.p95Ms) * 100);
  if (definition.moduleCode === 'E') return round(Number(b.metrics.meanLatencyUs) - Number(a.metrics.meanLatencyUs));
  if (definition.moduleCode === 'F') return round(Number(b.metrics.codedLinkGBs) - Number(a.metrics.codedLinkGBs));
  if (definition.moduleCode === 'G') return round(Number(b.metrics.ramGiB));
  if (definition.moduleCode === 'H') return round((medianRun(runs, ['A', 'A2'], 'medianExportSeconds') - medianRun(runs, ['B', 'B2'], 'medianExportSeconds')) / medianRun(runs, ['A', 'A2'], 'medianExportSeconds') * 100);
  return round((Number(a.metrics.p95Ms) - Number(b.metrics.p95Ms)) / Number(a.metrics.p95Ms) * 100);
}

export function expectedLabExperimentObservation(definition: LabExperimentDefinition, runs: LabExperimentRun[]): string {
  const by = (condition: LabRunCondition) => runs.find(run => run.condition === condition)!;
  const a = by('A'); const b = by('B');
  if (definition.moduleCode === 'A') return 'NORMALIZED_COMPARISON';
  if (definition.moduleCode === 'B') {
    const gain = (medianRun(runs, ['B', 'B2'], 'sustainedThroughput') - medianRun(runs, ['A', 'A2'], 'sustainedThroughput')) / medianRun(runs, ['A', 'A2'], 'sustainedThroughput') * 100;
    return gain >= 5 && Number(a.metrics.temperatureC) - Number(b.metrics.temperatureC) >= 3 ? 'THERMAL_RECOVERY' : 'NO_SUPPORTED_EFFECT';
  }
  if (definition.moduleCode === 'C') {
    const bwDelta = Number(b.metrics.bandwidthGBs) - Number(a.metrics.bandwidthGBs); const casDelta = Number(b.metrics.casNs) - Number(a.metrics.casNs);
    if ((bwDelta > 0 && casDelta > 0) || (bwDelta < 0 && casDelta < 0)) return 'TRADEOFF';
    return bwDelta >= 0 && casDelta <= 0 ? 'B_DOMINATES_THEORETICAL' : 'A_DOMINATES_THEORETICAL';
  }
  if (definition.moduleCode === 'D') {
    const reduction = (Number(a.metrics.p95Ms) - Number(b.metrics.p95Ms)) / Number(a.metrics.p95Ms) * 100;
    if (reduction <= 5) return 'NO_P95_IMPROVEMENT';
    return Number(b.metrics.residualStorageWaitMs) > 5 ? 'SHADER_IMPROVED_IO_REMAINS' : 'SHADER_IMPROVED_NO_IO';
  }
  if (definition.moduleCode === 'E') return a.parameters.backupVerified === 'YES' ? 'QD_TRADEOFF_BACKED_UP' : 'QD_TRADEOFF_RISK';
  if (definition.moduleCode === 'F') {
    if (a.metrics.topologyStatus === 'TOPOLOGY_MISMATCH' || b.metrics.topologyStatus === 'TOPOLOGY_MISMATCH') return 'TOPOLOGY_MISMATCH';
    return Math.abs(Number(b.metrics.codedLinkGBs) - Number(a.metrics.codedLinkGBs)) < 0.1 ? 'EQUIVALENT_DOCUMENTED' : 'DIFFERENT_DOCUMENTED';
  }
  if (definition.moduleCode === 'G') return Number(b.parameters.dimm2Clock) > 0 ? 'CLOCK_OBSERVED_VRAM_UNKNOWN' : 'NULL_SAFE_NORMALIZED';
  if (definition.moduleCode === 'H') {
    if (a.parameters.driverChanged !== b.parameters.driverChanged || a.parameters.buildChanged !== b.parameters.buildChanged || a.parameters.driverChanged === 'YES' || a.parameters.buildChanged === 'YES') return 'INCONCLUSIVE_CONFOUNDER';
    const improvement = expectedLabExperimentEffect(definition, runs) ?? 0;
    return improvement >= 5 && Number(a.metrics.temperatureC) - Number(b.metrics.temperatureC) >= 3 ? 'REPRODUCED_BOUNDED' : 'NO_REPRODUCIBLE_EFFECT';
  }
  if (a.parameters.confounder !== 'NONE') return 'INCONCLUSIVE_CONFOUNDER';
  const bMeets = Boolean(b.metrics.criterionMet); const cMeets = Boolean(by('C').metrics.criterionMet);
  return bMeets && cMeets ? 'BOTH_OPTIONS_MEET' : bMeets ? 'ONLY_PROXY_MEETS' : cMeets ? 'ONLY_RAM_MEETS' : 'NO_OPTION_MEETS';
}

function choiceFeedback(options: Array<{ id: string; label: string; feedback: string }>, actual: string, expected: string): { correct: boolean; expectedDisplay: string; feedback: string } {
  const expectedOption = options.find(option => option.id === expected);
  const actualOption = options.find(option => option.id === actual);
  return { correct: actual === expected, expectedDisplay: expectedOption?.label || expected, feedback: actual === expected ? (actualOption?.feedback || 'Criterio satisfecho.') : `${actualOption?.feedback || 'Opción no registrada.'} Revisá: ${expectedOption?.label || expected}.` };
}
export function validateLabExperimentProtocol(definition: LabExperimentDefinition, runs: LabExperimentRun[]): { valid: boolean; errors: string[]; detail: string } {
  const required = requiredLabRunConditions(definition); const errors: string[] = [];
  if (runs.length !== required.length || runs.some((run, index) => run.sequenceIndex !== index || run.condition !== required[index])) errors.push('REQUIRED_SEQUENCE_INCOMPLETE_OR_REORDERED');
  if (runs.some(run => !run.valid)) errors.push('INVALID_RUN_PRESENT');
  const a = runs.find(run => run.condition === 'A'); const b = runs.find(run => run.condition === 'B');
  const b2 = runs.find(run => run.condition === 'B2'); const a2 = runs.find(run => run.condition === 'A2');
  if (!a || !b || !a2 || (definition.protocol !== 'MULTI_ARM' && !b2)) errors.push('BASELINE_INTERVENTION_OR_RETURN_MISSING');
  if (a && b && a2) {
    if (canonicalReportJson(a.parameters) !== canonicalReportJson(a2.parameters)) errors.push('CONTROL_RETURN_PARAMETERS_CHANGED');
    if (b2 && canonicalReportJson(b.parameters) !== canonicalReportJson(b2.parameters)) errors.push('RETEST_PARAMETERS_CHANGED');
    if (definition.protocol === 'ABAB' && b2) {
      const changed = definition.parameters.filter(parameter => canonicalReportJson(a.parameters[parameter.key]) !== canonicalReportJson(b.parameters[parameter.key])).map(parameter => parameter.key);
      const allowed = [...definition.causalParameterKeys].sort(); const actual = [...changed].sort();
      const validChange = definition.comparisonKind === 'CAUSAL'
        ? canonicalReportJson(actual) === canonicalReportJson(allowed)
        : actual.length > 0 && actual.every(key => allowed.includes(key));
      if (!validChange) errors.push(definition.comparisonKind === 'CAUSAL' ? `SINGLE_VARIABLE_VIOLATION:${actual.join(',') || 'NONE'}` : `CONFIGURATION_VARIABLE_OUTSIDE_DECLARED_SET:${actual.join(',') || 'NONE'}`);
      for (const confounder of ['driverChanged', 'buildChanged']) {
        // A shared YES is an explicitly declared negative-case injection during B/B2.
        // A difference between arms is an uncontrolled protocol violation.
        if (confounder in a.parameters && a.parameters[confounder] !== b.parameters[confounder]) errors.push(`CONFOUNDER_CHANGED_BETWEEN_ARMS:${confounder}`);
      }
    }
    if (definition.protocol === 'MULTI_ARM' && canonicalReportJson(a.parameters) !== canonicalReportJson(b.parameters)) errors.push('MULTI_ARM_BASELINE_PARAMETERS_CHANGED');
  }
  const minimumReplicates = definition.moduleCode === 'I' ? 5 : 3;
  if (runs.some(run => run.sampleCount < minimumReplicates)) errors.push(`INSUFFICIENT_REPLICATES_MIN_${minimumReplicates}`);
  if (a && a2 && a.valid && a2.valid && definition.protocol !== 'NORMALIZE') {
    const controlMetric = definition.moduleCode === 'B' ? 'sustainedThroughput' : definition.moduleCode === 'H' ? 'medianExportSeconds' : definition.moduleCode === 'I' ? 'p95Ms' : definition.metrics[0].key;
    const first = Number(a.metrics[controlMetric]); const returned = Number(a2.metrics[controlMetric]);
    if (Number.isFinite(first) && Math.abs(returned - first) / Math.max(Math.abs(first), 1e-9) > 0.05) errors.push('CONTROL_DID_NOT_RETURN_WITHIN_5_PERCENT');
  }
  if (b && b2 && b.valid && b2.valid) {
    const metric = definition.moduleCode === 'B' ? 'sustainedThroughput' : definition.moduleCode === 'H' ? 'medianExportSeconds' : definition.metrics[0].key;
    const first = Number(b.metrics[metric]); const retest = Number(b2.metrics[metric]);
    if (Number.isFinite(first) && Math.abs(retest - first) / Math.max(Math.abs(first), 1e-9) > 0.05) errors.push('RETEST_NOT_REPRODUCIBLE_WITHIN_5_PERCENT');
  }
  if (definition.moduleCode === 'I' && a && a.valid && Number(a.metrics.p95Ms) <= Number(a.parameters.acceptanceP95Ms)) errors.push('BASELINE_ALREADY_MEETS_ACCEPTANCE_CRITERION');
  return { valid: errors.length === 0, errors: [...new Set(errors)], detail: errors.length ? errors.join(' · ') : `${required.join('→')} · parámetros congelados por brazo · N≥${minimumReplicates} · retorno/retest dentro de 5%` };
}

export function gradeTomo01LabExperiment(definition: LabExperimentDefinition, protocolSeed: string, runs: LabExperimentRun[], responses: LabExperimentResponses, sourceMode: 'SIMULATED' | 'REAL_INVENTORY' = 'SIMULATED'): LabExperimentGrading {
  const errors: string[] = [];
  if (typeof protocolSeed !== 'string' || protocolSeed.length < 8 || protocolSeed.length > 180) errors.push('PROTOCOL_SEED_INVALID');
  const expectedOrder = requiredLabRunConditions(definition);
  runs.forEach((run, index) => {
    const condition = expectedOrder[index];
    if (!condition) return;
    const recomputed = executeTomo01LabRun(definition, condition, run.parameters, protocolSeed, index);
    if (canonicalReportJson(run) !== canonicalReportJson(recomputed)) errors.push(`RUN_REPLAY_MISMATCH:${condition}`);
  });
  const protocol = validateLabExperimentProtocol(definition, runs);
  errors.push(...protocol.errors);
  const criteria: LabExperimentCriterion[] = [];
  criteria.push({ id: 'protocol', label: 'Secuencia, controles, réplicas y retorno', earnedPoints: protocol.valid ? 20 : 0, maxPoints: 20, critical: true, correct: protocol.valid, expectedDisplay: expectedOrder.join(' → '), feedback: protocol.valid ? protocol.detail : `Protocolo incompleto o no controlado: ${protocol.detail}. ${definition.recoveryGuide}` });
  const requiredIds = [...definition.requiredEvidenceMetricIds].sort(); const actualIds = Array.isArray(responses.evidenceMetricIds) ? [...new Set(responses.evidenceMetricIds)].sort() : [];
  const knownIds = new Set([...definition.metrics.map(metric => metric.key), ...definition.evidenceDistractors.map(item => item.id)]);
  const evidenceCorrect = actualIds.length === (responses.evidenceMetricIds?.length ?? -1) && actualIds.every(id => knownIds.has(id)) && canonicalReportJson(actualIds) === canonicalReportJson(requiredIds);
  criteria.push({ id: 'evidence', label: 'Evidencia mínima y exclusión de distractores', earnedPoints: evidenceCorrect ? 15 : 0, maxPoints: 15, critical: true, correct: evidenceCorrect, expectedDisplay: requiredIds.join(' · '), feedback: evidenceCorrect ? 'Evidencia suficiente para contrastar la pregunta, sin confundir catálogo/mejor corrida/UNKNOWN.' : `Seleccioná exactamente: ${requiredIds.join(', ')}. La mejor corrida, catálogo o cero por UNKNOWN no sustituyen métricas.` });
  const expectedEffect = expectedLabExperimentEffect(definition, runs);
  const actualEffect = typeof responses.effectValue === 'number' ? responses.effectValue : typeof responses.effectValue === 'string' && responses.effectValue.trim() ? Number(responses.effectValue.replace(',', '.')) : NaN;
  const effectCorrect = expectedEffect !== null && Number.isFinite(actualEffect) && Math.abs(actualEffect - expectedEffect) <= definition.effect.tolerance + Number.EPSILON;
  criteria.push({ id: 'effect', label: 'Cálculo del efecto desde las corridas', earnedPoints: effectCorrect ? 15 : 0, maxPoints: 15, critical: true, correct: effectCorrect, expectedDisplay: expectedEffect === null ? 'UNKNOWN' : `${expectedEffect} ${definition.effect.unit}`, feedback: effectCorrect ? `Efecto reproducido con la fórmula: ${definition.effect.formula}` : `Recalculá desde A/B (no desde el gabarito): ${definition.effect.formula} Esperado dentro de ±${definition.effect.tolerance} ${definition.effect.unit}.` });
  const expectedObservationId = expectedLabExperimentObservation(definition, runs);
  const observation = choiceFeedback(definition.observations, responses.observationId, expectedObservationId);
  criteria.push({ id: 'observation', label: 'Observación condicionada a los datos', earnedPoints: observation.correct ? 15 : 0, maxPoints: 15, critical: true, ...observation });
  const hypothesis = choiceFeedback(definition.hypotheses.options, responses.hypothesisId, definition.hypotheses.correctOptionId);
  criteria.push({ id: 'hypothesis', label: 'Hipótesis mecanicista falsable', earnedPoints: hypothesis.correct ? 10 : 0, maxPoints: 10, critical: true, ...hypothesis });
  const expectedDecisionId = expectedObservationId === 'INCONCLUSIVE_CONFOUNDER' && definition.decision.options.some(option => option.id === 'ISOLATE_AND_REPEAT')
    ? 'ISOLATE_AND_REPEAT' : definition.decision.correctOptionId;
  const decision = choiceFeedback(definition.decision.options, responses.decisionId, expectedDecisionId);
  criteria.push({ id: 'decision', label: 'Decisión proporcional al alcance', earnedPoints: decision.correct ? 10 : 0, maxPoints: 10, critical: true, ...decision });
  const recovery = choiceFeedback(definition.recovery.options, responses.recoveryId, definition.recovery.correctOptionId);
  criteria.push({ id: 'recovery', label: 'Rollback y recuperación verificables', earnedPoints: recovery.correct ? 5 : 0, maxPoints: 5, critical: true, ...recovery });
  const next = choiceFeedback(definition.nextEvidence.options, responses.nextEvidenceId, definition.nextEvidence.correctOptionId);
  criteria.push({ id: 'nextEvidence', label: 'Siguiente evidencia / límite físico', earnedPoints: next.correct ? 5 : 0, maxPoints: 5, critical: true, ...next });
  const expectedScope = sourceMode === 'REAL_INVENTORY' ? 'REAL_INVENTORY_ONLY' : 'SIMULATION_BOUNDED';
  const scope = choiceFeedback(TOMO01_LAB_SCOPE_OPTIONS, responses.scopeOptionId, expectedScope);
  criteria.push({ id: 'scope', label: 'Alcance y límite de afirmación', earnedPoints: scope.correct ? 5 : 0, maxPoints: 5, critical: true, ...scope });
  const scorePct = criteria.reduce((sum, criterion) => sum + criterion.earnedPoints, 0);
  const criticalPassed = criteria.every(criterion => !criterion.critical || criterion.correct);
  const complete = Boolean(responses.evidenceMetricIds?.length && String(responses.effectValue ?? '').trim() && responses.observationId && responses.hypothesisId && responses.decisionId && responses.recoveryId && responses.nextEvidenceId && responses.scopeOptionId);
  if (!complete) errors.push('EXPERIMENT_RESPONSES_INCOMPLETE');
  return { scorePct, passed: complete && errors.length === 0 && criticalPassed && scorePct >= 80, criticalPassed, complete, criteria, errors: [...new Set(errors)] };
}

export function tomo01LabExperimentOutcome(definition: LabExperimentDefinition, runs: LabExperimentRun[]): 'CONTROLLED_RESULT' | 'INCONCLUSIVE_CONFOUNDER' {
  return expectedLabExperimentObservation(definition, runs) === 'INCONCLUSIVE_CONFOUNDER' ? 'INCONCLUSIVE_CONFOUNDER' : 'CONTROLLED_RESULT';
}
function experimentStatus(definition: LabExperimentDefinition, runs: LabExperimentRun[], grading: LabExperimentGrading): LearningEvidence['status'] {
  if (!grading.passed) return 'FAILED';
  return tomo01LabExperimentOutcome(definition, runs) === 'INCONCLUSIVE_CONFOUNDER' ? 'INCONCLUSIVE' : 'PASSED';
}
function experimentError(definition: LabExperimentDefinition, runs: LabExperimentRun[], grading: LabExperimentGrading): string | null {
  const status = experimentStatus(definition, runs, grading);
  if (status === 'PASSED') return null;
  if (status === 'INCONCLUSIVE') return 'EXPERIMENT_INCONCLUSIVE_CONFOUNDER_METHOD_ONLY_NOT_ACCREDITING';
  return grading.errors.join('|') || 'EXPERIMENT_RUBRIC_NOT_MET';
}
function validRealBindingShape(binding: Tomo01RealInventoryBinding | null | undefined, definition: LabExperimentDefinition, runs: LabExperimentRun[]): binding is Tomo01RealInventoryBinding {
  return Boolean(binding && definition.moduleCode === 'G' && /^[a-f0-9]{64}$/.test(binding.snapshotHash)
    && runs[0] && canonicalReportJson(binding.parameters) === canonicalReportJson(runs[0].parameters));
}

export function createTomo01LabExperimentEvidence(input: {
  labId: string; protocolSeed: string; runs: LabExperimentRun[]; responses: LabExperimentResponses;
  workspaceSessionId: string; nowUtc?: string;
  realBinding?: Tomo01RealInventoryBinding | null;
}): LearningEvidence {
  const definition = getTomo01LabExperiment(input.labId); const lab = getTomo01Lab(input.labId);
  const definitionHash = labExperimentDefinitionHash(definition);
  const runs = input.runs.map((run, index) => executeTomo01LabRun(definition, run.condition, run.parameters, input.protocolSeed, index));
  if (input.realBinding && !validRealBindingShape(input.realBinding, definition, runs)) throw new Error('EXPERIMENT_REAL_BINDING_UNSUPPORTED_OR_PARAMETER_MISMATCH');
  const real = input.realBinding || null;
  const sourceMode = real ? 'REAL_INVENTORY' : 'SIMULATED';
  const grading = gradeTomo01LabExperiment(definition, input.protocolSeed, runs, input.responses, sourceMode);
  const experimentalOutcome = tomo01LabExperimentOutcome(definition, runs);
  const status = experimentStatus(definition, runs, grading);
  const artifact: LabExperimentArtifact & { realBinding: Tomo01RealInventoryBinding | null; experimentalOutcome: 'CONTROLLED_RESULT' | 'INCONCLUSIVE_CONFOUNDER'; accreditsPractice: boolean; includesDiagnostic: boolean; physicalWindowsHardwareValidated: boolean } = {
    schemaVersion: TOMO01_EXPERIMENT_SCHEMA, engineVersion: TOMO01_EXPERIMENT_ENGINE_VERSION,
    labId: definition.labId, labVersion: lab.version, definitionHash, protocolSeed: input.protocolSeed, sourceMode, runs,
    responses: input.responses, grading, replayAlgorithm: 'SHA256_CANONICAL_PARAMETRIC_ABAB_RUBRIC_V1',
    realBinding: real, experimentalOutcome, accreditsPractice: status === 'PASSED', includesDiagnostic: lab.includesDiagnostic, physicalWindowsHardwareValidated: false,
  };
  const idHash = hashReportPayload({ labId: definition.labId, definitionHash, protocolSeed: input.protocolSeed, sourceMode, runs, responses: input.responses, realBinding: real });
  return {
    id: `tomo01-experiment:${definition.moduleCode}:${idHash.slice(0, 32)}`,
    activityId: definition.labId, kind: 'PRACTICE_RESULT', status, scorePct: grading.scorePct,
    competencyIds: lab.competencyIds, provenance: real ? 'AGENT_REPORTED' : 'SIMULATED', scope: real ? 'PHYSICAL' : 'SIMULATED',
    observedAtUtc: input.nowUtc || new Date().toISOString(), source: `EvoTomo01ExperimentEngine@${TOMO01_EXPERIMENT_ENGINE_VERSION}`,
    verificationMethod: 'PARAMETRIC_ABAB_RUBRIC_REPLAY_SHA256_V1', machineId: real?.machineId || null,
    workspaceSessionId: input.workspaceSessionId, experimentId: `tomo01:experiment:${definition.moduleCode}:${idHash.slice(0, 20)}`,
    artifact: artifact as unknown as LearningEvidence['artifact'],
    error: experimentError(definition, runs, grading),
  };
}

export function replayTomo01LabExperimentEvidence(evidence: LearningEvidence): { valid: boolean; error: string | null; grading: LabExperimentGrading | null } {
 try {
  const fail = (error: string) => ({ valid: false, error, grading: null });
  const lab = getTomo01Lab(evidence.activityId); const definition = TOMO01_LAB_EXPERIMENT_MAP_SAFE(evidence.activityId);
  if (!lab || !definition || evidence.kind !== 'PRACTICE_RESULT') return fail('EXPERIMENT_NOT_REGISTERED_OR_KIND_MISMATCH');
  if (!evidence || typeof evidence !== 'object' || !evidence.artifact || typeof evidence.artifact !== 'object' || Array.isArray(evidence.artifact)) return fail('EXPERIMENT_PAYLOAD_INCOMPLETE');
  const artifact = evidence.artifact as unknown as Partial<LabExperimentArtifact> & { realBinding?: { machineId?: unknown; snapshotId?: unknown; sessionId?: unknown; capturedAtUtc?: unknown } | null; includesDiagnostic?: boolean; physicalWindowsHardwareValidated?: boolean };
  if (artifact.schemaVersion !== TOMO01_EXPERIMENT_SCHEMA || artifact.engineVersion !== TOMO01_EXPERIMENT_ENGINE_VERSION || artifact.replayAlgorithm !== 'SHA256_CANONICAL_PARAMETRIC_ABAB_RUBRIC_V1') return fail('EXPERIMENT_SCHEMA_OR_ALGORITHM_UNSUPPORTED');
  if (!artifact.responses || !Array.isArray(artifact.runs) || typeof artifact.protocolSeed !== 'string') return fail('EXPERIMENT_PAYLOAD_INCOMPLETE');
  const definitionHash = labExperimentDefinitionHash(definition);
  if (artifact.labVersion !== lab.version || artifact.definitionHash !== definitionHash || artifact.labId !== definition.labId) return fail('EXPERIMENT_DEFINITION_HASH_MISMATCH');
  const runs = artifact.runs.map((run, index) => executeTomo01LabRun(definition, run.condition, run.parameters, artifact.protocolSeed!, index));
  if (canonicalReportJson(runs) !== canonicalReportJson(artifact.runs)) return fail('EXPERIMENT_RUN_HASH_OR_MODEL_REPLAY_MISMATCH');
  const grading = gradeTomo01LabExperiment(definition, artifact.protocolSeed, runs, artifact.responses, artifact.sourceMode);
  if (artifact.sourceMode !== 'SIMULATED' && artifact.sourceMode !== 'REAL_INVENTORY') return fail('EXPERIMENT_SOURCE_MODE_INVALID');
  const realBinding = artifact.realBinding;
  const real = Boolean(realBinding && definition.moduleCode === 'G' && validRealBindingShape(realBinding as Tomo01RealInventoryBinding, definition, runs));
  if (realBinding && !real) return fail('EXPERIMENT_REAL_BINDING_SHAPE_OR_RUN_PARAMETERS_MISMATCH');
  if (real) {
    const capturedAtUtc = String(realBinding?.capturedAtUtc || ''); const age = Date.parse(evidence.observedAtUtc) - Date.parse(capturedAtUtc);
    if (typeof realBinding?.machineId !== 'string' || !AGENT_PHYSICAL_MACHINE_ID_PATTERN.test(realBinding.machineId)
      || typeof realBinding.snapshotId !== 'string' || !realBinding.snapshotId || typeof realBinding.sessionId !== 'string' || !realBinding.sessionId
      || !Number.isFinite(age) || age < -30_000 || age > 20 * 60_000 || evidence.machineId !== realBinding.machineId) return fail('EXPERIMENT_REAL_BINDING_INVALID');
  } else if (realBinding !== null || evidence.machineId !== null) return fail('EXPERIMENT_SIMULATED_PHYSICAL_BINDING_PRESENT');
  if (artifact.sourceMode !== (real ? 'REAL_INVENTORY' : 'SIMULATED')) return fail('EXPERIMENT_SOURCE_MODE_BINDING_MISMATCH');
  if (evidence.scope !== (real ? 'PHYSICAL' : 'SIMULATED') || evidence.provenance !== (real ? 'AGENT_REPORTED' : 'SIMULATED') || artifact.physicalWindowsHardwareValidated !== false || artifact.includesDiagnostic !== lab.includesDiagnostic) return fail('EXPERIMENT_SCOPE_OR_PROVENANCE_PROMOTION');
  const idHash = hashReportPayload({ labId: definition.labId, definitionHash, protocolSeed: artifact.protocolSeed, sourceMode: artifact.sourceMode, runs, responses: artifact.responses, realBinding: real ? realBinding : null });
  const expectedId = `tomo01-experiment:${definition.moduleCode}:${idHash.slice(0, 32)}`;
  const expectedError = experimentError(definition, runs, grading);
  const expectedStatus = experimentStatus(definition, runs, grading);
  const expectedOutcome = tomo01LabExperimentOutcome(definition, runs);
  if ((artifact as any).experimentalOutcome !== expectedOutcome || (artifact as any).accreditsPractice !== (expectedStatus === 'PASSED')) return fail('EXPERIMENT_OUTCOME_OR_ACCREDITATION_MISMATCH');
  if (evidence.id !== expectedId || evidence.scorePct !== grading.scorePct || evidence.status !== expectedStatus || canonicalReportJson(artifact.grading) !== canonicalReportJson(grading)) return fail('EXPERIMENT_RUBRIC_OR_ID_RECOMPUTE_MISMATCH');
  if (canonicalReportJson(evidence.competencyIds) !== canonicalReportJson(lab.competencyIds) || evidence.source !== `EvoTomo01ExperimentEngine@${TOMO01_EXPERIMENT_ENGINE_VERSION}` || evidence.verificationMethod !== 'PARAMETRIC_ABAB_RUBRIC_REPLAY_SHA256_V1' || evidence.experimentId !== `tomo01:experiment:${definition.moduleCode}:${idHash.slice(0, 20)}` || evidence.error !== expectedError) return fail('EXPERIMENT_ENVELOPE_RECOMPUTE_MISMATCH');
  return { valid: true, error: null, grading };
 } catch { return { valid: false, error: 'EXPERIMENT_REPLAY_REJECTED_MALFORMED_PAYLOAD', grading: null }; }
}
function TOMO01_LAB_EXPERIMENT_MAP_SAFE(labId: string): LabExperimentDefinition | null {
  try { return getTomo01LabExperiment(labId); } catch { return null; }
}
