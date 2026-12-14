import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import type { BuildComponentItem, BuildSessionData, Machine, SubsystemType } from '../src/components/evoLabCore/types.ts';
import { MachineAdapter } from '../src/components/evoLabCore/services/machineAdapter.ts';
import { WindowsDetectionService } from '../src/components/evoLabCore/services/windowsDetectionService.ts';
import { HardwareCatalogProvider, HardwareNormalizer, type HardwareComponent } from '../src/components/evoLabCore/services/hardwareCatalog.ts';
import { assembleMachineFromBuilder } from '../src/components/evoLabCore/services/builderMachineFactory.ts';
import {
  createDefaultSimulationScenario,
  EvoUnifiedSimulationEngine,
  runDeterministicDigitalTwinSession,
} from '../src/evoLab/simulationEngine.ts';
import { deterministicNoise } from '../src/evoLab/seededRandom.ts';
import { knownPcieBandwidthGbps } from '../src/components/evoLabCore/services/digitalTwin/evoDigitalTwinEngine.ts';
import { OptimizationEngine } from '../src/components/evoLabCore/services/optimizationEngine.ts';
import { DeterministicCompatibilityEngine } from '../src/components/evoLabCore/services/compatibilityEngine.ts';
import { HardwareCompatibilityGraph } from '../src/components/evoLabCore/services/ingestion/hardwareCompatibilityGraph.ts';
import { BaselineEngine } from '../src/components/evoLabCore/services/baselineEngine.ts';
import { ThermalCausalityEngine } from '../src/components/evoLabCore/services/thermalCausalityEngine.ts';
import { HardwareDiscoveryProvider } from '../src/components/evoLabCore/services/hardwareDiscovery.ts';
import { MachineCompletenessEngine } from '../src/components/evoLabCore/services/machineCompletenessEngine.ts';
import { PRESET_WORKLOAD_TARGETS, WorkloadEngine } from '../src/components/evoLabCore/services/workloadEngine.ts';
import { knownRamTheoreticalBandwidthGBps, knownRamTheoreticalBandwidthGbps } from '../src/utils/ramBandwidth.ts';
import { PSUStressModel } from '../src/components/evoLabCore/services/digitalTwin/psuStressModel.ts';
import { evaluateLabEvidenceQuality, normalizeEvidenceRecordQuality } from '../src/components/labs/framework/evidenceQuality.ts';
import { UNIFIED_METRIC_IDS, unifiedFrameFromDataCore } from '../src/evoLab/telemetry.ts';
import {
  LEGACY_SAVED_MACHINES_KEY,
  MACHINE_WORKSPACE_STORAGE_KEY,
  MachineWorkspaceRepository,
  cloneData,
  cloneMachineWorkspaceRecord,
  createPhysicalWorkspaceRecord,
  createVirtualWorkspaceRecord,
  hydrateWorkspaceRecord,
  loadActiveOperationalMachine,
  resetWorkspaceDraft,
  stableStringify,
  updateWorkspaceDraft,
  verifyOriginImmutability,
  type KeyValueStorage,
} from '../src/evoLab/machineWorkspace.ts';
import { hasAgentPhysicalIdentity } from '../src/evoLab/physicalIdentity.ts';
import { auditCatalogCapabilities, getSurfaceCapability } from '../src/evoLab/capabilities.ts';
import { EVO_OPERATING_SCHEMA_VERSION, type SimulationScenario } from '../src/evoLab/contracts.ts';

const START_UTC = '2026-12-12T12:00:00.000Z';
const START_MS = Date.parse(START_UTC);

function completeMachine(): Machine {
  const machine = MachineAdapter.createBlankMachine('Banco determinista 8C / dGPU');
  machine.id = 'MCH-SIM-CONTRACT-001';
  machine.source = 'MANUAL_BUILD';
  machine.overallProvenance = 'SIMULATED';
  machine.createdAt = START_UTC;
  machine.updatedAt = START_UTC;
  machine.motherboard = {
    model: 'Board Contract B650', socket: 'AM5', chipset: 'B650', ramSlots: 4,
    ramType: 'DDR5', pcieGen: 'PCIe 4.0', formFactor: 'ATX', provenance: 'USER_ENTERED',
  };
  machine.cpu = {
    model: 'CPU Contract 8C16T', socket: 'AM5', cores: 8, threads: 16,
    baseClockGhz: 3.8, boostClockGhz: 5.1, tdpW: 125, hasIGPU: false, provenance: 'USER_ENTERED',
  };
  machine.ram = {
    sizeGb: 32, configuredSpeedMts: 6000, type: 'DDR5', channels: 2,
    slotsUsed: 2, totalSlots: 4, provenance: 'USER_ENTERED',
  };
  machine.ramModules = [0, 1].map(index => ({
    model: 'RAM Contract 16GB DDR5-6000', capacityGb: 16, sizeGb: 16,
    speedMts: 6000, configuredClockSpeedMts: 6000, type: 'DDR5' as const,
    deviceLocator: `DIMM${index}`, quantity: 1, provenance: 'USER_ENTERED' as const,
  }));
  machine.gpu = {
    model: 'GPU Contract 12GB', vramGb: 12, isDedicated: true,
    powerW: 220, pcieGen: 'PCIe 4.0 x16', provenance: 'USER_ENTERED',
  };
  machine.storage = { model: 'NVMe Contract 1TB', type: 'NVMe M.2', capacityGb: 1000, provenance: 'USER_ENTERED' };
  machine.storageDrives = [{ model: 'NVMe Contract 1TB', type: 'NVMe M.2', capacityGb: 1000, interface: 'PCIe 4.0 x4' }];
  machine.psu = { wattageW: 750, rating: '80+ Gold', provenance: 'USER_ENTERED' };
  machine.cooling = { model: 'Cooler Contract 240W', type: 'Air Tower', tdpCapacityW: 240, provenance: 'USER_ENTERED' };
  machine.os = { name: 'Windows 11 Contract', version: '23H2', build: '22631', provenance: 'USER_ENTERED' };
  return machine;
}

function physicalMachine(): Machine {
  const machine = completeMachine();
  machine.id = 'MCH-WIN-0123456789abcdef';
  machine.alias = 'Host CIM de contrato';
  machine.serial = 'DO-NOT-COPY-TO-CLONE';
  machine.source = 'AUTODETECT';
  machine.isDetected = true;
  machine.detectedAt = START_UTC;
  machine.overallProvenance = 'SYSTEM_REPORTED';
  return machine;
}

function scenario(seed = 'CONTRACT-SEED-A'): SimulationScenario {
  const value = createDefaultSimulationScenario(seed);
  value.stressMultiplier = 1;
  return value;
}

function buildItem(subsystem: SubsystemType, model: string, specifications: Record<string, unknown>, specsSummary = ''): BuildComponentItem {
  return {
    id: `test-${subsystem}-${model}`, subsystem, model, specifications, specsSummary,
    valueRating: 'UNKNOWN', valueRationale: 'Fixture explícita de contrato',
  };
}

class MemoryStorage implements KeyValueStorage {
  readonly values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
}

test('PRNG indexado y hash canónico son estables e independientes del orden de inserción', () => {
  assert.equal(deterministicNoise('seed', 'cpu.usage', 4, 2), deterministicNoise('seed', 'cpu.usage', 4, 2));
  assert.notEqual(deterministicNoise('seed', 'cpu.usage', 4, 2), deterministicNoise('seed', 'cpu.usage', 5, 2));
  assert.equal(stableStringify({ b: 2, a: 1 }), stableStringify({ a: 1, b: 2 }));
});

test('misma máquina + escenario + semilla reproduce frames e informe completos; otra semilla cambia el ruido', () => {
  const machine = completeMachine();
  const input = { machine, scenario: scenario(), sessionId: 'SESSION-DET', startAtUtc: START_UTC, seconds: 12 };
  const first = new EvoUnifiedSimulationEngine().runSequence(input);
  const second = new EvoUnifiedSimulationEngine().runSequence(input);
  assert.deepEqual(first, second);
  assert.deepEqual(first.map(frame => frame.sequence), Array.from({ length: 13 }, (_, index) => index));
  const other = new EvoUnifiedSimulationEngine().runSequence({ ...input, scenario: scenario('CONTRACT-SEED-B') });
  assert.notDeepEqual(first.map(frame => frame.samples['cpu.usage'].value), other.map(frame => frame.samples['cpu.usage'].value));
  assert.equal(first[0].scenarioHash, second[0].scenarioHash);
  assert.notEqual(first[0].scenarioHash, other[0].scenarioHash);

  const reportInput = {
    machine, stack: input.scenario.workloadStack, durationSeconds: 12,
    seed: 'CONTRACT-SEED-A', sessionId: 'REPORT-DET', startAtUtc: START_UTC,
  };
  assert.deepEqual(runDeterministicDigitalTwinSession(reportInput), runDeterministicDigitalTwinSession(reportInput));
});

