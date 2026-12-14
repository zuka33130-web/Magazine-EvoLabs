/**
 * Shared operational contracts for every EVO Labs surface.
 *
 * Invariants:
 * - REAL is a host-bound read/execution environment, never a visual preset.
 * - VIRTUAL and CLONE machines can only run in SIMULATED.
 * - A clone owns a new ID and an immutable origin snapshot; it never updates it.
 * - Unknown measurements are null + UNKNOWN, never zero or a catalogue default.
 */

import type { Machine } from '../components/evoLabCore/types';
import type { WorkloadStack } from '../components/evoLabCore/services/digitalTwin/types';
import type { AgentConnectionStatus } from '../evoDataCore/types/system.types';

export const EVO_OPERATING_SCHEMA_VERSION = 'EVO_OPERATING_CONTEXT_V1' as const;
export const EVO_SIMULATION_ENGINE_ID = 'EVO_UNIFIED_DIGITAL_TWIN' as const;
export const EVO_SIMULATION_ENGINE_VERSION = '1.0.0' as const;

export type OperatingEnvironmentMode = 'SIMULATED' | 'REAL';
export type OperationalMachineKind = 'PHYSICAL' | 'VIRTUAL' | 'CLONE';
export type RestorationMode = 'MANUAL' | 'AUTOMATIC' | 'PERSISTENT';

export type TelemetryProvenance =
  | 'SIMULATED'
  | 'AGENT_REPORTED'
  | 'BROWSER_REPORTED'
  | 'USER_ENTERED'
  | 'DERIVED'
  | 'UNKNOWN';

export type TelemetryValidity = 'VALID' | 'STALE' | 'UNAVAILABLE' | 'ERROR' | 'WARMUP' | 'UNKNOWN';

/** Field/sample envelope shared by simulation, DataCore adapters and reports. */
export interface TelemetrySample<T = number> {
  metricId: string;
  value: T | null;
  unit: string;
  observedAtUtc: string;
  sessionId: string;
  agentSessionId?: string;
  sequence: number;
  machineId: string;
  scenarioId: string;
  engineId: string;
  engineVersion: string;
  provenance: TelemetryProvenance;
  validity: TelemetryValidity;
  /** Concrete provider, e.g. evo-agent:Win32_PerfFormattedData or model:thermal. */
  source: string;
  /** Acquisition or mathematical method; SIMULATED always names its model. */
  method: string;
  /** Metric IDs/fields used by a derived value; empty for direct/model samples. */
  derivedFrom: string[];
  error: string | null;
}

export interface OperationalMachineRef {
  machineId: string;
  kind: OperationalMachineKind;
  displayName: string;
  originMachineId: string | null;
  originSnapshotId: string | null;
  originSnapshotHash: string | null;
  originCapturedAtUtc: string | null;
}

export interface ImmutableMachineOrigin {
  readonly snapshotId: string;
  readonly sourceMachineId: string;
  readonly capturedAtUtc: string;
  readonly contentHash: string;
  readonly machine: Readonly<Machine>;
}

export interface MachineWorkspaceRecord {
  ref: OperationalMachineRef;
  draft: Machine;
  baseline: Machine;
  origin: ImmutableMachineOrigin | null;
  createdAtUtc: string;
  updatedAtUtc: string;
  revision: number;
}

export interface SimulationFault {
  id: 'BCD_CORRUPT' | 'GPU_DRIVER_MISSING' | 'NCSI_STOPPED' | 'RAM_MODULE_DISABLED' | 'COOLING_DEGRADED' | 'STORAGE_THROTTLED';
  targetNodeId: string;
  enabled: boolean;
  /** Virtual-only magnitude in [0,1]. It is never sent to EvoAgentClient. */
  severity: number;
}

export interface VirtualSoftwareState {
  osProfile: 'WINDOWS_11' | 'GENERIC_KERNEL' | 'UNKNOWN';
  stoppedServices: string[];
  degradedDrivers: string[];
  syntheticProcesses: Array<{ id: string; name: string; cpuDemandPct: number; ramDemandGb: number }>;
}

