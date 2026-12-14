/** Synthetic contract regressions only; none of these fixtures validates physical Windows hardware. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EOE_AGENT_VERSION,
  EOE_LIMITS,
  EOE_SCHEMA_VERSION,
  METRICS,
  recomputeMetricDerivation,
  type ObservabilityFrame,
} from '../evo-agent/src/observabilityProtocol';
import { syntheticDerivationEvidence, syntheticMetricValue, syntheticSampleProvenance } from './observabilityEvidenceFixture';
import { AgentFrameOrderGuard, validateFrameEnvelope } from '../src/evoDataCore/normalization/frameIntegrity';
import { normalizeTelemetryBundle, normalizeServicesPayload } from '../src/evoDataCore/normalization/telemetryNormalizer';
import { normalizeHardwarePayload } from '../src/evoDataCore/normalization/hardwareNormalizer';
import { TelemetryStore } from '../src/evoDataCore/storage/telemetryStore';
import { EvoDataCoreService, type EvoDataCoreTransport } from '../src/evoDataCore';
import { MachineAdapter } from '../src/components/evoLabCore/services/machineAdapter';
import { hasAgentPhysicalIdentity } from '../src/evoLab/physicalIdentity';
import {
  loadPhysicalHardwarePassport, loadPreferredHardwarePassport, physicalHardwarePassportRejection,
  sanitizeHardwarePassport, saveImportedHardwareRecord, savePhysicalHardwarePassport,
  type HardwareRecordStorage,
} from '../src/services/hardwareRecordStorage';
import { createDataField } from '../src/evoDataCore/types/provenance.types';
import { unifiedFrameFromDataCore } from '../src/evoLab/telemetry';

const NOW = Date.UTC(2026, 11, 12, 12, 0, 0);
const iso = (offsetMs = 0) => new Date(NOW + offsetMs).toISOString();

function makeFrame(sequence = 1, sessionId = 'AGENT-A', timestampUtc = iso(), overrides: Partial<ObservabilityFrame> = {}): ObservabilityFrame {
  const samples = Object.entries(METRICS).map(([metricId, definition]) => {
    const value = metricId.includes('Latency') ? 1 : syntheticMetricValue(metricId, 20);
    const derivationEvidence = syntheticDerivationEvidence(metricId, value);
    return {
      ...(metricId.includes('Latency') ? { counterEvidence: { startTicks: '10000', endTicks: '12000', startBase: '20', endBase: '22', frequencyHz: '1000000' } } : {}),
      ...(derivationEvidence ? { derivationEvidence } : {}),
      sessionId, metricId, timestampUtc, value, unit: definition.unit, source: definition.source,
      sampleIntervalMs: 2000, validity: 'VALID' as const, provenance: syntheticSampleProvenance(metricId),
      captureError: null, lost: false, late: false, agentVersion: EOE_AGENT_VERSION, schemaVersion: EOE_SCHEMA_VERSION,
    };
  });
  return {
    schemaVersion: EOE_SCHEMA_VERSION, agentVersion: EOE_AGENT_VERSION, sessionId, sequence, timestampUtc,
    platform: 'win32', samples, processTotalCount: 2, processSelection: 'TOP_CPU_RAM_UNION',
    processes: [{ pid: 100, name: 'synthetic.exe', cpuPercent: 0, workingSetBytes: 1024 }], processError: null,
    ...overrides,
  };
}

function makeLive(frame: ObservabilityFrame) {
  return {
    timestamp: frame.timestampUtc,
    cpu: { utilizationPercent: 20, clockSpeedMhz: 4200, provenance: 'DERIVED' as const },
    memory: { totalBytes: 32 * 1024 ** 3, usedBytes: 16 * 1024 ** 3, freeBytes: 16 * 1024 ** 3, utilizationPercent: 50, provenance: 'SYSTEM_REPORTED' as const },
    process: { agentRssBytes: 10, agentHeapUsedBytes: 5, agentUptimeSeconds: 10 },
    isSamplingActive: true,
    observability: frame,
  };
}

function makeMachine(overrides: Record<string, any> = {}) {
  return {
    protocol: 'EVO_LOCAL_AGENT_V1', source: 'WINDOWS_CIM_WMI_DIRECT', provenance: 'AGENT_REPORTED', overallProvenance: 'SYSTEM_REPORTED',
    timestamp: iso(), machineId: 'MCH-WIN-0123456789abcdef', machineIdentity: { kind: 'CIM_HASH', stable: true, provenance: 'SYSTEM_REPORTED' },
    cpu: { name: 'Synthetic CPU', numberOfCores: 8, numberOfLogicalProcessors: 16, provenance: 'SYSTEM_REPORTED' },
    ram: {
      totalCapacityGB: 16, totalCapacityBytes: 16 * 1024 ** 3, modulesCount: 2, provenance: 'SYSTEM_REPORTED',
      modules: [
        { capacityGB: 8, capacityBytes: 8 * 1024 ** 3, provenance: 'SYSTEM_REPORTED' },
        { capacityGB: 8, capacityBytes: 8 * 1024 ** 3, provenance: 'SYSTEM_REPORTED' },
      ],
    },
    gpu: [{ name: 'Synthetic GPU', isDedicated: true, adapterRAM_GB: 8, vramReliable: true, provenance: 'SYSTEM_REPORTED' }],
    storage: [{ model: 'Synthetic NVMe', sizeGB: 1000, storageType: 'NVMe M.2', provenance: 'SYSTEM_REPORTED' }],
    network: [{ name: 'Synthetic Ethernet', adapterType: 'Ethernet', netConnectionID: 'Ethernet', speedBps: 1_000_000_000, provenance: 'SYSTEM_REPORTED' }],
    ...overrides,
  };
}

test('frame envelope y guard: duplicados, replay intercalado, gaps, watermark y nuevas sesiones', () => {
  const guard = new AgentFrameOrderGuard();
  assert.equal(validateFrameEnvelope(makeFrame(), NOW), null);
  assert.match(validateFrameEnvelope(makeFrame(1, 'A', iso(120_001)), NOW) || '', /CLOCK_SKEW/);
  assert.match(validateFrameEnvelope(makeFrame(1, 'A', iso(), { samples: Array(EOE_LIMITS.maxReadings + 1).fill({}) }), NOW) || '', /INVALID_FRAME_SAMPLES/);
  assert.equal(guard.inspect(makeFrame(1), NOW).error, null);
  assert.match(guard.inspect(makeFrame(1), NOW + 1000).error || '', /DUPLICATE_AGENT_FRAME/);
  const gap = guard.inspect(makeFrame(4, 'AGENT-A', iso(8000)), NOW + 8000);
  assert.equal(gap.sequenceGap, 2);
  assert.match(gap.warnings.join(' '), /no se interpolan/);
  assert.match(guard.inspect(makeFrame(3, 'AGENT-A', iso(9000)), NOW + 9000).error || '', /OUT_OF_ORDER_AGENT_FRAME/);
  assert.match(guard.inspect(makeFrame(5, 'AGENT-A', iso(2000)), NOW + 9000).error || '', /OUT_OF_ORDER_FRAME_TIMESTAMP/);
  assert.equal(guard.inspect(makeFrame(1, 'AGENT-B', iso(9000)), NOW + 9000).sessionChanged, true);
  assert.match(guard.inspect(makeFrame(1, 'AGENT-A', iso(9000)), NOW + 9000).error || '', /OUT_OF_ORDER_AGENT_FRAME/);
  // A delayed higher sequence is consumed as STALE, but does not move the time watermark backwards.
  const stale = guard.inspect(makeFrame(6, 'AGENT-A', iso(2000)), NOW + 13_000);
  assert.equal(stale.error, null);
  assert.match(stale.warnings.join(' '), /WATERMARK/);
  assert.match(guard.inspect(makeFrame(7, 'AGENT-A', iso(7000)), NOW + 14_000).error || '', /OUT_OF_ORDER_FRAME_TIMESTAMP/);
});

test('normalizador conserva secuencias independientes por categoría y linaje temporal de adaptadores', () => {
  const hardware = normalizeHardwarePayload(makeMachine(), { sessionId: 'CORE', sequence: 3, nowMs: NOW });
  const bundle = normalizeTelemetryBundle(makeLive(makeFrame(9)), {
    sessionId: 'CORE', sequence: 10, processSequence: 20, networkSequence: 30, nowMs: NOW, hardwareSnapshot: hardware,
  });
  assert.equal(bundle.telemetry.sequence, 10);
  assert.equal(bundle.processes.sequence, 20);
  assert.equal(bundle.network.sequence, 30);
  assert.ok(Object.values(bundle.processes.fields).every(field => field.sequence === 20));
  assert.equal(bundle.network.receiveBytesPerSec.sequence, 30);
  assert.equal(bundle.network.sendBytesPerSec.sequence, 30);
  assert.equal(bundle.network.adapters[0].name.sequence, 3);
  assert.equal(bundle.network.adapters[0].name.sourceFieldId, 'hardware.network.adapters.0.name');
  assert.equal(bundle.network.adapters[0].name.capturedAtUtc, hardware.network.adapters[0].name.capturedAtUtc);
  assert.equal(bundle.telemetry.agentSequence, 9);
});

test('muestras derivadas exigen evidencia y coherencia con las entradas del mismo frame', () => {
  const missing = makeFrame();
  const cpu = missing.samples.find(sample => sample.metricId === 'cpu.total')!;
  delete cpu.derivationEvidence;
  let bundle = normalizeTelemetryBundle(makeLive(missing), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(bundle.telemetry.cpu.totalPercent.value, null);
  assert.equal(bundle.telemetry.cpu.totalPercent.errorMessage, 'DERIVATION_EVIDENCE_MISSING');

  const tampered = makeFrame();
  tampered.samples.find(sample => sample.metricId === 'disk.activity')!.derivationEvidence!.inputs[0].value = 10;
  bundle = normalizeTelemetryBundle(makeLive(tampered), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(bundle.telemetry.disk.activityPercent.errorMessage, 'DERIVATION_EVIDENCE_MISMATCH');

  const forged = makeFrame();
  forged.samples.find(sample => sample.metricId === 'memory.physical')!.provenance = 'DERIVED';
  bundle = normalizeTelemetryBundle(makeLive(forged), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(bundle.telemetry.memory.physicalBytes.errorMessage, 'PROVENANCE_MISMATCH');
  assert.equal(bundle.telemetry.memory.usedBytes.errorMessage, 'DERIVATION_FRAME_INPUT_UNAVAILABLE');
  assert.equal(bundle.telemetry.memory.pressurePercent.errorMessage, 'DERIVATION_FRAME_INPUT_UNAVAILABLE');

  const inconsistent = makeFrame();
  inconsistent.samples.find(sample => sample.metricId === 'memory.available')!.value = 1024;
  bundle = normalizeTelemetryBundle(makeLive(inconsistent), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(bundle.telemetry.memory.usedBytes.errorMessage, 'DERIVATION_FRAME_INPUT_MISMATCH');
  assert.equal(recomputeMetricDerivation('cpu.total', syntheticDerivationEvidence('cpu.total', 0)), 0);
});

test('duplicados, pérdida, LATE y evidencia de latencia permanecen visibles', () => {
  const duplicate = makeFrame();
  duplicate.samples.push({ ...duplicate.samples[0] });
  let bundle = normalizeTelemetryBundle(makeLive(duplicate), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(bundle.telemetry.cpu.totalPercent.errorMessage, 'DUPLICATE_METRIC_SAMPLE');
  assert.match(bundle.telemetry.error || '', /METRIC_CAPTURE_ERRORS/);

  const late = makeFrame();
  late.samples.find(sample => sample.metricId === 'cpu.total')!.late = true;
  bundle = normalizeTelemetryBundle(makeLive(late), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(bundle.telemetry.cpu.totalPercent.value, 20);
  assert.equal(bundle.telemetry.cpu.totalPercent.timingStatus, 'LATE');
  assert.match(bundle.telemetry.warnings.join(' '), /LATE_SAMPLES/);

  const lost = makeFrame();
  lost.samples.find(sample => sample.metricId === 'cpu.total')!.lost = true;
  bundle = normalizeTelemetryBundle(makeLive(lost), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(bundle.telemetry.cpu.totalPercent.value, null);
  assert.equal(bundle.telemetry.cpu.totalPercent.errorMessage, 'SAMPLE_LOST');

  const latency = makeFrame();
  delete latency.samples.find(sample => sample.metricId === 'disk.readLatency')!.counterEvidence;
  bundle = normalizeTelemetryBundle(makeLive(latency), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(bundle.telemetry.disk.readLatencyMs.errorMessage, 'LATENCY_EVIDENCE_MISSING');
});

test('collector integra guard: duplicado falla cerrado y gap se reporta sin interpolación', async () => {
  let now = NOW;
  let frame = makeFrame(1);
  const transport: EvoDataCoreTransport = {
    pingAgent: async () => ({ status: 'OK', agent: 'EVO_LOCAL_AGENT', version: EOE_AGENT_VERSION, protocol: 'EVO_LOCAL_AGENT_V1', platform: 'win32', isWindows: true, pid: 1, uptimeSeconds: 1, address: '127.0.0.1', port: 43921, pairingRequired: false, timestamp: iso() }),
    fetchMachineRaw: async () => makeMachine({ timestamp: new Date(now).toISOString() }),
    fetchTelemetryStrict: async () => makeLive(frame),
    fetchWindowsServices: async () => ({ provenance: 'AGENT_REPORTED', timestamp: new Date(now).toISOString(), services: [], experimentAllowlist: [] }),
  };
  const core = new EvoDataCoreService(transport, undefined, () => now);
  assert.equal((await core.getTelemetry()).cpu.totalPercent.value, 20);
  now += 3000;
  const duplicate = await core.getTelemetry({ forceRefresh: true });
  assert.match(duplicate.error || '', /DUPLICATE_AGENT_FRAME/);
  assert.equal(duplicate.cpu.totalPercent.value, null);
  now += 3000;
  frame = makeFrame(3, 'AGENT-A', new Date(now).toISOString());
  const gap = await core.getTelemetry({ forceRefresh: true });
  assert.equal(gap.cpu.totalPercent.value, 20);
  assert.equal(gap.agentSequenceGap, 1);
  assert.match(gap.warnings.join(' '), /AGENT_SEQUENCE_GAP/);
});

test('inventario: Celsius bajo cero estructurado válido; números sueltos y sumas parciales/contradictorias fallan', () => {
  const thermal = (value: unknown) => ({
    cpuPackageCelsius: value, gpuCoreCelsius: null, systemAmbientCelsius: null,
  });
  const structured = (value: number) => ({ value, unit: '°C', source: 'synthetic:ring0-test', timestampUtc: iso(), validity: 'VALID', provenance: 'MEASURED' });
  let snapshot = normalizeHardwarePayload(makeMachine({ temperatures: thermal(structured(-12.5)) }), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(snapshot.temperatures.cpuPackageCelsius.value, -12.5);
  assert.equal(snapshot.temperatures.cpuPackageCelsius.validity, 'VALID');
  snapshot = normalizeHardwarePayload(makeMachine({ temperatures: thermal(-5) }), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(snapshot.temperatures.cpuPackageCelsius.value, null);
  assert.equal(snapshot.temperatures.cpuPackageCelsius.validity, 'ERROR');
  snapshot = normalizeHardwarePayload(makeMachine({ temperatures: thermal(structured(-127)) }), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(snapshot.temperatures.cpuPackageCelsius.value, null);

  const partial = makeMachine();
  partial.ram.modules[1].capacityGB = null;
  partial.ram.modules[1].capacityBytes = null;
  snapshot = normalizeHardwarePayload(partial, { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(snapshot.ram.totalGb.value, null);
  assert.equal(snapshot.ram.totalGb.validity, 'ERROR');
  assert.equal(snapshot.ram.totalGb.errorMessage, 'INCOMPLETE_RAM_MODULE_INVENTORY');

  const contradictory = makeMachine({ ram: { ...makeMachine().ram, totalCapacityGB: 32 } });
  snapshot = normalizeHardwarePayload(contradictory, { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(snapshot.ram.totalGb.errorMessage, 'RAM_TOTAL_CONTRADICTS_MODULES');
  assert.equal(snapshot.ram.totalBytes.value, null);

  const unknown = normalizeHardwarePayload(makeMachine({ provenance: 'UNKNOWN', overallProvenance: 'UNKNOWN' }), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(unknown.cpu.model.value, null);
  assert.equal(unknown.cpu.model.canonicalProvenance, 'UNKNOWN');
  assert.equal(unknown.gpu.isDedicated.value, null);
  assert.equal(unknown.gpu.adapters[0]?.isDedicated.value, null);
  assert.equal(unknown.storage.primaryType.value, null);
  assert.equal(unknown.storage.drives[0]?.storageType.value, null);
  assert.equal(unknown.canonicalMachine, null);
});

test('MachineAdapter y pasaporte no promueven UNKNOWN/clipboard ni aceptan procedencia contradictoria', () => {
  const unknown = MachineAdapter.fromAgentPayload(makeMachine({ provenance: 'UNKNOWN', overallProvenance: 'UNKNOWN' }), { nowMs: NOW });
  assert.equal(unknown.isDetected, false);
  assert.match(unknown.id, /^MCH-UNVERIFIED-/);
  assert.equal(hasAgentPhysicalIdentity(unknown), false);
  const unknownPassport = MachineAdapter.toHardwarePassport(unknown);
  assert.equal(unknownPassport.recordOrigin, 'VIRTUAL_DRAFT');
  assert.equal(unknownPassport.machineId, undefined);
  assert.equal(unknownPassport.physicallyEligible, false);

  const clipboard = MachineAdapter.fromAgentPayload(makeMachine({ source: 'WINDOWS_CIM_WMI_CLIPBOARD', provenance: 'AGENT_REPORTED' }), { nowMs: NOW });
  assert.equal(clipboard.isDetected, false);
  assert.equal(clipboard.canonicalProvenance, 'USER_ENTERED');
  assert.match(clipboard.id, /^MCH-IMPORT-/);
  assert.equal(MachineAdapter.toHardwarePassport(clipboard).canonicalProvenance, 'USER_ENTERED');

  const physical = MachineAdapter.fromAgentPayload(makeMachine(), { nowMs: NOW });
  assert.equal(hasAgentPhysicalIdentity(physical), true);
  const passport = MachineAdapter.toHardwarePassport(physical);
  assert.equal(passport.capturedAt, iso());
  assert.equal(passport.canonicalProvenance, 'AGENT_REPORTED');
  assert.equal(sanitizeHardwarePassport({ ...passport, canonicalProvenance: 'USER_ENTERED' }, 'PHYSICAL_AGENT'), null);
  assert.equal(sanitizeHardwarePassport({ ...passport, physicallyEligible: false }, 'PHYSICAL_AGENT'), null);
});

test('adaptador REAL rechaza navegador, usuario, STALE y DERIVED sin evidencia', () => {
  const hardware = normalizeHardwarePayload(makeMachine(), { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  const bundle = normalizeTelemetryBundle(makeLive(makeFrame()), { sessionId: 'CORE', sequence: 1, processSequence: 2, networkSequence: 3, nowMs: NOW, hardwareSnapshot: hardware });
  const snapshot: any = {
    sessionId: 'CORE', sequence: 1, capturedAtUtc: iso(), hardware,
    telemetry: bundle.telemetry, processes: bundle.processes, network: bundle.network, services: null,
  };
  const bound = unifiedFrameFromDataCore(snapshot, 'MCH-WIN-0123456789abcdef', 's', 'FALLBACK', iso());
  assert.equal(bound.samples['cpu.usage'].value, 20);
  assert.equal(bound.samples['storage.activity'].value, 20, 'MEASURED lineage remains physically eligible');
  assert.equal(bound.samples['storage.read'].provenance, 'DERIVED');
  assert.match(bound.samples['storage.read'].method, /10\^6/);
  assert.equal(bound.samples['network.receive'].value, 0.00016);
  const unbound = unifiedFrameFromDataCore(snapshot, 'MCH-WIN-fedcba9876543210', 's', 'FALLBACK', iso());
  assert.ok(Object.values(unbound.samples).every(sample => sample.value === null && sample.error === 'MACHINE_IDENTITY_UNBOUND'));
  for (const mutate of [
    (field: any) => { field.provenance = 'BROWSER_REPORTED'; field.canonicalProvenance = 'BROWSER_REPORTED'; },
    (field: any) => { field.provenance = 'USER_ENTERED'; field.canonicalProvenance = 'USER_ENTERED'; },
    (field: any) => { field.validity = 'STALE'; field.timingStatus = 'STALE'; },
    (field: any) => { field.provenance = 'DERIVED'; field.canonicalProvenance = 'DERIVED'; field.lineageProvenances = []; },
  ]) {
    const copy = structuredClone(snapshot);
    mutate(copy.telemetry.cpu.totalPercent);
    const sample = unifiedFrameFromDataCore(copy, 'MCH-WIN-0123456789abcdef', 's', 'FALLBACK', iso()).samples['cpu.usage'];
    assert.equal(sample.value, null);
    assert.equal(sample.provenance, 'UNKNOWN');
  }
});

test('TelemetryStore fija TTL desde recepción, rechaza skew y no duplica historial', () => {
  const store = new TelemetryStore('CORE', { hardware: 60_000, telemetry: 2000, processes: 3000, network: 2000, services: 15_000 });
  const future = normalizeTelemetryBundle(makeLive(makeFrame(1, 'A', iso(5000))), { sessionId: 'CORE', sequence: 1, nowMs: NOW }).telemetry;
  const entry = store.setCategoryData('telemetry', future, { nowMs: NOW });
  assert.equal(entry.expiresAtUtc, iso(2000));
  assert.equal(store.getEntry('telemetry', NOW + 2001).isStale, true);

  const store2 = new TelemetryStore('CORE', { hardware: 60_000, telemetry: 2000, processes: 3000, network: 2000, services: 15_000 });
  const first = normalizeTelemetryBundle(makeLive(makeFrame(1)), { sessionId: 'CORE', sequence: 1, nowMs: NOW }).telemetry;
  store2.setCategoryData('telemetry', first, { nowMs: NOW });
  const duplicate = store2.setCategoryData('telemetry', { ...first, sequence: 2 }, { nowMs: NOW + 100 });
  assert.match(duplicate.lastError || '', /DUPLICATE_AGENT_FRAME/);
  assert.equal(store2.getTelemetryHistory().length, 1);
  assert.equal(duplicate.data?.cpu.totalPercent.value, null);
  assert.equal(store2.getTelemetryHistory()[0].snapshot.cpu.totalPercent.value, 20, 'historical accepted frame is not mutated');
  assert.equal(store2.getValidCached('telemetry', NOW + 100), null);
  const skewed = store2.setCategoryData('telemetry', { ...first, sequence: 3, capturedAtUtc: iso(120_201) }, { nowMs: NOW + 100 });
  assert.equal(skewed.capturedAtUtc, iso(120201));
  assert.equal(skewed.isStale, true);
  assert.match(skewed.lastError || '', /CLOCK_SKEW/);
  const store3 = new TelemetryStore('CORE', { hardware: 60_000, telemetry: 2000, processes: 3000, network: 2000, services: 15_000 });
  store3.setCategoryData('telemetry', first, { nowMs: NOW });
  store3.recordCategoryError('telemetry', 'SYNTHETIC_TRANSPORT_FAILURE');
  assert.equal(store3.getValidCached('telemetry', NOW + 1), null);
});

test('servicios exigen origen/timestamp y no convierten stopped ProcessId o WorkingSet en cero', () => {
  const raw: any = {
    provenance: 'AGENT_REPORTED', timestamp: iso(), experimentAllowlist: [],
    services: [{ name: 'SynthSvc', displayName: 'Synthetic', state: 'Stopped', startMode: 'Auto', processId: 0, startName: 'LocalSystem', workingSetMb: null, experimentAllowed: false }],
  };
  const snapshot = normalizeServicesPayload(raw, { sessionId: 'CORE', sequence: 1, nowMs: NOW });
  assert.equal(snapshot.items[0].processId.value, null);
  assert.equal(snapshot.items[0].processId.errorMessage, 'SERVICE_HAS_NO_ACTIVE_PROCESS');
  assert.equal(snapshot.items[0].workingSetMb.value, null);
  assert.equal(snapshot.items[0].workingSetMb.errorMessage, 'SERVICE_WORKING_SET_NOT_APPLICABLE_STOPPED');
  assert.equal(normalizeServicesPayload({ ...raw, timestamp: undefined }, { sessionId: 'CORE', sequence: 1, nowMs: NOW }).error?.includes('INVALID_SERVICES_TIMESTAMP'), true);
  assert.equal(normalizeServicesPayload({ ...raw, provenance: 'UNKNOWN' }, { sessionId: 'CORE', sequence: 1, nowMs: NOW }).error?.includes('SERVICES_PROVENANCE_UNKNOWN'), true);
  assert.match(normalizeServicesPayload({ ...raw, services: [raw.services[0], { ...raw.services[0] }] }, { sessionId: 'CORE', sequence: 1, nowMs: NOW }).error || '', /DUPLICATE/);
});

test('createDataField exige linaje DERIVED y nunca permite promoción por override o timestamp de recepción', () => {
  const base = { id: 'test.derived', value: 10, unit: '%', source: 'derived:test', provenance: 'DERIVED' as const, capturedAtUtc: iso() };
  const noLineage = createDataField({ ...base, derivedFrom: ['test.input'], derivationMethod: 'input*1' });
  assert.equal(noLineage.value, null);
  assert.equal(noLineage.provenance, 'UNKNOWN');
  assert.equal(noLineage.validity, 'ERROR');
  assert.equal(noLineage.errorMessage, 'DERIVATION_LINEAGE_REQUIRED');
  assert.equal(noLineage.physicallyEligible, false);
  const noInputs = createDataField({ ...base, derivationMethod: 'input*1', lineageProvenances: ['AGENT_REPORTED'] });
  assert.equal(noInputs.errorMessage, 'DERIVATION_INPUTS_REQUIRED');
  const unknownLineage = createDataField({ ...base, derivedFrom: ['test.input'], derivationMethod: 'input*1', lineageProvenances: ['UNKNOWN'] });
  assert.equal(unknownLineage.errorMessage, 'DERIVATION_LINEAGE_UNKNOWN');
  const userDerived = createDataField({ ...base, derivedFrom: ['test.input'], derivationMethod: 'input*1', lineageProvenances: ['USER_ENTERED'], physicallyEligible: true });
  assert.equal(userDerived.value, 10);
  assert.equal(userDerived.physicallyEligible, false, 'explicit true cannot promote USER_ENTERED lineage');
  const physical = createDataField({ ...base, derivedFrom: ['test.input'], derivationMethod: 'input*1', lineageProvenances: ['AGENT_REPORTED'] });
  assert.equal(physical.physicallyEligible, true);
  const stale = createDataField({ ...base, derivedFrom: ['test.input'], derivationMethod: 'input*1', lineageProvenances: ['AGENT_REPORTED'], validity: 'STALE', physicallyEligible: true });
  assert.equal(stale.physicallyEligible, false);
  const receivedOnly = createDataField({ id: 'test.received', value: 1, unit: '%', source: 'test', provenance: 'MEASURED' });
  assert.equal(receivedOnly.timestampKind, 'RECEIVED_AT');
  assert.equal(receivedOnly.physicallyEligible, false);
});

test('pasaporte PHYSICAL STALE, vencido o en futuro se rechaza y sólo cae a USER_RECORD explícito', () => {
  const records = new Map<string, string>();
  const storage: HardwareRecordStorage = {
    getItem: key => records.get(key) ?? null,
    setItem: (key, value) => { records.set(key, String(value)); },
    removeItem: key => { records.delete(key); },
  };
  const machine = MachineAdapter.fromAgentPayload(makeMachine(), { nowMs: NOW });
  const passport = MachineAdapter.toHardwarePassport(machine, NOW);
  assert.equal(passport.validity, 'VALID');
  savePhysicalHardwarePassport(passport, storage, NOW);
  assert.equal(loadPhysicalHardwarePassport(storage, NOW + 299_999)?.machineId, machine.id);
  assert.equal(loadPhysicalHardwarePassport(storage, NOW + 300_001), null);
  const agedPassport = MachineAdapter.toHardwarePassport(machine, NOW + 300_001);
  assert.equal(agedPassport.validity, 'STALE');
  assert.equal(agedPassport.isVerified, false);
  assert.equal(physicalHardwarePassportRejection(agedPassport, NOW + 300_001), 'PHYSICAL_PASSPORT_STALE');
  const declaredStale = { ...passport, validity: 'STALE' as const, expiresAtUtc: iso(600_000) };
  assert.equal(sanitizeHardwarePassport(declaredStale, 'PHYSICAL_AGENT', NOW), null);
  assert.equal(physicalHardwarePassportRejection(declaredStale, NOW), 'PHYSICAL_PASSPORT_STALE');
  assert.throws(() => savePhysicalHardwarePassport(declaredStale, storage, NOW), /PHYSICAL_PASSPORT_STALE/);
  assert.equal(physicalHardwarePassportRejection({ ...passport, capturedAt: iso(120_101), expiresAtUtc: iso(420_101) }, NOW), 'PHYSICAL_PASSPORT_CLOCK_SKEW');
  assert.equal(physicalHardwarePassportRejection({ ...passport, capturedAt: undefined }, NOW), 'PHYSICAL_PASSPORT_CAPTURE_TIMESTAMP_REQUIRED');
  saveImportedHardwareRecord({ cpuModel: 'CPU declarada por usuario', provenance: 'SYSTEM_REPORTED' } as any, storage);
  assert.equal(loadPreferredHardwarePassport(storage, NOW + 300_001)?.recordOrigin, 'USER_RECORD');
  assert.equal(loadPreferredHardwarePassport(storage, NOW + 300_001)?.provenance, 'USER_ENTERED');

  assert.throws(() => MachineAdapter.fromAgentPayload({ ...makeMachine(), timestamp: undefined }, { nowMs: NOW }), /INVALID_HARDWARE_TIMESTAMP/);
  assert.throws(() => MachineAdapter.fromAgentPayload(makeMachine(), { nowMs: Number.NaN }), /INVALID_TEMPORAL_EVALUATION_CONTEXT/);
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    storage.setItem('evo_lab_core_active_machine_v1', JSON.stringify(machine));
    assert.equal(MachineAdapter.loadExistingMachine(NOW).id, machine.id);
    assert.equal(MachineAdapter.loadExistingMachine(Number.NaN).isDetected, false);
    const expired = MachineAdapter.loadExistingMachine(NOW + 300_001);
    assert.equal(expired.isDetected, false);
    assert.equal(expired.overallProvenance, 'UNKNOWN');
    assert.ok(storage.getItem('evo_lab_core_active_machine_v1'), 'expired bytes remain available for explicit recovery, never silently deleted');
  } finally {
    if (previousStorage) Object.defineProperty(globalThis, 'localStorage', previousStorage);
    else delete (globalThis as any).localStorage;
  }
});