test('checkpoint térmico permite ramificar t=N sin doble integración ni reiniciar a ambiente', () => {
  const machine = completeMachine();
  const engine = new EvoUnifiedSimulationEngine();
  const sc = scenario('CHECKPOINT');
  const step = (second: number, current = sc) => engine.step({
    machine, scenario: current, sessionId: 'CHECKPOINT', second,
    observedAtUtc: new Date(START_MS + second * 1000).toISOString(),
  });
  step(0);
  step(1);
  const checkpoint = engine.snapshot();
  const expected = step(2);
  engine.restore(checkpoint);
  assert.deepEqual(step(2), expected);

  engine.restore(checkpoint);
  const heavier = cloneData(sc);
  heavier.stressMultiplier = 1.4;
  const branched = step(2, heavier);
  assert.notEqual(branched.samples['cpu.usage'].value, expected.samples['cpu.usage'].value);
  assert.ok((branched.samples['cpu.temperature'].value ?? -100) > 22, 'conserva calor de t=0..1');
});

test('unidades RAM/PCIe son coherentes: Gb/s internos, GB/s = Gb/s ÷ 8; topología ausente queda UNKNOWN', () => {
  const machine = completeMachine();
  const frame = new EvoUnifiedSimulationEngine().step({
    machine, scenario: scenario('UNITS'), sessionId: 'UNITS', second: 1, observedAtUtc: START_UTC,
  });
  const twin = frame.digitalTwinFrame!;
  assert.equal(twin.buses.cpuRam.availableBandwidthGbps, 768); // 6000 MT/s × 8 B × 2 canales × 8 bits / 1000
  assert.equal(knownRamTheoreticalBandwidthGBps(3200, 2), 51.2);
  assert.equal(knownRamTheoreticalBandwidthGbps(3200, 2), 409.6);
  assert.equal(knownRamTheoreticalBandwidthGBps(6000, 2), 96);
  assert.equal(knownRamTheoreticalBandwidthGBps(3200, null), null);
  assert.ok(Math.abs(twin.buses.cpuGpu.availableBandwidthGbps! - (16 * 16 * 128 / 130)) < 1e-9);
  assert.equal(Number(twin.buses.cpuGpu.availableBandwidthGbps!.toFixed(1)), 252.1);
  assert.equal(frame.samples['pcie.throughput'].unit, 'GB/s');
  assert.equal(frame.samples['pcie.throughput'].value, Number((twin.buses.cpuGpu.effectiveDemandGbps! / 8).toFixed(2)));

  const unknownTopology = completeMachine();
  unknownTopology.gpu.pcieGen = 'PCIe 4.0';
  unknownTopology.ram.channels = null;
  unknownTopology.storageDrives = [{ model: 'SATA sin revisión', type: 'SATA SSD', capacityGb: 480 }];
  unknownTopology.storage = { model: 'SATA sin revisión', type: 'SATA SSD', capacityGb: 480, provenance: 'USER_ENTERED' };
  const unknown = new EvoUnifiedSimulationEngine().step({
    machine: unknownTopology, scenario: scenario('UNITS'), sessionId: 'UNITS', second: 1, observedAtUtc: START_UTC,
  }).digitalTwinFrame!;
  assert.equal(unknown.buses.cpuGpu.availableBandwidthGbps, null);
  assert.equal(unknown.buses.cpuGpu.effectiveDemandGbps, null);
  assert.equal(unknown.buses.cpuRam.availableBandwidthGbps, null);
  assert.equal(unknown.buses.cpuStorage.availableBandwidthGbps, null, 'SATA SSD no prueba SATA III/6 Gb/s');
  assert.equal(unknown.storage.interfaceSpeedMBps, null);

  assert.equal(knownPcieBandwidthGbps('PCIe 2.0 x16'), 64); // 5 GT/s × 16 × 8/10
  const gen3x16 = knownPcieBandwidthGbps('PCIe 3.0 x16')!;
  assert.ok(Math.abs(gen3x16 - (8 * 16 * 128 / 130)) < 1e-9); // Gen3 introduced 128b/130b
  assert.equal(Number(gen3x16.toFixed(1)), 126); // presentation rounding only
  assert.equal(knownPcieBandwidthGbps('PCI Express 4.0 (x8)'), gen3x16);
  assert.equal(knownPcieBandwidthGbps('PCIe 4.0 (x8)'), gen3x16);
  assert.ok(Math.abs(knownPcieBandwidthGbps('PCIe 4.0 x16')! / 8 - 31.50769230769231) < 1e-9);
  assert.equal(knownPcieBandwidthGbps('PCIe 6.0 x16'), 1024); // PHY link metric, before FLIT/TLP overhead
  assert.equal(knownPcieBandwidthGbps('PCIe 4.0 x0'), null);
  assert.equal(knownPcieBandwidthGbps('PCIe 4.0 x3'), null);
});

test('blank machine mantiene UNKNOWN en sensores, PSU, buses y FPS; el informe nunca agrega UNKNOWN como 0 FPS', () => {
  const blank = MachineAdapter.createBlankMachine('Todo UNKNOWN');
  blank.id = 'MCH-SIM-ALL-UNKNOWN';
  const sc = scenario('UNKNOWN');
  const frames = new EvoUnifiedSimulationEngine().runSequence({
    machine: blank, scenario: sc, sessionId: 'UNKNOWN', startAtUtc: START_UTC, seconds: 2,
  });
  for (const frame of frames) {
    for (const id of ['cpu.temperature', 'gpu.temperature', 'psu.load', 'psu.headroom', 'pcie.throughput', 'display.fps'] as const) {
      assert.equal(frame.samples[id].value, null, id);
      assert.equal(frame.samples[id].provenance, 'UNKNOWN', id);
      assert.equal(frame.samples[id].validity, 'UNKNOWN', id);
    }
  }
  const report = runDeterministicDigitalTwinSession({
    machine: blank, stack: sc.workloadStack, durationSeconds: 2,
    seed: sc.seed, sessionId: 'UNKNOWN-REPORT', startAtUtc: START_UTC,
  });
  assert.equal(report.peakMetrics.averageFps, null);
  assert.equal(report.peakMetrics.min1PctFps, null);
  assert.equal(report.dominantLimitingFactor, 'UNKNOWN');
  assert.match(report.summaryTextNonTechnical, /UNKNOWN/);
});

test('NCSI detenido degrada el sondeo, no corta throughput; BCD/driver suprimen métricas no aplicables', () => {
  const machine = completeMachine();
  const ncsi = scenario('NCSI');
  ncsi.faults = [{ id: 'NCSI_STOPPED', targetNodeId: 'services', enabled: true, severity: 1 }];
  ncsi.software.stoppedServices = ['NCSI'];
  const frame = new EvoUnifiedSimulationEngine().step({ machine, scenario: ncsi, sessionId: 'NCSI', second: 1, observedAtUtc: START_UTC });
  assert.equal(frame.services.find(service => service.name === 'NCSI')?.state, 'STOPPED');
  assert.equal(frame.samples['network.receive'].provenance, 'SIMULATED');
  assert.equal(frame.samples['network.send'].provenance, 'SIMULATED');
  assert.match(frame.subsystems.find(item => item.id === 'network')!.detail, /no prueba|throughput|Diagnóstico NCSI/i);

  const bcd = scenario('BCD');
  bcd.faults = [{ id: 'BCD_CORRUPT', targetNodeId: 'storage', enabled: true, severity: 1 }];
  const boot = new EvoUnifiedSimulationEngine().step({ machine, scenario: bcd, sessionId: 'BCD', second: 1, observedAtUtc: START_UTC });
  assert.equal(boot.samples['display.fps'].value, null);
  assert.equal(boot.samples['kernel.dpcLatency'].value, null);
  assert.equal(boot.services.every(service => service.state === null), true);

  const driver = scenario('DRIVER');
  driver.faults = [{ id: 'GPU_DRIVER_MISSING', targetNodeId: 'drivers', enabled: true, severity: 1 }];
  const noDriver = new EvoUnifiedSimulationEngine().step({ machine, scenario: driver, sessionId: 'DRIVER', second: 1, observedAtUtc: START_UTC });
  assert.equal(noDriver.samples['display.fps'].value, null);
  assert.equal(noDriver.digitalTwinFrame!.fpsEstimate.averageFps, null);
});

