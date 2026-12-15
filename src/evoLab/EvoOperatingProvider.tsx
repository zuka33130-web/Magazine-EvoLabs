import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useEvoData } from '../evoDataCore';
import type { Machine } from '../components/evoLabCore/types';
import { MachineAdapter } from '../components/evoLabCore/services/machineAdapter';
import {
  EVO_OPERATING_SCHEMA_VERSION,
  EVO_SIMULATION_ENGINE_ID,
  EVO_SIMULATION_ENGINE_VERSION,
  type AgentOperationalState,
  type ExperimentRecord,
  type MachineWorkspaceRecord,
  type OperatingEnvironmentMode,
  type PersistedOperatingWorkspace,
  type RestorationState,
  type SimulationFault,
  type SimulationScenario,
} from './contracts';
import { EvoOperatingContext, type EvoOperatingContextValue } from './EvoOperatingContext';
import {
  MachineWorkspaceRepository,
  cloneData,
  cloneMachineWorkspaceRecord,
  createPhysicalWorkspaceRecord,
  createVirtualWorkspaceRecord,
  createWorkspaceId,
  hashCanonicalValue,
  hashMachine,
  resetWorkspaceDraft,
  updateWorkspaceDraft,
} from './machineWorkspace';
import { createDefaultSimulationScenario, EvoUnifiedSimulationEngine } from './simulationEngine';
import { emptyUnifiedTelemetryFrame, unifiedFrameFromDataCore, type UnifiedTelemetryFrame } from './telemetry';
import { getSurfaceCapability } from './capabilities';
import { hasAgentPhysicalIdentity } from './physicalIdentity';

export const OPERATING_WORKSPACE_STORAGE_KEY = 'evo_unified_operating_workspace_v1';
const MAX_TELEMETRY_HISTORY = 240;
const MAX_EXPERIMENTS = 100;
const FAULT_TARGETS: Record<SimulationFault['id'], string> = {
  BCD_CORRUPT: 'storage', GPU_DRIVER_MISSING: 'drivers', NCSI_STOPPED: 'services',
  RAM_MODULE_DISABLED: 'ram', COOLING_DEGRADED: 'cooling', STORAGE_THROTTLED: 'storage',
};

interface InitialOperatingState {
  records: MachineWorkspaceRecord[];
  activeMachineId: string;
  scenario: SimulationScenario;
  experiments: ExperimentRecord[];
}

