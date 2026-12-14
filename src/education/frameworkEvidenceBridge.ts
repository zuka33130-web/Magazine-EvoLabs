import type { ExperimentEvidence } from '../components/labs/framework/types';
import type { EvoCurriculum, LearningEvidence } from './contracts';
import { EVO_CURRICULUM } from './curriculumBlueprint';

export interface FrameworkLearningBridgeContext {
  machineId: string | null;
  workspaceSessionId: string | null;
  workspaceExperimentId?: string | null;
}

const present = (value: string | number): boolean => typeof value === 'number'
  ? Number.isFinite(value)
  : value.trim().length > 0;
const numeric = (value: string | number): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (!/^-?\d+(?:\.\d+)?$/.test(value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

function deltaIsConsistent(record: ExperimentEvidence): boolean {
  const baseline = numeric(record.baselineValue);
  const experiment = numeric(record.experimentValue);
  const delta = numeric(record.deltaValue);
  if (baseline === null || experiment === null || delta === null) return true; // Qualitative/code labs use non-numeric artefacts.
  const raw = String(record.deltaValue).trim();
  const decimals = raw.includes('.') ? raw.split('.')[1].length : 0;
  const roundingTolerance = 0.5 * (10 ** -decimals) + 1e-6;
  return Math.abs((experiment - baseline) - delta) <= roundingTolerance;
}

/**
 * Projects a framework run into the learner journal without manufacturing a PASS.
 * EvoLabFramework records an artefact; unlike RAM/Twin adapters it does not yet
 * evaluate a learner decision against a deterministic rubric.
 */
export function projectFrameworkLearningEvidence(
  record: ExperimentEvidence,
  context: FrameworkLearningBridgeContext,
  curriculum: EvoCurriculum = EVO_CURRICULUM,
): LearningEvidence | null {
  if (!record?.experimentId?.trim() || !record.labId?.trim()) return null;
  const expectedSurface = `framework-${record.tomeNumber}`;
  const practice = curriculum.practices.find(item => item.availability === 'AVAILABLE'
    && item.adapter === 'EXTERNAL_SURFACE'
    && item.labId === record.labId
    && item.surfaceId === expectedSurface);
  if (!practice) return null;

  const faults: string[] = [];
  if (!Number.isFinite(Date.parse(record.timestamp))) faults.push('INVALID_TIMESTAMP');
  if (!record.controlledVariable.trim() || !record.metricKey.trim() || !record.hypothesis.trim()) faults.push('EXPERIMENT_CONTEXT_REQUIRED');
  if (!present(record.baselineValue) || !present(record.experimentValue) || !present(record.deltaValue)) faults.push('AB_VALUES_REQUIRED');
  if (!record.interpretation.trim() || !record.conclusion.trim()) faults.push('INTERPRETATION_REQUIRED');
  if (!deltaIsConsistent(record)) faults.push('DELTA_INCONSISTENT');
  if (record.samples.some(sample => !Number.isFinite(sample.value) || !Number.isFinite(Date.parse(sample.timestamp)))) faults.push('INVALID_SAMPLE');
  if (record.verdict === 'INCONCLUSO') faults.push('VERDICT_INCONCLUSIVE');
  if (record.dataOrigin === 'REAL') faults.push('FRAMEWORK_CANNOT_ACCREDIT_PHYSICAL_ORIGIN');
  if (record.dataOrigin === 'NOT_AVAILABLE' || record.assessmentKind === 'UNVERIFIED_ORIGIN') faults.push('ORIGIN_NOT_ACCREDITED');

  const provenance: LearningEvidence['provenance'] = record.dataOrigin === 'SIMULATED' ? 'SIMULATED'
    : record.dataOrigin === 'DERIVED' ? 'DERIVED'
    : record.dataOrigin === 'USER_INPUT' ? 'USER_ENTERED' : 'UNKNOWN';
  const scope: LearningEvidence['scope'] = ['SIMULATED', 'DERIVED', 'USER_INPUT'].includes(record.dataOrigin) ? 'SIMULATED' : 'NOT_APPLICABLE';
  const status: LearningEvidence['status'] = faults.length ? 'INCONCLUSIVE' : 'COMPLETED';
  const workspaceExperimentId = context.workspaceExperimentId || record.workspaceExperimentId || null;

  return {
    id: `framework:${record.experimentId}`,
    activityId: practice.id,
    kind: practice.methodStage === 'DIAGNOSTICAR' ? 'DIAGNOSTIC_RESULT' : 'PRACTICE_RESULT',
    status,
    scorePct: null,
    competencyIds: practice.competencyIds,
    provenance,
    scope,
    observedAtUtc: record.timestamp,
    source: 'EvoLabFramework',
    verificationMethod: status === 'COMPLETED' ? 'FRAMEWORK_ARTIFACT_COMPLETION_ONLY_NOT_RUBRIC_GRADED' : 'FRAMEWORK_ARTIFACT_INCONCLUSIVE',
    machineId: context.machineId,
    workspaceSessionId: context.workspaceSessionId,
    // Link the already-persisted Operating journal record; do not create a second journal entry.
    experimentId: workspaceExperimentId || record.experimentId,
    artifact: {
      externalExperimentId: record.experimentId,
      workspaceExperimentId,
      journalLinked: Boolean(workspaceExperimentId),
      rubricStatus: 'NOT_RUBRIC_GRADED',
      completionMeaning: 'Artefacto A/B registrado; COMPLETED no equivale a práctica aprobada ni a dominio.',
      evidenceCriteria: practice.evidenceCriteria,
      frameworkRecord: record,
    },
    error: faults.length ? faults.join(';') : null,
  };
}