test('fallo RAM sobre kit agrupado deshabilita un módulo y deja canales UNKNOWN', () => {
  const machine = completeMachine();
  machine.ramModules = [{
    model: 'Kit 2x16GB', capacityGb: 16, sizeGb: 16, speedMts: 6000,
    configuredClockSpeedMts: 6000, type: 'DDR5', quantity: 2, provenance: 'USER_ENTERED',
  }];
  const sc = scenario('RAM-FAULT');
  sc.faults = [{ id: 'RAM_MODULE_DISABLED', targetNodeId: 'ram', enabled: true, severity: 1 }];
  const twin = new EvoUnifiedSimulationEngine().step({ machine, scenario: sc, sessionId: 'RAM', second: 0, observedAtUtc: START_UTC }).digitalTwinFrame!;
  assert.equal(twin.ram.totalGb, 16);
  assert.equal(twin.buses.cpuRam.availableBandwidthGbps, null);
  assert.equal(machine.ram.sizeGb, 32, 'la máquina base no se muta');
});

test('adaptador REAL conserva cero medido, convierte bytes a Mb/s y MB/s y rechaza provenance SIMULATED', () => {
  const field = (value: number | null, provenance = 'MEASURED') => ({
    value, provenance, validity: value === null ? 'UNKNOWN' : 'VALID', source: 'cim:Win32_PerfFormattedData_TEST',
    capturedAtUtc: START_UTC, sessionId: 'AGENT-SESSION', sequence: 7, errorMessage: null,
  });
  const snapshot = {
    sessionId: 'DATACORE-SESSION', sequence: 7, capturedAtUtc: START_UTC,
    hardware: { canonicalMachine: { id: 'MCH-WIN-0123456789abcdef', isDetected: true, source: 'AUTODETECT', overallProvenance: 'SYSTEM_REPORTED' } },
    telemetry: {
      sessionId: 'DATACORE-SESSION', agentSessionId: 'AGENT-SESSION', sequence: 7, capturedAtUtc: START_UTC,
      cpu: { totalPercent: field(0), clockSpeedMhz: field(null) },
      temperatures: { cpuPackageCelsius: field(0), gpuCoreCelsius: field(null) },
      memory: { usedBytes: field(1073741824), pressurePercent: field(25) },
      disk: { activityPercent: field(0), readBytesPerSec: field(2_000_000), writeBytesPerSec: field(0), readLatencyMs: field(null), writeLatencyMs: field(null) },
    },
    network: { receiveBytesPerSec: field(1_000_000), sendBytesPerSec: field(0) },
    processes: { items: [] }, services: { items: [] },
  };
  const frame = unifiedFrameFromDataCore(snapshot as any, 'MCH-WIN-0123456789abcdef', 'real-control', 'FALLBACK', START_UTC);
  assert.equal(frame.mode, 'REAL');
  assert.equal(frame.samples['cpu.usage'].value, 0);
  assert.equal(frame.samples['cpu.temperature'].value, 0);
  assert.equal(frame.samples['ram.used'].value, 1);
  assert.equal(frame.samples['storage.read'].value, 2);
  assert.equal(frame.samples['network.receive'].value, 8);
  assert.equal(frame.samples['network.send'].value, 0);
  assert.equal(frame.digitalTwinFrame, null);
  for (const id of ['gpu.usage', 'display.fps', 'kernel.dpcLatency', 'psu.load'] as const) assert.equal(frame.samples[id].value, null);

  snapshot.telemetry.cpu.totalPercent = field(55, 'SIMULATED');
  const rejected = unifiedFrameFromDataCore(snapshot as any, 'MCH-WIN-0123456789abcdef', 'real-control', 'FALLBACK', START_UTC);
  assert.equal(rejected.samples['cpu.usage'].value, null);
  assert.equal(rejected.samples['cpu.usage'].error, 'UNACCEPTABLE_PHYSICAL_PROVENANCE');
  const empty = unifiedFrameFromDataCore(null, 'MCH-WIN-0123456789abcdef', 'real-control', 'FALLBACK', START_UTC);
  assert.ok(UNIFIED_METRIC_IDS.every(id => empty.samples[id].value === null && empty.samples[id].provenance === 'UNKNOWN'));
});

test('PHYSICAL exige identidad de agente; CLONE/reset/edición no mutan ni sobrescriben el origen', () => {
  const physical = physicalMachine();
  assert.equal(hasAgentPhysicalIdentity(physical), true);
  assert.equal(hasAgentPhysicalIdentity({ ...physical, id: `MCH-WIN-${Date.now()}` }), false);
  assert.throws(() => createPhysicalWorkspaceRecord(MachineAdapter.createReferenceBenchmarkMachine() as any), /STRONG_AGENT_IDENTITY/);
  const record = createPhysicalWorkspaceRecord(physical, () => START_MS);
  assert.throws(() => updateWorkspaceDraft(record, physical), /READ_ONLY_CLONE_REQUIRED/);

  const fork = cloneMachineWorkspaceRecord(record.draft, () => START_MS + 1000, () => ({ machineId: 'EVO-CLONE-TEST', snapshotId: 'EVO-SNAPSHOT-TEST' }));
  assert.equal(fork.ref.kind, 'CLONE');
  assert.equal(fork.draft.isDetected, false);
  assert.equal(fork.draft.source, 'IMPORTED');
  assert.equal(fork.draft.serial, undefined);
  assert.equal(fork.origin!.sourceMachineId, physical.id);
  assert.equal(verifyOriginImmutability(fork), true);
  const edited = updateWorkspaceDraft(fork, {
    ...fork.draft, isDetected: true, source: 'AUTODETECT', serial: 'spoof',
    cpu: { ...fork.draft.cpu, model: 'CPU virtual editada' },
  }, () => START_MS + 2000);
  assert.equal(edited.draft.cpu.model, 'CPU virtual editada');
  assert.equal(edited.draft.isDetected, false);
  assert.equal(edited.draft.source, 'IMPORTED');
  assert.equal(edited.draft.serial, undefined);
  assert.equal(edited.origin!.machine.cpu.model, physical.cpu.model);
  assert.equal(edited.baseline.cpu.model, physical.cpu.model);
  assert.equal(resetWorkspaceDraft(edited, () => START_MS + 3000).draft.cpu.model, physical.cpu.model);

  const tampered = JSON.parse(JSON.stringify(edited));
  tampered.origin.machine.cpu.model = 'ALTERADO';
  assert.throws(() => hydrateWorkspaceRecord(tampered), /ORIGIN_SNAPSHOT_INTEGRITY_VIOLATION/);
});

test('persistencia operativa hidrata EVO_OPERATING_CONTEXT_V1, no escribe legacy y migra drafts una sola vez', () => {
  const storage = new MemoryStorage();
  const repository = new MachineWorkspaceRepository(storage);
  const physical = createPhysicalWorkspaceRecord(physicalMachine(), () => START_MS);
  const virtual = createVirtualWorkspaceRecord('Virtual de prueba', () => START_MS, () => 'EVO-VIRTUAL-TEST');
  storage.setItem(LEGACY_SAVED_MACHINES_KEY, '[{"legacy":"untouched"}]');
  repository.save([physical, virtual]);
  assert.equal(storage.getItem(LEGACY_SAVED_MACHINES_KEY), '[{"legacy":"untouched"}]');
  assert.ok(storage.getItem(MACHINE_WORKSPACE_STORAGE_KEY));
  storage.setItem('evo_unified_operating_workspace_v1', JSON.stringify({
    schemaVersion: EVO_OPERATING_SCHEMA_VERSION, activeMachineId: virtual.ref.machineId,
    selectedMode: 'SIMULATED', records: [physical, virtual], experiments: [],
  }));
  assert.equal(loadActiveOperationalMachine(storage)?.id, virtual.ref.machineId);
  assert.equal(repository.load().length, 2);

  const legacyStorage = new MemoryStorage();
  const legacyVirtual = completeMachine();
  legacyVirtual.id = 'OLD-VIRTUAL-ID';
  const fakePhysical = { ...physicalMachine(), id: `MCH-WIN-${Date.now()}` };
  legacyStorage.setItem(LEGACY_SAVED_MACHINES_KEY, JSON.stringify([fakePhysical, legacyVirtual]));
  const legacyRepo = new MachineWorkspaceRepository(legacyStorage);
  const migrated = legacyRepo.load();
  assert.equal(migrated.length, 1);
  assert.equal(migrated[0].ref.kind, 'VIRTUAL');
  assert.notEqual(migrated[0].draft.id, legacyVirtual.id);
  assert.equal(migrated[0].draft.isDetected, false);
  assert.deepEqual(legacyRepo.load().map(item => item.ref.machineId), migrated.map(item => item.ref.machineId));
});