function storageOrNull(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

function importActiveMachine(machine: Machine): MachineWorkspaceRecord | null {
  if (!machine?.id || !machine.cpu || machine.overallProvenance === 'UNKNOWN' && machine.cpu.model === 'UNKNOWN' && machine.ram.sizeGb === null) return null;
  if (machine.isDetected) return hasAgentPhysicalIdentity(machine) ? createPhysicalWorkspaceRecord(machine) : null;
  const fresh = createVirtualWorkspaceRecord(machine.alias || 'PC virtual importada');
  const draft: Machine = {
    ...cloneData(machine), id: fresh.ref.machineId, isDetected: false, detectedAt: undefined,
    serial: undefined, source: 'IMPORTED', overallProvenance: 'SIMULATED',
  };
  return {
    ...fresh,
    ref: { ...fresh.ref, displayName: draft.alias || draft.id },
    draft, baseline: cloneData(draft),
    createdAtUtc: draft.createdAt || fresh.createdAtUtc,
    updatedAtUtc: draft.updatedAt || fresh.updatedAtUtc,
  };
}

function isScenarioLike(value: unknown): value is SimulationScenario {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<SimulationScenario>;
  return typeof item.scenarioId === 'string' && typeof item.seed === 'string'
    && Boolean(item.workloadStack) && Array.isArray(item.faults) && Boolean(item.software)
    && Number.isFinite(item.ambientTemperatureC) && Number.isFinite(item.stressMultiplier);
}

function loadInitialState(repository: MachineWorkspaceRepository): InitialOperatingState {
  let records = repository.load();
  const storage = storageOrNull();
  let persisted: Partial<PersistedOperatingWorkspace> | null = null;
  try {
    const parsed = JSON.parse(storage?.getItem(OPERATING_WORKSPACE_STORAGE_KEY) || 'null');
    if (parsed?.schemaVersion === EVO_OPERATING_SCHEMA_VERSION) persisted = parsed;
  } catch { persisted = null; }

  if (!records.some(record => record.ref.kind === 'PHYSICAL')) {
    const existing = importActiveMachine(MachineAdapter.loadExistingMachine());
    if (existing && !records.some(record => record.ref.machineId === existing.ref.machineId)) {
      records = repository.upsert(records, existing);
    }
  }
  if (records.length === 0) records = [createVirtualWorkspaceRecord()];
  const requestedId = persisted?.activeMachineId;
  const activeMachineId = records.some(record => record.ref.machineId === requestedId)
    ? requestedId! : (records.find(record => record.ref.kind === 'PHYSICAL') || records[0]).ref.machineId;
  return {
    records, activeMachineId,
    scenario: isScenarioLike(persisted?.scenario) ? persisted!.scenario! : createDefaultSimulationScenario(),
    experiments: Array.isArray(persisted?.experiments) ? persisted!.experiments!.slice(0, MAX_EXPERIMENTS) : [],
  };
}

function frameIdentity(frame: UnifiedTelemetryFrame): string {
  return [frame.mode, frame.machineId, frame.sessionId, frame.agentSessionId || '-', frame.scenarioId, frame.scenarioHash, frame.seed || '-', frame.engineVersion].join('|');
}

export const EvoOperatingProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { monitorState, snapshot } = useEvoData();
  const repositoryRef = useRef<MachineWorkspaceRepository | null>(null);
  if (!repositoryRef.current) repositoryRef.current = new MachineWorkspaceRepository();
  const repository = repositoryRef.current;
  const [initial] = useState(() => loadInitialState(repository));
  const [records, setRecords] = useState<MachineWorkspaceRecord[]>(initial.records);
  const [activeMachineId, setActiveMachineId] = useState(initial.activeMachineId);
  // REAL is never restored blindly before the current DataCore pairing is verified.
  const [mode, setMode] = useState<OperatingEnvironmentMode>('SIMULATED');
  const [scenario, setScenario] = useState<SimulationScenario>(initial.scenario);
  const [experiments, setExperiments] = useState<ExperimentRecord[]>(initial.experiments);
  const [activeSurfaceId, setActiveSurfaceId] = useState('lab-core');
  const [simulationRunning, setSimulationRunning] = useState(false);
  const [simulationSecond, setSimulationSecond] = useState(0);
  const [restoration, setRestorationState] = useState<RestorationState>({
    mode: 'AUTOMATIC', activeExperimentId: null, serviceName: null,
    pendingRecovery: false, lastVerifiedAtUtc: null, lastError: null,
  });
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  const [workspaceSessionId] = useState(() => createWorkspaceId('EVO-WORKSPACE'));
  const [workspaceStartedAtUtc] = useState(() => new Date().toISOString());
  const engineRef = useRef<EvoUnifiedSimulationEngine | null>(null);
  if (!engineRef.current) engineRef.current = new EvoUnifiedSimulationEngine();
  const engine = engineRef.current;
  const secondRef = useRef(0);
  const recordsRef = useRef(records);
  const activeIdRef = useRef(activeMachineId);
  const scenarioRef = useRef(scenario);
  const experimentsRef = useRef(experiments);
  recordsRef.current = records;
  activeIdRef.current = activeMachineId;
  scenarioRef.current = scenario;
  experimentsRef.current = experiments;

  const activeRecord = useMemo(
    () => records.find(record => record.ref.machineId === activeMachineId) || records[0],
    [records, activeMachineId],
  );
  const activeMachine = activeRecord.draft;
  const isPairedWindows = monitorState.agentStatus === 'CONNECTED_PAIRED' && monitorState.agentHealth?.isWindows !== false;
  const snapshotPhysicalId = snapshot?.hardware?.canonicalMachine?.id || null;

  const persist = useCallback((
    nextRecords: MachineWorkspaceRecord[], nextActiveId: string,
    nextScenario: SimulationScenario, nextExperiments: ExperimentRecord[],
  ): boolean => {
    try {
      repository.save(nextRecords);
      const payload: PersistedOperatingWorkspace = {
        schemaVersion: EVO_OPERATING_SCHEMA_VERSION,
        activeMachineId: nextActiveId, selectedMode: 'SIMULATED',
        records: nextRecords, scenario: nextScenario, experiments: nextExperiments,
      };
      const storage = storageOrNull();
      if (!storage) throw new Error('WORKSPACE_STORAGE_UNAVAILABLE');
      storage.setItem(OPERATING_WORKSPACE_STORAGE_KEY, JSON.stringify(payload));
      setPersistenceError(null);
      return true;
    } catch (error) {
      setPersistenceError(error instanceof Error ? error.message : 'WORKSPACE_PERSISTENCE_FAILED');
      return false;
    }
  }, [repository]);

  const commitRecords = useCallback((next: MachineWorkspaceRecord[], nextActive = activeIdRef.current) => {
    recordsRef.current = next;
    activeIdRef.current = nextActive;
    setRecords(next);
    setActiveMachineId(nextActive);
    persist(next, nextActive, scenarioRef.current, experimentsRef.current);
  }, [persist]);

  // DataCore is the only physical ingestion path. A refresh updates that host's
  // record and never overwrites a selected virtual/clone draft.
  const detectedMachine = isPairedWindows ? snapshot?.hardware?.canonicalMachine : null;
  const detectedId = detectedMachine?.isDetected ? detectedMachine.id : null;
  const detectedAt = snapshot?.hardware?.capturedAtUtc || null;
  useEffect(() => {
    if (!detectedMachine || !detectedId) return;
    const current = recordsRef.current;
    const existing = current.find(record => record.ref.machineId === detectedId && record.ref.kind === 'PHYSICAL');
    if (existing && existing.updatedAtUtc === detectedAt) return;
    const nextRecord = createPhysicalWorkspaceRecord(detectedMachine);
    nextRecord.updatedAtUtc = detectedAt || nextRecord.updatedAtUtc;
    if (existing) nextRecord.createdAtUtc = existing.createdAtUtc;
    commitRecords(repository.upsert(current, nextRecord));
  }, [detectedMachine, detectedId, detectedAt, repository, commitRecords]);

  useEffect(() => {
    if (mode === 'REAL' && (!isPairedWindows || activeRecord.ref.kind !== 'PHYSICAL' || snapshotPhysicalId !== activeRecord.ref.machineId)) {
      setMode('SIMULATED');
    }
  }, [mode, isPairedWindows, activeRecord.ref.kind, activeRecord.ref.machineId, snapshotPhysicalId]);

  const agentSessionId = snapshot?.telemetry?.agentSessionId && snapshot.telemetry.agentSessionId !== 'UNKNOWN'
    ? snapshot.telemetry.agentSessionId : null;
  const dataCoreSessionId = snapshot?.sessionId || monitorState.sessionId;
  const machineHash = hashMachine(activeMachine);
  const scenarioKey = useMemo(() => JSON.stringify(scenario), [scenario]);
  const scenarioHash = useMemo(() => hashCanonicalValue(scenario), [scenarioKey]);
  const experimentalIdentity = useMemo(() => ({ scenarioHash, seed: mode === 'SIMULATED' ? scenario.seed : null }), [scenarioHash, scenario.seed, mode]);
  const historyKey = [mode, activeMachine.id, dataCoreSessionId, agentSessionId || '-', scenario.scenarioId, scenario.seed, EVO_SIMULATION_ENGINE_VERSION, scenarioKey].join('|');
  const [telemetryFrame, setTelemetryFrame] = useState<UnifiedTelemetryFrame>(() =>
    engine.step({ machine: activeMachine, scenario, sessionId: dataCoreSessionId, second: 0, observedAtUtc: new Date().toISOString() }),
  );
  const [telemetryHistory, setTelemetryHistory] = useState<UnifiedTelemetryFrame[]>([telemetryFrame]);
  const baselineTelemetryFrame = useMemo(() => {
    if (mode === 'REAL') return telemetryFrame;
    const cleanScenario: SimulationScenario = {
      ...cloneData(scenario), stressMultiplier: 0, faults: [],
      software: { ...cloneData(scenario.software), stoppedServices: scenario.software.stoppedServices.filter(name => name.toLowerCase() !== 'ncsi') },
    };
    return new EvoUnifiedSimulationEngine().step({
      machine: activeRecord.baseline, scenario: cleanScenario, sessionId: dataCoreSessionId,
      second: 0, observedAtUtc: workspaceStartedAtUtc,
    });
  }, [mode, telemetryFrame.mode, activeRecord.baseline, activeRecord.ref.machineId, scenario.seed, scenario.ambientTemperatureC, scenario.workloadStack, scenario.software.syntheticProcesses, scenario.software.osProfile, scenario.software.degradedDrivers, dataCoreSessionId, workspaceStartedAtUtc]);

  const acceptSimulatedFrame = useCallback((second: number) => {
    const record = recordsRef.current.find(item => item.ref.machineId === activeIdRef.current) || recordsRef.current[0];
    const currentScenario = scenarioRef.current;
    const nextFrame = engine.step({
      machine: record.draft, scenario: currentScenario, sessionId: dataCoreSessionId,
      second, observedAtUtc: new Date().toISOString(),
    });
    secondRef.current = second;
    setSimulationSecond(second);
    setTelemetryFrame(nextFrame);
    setTelemetryHistory(previous => {
      const base = previous.length && frameIdentity(previous[0]) === frameIdentity(nextFrame) ? previous : [];
      return [...base, nextFrame].slice(-MAX_TELEMETRY_HISTORY);
    });
    return nextFrame;
  }, [engine, dataCoreSessionId]);

  // Reset deterministic time and thermal state on every experimental identity change.
  useEffect(() => {
    if (mode !== 'SIMULATED') return;
    engine.reset();
    acceptSimulatedFrame(0);
  }, [mode, activeMachine.id, machineHash, scenarioKey, dataCoreSessionId, engine, acceptSimulatedFrame]);

  // REAL uses only DataCore and resets the bounded series on any session/agent discontinuity.
  useEffect(() => {
    if (mode !== 'REAL') return;
    if (!snapshot || (snapshotPhysicalId && snapshotPhysicalId !== activeMachine.id)) {
      const empty = emptyUnifiedTelemetryFrame('REAL', activeMachine.id, scenario.scenarioId, dataCoreSessionId, new Date().toISOString(), experimentalIdentity);
      empty.notes = ['REAL bloqueado hasta disponer de un snapshot DataCore de la máquina física seleccionada.'];
      setTelemetryFrame(empty);
      setTelemetryHistory([empty]);
      return;
    }
    const next = unifiedFrameFromDataCore(snapshot, activeMachine.id, scenario.scenarioId, dataCoreSessionId, new Date().toISOString(), experimentalIdentity);
    setTelemetryFrame(next);
    setTelemetryHistory(previous => {
      const sameIdentity = previous.length > 0 && frameIdentity(previous[0]) === frameIdentity(next);
      if (!sameIdentity) return [next];
      const last = previous[previous.length - 1];
      if (last.sequence === next.sequence && last.capturedAtUtc === next.capturedAtUtc) return previous;
      return [...previous, next].slice(-MAX_TELEMETRY_HISTORY);
    });
  }, [mode, snapshot, snapshot?.snapshotId, snapshotPhysicalId, activeMachine.id, scenario.scenarioId, dataCoreSessionId, experimentalIdentity]);

  useEffect(() => {
    if (!simulationRunning || mode !== 'SIMULATED') return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      acceptSimulatedFrame(secondRef.current + 1);
    }, 1500);
    return () => window.clearInterval(timer);
  }, [simulationRunning, mode, acceptSimulatedFrame, historyKey]);

  const setEnvironmentMode = useCallback((nextMode: OperatingEnvironmentMode): boolean => {
    if (nextMode === 'SIMULATED') { setMode('SIMULATED'); return true; }
    const record = recordsRef.current.find(item => item.ref.machineId === activeIdRef.current);
    const allowed = isPairedWindows && record?.ref.kind === 'PHYSICAL' && snapshotPhysicalId === record.ref.machineId;
    if (allowed) setMode('REAL');
    return allowed;
  }, [isPairedWindows, snapshotPhysicalId]);

  const selectMachine = useCallback((machineId: string) => {
    if (!recordsRef.current.some(record => record.ref.machineId === machineId)) return;
    setMode('SIMULATED');
    activeIdRef.current = machineId;
    setActiveMachineId(machineId);
    persist(recordsRef.current, machineId, scenarioRef.current, experimentsRef.current);
  }, [persist]);

  const activateRecord = useCallback((record: MachineWorkspaceRecord) => {
    setMode('SIMULATED');
    commitRecords(repository.upsert(recordsRef.current, record), record.ref.machineId);
  }, [commitRecords, repository]);

  const importDetectedMachine = useCallback((machine: Machine) => {
    const record = importActiveMachine(machine);
    if (!record) throw new Error('MACHINE_IMPORT_REQUIRES_STRONG_PHYSICAL_IDENTITY_OR_VIRTUAL_PROFILE');
    activateRecord(record);
    return record;
  }, [activateRecord]);

  const createVirtualMachine = useCallback((alias?: string) => {
    const record = createVirtualWorkspaceRecord(alias || 'Nueva PC virtual');
    activateRecord(record);
    return record;
  }, [activateRecord]);

  const cloneActiveMachine = useCallback((alias?: string) => {
    const source = recordsRef.current.find(item => item.ref.machineId === activeIdRef.current) || recordsRef.current[0];
    const cloned = cloneMachineWorkspaceRecord(source.draft);
    const record = alias ? updateWorkspaceDraft(cloned, { ...cloned.draft, alias }) : cloned;
    activateRecord(record);
    return record;
  }, [activateRecord]);

  const cloneMachine = useCallback((machineId: string, alias?: string): MachineWorkspaceRecord | null => {
    const source = recordsRef.current.find(item => item.ref.machineId === machineId);
    if (!source) return null;
    const cloned = cloneMachineWorkspaceRecord(source.draft);
    const record = alias ? updateWorkspaceDraft(cloned, { ...cloned.draft, alias }) : cloned;
    commitRecords(repository.upsert(recordsRef.current, record), activeIdRef.current);
    return record;
  }, [commitRecords, repository]);

  const saveMachineDraft = useCallback((incoming: Machine): MachineWorkspaceRecord => {
    const source = recordsRef.current.find(item => item.ref.machineId === activeIdRef.current) || recordsRef.current[0];
    let next: MachineWorkspaceRecord;
    if (source.ref.kind === 'PHYSICAL') {
      // Snapshot the unmodified origin, then apply edits solely to a new clone ID.
      const fork = cloneMachineWorkspaceRecord(source.draft);
      next = updateWorkspaceDraft(fork, { ...cloneData(incoming), id: fork.ref.machineId, isDetected: false });
    } else {
      next = updateWorkspaceDraft(source, incoming);
    }
    activateRecord(next);
    return next;
  }, [activateRecord]);

  const resetActiveMachine = useCallback(() => {
    const source = recordsRef.current.find(item => item.ref.machineId === activeIdRef.current);
    if (!source || source.ref.kind === 'PHYSICAL') return;
    commitRecords(repository.upsert(recordsRef.current, resetWorkspaceDraft(source)));
  }, [commitRecords, repository]);

  const removeVirtualMachine = useCallback((machineId: string): boolean => {
    const target = recordsRef.current.find(item => item.ref.machineId === machineId);
    if (!target || target.ref.kind === 'PHYSICAL') return false;
    const next = recordsRef.current.filter(item => item.ref.machineId !== machineId);
    const ensured = next.length ? next : [createVirtualWorkspaceRecord()];
    const nextActive = activeIdRef.current === machineId ? ensured[0].ref.machineId : activeIdRef.current;
    setMode('SIMULATED');
    commitRecords(ensured, nextActive);
    return true;
  }, [commitRecords]);

  const updateScenario = useCallback((patch: Partial<SimulationScenario>) => {
    const next: SimulationScenario = {
      ...scenarioRef.current, ...cloneData(patch),
      software: patch.software ? cloneData(patch.software) : scenarioRef.current.software,
      workloadStack: patch.workloadStack ? cloneData(patch.workloadStack) : scenarioRef.current.workloadStack,
      faults: patch.faults ? cloneData(patch.faults) : scenarioRef.current.faults,
      seed: typeof patch.seed === 'string' && patch.seed.trim() ? patch.seed.trim() : scenarioRef.current.seed,
      stressMultiplier: Math.max(0, Math.min(1.5, Number(patch.stressMultiplier ?? scenarioRef.current.stressMultiplier))),
      ambientTemperatureC: Math.max(-20, Math.min(60, Number(patch.ambientTemperatureC ?? scenarioRef.current.ambientTemperatureC))),
    };
    scenarioRef.current = next;
    setScenario(next);
    persist(recordsRef.current, activeIdRef.current, next, experimentsRef.current);
  }, [persist]);

  const setVirtualFault = useCallback((faultId: SimulationFault['id'], enabled: boolean, severity = 0.8) => {
    const current = scenarioRef.current;
    const without = current.faults.filter(fault => fault.id !== faultId);
    const faults = enabled ? [...without, { id: faultId, targetNodeId: FAULT_TARGETS[faultId], enabled: true, severity: Math.max(0.05, Math.min(1, severity)) }] : without;
    const stoppedServices = current.software.stoppedServices.filter(name => name.toLowerCase() !== 'ncsi');
    if (faultId === 'NCSI_STOPPED' && enabled) stoppedServices.push('NCSI');
    updateScenario({ faults, software: { ...current.software, stoppedServices } });
  }, [updateScenario]);

  const clearVirtualFaults = useCallback(() => {
    const current = scenarioRef.current;
    updateScenario({ faults: [], software: { ...current.software, stoppedServices: current.software.stoppedServices.filter(name => name.toLowerCase() !== 'ncsi') } });
  }, [updateScenario]);

  const restartSimulation = useCallback(() => {
    engine.reset();
    if (mode !== 'SIMULATED') setMode('SIMULATED');
    return acceptSimulatedFrame(0);
  }, [engine, mode, acceptSimulatedFrame]);

  const stepSimulation = useCallback((seconds = 1) => {
    const count = Math.max(1, Math.min(600, Math.trunc(seconds)));
    if (mode !== 'SIMULATED') return null;
    let last: UnifiedTelemetryFrame | null = null;
    for (let index = 0; index < count; index += 1) last = acceptSimulatedFrame(secondRef.current + 1);
    return last;
  }, [mode, acceptSimulatedFrame]);

  const recordExperiment: EvoOperatingContextValue['recordExperiment'] = useCallback((input) => {
    const record = recordsRef.current.find(item => item.ref.machineId === activeIdRef.current) || recordsRef.current[0];
    const external = input.externalSource;
    if (external && (!external.externalRecordId.trim() || !external.engineId.trim() || !external.engineVersion.trim())) {
      throw new Error('EXTERNAL_EXPERIMENT_IDENTITY_REQUIRED');
    }
    const evidenceClass: ExperimentRecord['evidenceClass'] = input.evidenceClass
      || (external ? (['SIMULATED', 'DERIVED'].includes(external.dataOrigin) ? 'MODEL_CONSISTENCY' : 'USER_RECORD')
        : mode === 'REAL' ? 'PHYSICAL_OBSERVATION' : 'MODEL_CONSISTENCY');
    const next: ExperimentRecord = {
      ...input,
      experimentId: createWorkspaceId('EVO-EXP'), recordedAtUtc: new Date().toISOString(),
      mode, machineId: record.ref.machineId, originMachineId: record.ref.originMachineId,
      sessionId: dataCoreSessionId, agentSessionId: mode === 'REAL' && evidenceClass === 'PHYSICAL_OBSERVATION' ? agentSessionId : null,
      engineId: external?.engineId || (mode === 'SIMULATED' ? EVO_SIMULATION_ENGINE_ID : 'EVO_DATACORE_ADAPTER'),
      engineVersion: external?.engineVersion || (mode === 'SIMULATED' ? EVO_SIMULATION_ENGINE_VERSION : '1.0.0'),
      seed: scenarioRef.current.seed, scenarioId: scenarioRef.current.scenarioId,
      evidenceClass,
    };
    const list = [next, ...experimentsRef.current].slice(0, MAX_EXPERIMENTS);
    if (!persist(recordsRef.current, activeIdRef.current, scenarioRef.current, list)) {
      throw new Error('WORKSPACE_EXPERIMENT_PERSIST_FAILED');
    }
    experimentsRef.current = list;
    setExperiments(list);
    return next;
  }, [mode, dataCoreSessionId, agentSessionId, persist]);

  const agent: AgentOperationalState = useMemo(() => ({
    status: monitorState.agentStatus, agentSessionId,
    version: monitorState.agentHealth?.version || null,
    platform: monitorState.agentHealth?.platform || null,
    physicalMachineId: snapshotPhysicalId,
    lastCheckedAtUtc: monitorState.lastCaptureUtc,
    capabilities: snapshot?.services?.experimentAllowlist?.map(name => `service:${name}`) || [],
  }), [monitorState, agentSessionId, snapshotPhysicalId, snapshot?.services?.experimentAllowlist]);

  const value = useMemo<EvoOperatingContextValue>(() => ({
    schemaVersion: EVO_OPERATING_SCHEMA_VERSION, persistenceError, mode, activeMachine, activeRecord,
    machines: records, agent,
    session: {
      workspaceSessionId, dataCoreSessionId, agentSessionId: mode === 'REAL' ? agentSessionId : null,
      startedAtUtc: workspaceStartedAtUtc, machineId: activeMachine.id, mode,
      engineId: mode === 'SIMULATED' ? EVO_SIMULATION_ENGINE_ID : 'EVO_DATACORE_ADAPTER',
      engineVersion: mode === 'SIMULATED' ? EVO_SIMULATION_ENGINE_VERSION : '1.0.0',
      seed: scenario.seed, scenarioId: scenario.scenarioId,
    },
    scenario, experiments, restoration, telemetryFrame, baselineTelemetryFrame, telemetryHistory,
    simulationRunning, simulationSecond, simulationEngine: engine,
    surface: getSurfaceCapability(activeSurfaceId), activeSurfaceId,
    setActiveSurface: setActiveSurfaceId, getSurfaceCapability, setEnvironmentMode,
    selectMachine, importDetectedMachine, createVirtualMachine, cloneActiveMachine, cloneMachine, saveMachineDraft,
    resetActiveMachine, removeVirtualMachine, updateScenario, setVirtualFault,
    clearVirtualFaults, setSimulationRunning, restartSimulation, stepSimulation,
    recordExperiment,
    setRestoration: patch => setRestorationState(previous => ({ ...previous, ...patch })),
  }), [
    persistenceError, mode, activeMachine, activeRecord, records, agent, workspaceSessionId, workspaceStartedAtUtc, dataCoreSessionId,
    agentSessionId, scenario, experiments, restoration, telemetryFrame, baselineTelemetryFrame, telemetryHistory,
    simulationRunning, simulationSecond, engine, activeSurfaceId, setEnvironmentMode,
    selectMachine, importDetectedMachine, createVirtualMachine, cloneActiveMachine, cloneMachine, saveMachineDraft,
    resetActiveMachine, removeVirtualMachine, updateScenario, setVirtualFault,
    clearVirtualFaults, restartSimulation, stepSimulation, recordExperiment,
  ]);

  // Surface persistence errors without turning them into fake telemetry notes.
  useEffect(() => {
    if (persistenceError) console.warn('[EvoOperatingProvider] Persistencia no disponible:', persistenceError);
  }, [persistenceError]);

  return <EvoOperatingContext.Provider value={value}>{children}</EvoOperatingContext.Provider>;
};
