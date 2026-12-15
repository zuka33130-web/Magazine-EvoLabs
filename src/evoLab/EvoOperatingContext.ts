import { createContext, useContext } from 'react';
import type { Machine } from '../components/evoLabCore/types';
import type {
  ExperimentRecord,
  MachineWorkspaceRecord,
  OperatingContextSnapshot,
  OperatingEnvironmentMode,
  OperatingSession,
  SimulationFault,
  SimulationScenario,
  SurfaceCapability,
} from './contracts';
import type { UnifiedTelemetryFrame } from './telemetry';
import type { EvoUnifiedSimulationEngine } from './simulationEngine';

export interface EvoOperatingContextValue extends OperatingContextSnapshot {
  persistenceError: string | null;
  telemetryFrame: UnifiedTelemetryFrame;
  /** Same engine at t=0 with active baseline, zero stress and no virtual faults. */
  baselineTelemetryFrame: UnifiedTelemetryFrame;
  telemetryHistory: UnifiedTelemetryFrame[];
  simulationRunning: boolean;
  simulationSecond: number;
  simulationEngine: EvoUnifiedSimulationEngine;
  surface: SurfaceCapability;
  activeSurfaceId: string;
  setActiveSurface: (surfaceId: string) => void;
  getSurfaceCapability: (surfaceId: string) => SurfaceCapability;
  setEnvironmentMode: (mode: OperatingEnvironmentMode) => boolean;
  selectMachine: (machineId: string) => void;
  importDetectedMachine: (machine: Machine) => MachineWorkspaceRecord;
  createVirtualMachine: (alias?: string) => MachineWorkspaceRecord;
  cloneActiveMachine: (alias?: string) => MachineWorkspaceRecord;
  /** Clones any workspace record without changing the selected machine. */
  cloneMachine: (machineId: string, alias?: string) => MachineWorkspaceRecord | null;
  /** Physical input always forks to a new CLONE before saving an edit. */
  saveMachineDraft: (machine: Machine) => MachineWorkspaceRecord;
  resetActiveMachine: () => void;
  removeVirtualMachine: (machineId: string) => boolean;
  updateScenario: (patch: Partial<SimulationScenario>) => void;
  setVirtualFault: (faultId: SimulationFault['id'], enabled: boolean, severity?: number) => void;
  clearVirtualFaults: () => void;
  setSimulationRunning: (running: boolean) => void;
  restartSimulation: () => UnifiedTelemetryFrame;
  stepSimulation: (seconds?: number) => UnifiedTelemetryFrame | null;
  recordExperiment: (record: Omit<ExperimentRecord, 'experimentId' | 'recordedAtUtc' | 'mode' | 'machineId' | 'originMachineId' | 'sessionId' | 'agentSessionId' | 'engineId' | 'engineVersion' | 'seed' | 'scenarioId' | 'evidenceClass'> & {
    summary: string;
    /** Optional downgrade for declarative labs; physical class remains provider-controlled. */
    evidenceClass?: 'MODEL_CONSISTENCY' | 'USER_RECORD';
  }) => ExperimentRecord;
  setRestoration: (patch: Partial<OperatingContextSnapshot['restoration']>) => void;
}

export const EvoOperatingContext = createContext<EvoOperatingContextValue | null>(null);

export function useEvoOperating(): EvoOperatingContextValue {
  const value = useContext(EvoOperatingContext);
  if (!value) throw new Error('useEvoOperating must be used inside EvoDataProvider/EvoOperatingProvider');
  return value;
}

export function useOptionalEvoOperating(): EvoOperatingContextValue | null {
  return useContext(EvoOperatingContext);
}

export function sessionForSnapshot(snapshot: OperatingContextSnapshot): OperatingSession {
  return snapshot.session;
}