test('builder conserva categorías intactas, calcula kits/canales explícitos y no deduce dGPU ni precios', () => {
  const initial = physicalMachine();
  const ramKit = buildItem('ram', 'Kit Contract 32GB (2x16GB) DDR5-6000', {
    capacityGb: 32, modules: 2, configuredSpeedMts: 6000, ramType: 'DDR5',
  }, '2 x 16GB DDR5 • 6000 MT/s');
  const assembled = assembleMachineFromBuilder({
    initialMachine: initial, machineId: 'MCH-SIM-BUILDER-CLONE', alias: 'Clon builder',
    changed: { ram: true }, ramModules: [{ item: ramKit, quantity: 2 }], gpus: [], storageDrives: [],
    fanQuantity: null, bios: { version: '', releaseDate: '', uefiMode: null },
    ethernetModel: '', wifiModel: '', audioModel: '', monitors: [], peripherals: {},
    now: () => new Date(START_MS + 5000),
  });
  assert.equal(assembled.ram.sizeGb, 32);
  assert.equal(assembled.ram.channels, null, 'dos sticks no prueban dual-channel eléctrico');
  assert.deepEqual(assembled.motherboard, initial.motherboard);
  assert.deepEqual(assembled.cpu, initial.cpu);
  assert.notEqual(assembled.motherboard, initial.motherboard, 'copia profunda, sin alias mutable');
  assert.equal(assembled.isDetected, false);
  assert.equal(assembled.serial, undefined);
  assert.equal(assembled.overallProvenance, 'SIMULATED');

  const unknownGpu = buildItem('gpu', 'Adaptador sin clasificación', { vramGb: 8 }, '8GB GDDR6');
  const withGpu = assembleMachineFromBuilder({
    machineId: 'MCH-SIM-GPU-UNKNOWN', alias: 'GPU UNKNOWN', changed: { gpu: true },
    gpus: [unknownGpu], ramModules: [], storageDrives: [], fanQuantity: null,
    bios: { version: '', releaseDate: '', uefiMode: null }, ethernetModel: '', wifiModel: '', audioModel: '', monitors: [], peripherals: {},
  });
  assert.equal(withGpu.gpu.isDedicated, null);
  assert.equal(withGpu.gpu.isDedicatedProvenance, 'UNKNOWN');

  const exact = HardwareCatalogProvider.findExactBuildItem('gpu', '4070 Ti Super')!;
  assert.ok(exact, 'alias exacto del catálogo');
  assert.equal(HardwareCatalogProvider.findExactBuildItem('gpu', '4070 Ti'), undefined, 'substring no selecciona otro SKU');
  const catalogBuild = assembleMachineFromBuilder({
    machineId: 'MCH-SIM-CATALOG', alias: 'Catálogo exacto', changed: { gpu: true },
    gpus: [exact], ramModules: [], storageDrives: [], fanQuantity: null,
    bios: { version: '', releaseDate: '', uefiMode: null }, ethernetModel: '', wifiModel: '', audioModel: '', monitors: [], peripherals: {},
  });
  assert.equal(catalogBuild.gpu.isDedicated, true);
  assert.equal(catalogBuild.gpu.pcieGen, 'PCIe 4.0 x16');

  const noPrice: HardwareComponent = {
    id: 'community-no-price', manufacturer: 'Contoso', model: 'Contoso Part', category: 'fans',
    specsSummary: '120mm', specifications: { sizeMm: 120 }, aliases: [], sources: [], retrievedAt: START_UTC,
    confidence: 20, status: 'COMMUNITY',
  };
  const item = HardwareCatalogProvider.toBuildItem(noPrice);
  assert.equal(item.estimatedPriceUsd, undefined);
  assert.equal(item.valueRating, 'UNKNOWN');
  assert.equal(item.verificationStatus, 'UNVERIFIED');
});

test('identidad legacy Windows es estable y la PC de referencia nunca se persiste como física', () => {
  const payload = {
    CPU: { Model: 'CPU Legacy', Cores: 4, LogicalProcessors: 8 },
    Motherboard: { Manufacturer: 'Contoso', Model: 'Board' }, BIOS: { Vendor: 'BIOS', Version: '1' },
    RAM: { TotalGB: 16, Modules: [] }, GPU: [{ Model: 'GPU Legacy' }], Storage: [], OS: { Edition: 'Windows' },
  };
  const a = WindowsDetectionService.buildMachineFromTelemetry(payload);
  const b = WindowsDetectionService.buildMachineFromTelemetry(payload);
  assert.equal(a.id, b.id);
  assert.match(a.id, /^MCH-WIN-[a-f0-9]{8}legacy$/);
  const reference = MachineAdapter.createReferenceBenchmarkMachine();
  assert.equal(reference.isDetected, false);
  assert.equal(reference.overallProvenance, 'SIMULATED');
});

test('auditoría de capacidades cubre todo el catálogo disponible y falla cerrada ante mounts desconocidos', () => {
  const audit = auditCatalogCapabilities();
  assert.ok(audit.totalLabs > 0);
  assert.ok(audit.totalTools > 0);
  assert.deepEqual(audit.unboundAvailableLabs, []);
  assert.deepEqual(audit.unboundTools, []);
  assert.deepEqual(audit.invalidBindings, []);
  assert.equal(getSurfaceCapability('windows-services').kind, 'SIMULATION_AND_REAL_EXECUTION');
  assert.equal(getSurfaceCapability('__UNREGISTERED__').mountBoundary, 'UNREGISTERED_MOUNT_BOUNDARY');
  assert.deepEqual(getSurfaceCapability('__UNREGISTERED__').supportedModes, ['SIMULATED']);
});


test('PSUStressModel conserva rating declarado pero no inventa watts, eficiencia, transitorios ni riesgo por edad', () => {
  const result = PSUStressModel.evaluate(completeMachine(), 100, 100, 9);
  assert.equal(result.psuRatedPowerW, 750);
  for (const key of ['estimatedSystemLoadW', 'powerHeadroomW', 'powerHeadroomPct', 'efficiencyPct', 'wallAcPowerDrawW', 'transientSpikeHeadroomW'] as const) {
    assert.equal(result[key], null, key);
  }
  assert.equal(result.stressState, 'UNKNOWN');
  assert.equal(result.ageRiskFactor, 'UNKNOWN');
  assert.equal(result.ageYears, 9);
  const diagram = readFileSync(new URL('../src/components/evoLabCore/components/EvoLiveMachineBusDiagram.tsx', import.meta.url), 'utf8');
  for (const token of ['estimatedLoadW ?? 0', 'pressurePct ?? 0', 'utilizationEstimatePct ?? 0']) assert.equal(diagram.includes(token), false, token);
  for (const token of ['temperatureC ?? 0', 'cpuTemp + 3', 'DMI 4.0 x8', 'I/O balanceado', 'null}%`']) assert.equal(diagram.includes(token), false, token);
});