export interface SimulationScenario {
  scenarioId: string;
  title: string;
  seed: string;
  workloadStack: WorkloadStack;
  /** 0 = idle baseline, 1 = workload stack as declared, up to 1.5 synthetic stress. */
  stressMultiplier: number;
  /** Explicit model assumption, not a room measurement unless separately reported. */
  ambientTemperatureC: number;
  ambientProvenance: 'USER_ENTERED' | 'SIMULATED';
  faults: SimulationFault[];
  software: VirtualSoftwareState;
}

export interface OperatingSession {
  workspaceSessionId: string;
  dataCoreSessionId: string;
  agentSessionId: string | null;
  startedAtUtc: string;
  machineId: string;
  mode: OperatingEnvironmentMode;
  engineId: string;
  engineVersion: string;
  seed: string;
  scenarioId: string;
}

export type SurfaceCapabilityKind =
  | 'SIMULATION_ONLY'
  | 'READ_ONLY_REAL'
  | 'SIMULATION_AND_READ'
  | 'SIMULATION_AND_REAL_EXECUTION'
  | 'DIDACTIC_REFERENCE'
  | 'READ_ONLY';

export interface SurfaceCapability {
  surfaceId: string;
  title: string;
  mountBoundary: string;
  kind: SurfaceCapabilityKind;
  supportedModes: OperatingEnvironmentMode[];
  realOperations: string[];
  unsupportedRealOperations: string[];
  restoration: RestorationMode | 'NOT_APPLICABLE';
  explanation: string;
}

export interface AgentOperationalState {
  status: AgentConnectionStatus;
  agentSessionId: string | null;
  version: string | null;
  platform: string | null;
  physicalMachineId: string | null;
  lastCheckedAtUtc: string | null;
  capabilities: string[];
}

export interface RestorationState {
  mode: RestorationMode;
  activeExperimentId: string | null;
  serviceName: string | null;
  pendingRecovery: boolean;
  lastVerifiedAtUtc: string | null;
  lastError: string | null;
}

export interface ExperimentCausalContext {
  controlledVariable: string;
  controlledScenarioHash: string;
  baselineScenarioHash: string;
  interventionScenarioHash: string;
  baselineSequence: number;
  interventionSequence: number;
  durationSeconds: number;
}

export interface ExperimentRecord {
  experimentId: string;
  causalContext?: ExperimentCausalContext;
  surfaceId: string;
  recordedAtUtc: string;
  mode: OperatingEnvironmentMode;
  machineId: string;
  originMachineId: string | null;
  sessionId: string;
  agentSessionId: string | null;
  engineId: string;
  engineVersion: string;
  seed: string;
  scenarioId: string;
  summary: string;
  /** Non-physical bridges keep their own origin and durable record ID; they can never upgrade scope. */
  externalSource?: {
    system: 'EVO_LAB_FRAMEWORK';
    externalRecordId: string;
    dataOrigin: 'SIMULATED' | 'USER_INPUT' | 'DERIVED' | 'NOT_AVAILABLE';
    engineId: string;
    engineVersion: string;
  };
  /** Physical evidence may never contain a SIMULATED series. */
  evidenceClass: 'PHYSICAL_OBSERVATION' | 'MODEL_CONSISTENCY' | 'USER_RECORD';
}

export interface PersistedOperatingWorkspace {
  schemaVersion: typeof EVO_OPERATING_SCHEMA_VERSION;
  activeMachineId: string;
  selectedMode: OperatingEnvironmentMode;
  records: MachineWorkspaceRecord[];
  scenario: SimulationScenario;
  experiments: ExperimentRecord[];
}

export interface OperatingContextSnapshot {
  schemaVersion: typeof EVO_OPERATING_SCHEMA_VERSION;
  mode: OperatingEnvironmentMode;
  activeMachine: Machine;
  activeRecord: MachineWorkspaceRecord;
  machines: MachineWorkspaceRecord[];
  agent: AgentOperationalState;
  session: OperatingSession;
  scenario: SimulationScenario;
  experiments: ExperimentRecord[];
  restoration: RestorationState;
}

export interface EngineModelDocumentation {
  engineId: string;
  version: string;
  assumptions: string[];
  limitations: string[];
  deterministicInputs: string[];
}
