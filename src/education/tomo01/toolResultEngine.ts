import type { LearningEvidence } from '../contracts';
import { EVO_MASTER_TOOLS_CATALOG } from '../../data/evoToolsData';
import { canonicalReportJson, hashReportPayload } from '../../services/reportIntegrity';
import { calculateRamLatency, type RamLatencyInput, type RamLatencyResult } from '../../utils/ramLatencyUtils';
import { createExamAttemptSeed } from '../assessmentEngine';
import { TOMO01_PRACTICES, TOMO_01_PACK_VERSION } from './tomo01Pack';

export const TOMO01_TOOL_RESULT_SCHEMA = 'EVO_TOMO01_TOOL_RESULT_V1' as const;
export interface RamToolArtifactInput {
  frequencyMTs: number;
  cl: number;
  tRcd: number;
  tRp: number;
  tRas: number;
  channelTopology: 'single' | 'dual' | 'quad';
}

export function validateRamToolInput(raw: RamToolArtifactInput): RamLatencyInput {
  const integerInRange = (value: number, min: number, max: number) => Number.isFinite(value) && Number.isInteger(value) && value >= min && value <= max;
  if (!integerInRange(raw.frequencyMTs, 2133, 8400)) throw new Error('MT/s debe ser un entero entre 2133 y 8400.');
  if (!integerInRange(raw.cl, 1, 128)) throw new Error('CL debe ser un entero entre 1 y 128.');
  for (const [label, value] of [['tRCD', raw.tRcd], ['tRP', raw.tRp], ['tRAS', raw.tRas]] as const) {
    if (!integerInRange(value, 1, 512)) throw new Error(`${label} debe ser un entero entre 1 y 512.`);
  }
  if (!['single', 'dual', 'quad'].includes(raw.channelTopology)) throw new Error('Seleccioná una topología de canales válida.');
  return { frequencyMhz: raw.frequencyMTs, cl: raw.cl, tRcd: raw.tRcd, tRp: raw.tRp, tRas: raw.tRas, channelTopology: raw.channelTopology };
}

export function createTomo01RamToolEvidence(input: {
  values: RamToolArtifactInput;
  workspaceSessionId: string;
  attemptSeed?: string;
  nowUtc?: string;
}): LearningEvidence {
  const practice = TOMO01_PRACTICES.find(item => item.id === 'practice:tomo-01:memory-bandwidth-pressure')!;
  if (!EVO_MASTER_TOOLS_CATALOG.some(tool => tool.id === 'med-latency-calc' && tool.status === 'DISPONIBLE') || !practice.toolIds.includes('med-latency-calc')) throw new Error('TOOL_NOT_BOUND_TO_TOMO01');
  const calculationInput = validateRamToolInput(input.values);
  const output: RamLatencyResult = calculateRamLatency(calculationInput);
  if (output.absoluteLatencyNs === null || output.bandwidthGBs === null) throw new Error('RAM_CALCULATION_UNKNOWN');
  const nowUtc = input.nowUtc || new Date().toISOString();
  const attemptSeed = input.attemptSeed || createExamAttemptSeed('med-latency-calc');
  const canonicalInput: RamToolArtifactInput = { ...input.values };
  const inputHash = hashReportPayload(canonicalInput);
  return {
    id: `tomo01-tool:${hashReportPayload({ toolId: 'med-latency-calc', attemptSeed, inputHash }).slice(0, 32)}`,
    activityId: practice.id, kind: 'DIAGNOSTIC_RESULT', status: 'COMPLETED', scorePct: null,
    competencyIds: practice.competencyIds, provenance: 'DERIVED', scope: 'NOT_APPLICABLE', observedAtUtc: nowUtc,
    source: 'EvoLatencyCalculator@1.1.0', verificationMethod: 'CANONICAL_RAM_TOOL_REPLAY_SHA256_V1',
    machineId: null, workspaceSessionId: input.workspaceSessionId, experimentId: null,
    artifact: {
      schemaVersion: TOMO01_TOOL_RESULT_SCHEMA, toolId: 'med-latency-calc', attemptSeed, inputHash,
      input: canonicalInput, output, includesDiagnostic: false, accreditsPractice: false,
      documentation: 'tCL=(CL×2000)/MT/s; BW PHY=MT/s×8 B×canales/1000. No mide latencia total, canales efectivos del host ni rendimiento de aplicación.',
    },
    error: null,
  };
}

export function replayTomo01ToolEvidence(evidence: LearningEvidence): { valid: boolean; error: string | null } {
  const a = evidence.artifact as any;
  if (evidence.kind !== 'DIAGNOSTIC_RESULT' || a?.schemaVersion !== TOMO01_TOOL_RESULT_SCHEMA || a.toolId !== 'med-latency-calc') return { valid: false, error: 'TOOL_RESULT_SCHEMA_MISMATCH' };
  const practice = TOMO01_PRACTICES.find(item => item.id === evidence.activityId);
  if (!practice || !practice.toolIds.includes(a.toolId) || evidence.status !== 'COMPLETED' || evidence.scorePct !== null) return { valid: false, error: 'TOOL_RESULT_ACTIVITY_OR_STATUS_MISMATCH' };
  try {
    const output = calculateRamLatency(validateRamToolInput(a.input));
    const inputHash = hashReportPayload(a.input);
    const expectedId = `tomo01-tool:${hashReportPayload({ toolId: a.toolId, attemptSeed: a.attemptSeed, inputHash }).slice(0, 32)}`;
    if (a.inputHash !== inputHash || evidence.id !== expectedId || canonicalReportJson(a.output) !== canonicalReportJson(output)) return { valid: false, error: 'TOOL_RESULT_RECOMPUTE_MISMATCH' };
  } catch { return { valid: false, error: 'TOOL_RESULT_INPUT_INVALID' }; }
  if (a.includesDiagnostic !== false || a.accreditsPractice !== false || evidence.provenance !== 'DERIVED' || evidence.scope !== 'NOT_APPLICABLE'
    || evidence.source !== 'EvoLatencyCalculator@1.1.0' || evidence.verificationMethod !== 'CANONICAL_RAM_TOOL_REPLAY_SHA256_V1'
    || evidence.machineId !== null || evidence.error !== null || canonicalReportJson(evidence.competencyIds) !== canonicalReportJson(practice.competencyIds)) return { valid: false, error: 'TOOL_RESULT_ENVELOPE_MISMATCH' };
  return { valid: true, error: null };
}