test('framework calcula estadísticas sin cero ficticio y separa consistencia SIMULATED de confianza física', () => {
  const simulated = evaluateLabEvidenceQuality({ dataOrigin: 'SIMULATED', samples: [10, 20, 30, 40], experimentValue: 25 });
  assert.equal(simulated.medianValue, 25);
  assert.ok(Math.abs(simulated.varianceValue! - 500 / 3) < 1e-9);
  assert.equal(simulated.assessmentKind, 'MODEL_CONSISTENCY');
  assert.notEqual(simulated.confidence, 'HIGH');
  const repeated = evaluateLabEvidenceQuality({ dataOrigin: 'SIMULATED', samples: [12, 12, 12], experimentValue: 12 });
  assert.equal(repeated.confidence, 'HIGH');
  assert.match(repeated.confidenceRationale, /NO confianza física/);
  const invalid = evaluateLabEvidenceQuality({ dataOrigin: 'SIMULATED', samples: [Number.NaN, Number.POSITIVE_INFINITY], experimentValue: 'N/A' });
  assert.deepEqual(invalid.samples, []);
  assert.equal(invalid.medianValue, null); assert.equal(invalid.varianceValue, null); assert.equal(invalid.confidence, 'LOW');
  const singleZero = evaluateLabEvidenceQuality({ dataOrigin: 'SIMULATED', experimentValue: 0 });
  assert.deepEqual(singleZero.samples, [0]); assert.equal(singleZero.varianceValue, null);
  const physical = { machineId: 'MCH-TEST', captureSessionId: 'SESSION-TEST', agentSessionId: 'AGENT-TEST', sequenceContiguous: true, allSamplesValid: true, sameMachineAndEnvironment: true };
  const unaccredited = evaluateLabEvidenceQuality({ dataOrigin: 'REAL', samples: [100, 100, 100, 100, 100], experimentValue: 100 });
  assert.equal(unaccredited.confidence, 'LOW'); assert.equal(unaccredited.assessmentKind, 'UNVERIFIED_ORIGIN');
  const stable = evaluateLabEvidenceQuality({ dataOrigin: 'REAL', samples: [100, 101, 99, 100, 100], experimentValue: 100, physical, allowPhysicalEvidence: true });
  assert.equal(stable.confidence, 'HIGH'); assert.equal(stable.assessmentKind, 'PHYSICAL_CONFIDENCE');
  const dispersed = evaluateLabEvidenceQuality({ dataOrigin: 'REAL', samples: [100, 100, 100, 100, 300], experimentValue: 140, physical, allowPhysicalEvidence: true });
  assert.equal(dispersed.confidence, 'LOW');
  const legacyReal = normalizeEvidenceRecordQuality({
    dataOrigin: 'REAL', samples: [100, 100, 100, 100, 100].map(value => ({ value })),
    experimentValue: 100, confidence: 'HIGH', confidenceRationale: 'Badge heredado sin provenance',
  });
  assert.equal(legacyReal.assessmentKind, 'UNVERIFIED_ORIGIN');
  assert.equal(legacyReal.confidence, 'LOW');
  assert.equal(legacyReal.wasNormalized, true);
  assert.match(legacyReal.confidenceRationale, /legacy sin assessmentKind.*descartó el nivel/);
  const forgedPhysical = normalizeEvidenceRecordQuality({
    dataOrigin: 'REAL', samples: [100, 100, 100, 100, 100], experimentValue: 100,
    assessmentKind: 'PHYSICAL_CONFIDENCE', confidence: 'HIGH',
  });
  assert.equal(forgedPhysical.assessmentKind, 'UNVERIFIED_ORIGIN');
  assert.equal(forgedPhysical.confidence, 'LOW');
  const accredited = normalizeEvidenceRecordQuality({
    dataOrigin: 'REAL', samples: [100, 100, 100, 100, 100], experimentValue: 100,
    physical, allowPhysicalEvidence: true,
  });
  assert.equal(accredited.assessmentKind, 'PHYSICAL_CONFIDENCE');
  assert.equal(accredited.confidence, 'HIGH');
  const legacySimulated = normalizeEvidenceRecordQuality({ dataOrigin: 'SIMULATED', samples: [8, 8, 8], experimentValue: 8, confidence: 'HIGH' });
  assert.equal(legacySimulated.assessmentKind, 'MODEL_CONSISTENCY');
  assert.equal(legacySimulated.confidence, 'HIGH');
  assert.match(legacySimulated.confidenceRationale, /NO confianza física/);
});

test('protocolos de optimización no aplican cambios ni fabrican AFTER; SPD nominal no demuestra XMP/EXPO', () => {
  const machine = physicalMachine();
  machine.ram.provenance = 'SYSTEM_REPORTED';
  machine.ram.spdSpeedMts = 6400;
  machine.ram.configuredSpeedMts = 6000;
  const experiments = OptimizationEngine.getAvailableExperiments(machine);
  const memory = experiments.find(experiment => experiment.id === 'opt-ram-xmp');
  assert.ok(memory);
  assert.match(memory!.descriptionEs, /NO demuestra que exista un perfil OC/);
  assert.equal(memory!.beforeEvidence.value, 96);
  assert.equal(memory!.theoreticalReferenceEvidence, undefined);
  for (const experiment of experiments) {
    assert.equal(experiment.mode, 'PROTOCOL_ONLY');
    const prepared = OptimizationEngine.prepareProtocol(experiment);
    assert.equal(prepared.status, 'PROTOCOL_READY');
    assert.equal(prepared.afterEvidence, undefined);
    assert.equal(prepared.verdict, 'INCONCLUSIVE');
    assert.equal(experiment.beforeEvidence.confidencePct, null);
    assert.match(prepared.verdictExplanationEs!, /No se aplicó ningún ajuste/);
    assert.equal(OptimizationEngine.resetProtocolChecklist(prepared).status, 'PENDING');
  }
  const source = readFileSync(new URL('../src/components/evoLabCore/services/optimizationEngine.ts', import.meta.url), 'utf8');
  for (const token of ['applyAndCompare', "status: 'APPLIED'", 'Mejora comprobada', '+35% de ancho', 'value: 1250', 'value: 380', "'1.2 - 2.8'"]) {
    assert.equal(source.includes(token), false, token);
  }
  const technicianReport = readFileSync(new URL('../src/components/evoLabCore/components/EvoTechnicianReportModal.tsx', import.meta.url), 'utf8');
  for (const token of ['Math.random', 'Intervención completada en banco', 'Certificación Forense', 'Cada intervención ha sido respaldada', 'Hipótesis Causal Confirmada']) {
    assert.equal(technicianReport.includes(token), false, token);
  }
  assert.match(technicianReport, /PROBABLE · NO CONFIRMADA/);
  assert.match(technicianReport, /Sin intervención precargada/);
  const firstWorkflow = readFileSync(new URL('../src/components/evoLabCore/components/EvoMachineFirstWorkflow.tsx', import.meta.url), 'utf8');
  for (const token of ['MIDIENDO EN BANCO', 'DICTAMEN GENERAL DE SILICIO', "machine.psu.rating || '80+ Certified'", 'setTimeout(() => {']) {
    assert.equal(firstWorkflow.includes(token), false, token);
  }
});

test('compatibilidad separa reglas físicas explícitas de PSU/cooling/BIOS UNKNOWN y nunca usa defaults en impactos', () => {
  const components: BuildSessionData['selectedComponents'] = {
    motherboard: buildItem('motherboard', 'Board AM4 Contract', { socket: 'AM4', ramType: 'DDR4', formFactor: 'ATX', m2Slots: 1, sataPorts: 2 }, 'Socket: AM5'.replace('AM5', 'AM4') + ' • DDR4 • ATX • PCIe 4.0 x16 • 1x M.2 PCIe 4.0 • SATA'),
    cpu: buildItem('cpu', 'CPU AM4 Contract', { socket: 'AM4', cores: 6, tdpW: 65 }, 'Socket: AM4 • 6 Cores • 65W TDP'),
    ram: buildItem('ram', 'RAM DDR4 Contract', { generation: 'DDR4', capacityGb: 16 }, '16GB DDR4'),
    gpu: buildItem('gpu', 'GPU Contract', { vramGb: 8, powerW: 200, pcieGen: 'PCIe 4.0 x16', connectors: '2x 8-pin PCIe', lengthMm: 300 }, '8GB • 200W TGP • PCIe 4.0 x16 • 2x 8-pin • Largo: 300mm'),
    storage: buildItem('storage', 'NVMe Contract', { interface: 'NVMe M.2', pcieGen: 'PCIe 4.0 x4', capacityGb: 1000 }, '1TB NVMe M.2 PCIe 4.0'),
    psu: buildItem('psu', 'PSU Contract', { wattageW: 850, connectors: '1x 24-pin, 3x PCIe 8-pin' }, '850W • 3x PCIe 8-pin'),
    cooling: buildItem('cooling', 'Cooler Contract', { socketSupport: ['AM4'], tdpCapacityW: 250, heightMm: 155 }, 'AM4 • 250W TDP • Altura: 155mm'),
    case: buildItem('case', 'Case Contract', { supportedFormFactors: ['ATX', 'Micro-ATX'], gpuClearanceMm: 350, coolerClearanceMm: 160 }, 'Soporta ATX/Micro-ATX • Max GPU: 350mm • Max Cooler CPU: 160mm'),
  };
  const engine = new DeterministicCompatibilityEngine();
  const report = engine.evaluateCompatibility(components);
  assert.equal(report.totalPowerDrawW, 340);
  assert.equal(report.psuMarginW, 510);
  assert.equal(report.psuSufficient, 'UNKNOWN');
  assert.equal(report.coolingSufficient, 'UNKNOWN');
  assert.equal(report.overallStatus, 'UNKNOWN');
  assert.equal(report.checks.find(check => check.id === 'chk-psu-capacity')?.status, 'UNKNOWN');
  assert.equal(report.checks.find(check => check.id === 'chk-cooling-tdp')?.status, 'UNKNOWN');
  assert.equal(report.checks.find(check => check.id === 'chk-cooling-mount')?.status, 'COMPATIBLE');
  assert.equal(report.checks.find(check => check.id === 'chk-bios-support')?.status, 'UNKNOWN');
  assert.equal(report.checks.find(check => check.id === 'chk-socket')?.status, 'COMPATIBLE');
  assert.doesNotMatch(report.checks.map(check => check.detail).join(' '), /margen seguro|Riesgo inminente|óptimo \(\+/i);

  const intel = buildItem('cpu', 'Intel LGA1700 Contract', { socket: 'LGA1700', cores: 8, tdpW: 125 }, 'Socket: LGA1700 • 8 Cores • 125W TDP');
  assert.equal(engine.evaluateCompatibility({ ...components, cpu: intel }).overallStatus, 'INCOMPATIBLE');
  const unknownGpu = buildItem('gpu', 'GPU sin ficha eléctrica/mecánica', {}, '');
  const unknownReport = engine.evaluateCompatibility({ ...components, gpu: unknownGpu });
  assert.equal(unknownReport.totalPowerDrawW, null);
  assert.equal(unknownReport.psuMarginW, null);
  const impact = DeterministicCompatibilityEngine.assessImpact(unknownGpu, 'gpu', components);
  assert.ok(impact.affectedSubsystems.some(item => item.subsystem === 'psu' && item.severity === 'REQUIRES_REVALIDATION'));
  assert.ok(impact.affectedSubsystems.some(item => item.subsystem === 'case' && item.severity === 'REQUIRES_REVALIDATION'));
  assert.doesNotMatch(impact.warningMessage, /Cambio limpio/);
  assert.doesNotMatch(impact.affectedSubsystems.map(item => item.impactDescription).join(' '), /\b200W\b|\b600W\b|\b280mm\b/);

  const m2Sata = buildItem('storage', 'M.2 SATA Contract', { interface: 'M.2 SATA' }, 'M.2 2280 SATA III SSD');
  const m2Check = engine.evaluateCompatibility({ ...components, storage: m2Sata }).checks.find(check => check.id === 'chk-storage-interface');
  assert.equal(m2Check?.status, 'UNKNOWN', 'slot M.2 PCIe no prueba soporte SATA M.2');
  assert.doesNotMatch(m2Check?.detail || '', /COMPATIBLE: M\.2\/NVMe/);

  const gen5Storage = buildItem('storage', 'Gen5 NVMe Contract', { interface: 'NVMe M.2', pcieGen: 'PCIe 5.0 x4' }, 'PCIe 5.0 x4 NVMe M.2');
  const z790Like = buildItem('motherboard', 'Gen5 x16 + Gen4 M2', { ...components.motherboard!.specifications }, 'Socket: AM4 • DDR4 • ATX • PCIe 5.0 x16 • 4x M.2 PCIe 4.0');
  assert.equal(engine.evaluateCompatibility({ ...components, motherboard: z790Like, storage: gen5Storage }).checks.find(check => check.id === 'chk-storage-interface')?.status, 'WARNING', 'PCIe5 GPU x16 no prueba M2 Gen5');
  const mixedM2 = buildItem('motherboard', 'Mixed M2 slots', { ...components.motherboard!.specifications, m2Slots: 3 }, 'Socket: AM4 • DDR4 • ATX • PCIe 4.0 x16 • PCIe 5.0 M.2 + 2x PCIe 4.0 M.2');
  assert.equal(engine.evaluateCompatibility({ ...components, motherboard: mixedM2, storage: gen5Storage }).checks.find(check => check.id === 'chk-storage-interface')?.status, 'UNKNOWN', 'Gen5 SSD requiere asignar ranura Gen5 explícita');
  const gen4Storage = buildItem('storage', 'Gen4 NVMe Contract', { interface: 'NVMe M.2', pcieGen: 'PCIe 4.0 x4' }, 'PCIe 4.0 x4 NVMe M.2');
  assert.equal(engine.evaluateCompatibility({ ...components, motherboard: mixedM2, storage: gen4Storage }).checks.find(check => check.id === 'chk-storage-interface')?.status, 'COMPATIBLE', 'las tres ranuras descritas cubren Gen4');
  const partialM2 = buildItem('motherboard', 'Partial M2 matrix', { ...components.motherboard!.specifications, m2Slots: 3 }, 'Socket: AM4 • DDR4 • ATX • PCIe 4.0 x16 • PCIe 5.0 M.2');
  assert.equal(engine.evaluateCompatibility({ ...components, motherboard: partialM2, storage: gen4Storage }).checks.find(check => check.id === 'chk-storage-interface')?.status, 'UNKNOWN', 'dos ranuras sin generación no se rellenan por la primera');
  const partialBuild = engine.evaluateCompatibility({ motherboard: mixedM2, gpu: components.gpu });
  assert.equal(partialBuild.overallStatus, 'UNKNOWN');
  assert.equal(partialBuild.checks.find(check => check.id === 'chk-build-coverage')?.status, 'UNKNOWN');
  const epsBoard = buildItem('motherboard', 'Dual EPS Board', { ...components.motherboard!.specifications, powerConnectors: '1x 24-pin ATX + 2x 8-pin EPS' }, components.motherboard!.specsSummary);
  const oneEpsPsu = buildItem('psu', 'One EPS PSU', { wattageW: 850, connectors: '1x 24-pin, 1x 8-pin EPS, 6x PCIe 8-pin' }, '850W');
  assert.equal(engine.evaluateCompatibility({ ...components, motherboard: epsBoard, psu: oneEpsPsu }).checks.find(check => check.id === 'chk-mb-power-connectors')?.status, 'WARNING', 'PCIe 8-pin no cuenta como EPS');

  const graph = HardwareCompatibilityGraph.evaluateGraph(components);
  assert.equal(graph.powerBudget.psuStatus, 'NOMINAL_WITHIN_RATING');
  assert.equal(graph.powerBudget.headroomMarginW, 510); // misma convención +75 W que Build
  assert.equal(graph.overallStatus, 'UNKNOWN');
  assert.equal(graph.edges.find(edge => edge.id === 'edge-cpu-cooling-bracket')?.status, 'COMPATIBLE');
  assert.equal(graph.edges.find(edge => edge.id === 'edge-cpu-cooling-thermal')?.status, 'UNKNOWN');
  assert.equal(graph.edges.find(edge => edge.id === 'edge-psu-nominal-reference')?.status, 'UNKNOWN');
  assert.equal(graph.edges.find(edge => edge.id === 'edge-gpu-mb-pcie-x16')?.status, 'COMPATIBLE');
  const incompleteGraph = HardwareCompatibilityGraph.evaluateGraph({
    motherboard: buildItem('motherboard', 'Board sin DDR/clearance', { socket: 'AM4' }, 'Socket: AM4'),
    cpu: components.cpu, ram: buildItem('ram', 'RAM sin DDR', {}, '32GB'),
    gpu: components.gpu, cooling: components.cooling,
    case: buildItem('case', 'Mid-Tower ATX sin lista', { formFactor: 'ATX' }, 'Mid-Tower ATX'),
  });
  assert.equal(incompleteGraph.edges.find(edge => edge.id === 'edge-mb-ram-unknown')?.status, 'UNKNOWN');
  assert.equal(incompleteGraph.edges.find(edge => edge.id === 'edge-gpu-case-unknown')?.status, 'UNKNOWN');
  assert.equal(incompleteGraph.edges.find(edge => edge.id === 'edge-cooler-case-unknown')?.status, 'UNKNOWN');
  assert.equal(incompleteGraph.edges.find(edge => edge.id === 'edge-mb-case-formfactor-unknown')?.status, 'UNKNOWN');
});

test('workload audita referencias tri-estado sin índice GPU inventado, VRAM iGPU ficticia ni tiers de FPS', () => {
  const target = PRESET_WORKLOAD_TARGETS.find(item => item.id === 'target-cs2')!;
  const components = {
    cpu: buildItem('cpu', 'CPU 8C Contract', { cores: 8, hasIGPU: false }, '8 Cores'),
    ram: buildItem('ram', 'RAM 16GB Contract', { capacityGb: 16 }, '16GB'),
    gpu: buildItem('gpu', 'GPU desconocida para el viejo índice', { vramGb: 8 }, '8GB'),
    storage: buildItem('storage', 'SSD Contract', { interface: 'NVMe M.2' }, 'NVMe M.2'),
  };
  const [report] = WorkloadEngine.evaluateWorkloads(components, [target]);
  assert.equal(report.suitabilityStatus, 'MEETS_DECLARED_REFERENCES');
  assert.equal(report.referenceCoveragePct, 100);
  assert.equal(report.performanceEstimateTier, 'UNKNOWN');
  assert.match(report.performanceEstimateLabel, /Rendimiento UNKNOWN/);
  assert.equal(report.specChecks.length, 4);
  assert.equal(report.specChecks.some(check => check.name.includes('Índice')), false);

  const igpuOnly = WorkloadEngine.evaluateWorkloads({
    cpu: buildItem('cpu', 'CPU con iGPU', { cores: 8, hasIGPU: true }, '8 Cores iGPU'),
    ram: components.ram, storage: components.storage,
  }, [target])[0];
  assert.equal(igpuOnly.specChecks[2].status, 'UNKNOWN');
  assert.doesNotMatch(igpuOnly.specChecks[2].present, /2 GB/);
  assert.equal(igpuOnly.suitabilityStatus, 'UNKNOWN');
  const unknownStorage = WorkloadEngine.evaluateWorkloads({ ...components, storage: buildItem('storage', 'Disco genérico', {}, '') }, [target])[0];
  assert.equal(unknownStorage.specChecks[3].status, 'UNKNOWN');
  assert.doesNotMatch(unknownStorage.specChecks[3].present, /^HDD$/);

  const programmingTarget = PRESET_WORKLOAD_TARGETS.find(item => item.id === 'target-programming')!;
  assert.equal(programmingTarget.targetFps, null);
  assert.equal(programmingTarget.minimumVramGb, null);
  assert.equal(programmingTarget.requiresDedicatedGpu, false);
  assert.equal('gpuPerformanceIndexRequired' in programmingTarget, false);
  const programming = WorkloadEngine.evaluateWorkloads({ cpu: components.cpu, ram: components.ram, storage: components.storage }, [programmingTarget])[0];
  assert.equal(programming.specChecks.length, 3);
  assert.doesNotMatch(programming.performanceEstimateLabel, /FPS/);
  assert.equal(MachineCompletenessEngine.evaluateCompleteness({
    ...components, motherboard: buildItem('motherboard', 'Board', {}, ''), psu: buildItem('psu', 'PSU', {}, ''),
    cooling: buildItem('cooling', 'Cooler', {}, ''), case: buildItem('case', 'Case', {}, ''),
  } as any, undefined, [programmingTarget]).ignitionBlockers.some(text => text.includes('exige GPU dedicada')), false);

  const baseForCompleteness = {
    motherboard: buildItem('motherboard', 'Board', {}, ''), ram: components.ram, storage: components.storage,
    psu: buildItem('psu', 'PSU', {}, ''), cooling: buildItem('cooling', 'Cooler', {}, ''), case: buildItem('case', 'Case', {}, ''),
  };
  const unknownNamedCpu = MachineCompletenessEngine.evaluateCompleteness({
    ...baseForCompleteness, cpu: buildItem('cpu', 'Ryzen 5 5600X sin campo estructurado', { cores: 6 }, '6 Cores'),
  } as any, 'CUSTOM_DESKTOP', [programmingTarget]);
  assert.equal(unknownNamedCpu.isIgnitionAllowed, false);
  assert.ok(unknownNamedCpu.ignitionBlockers.some(text => text.includes('Salida de video UNKNOWN')));
  assert.equal(unknownNamedCpu.allAudits.some(item => item.rationale.includes('Carece de iGPU')), false);
  const explicitUnusualName = MachineCompletenessEngine.evaluateCompleteness({
    ...baseForCompleteness, cpu: buildItem('cpu', 'Modelo 9999KF con iGPU explícita', { cores: 6, hasIGPU: true }, ''),
  } as any, 'CUSTOM_DESKTOP', [programmingTarget]);
  assert.equal(explicitUnusualName.ignitionBlockers.some(text => text.includes('video')), false);
  assert.equal(explicitUnusualName.allAudits.find(item => item.subsystem === 'gpu')?.rationale.includes('suficientes'), false);

  const baselineMachine = physicalMachine();
  baselineMachine.gpu.isDedicated = null;
  baselineMachine.gpu.vramGb = 1;
  baselineMachine.psu = { ...baselineMachine.psu, wattageW: 750, provenance: 'USER_ENTERED' };
  const baseline = BaselineEngine.captureBaseline(baselineMachine);
  assert.notEqual(baseline.primaryLimiterCandidate, 'IGPU_SHARED_VRAM');
  const psuReading = baseline.readings.find(reading => reading.label.includes('Fuente de Poder'));
  assert.equal(psuReading?.status, 'UNKNOWN');
  assert.match(String(psuReading?.value), /carga\/margen UNKNOWN/);
  assert.equal(baseline.readings.every(reading => reading.confidencePct === null), true);
  assert.equal(baseline.readings.some(reading => /^WMI Win32_/.test(reading.source)), false, 'isDetected no inventa clase WMI');
  baselineMachine.gpu.isDedicated = false;
  assert.equal(BaselineEngine.captureBaseline(baselineMachine).primaryLimiterCandidate, undefined, 'AdapterRAM/iGPU no prueba limitador compartido');
});


test('Discovery es lookup local sin fetch, conserva fecha de snapshot y guarda ediciones/manuales como USER_ENTERED', async () => {
  const storage = new MemoryStorage();
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const previousFetch = globalThis.fetch;
  let fetchCalls = 0;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: storage, dispatchEvent: () => true } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  globalThis.fetch = (async () => { fetchCalls += 1; throw new Error('network forbidden'); }) as typeof fetch;
  try {
    const local = await HardwareDiscoveryProvider.discoverHardware({ rawInput: 'CT1000T700SSD3' });
    assert.equal(local.success, true);
    assert.equal(fetchCalls, 0);
    const extracted = local.extractedResult!;
    const base = HardwareCatalogProvider.findComponentById(extracted.sourceComponentId!)!;
    assert.equal(extracted.catalogRetrievedAt, base.retrievedAt);
    assert.equal(extracted.confidencePct, null);
    assert.equal(extracted.liveVerification, 'NOT_EXECUTED');
    assert.equal(local.pipelineLogs.some(log => /Rastreando dominios|Lectura directa|Contrastado con TechPowerUp/i.test(log.detail)), false);

    const wrongCapacity = await HardwareDiscoveryProvider.discoverHardware({ rawInput: 'Crucial T700 CT2000T700SSD3', categoryHint: 'storage' });
    assert.equal(wrongCapacity.success, false, '1TB no se sustituye por consulta 2TB');
    assert.equal(wrongCapacity.extractedResult, undefined);
    const ambiguous = await HardwareDiscoveryProvider.discoverHardware({ rawInput: 'B650', categoryHint: 'motherboard' });
    assert.equal(ambiguous.needsDisambiguation, true);
    assert.ok((ambiguous.disambiguationCandidates?.length || 0) > 1);

    assert.equal(HardwareDiscoveryProvider.commitToCatalog(extracted).id, base.id, 'sin cambios reutiliza sin duplicar');
    const edited = HardwareDiscoveryProvider.commitToCatalog({
      ...extracted, specifications: { ...extracted.specifications, technicianNote: 'Manual físico revisado por usuario' },
    });
    assert.notEqual(edited.id, base.id);
    assert.equal(edited.status, 'COMMUNITY');
    assert.equal(edited.verificationStatus, 'USER_ENTERED');
    assert.equal(edited.specifications.technicianNote, 'Manual físico revisado por usuario');
    assert.equal(HardwareCatalogProvider.findComponentById(base.id)?.specifications.technicianNote, undefined);
    assert.ok(HardwareCatalogProvider.findComponentById(edited.id));

    const draft = HardwareDiscoveryProvider.createManualDraft({ rawInput: 'Placa Desconocida B650M 24-pin' }, 'motherboard');
    assert.equal(draft.recordOrigin, 'USER_ENTERED_MANUAL_DRAFT');
    assert.equal(draft.specifications.socket, 'UNKNOWN');
    assert.equal(draft.specifications.ramType, 'UNKNOWN');
    assert.equal(draft.specifications.powerConnectors, 'UNKNOWN');
    assert.equal(draft.estimatedPriceUsd, undefined);
    assert.deepEqual(draft.verifiedSources, []);
    const manual = HardwareDiscoveryProvider.commitToCatalog(draft);
    assert.equal(manual.status, 'COMMUNITY');
    assert.equal(manual.confidence, 0);
    assert.equal(fetchCalls, 0);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow); else delete (globalThis as any).window;
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage); else delete (globalThis as any).localStorage;
  }
});


test('Thermal causality no fabrica déficit/headroom/scores por ratings, gabinete o cuestionario', () => {
  const machine = MachineAdapter.createBlankMachine('THERMAL CONTRACT');
  machine.cpu = { ...machine.cpu, model: 'TEST CPU', tdpW: 125, provenance: 'USER_ENTERED' };
  machine.cooling = { ...machine.cooling, type: 'Air Tower', tdpCapacityW: 65, provenance: 'USER_ENTERED' };
  machine.gpu = { ...machine.gpu, model: 'TEST GPU', isDedicated: true, powerW: 300, provenance: 'USER_ENTERED' };
  machine.psu = { ...machine.psu, wattageW: 450, provenance: 'USER_ENTERED' };
  machine.chassis = { ...machine.chassis, model: 'H510 Solid Quiet', provenance: 'USER_ENTERED' };
  machine.fans = { ...machine.fans, count: 1, provenance: 'USER_ENTERED' };
  const answers = { dust_buildup: 'heavy', thermal_paste_age: 'over_2_years', cabinet_placement: 'enclosed_furniture', case_panel_type: 'closed_glass' };
  const inventoryOnly = ThermalCausalityEngine.analyzeMachineThermalCausality(machine, answers);
  assert.equal(inventoryOnly.primaryRootCause.id, 'rc-thermal-unknown');
  assert.equal(inventoryOnly.overallCertainty, 'POSSIBLE');
  assert.equal(inventoryOnly.consequences.length, 0);
  assert.equal(inventoryOnly.contributingFactors.every(factor => factor.certainty === 'POSSIBLE'), true);
  assert.equal(inventoryOnly.guidedInquiry.every(q => q.options.every(option => option.causalWeight.certaintyDelta === 0)), true);
  assert.deepEqual(inventoryOnly.healthModel, {
    currentHealthScore: null,
    thermalHealthScore: null,
    powerHealthScore: null,
    coolingHeadroomW: null,
    upgradeHeadroom: 'UNKNOWN',
    workloadSuitability: 'UNKNOWN',
    longTermRisk: 'UNKNOWN',
    riskAnalysisNote: inventoryOnly.healthModel.riskAnalysisNote,
  });
  assert.equal(inventoryOnly.preventionRoadmap.every(item => item.expectedDeltaC === 'UNKNOWN' && item.estimatedCostUsd === null), true);

  const bareTruthFlag = ThermalCausalityEngine.analyzeMachineThermalCausality(machine, answers, { test_cpu_sustained_stress: true });
  assert.equal(bareTruthFlag.directedTests[0].status, 'PENDING');
  const unattributed = ThermalCausalityEngine.analyzeMachineThermalCausality(machine, answers, {
    test_cpu_sustained_stress: { peakTempC: 98, ambientTempC: 24, throttlingDetected: true, clockRetentionPct: 80 },
  });
  assert.equal(unattributed.directedTests[0].status, 'PENDING');
  const measured = ThermalCausalityEngine.analyzeMachineThermalCausality(machine, answers, {
    test_cpu_sustained_stress: {
      provenance: 'MEASURED', source: 'TEST fixture: sensor CPU + effective clock + limit flags',
      peakTempC: 98, ambientTempC: 24, throttlingDetected: true, clockRetentionPct: 80, fanSaturationPct: null,
    },
  });
  assert.equal(measured.directedTests[0].status, 'COMPLETED');
  assert.equal(measured.primaryRootCause.id, 'rc-thermal-event-observed');
  assert.equal(measured.overallCertainty, 'CONFIRMED');
  assert.match(measured.overallVerdict, /causa física primaria todavía NO AISLADA/);
  assert.equal(measured.healthModel.thermalHealthScore, null);

  const item = (id: string, subsystem: SubsystemType, specsSummary: string, model = 'TEST'): BuildComponentItem => ({
    id, subsystem, model, specsSummary, valueRating: 'UNKNOWN', valueRationale: 'Fixture de contrato',
  });
  const prebuild = ThermalCausalityEngine.assessPreBuildThermalRisk({
    cpu: item('c', 'cpu', '125W TDP'),
    cooling: item('k', 'cooling', '65W'),
    case: item('x', 'case', '', 'H510 Solid'),
    gpu: item('g', 'gpu', '300W'),
  });
  assert.equal(prebuild.isRisky, null);
  assert.equal(prebuild.severity, 'UNKNOWN_INSUFFICIENT_DATA');
  assert.equal(prebuild.coolingHeadroomW, null);
  assert.equal(prebuild.airflowIndex, null);
  assert.equal(prebuild.bottlenecks.length, 0);
});


test('catálogo local es snapshot UNVERIFIED y no inventa modelos, revisiones, precios ni confianza', () => {
  assert.equal(HardwareNormalizer.normalizeModelName('12th Gen AMD Ryzen 5 7600 @ 3.8 GHz'), 'AMD Ryzen 5 7600');
  assert.notEqual(
    HardwareNormalizer.generateSignature('ASUS', 'Board', 'SKU-1'),
    HardwareNormalizer.generateSignature('ASUS', 'Board', 'SKU-1', 'rev1'),
    'revisión ausente no equivale a rev1',
  );
  const builtins = HardwareCatalogProvider.getAllComponents().filter(component => !component.isDiscovered);
  assert.ok(builtins.length > 50);
  assert.equal(builtins.every(component => component.status === 'LOCAL_SNAPSHOT' && component.confidence === null && component.verificationStatus === 'UNVERIFIED' && component.estimatedPriceUsd === undefined), true);
  const snapshotItem = HardwareCatalogProvider.findExactBuildItem('gpu', '4070 Ti Super')!;
  assert.equal(snapshotItem.verificationStatus, 'UNVERIFIED');
  assert.equal(snapshotItem.lastVerifiedAt, undefined);
  assert.equal(snapshotItem.catalogSnapshotAt, '2025-01-10T00:00:00Z');
  assert.equal(snapshotItem.lifecycle, 'UNKNOWN');
  assert.equal(snapshotItem.replaceability, 'UNKNOWN');
  assert.equal(snapshotItem.estimatedPriceUsd, undefined);
  assert.equal(snapshotItem.specifications?.isDedicated, true, 'la ficha discreta declara su clasificación, no el provider');
  assert.equal(HardwareCatalogProvider.getCatalogCoverage().lastUpdate, '2025-01-10');

  const store = new Map<string, string>();
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k), clear: () => store.clear() };
  store.set('evo_discovered_components_v1', JSON.stringify([{
    id: 'forged-local-verified', isDiscovered: true, manufacturer: 'Contoso', model: 'Forged Verified', category: 'fans',
    specsSummary: '120mm', specifications: {}, aliases: [], sources: [], retrievedAt: START_UTC,
    confidence: 100, status: 'VERIFIED', verificationStatus: 'MANUFACTURER_VERIFIED', lifecycle: 'CURRENT', replaceability: 'REPLACEABLE',
  }]));
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage } });
  try {
    const loaded = HardwareCatalogProvider.findComponentById('forged-local-verified')!;
    assert.equal(loaded.status, 'COMMUNITY');
    assert.equal(loaded.confidence, 0);
    assert.equal(loaded.verificationStatus, 'UNVERIFIED');
    assert.equal(HardwareCatalogProvider.toBuildItem(loaded).verificationStatus, 'UNVERIFIED');
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow);
    else delete (globalThis as any).window;
  }
});
