import { syntheticDerivationEvidence, syntheticSampleProvenance } from './observabilityEvidenceFixture';
/**
 * Synthetic TEST fixtures below are used solely to verify EVO DATA CORE V1 contracts,
 * normalization, caching, concurrency, Event Bus, and engine bridges — never real captures.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { EOE_SCHEMA_VERSION, EOE_AGENT_VERSION, METRICS, type ObservabilityFrame } from '../evo-agent/src/observabilityProtocol';
import type { AgentHealth, AgentLiveTelemetry, AgentServicesResponse } from '../src/components/evoLabCore/services/evoAgentClient';
import {
  EvoDataCoreService,
  type EvoDataCoreTransport,
  type EvoCoreEventName,
  analyzeBottlenecksFromDataCore,
  analyzeThermalCausalityFromDataCore,
  captureBaselineFromDataCore,
  evaluateCompatibilityFromDataCore,
  evaluateIntegrityFromDataCore,
  evaluateWorkloadsFromDataCore,
  getOptimizationExperimentsFromDataCore,
} from '../src/evoDataCore';

function makeHealth(overrides: Partial<AgentHealth> = {}): AgentHealth {
  return {
    status: 'OK',
    agent: 'EVO_LOCAL_AGENT',
    version: '1.1.0',
    protocol: 'EVO_LOCAL_AGENT_V1',
    platform: 'win32',
    isWindows: true,
    pid: 4242,
    uptimeSeconds: 120,
    address: '127.0.0.1',
    port: 43921,
    pairingRequired: false,
    timestamp: new Date().toISOString(),
    ...overrides,
  };
}

function makeRawMachine(nowMs: number, overrides: Record<string, any> = {}): Record<string, any> {
  return {
    agent: 'EVO_LOCAL_AGENT',
    overallProvenance: 'SYSTEM_REPORTED',
    platform: 'win32',
    timestamp: new Date(nowMs).toISOString(),
    cpu: {
      name: 'AMD Ryzen 7 7800X3D 8-Core Processor',
      numberOfCores: 8,
      numberOfLogicalProcessors: 16,
      maxClockSpeedMhz: 4200,
      currentClockSpeedMhz: 4150,
      socketDesignation: 'AM5',
      architecture: 'x64',
      provenance: 'SYSTEM_REPORTED',
    },
    gpu: [
      {
        name: 'NVIDIA GeForce RTX 4070',
        driverVersion: '32.0.15.6094',
        adapterRAM_GB: 12,
        vramReliable: true,
        isDedicated: true,
        currentHorizontalResolution: 2560,
        currentVerticalResolution: 1440,
        currentRefreshRate: 144,
        provenance: 'SYSTEM_REPORTED',
      },
    ],
    primaryGpu: {
      name: 'NVIDIA GeForce RTX 4070',
      driverVersion: '32.0.15.6094',
      adapterRAM_GB: 12,
      vramReliable: true,
      isDedicated: true,
    },
    ram: {
      totalCapacityGB: 32,
      totalCapacityBytes: 32 * 1024 ** 3,
      modulesCount: 2,
      configuredSpeedMhz: 6000,
      spdSpeedMhz: 4800,
      type: 'DDR5',
      channels: 0, // WMI does not guarantee channels -> must become UNKNOWN
      modules: [
        {
          capacityGB: 16,
          manufacturer: 'Corsair',
          partNumber: 'CMK32GX5M2B6000',
          configuredClockSpeedMhz: 6000,
          speedMhz: 4800,
          deviceLocator: 'DIMM_A2',
          bankLabel: 'BANK 0',
          memoryTypeStr: 'DDR5',
        },
        {
          capacityGB: 16,
          manufacturer: 'Corsair',
          partNumber: 'CMK32GX5M2B6000',
          configuredClockSpeedMhz: 6000,
          speedMhz: 4800,
          deviceLocator: 'DIMM_B2',
          bankLabel: 'BANK 1',
          memoryTypeStr: 'DDR5',
        },
      ],
    },
    storage: [
      {
        model: 'WD_BLACK SN850X 1000GB',
        interfaceType: 'SCSI',
        mediaType: 'Fixed hard disk media',
        storageType: 'NVMe M.2',
        sizeGB: 1000,
      },
    ],
    primaryDisk: {
      model: 'WD_BLACK SN850X 1000GB',
      storageType: 'NVMe M.2',
      sizeGB: 1000,
    },
    motherboard: {
      manufacturer: 'MSI',
      product: 'MAG B650 TOMAHAWK WIFI',
      version: '1.0',
    },
    bios: {
      vendor: 'American Megatrends International, LLC.',
      version: '1.A0',
      releaseDate: '2024-05-01',
    },
    os: {
      caption: 'Microsoft Windows 11 Pro',
      version: '10.0.22631',
      buildNumber: '22631',
      osArchitecture: '64-bit',
      lastBootUpTime: '2026-12-12T08:00:00Z',
    },
    network: {
      ethernet: ['Realtek Gaming 2.5GbE Family Controller'],
      wifi: 'AMD Wi-Fi 6E RZ616',
    },
    ...overrides,
  };
}

function makeTelemetry(nowMs: number, sequence = 1, overrides: Partial<ObservabilityFrame> = {}): AgentLiveTelemetry {
  const timestampUtc = new Date(nowMs).toISOString();
  const samples = Object.entries(METRICS).map(([metricId, def]) => {
    let value: number | null = 20;
    if (metricId === 'cpu.total') value = 0; // genuine valid zero test
    if (metricId === 'memory.physical') value = 34359738368;
    if (metricId === 'memory.used') value = 17179869184;
    if (metricId === 'memory.available') value = 17179869184;
    if (metricId === 'memory.pressure') value = 50;
    if (metricId === 'disk.readLatency' || metricId === 'disk.writeLatency') value = 1;

    return {
      ...(metricId.includes('Latency')
        ? {
            counterEvidence: {
              startTicks: '10000',
              endTicks: '12000',
              startBase: '20',
              endBase: '22',
              frequencyHz: '1000000',
            },
          }
        : {}),
      ...(() => { const derivationEvidence = syntheticDerivationEvidence(metricId, value!); return derivationEvidence ? { derivationEvidence } : {}; })(),
      provenance: syntheticSampleProvenance(metricId),
      sessionId: 'AGENT-SESS-1',
      metricId,
      timestampUtc,
      value,
      unit: def.unit,
      source: def.source,
      sampleIntervalMs: 2000,
      validity: 'VALID' as const,
      captureError: null,
      lost: false,
      late: false,
      agentVersion: EOE_AGENT_VERSION,
      schemaVersion: EOE_SCHEMA_VERSION,
    };
  });

  const frame: ObservabilityFrame = {
    sessionId: 'AGENT-SESS-1',
    schemaVersion: EOE_SCHEMA_VERSION,
    agentVersion: EOE_AGENT_VERSION,
    sequence,
    timestampUtc,
    platform: 'win32',
    samples,
    processes: [
      { pid: 101, name: 'dwm.exe', cpuPercent: 1.5, workingSetBytes: 120 * 1024 * 1024 },
      { pid: 202, name: 'svchost.exe', cpuPercent: 0.4, workingSetBytes: 45 * 1024 * 1024 },
    ],
    processError: null,
    ...overrides,
  };

  return {
    timestamp: timestampUtc,
    cpu: { utilizationPercent: 0, clockSpeedMhz: 4150, provenance: 'MEASURED' },
    memory: {
      totalBytes: 34359738368,
      usedBytes: 17179869184,
      freeBytes: 17179869184,
      utilizationPercent: 50,
      provenance: 'SYSTEM_REPORTED',
    },
    process: {
      agentRssBytes: 42000000,
      agentHeapUsedBytes: 18000000,
      agentUptimeSeconds: 120,
    },
    isSamplingActive: true,
    observability: frame,
  };
}

function makeServices(nowMs: number): AgentServicesResponse {
  return {
    provenance: 'SYSTEM_REPORTED',
    timestamp: new Date(nowMs).toISOString(),
    experimentAllowlist: ['SysMain', 'Spooler'],
    services: [
      {
        name: 'SysMain',
        displayName: 'SysMain',
        state: 'Running',
        startMode: 'Auto',
        processId: 1120,
        startName: 'LocalSystem',
        workingSetMb: 48.2,
        experimentAllowed: true,
      },
      {
        name: 'RpcSs',
        displayName: 'Remote Procedure Call (RPC)',
        state: 'Running',
        startMode: 'Auto',
        processId: 880,
        startName: 'NT AUTHORITY\\NetworkService',
        workingSetMb: 18.4,
        experimentAllowed: false,
      },
    ],
  };
}

test('normalization, universal data contract, genuine zero, and strict UNKNOWN without zero-coercion', async () => {
  let now = 1_770_000_000_000;
  const transport: EvoDataCoreTransport = {
    pingAgent: async () => makeHealth({ timestamp: new Date(now).toISOString() }),
    fetchMachineRaw: async () => makeRawMachine(now),
    fetchTelemetryStrict: async () => makeTelemetry(now, 1),
    fetchWindowsServices: async () => makeServices(now),
  };

  const core = new EvoDataCoreService(transport, undefined, () => now);
  const snapshot = await core.getSnapshot();

  assert.ok(snapshot.hardware);
  assert.ok(snapshot.telemetry);
  assert.ok(snapshot.processes);
  assert.ok(snapshot.network);
  assert.ok(snapshot.services);

  // Universal contract fields check
  const cpuModel = snapshot.hardware.cpu.model;
  assert.equal(cpuModel.id, 'hardware.cpu.model');
  assert.equal(cpuModel.value, 'AMD Ryzen 7 7800X3D 8-Core Processor');
  assert.equal(cpuModel.provenance, 'SYSTEM_REPORTED');
  assert.equal(cpuModel.validity, 'VALID');
  assert.ok(cpuModel.capturedAtUtc.endsWith('Z'));
  assert.equal(cpuModel.errorMessage, null);

  // Missing WMI fields stay strictly UNKNOWN (value === null, never 0)
  assert.equal(snapshot.hardware.ram.channels.value, null);
  assert.equal(snapshot.hardware.ram.channels.provenance, 'UNKNOWN');
  assert.equal(snapshot.hardware.temperatures.cpuPackageCelsius.value, null);
  assert.equal(snapshot.hardware.temperatures.cpuPackageCelsius.provenance, 'UNKNOWN');
  assert.equal(snapshot.telemetry.temperatures.cpuPackageCelsius.value, null);
  assert.equal(snapshot.telemetry.temperatures.cpuPackageCelsius.provenance, 'UNKNOWN');

  // Genuine valid zero is preserved as 0 (not coerced to UNKNOWN)
  assert.equal(snapshot.telemetry.cpu.totalPercent.value, 0);
  assert.equal(snapshot.telemetry.cpu.totalPercent.provenance, 'CALCULATED');
  assert.equal(snapshot.telemetry.cpu.totalPercent.canonicalProvenance, 'DERIVED');
  assert.equal(snapshot.telemetry.cpu.totalPercent.validity, 'VALID');

  // No simulated data allowed in real captures
  assert.equal(snapshot.stats.provenanceBreakdown.SIMULATED, 0);
  const monitor = core.getMonitorState();
  assert.equal(monitor.provenanceBreakdown.SIMULATED, 0);
  assert.ok(monitor.unknownFields.length > 0);
  assert.ok(monitor.availableCategories.includes('hardware'));
  assert.ok(monitor.availableCategories.includes('telemetry'));
  assert.ok(monitor.availableCategories.includes('processes'));
  assert.ok(monitor.availableCategories.includes('network'));
  assert.ok(monitor.availableCategories.includes('services'));
});

test('per-category cache reuse, TTL expiration, forceRefresh, and stale telemetry detection', async () => {
  let now = 1_770_000_000_000;
  let hwCalls = 0;
  let telCalls = 0;
  let svcCalls = 0;
  let telPayload = makeTelemetry(now, 1);

  const transport: EvoDataCoreTransport = {
    pingAgent: async () => makeHealth({ timestamp: new Date(now).toISOString() }),
    fetchMachineRaw: async () => {
      hwCalls++;
      return makeRawMachine(now);
    },
    fetchTelemetryStrict: async () => {
      telCalls++;
      return telPayload;
    },
    fetchWindowsServices: async () => {
      svcCalls++;
      return makeServices(now);
    },
  };

  const core = new EvoDataCoreService(
    transport,
    { ttlMs: { hardware: 60_000, telemetry: 2_000, processes: 3_000, network: 2_000, services: 15_000 } },
    () => now
  );

  // First read hits transport once
  await core.getHardware();
  await core.getTelemetry();
  await core.getServices();
  assert.equal(hwCalls, 1);
  assert.equal(telCalls, 1);
  assert.equal(svcCalls, 1);

  // Advance 1s: within all TTLs -> reused from cache
  now += 1_000;
  await core.getHardware();
  await core.getTelemetry();
  await core.getServices();
  assert.equal(hwCalls, 1);
  assert.equal(telCalls, 1);
  assert.equal(svcCalls, 1);

  // Advance 2s more (total 3s): telemetry expired (TTL 2s), hardware & services still cached!
  now += 2_000;
  telPayload = makeTelemetry(now, 2);
  await core.getHardware();
  await core.getTelemetry();
  await core.getServices();
  assert.equal(hwCalls, 1);
  assert.equal(telCalls, 2);
  assert.equal(svcCalls, 1);

  // forceRefresh bypasses valid hardware cache
  await core.getHardware({ forceRefresh: true });
  assert.equal(hwCalls, 2);

  // Stale telemetry frame (timestamp 25s behind clock) must fail closed to STALE / null
  now += 5_000;
  telPayload = makeTelemetry(now - 25_000, 3);
  const staleTelemetry = await core.getTelemetry({ forceRefresh: true });
  assert.equal(staleTelemetry.error, 'STALE_CAPTURE');
  assert.equal(staleTelemetry.cpu.totalPercent.value, null);
  assert.equal(staleTelemetry.cpu.totalPercent.validity, 'STALE');
  assert.equal(staleTelemetry.cpu.totalPercent.provenance, 'UNKNOWN');
});

test('concurrent capture deduplication coalesces simultaneous category and snapshot requests', async () => {
  const now = 1_770_000_000_000;
  let hwCalls = 0;
  let telCalls = 0;
  let svcCalls = 0;

  const delay = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

  const transport: EvoDataCoreTransport = {
    pingAgent: async () => makeHealth(),
    fetchMachineRaw: async () => {
      hwCalls++;
      await delay(15);
      return makeRawMachine(now);
    },
    fetchTelemetryStrict: async () => {
      telCalls++;
      await delay(15);
      return makeTelemetry(now, 1);
    },
    fetchWindowsServices: async () => {
      svcCalls++;
      await delay(15);
      return makeServices(now);
    },
  };

  const core = new EvoDataCoreService(transport, undefined, () => now);

  const [hw1, hw2, tel1, proc1, net1, snap1, snap2] = await Promise.all([
    core.getHardware(),
    core.getHardware(),
    core.getTelemetry(),
    core.getProcesses(),
    core.getNetwork(),
    core.getSnapshot(),
    core.getSnapshot(),
  ]);

  assert.equal(hwCalls, 1);
  assert.equal(telCalls, 1);
  assert.equal(svcCalls, 1);
  assert.equal(hw1.sequence, hw2.sequence);
  assert.equal(tel1.cpu.totalPercent.value, 0);
  assert.equal(proc1.items.length, 2);
  assert.equal(net1.receiveBytesPerSec.value, 20);
  assert.equal(snap1.snapshotId, snap2.snapshotId);
});

test('EventBus emits all lifecycle/data events, prevents duplicate listeners, unsubscribes cleanly, and isolates listener errors', async () => {
  let now = 1_770_000_000_000;
  let online = true;
  let pairingRequired = false;

  const transport: EvoDataCoreTransport = {
    pingAgent: async () => (online ? makeHealth({ pairingRequired }) : null),
    fetchMachineRaw: async () => makeRawMachine(now),
    fetchTelemetryStrict: async () => makeTelemetry(now, 1),
    fetchWindowsServices: async () => makeServices(now),
  };

  const core = new EvoDataCoreService(transport, undefined, () => now);
  const eventsSeen: EvoCoreEventName[] = [];

  // Duplicate listener registration test
  const hwListener = () => {
    eventsSeen.push('EVO_HARDWARE_UPDATED');
  };
  const unsub1 = core.subscribe('EVO_HARDWARE_UPDATED', hwListener);
  const unsub2 = core.subscribe('EVO_HARDWARE_UPDATED', hwListener);
  assert.equal(core.getEventBus().listenerCount('EVO_HARDWARE_UPDATED'), 1);

  // Faulty listener must NOT break core execution or other listeners
  const unsubBad = core.subscribe('EVO_TELEMETRY_UPDATED', () => {
    throw new Error('SUBSCRIBER_CRASH');
  });

  const allEvents: string[] = [];
  const unsubAll = core.subscribe((event) => {
    allEvents.push(event);
  });

  await core.refresh('all');
  assert.equal(eventsSeen.filter((e) => e === 'EVO_HARDWARE_UPDATED').length, 1);
  assert.ok(allEvents.includes('EVO_AGENT_CONNECTED'));
  assert.ok(allEvents.includes('EVO_HARDWARE_UPDATED'));
  assert.ok(allEvents.includes('EVO_TELEMETRY_UPDATED'));
  assert.ok(allEvents.includes('EVO_PROCESS_UPDATED'));
  assert.ok(allEvents.includes('EVO_NETWORK_UPDATED'));
  assert.ok(allEvents.includes('EVO_SERVICES_UPDATED'));
  assert.ok(allEvents.includes('EVO_SNAPSHOT_CREATED'));
  assert.equal(core.getEventBus().getListenerErrors().length, 1);

  // Disconnect & Reconnect lifecycle
  online = false;
  now += 5000;
  await core.getHardware({ forceRefresh: true });
  assert.equal(core.getMonitorState().agentStatus, 'DISCONNECTED');
  assert.ok(allEvents.includes('EVO_AGENT_DISCONNECTED'));
  assert.ok(allEvents.includes('EVO_DATA_UNAVAILABLE'));

  online = true;
  pairingRequired = false;
  now += 5000;
  await core.checkAgentConnection();
  assert.equal(core.getMonitorState().agentStatus, 'CONNECTED_PAIRED');

  // Unsubscribe cleanup -> no further notifications & zero listeners
  unsub1();
  unsub2();
  unsubBad();
  unsubAll();
  assert.equal(core.getEventBus().listenerCount(), 0);

  const countBefore = eventsSeen.length;
  await core.getHardware({ forceRefresh: true });
  assert.equal(eventsSeen.length, countBefore);
});

test('agent errors, unverified sources, latency mismatch, and non-Windows platform fail closed with UNKNOWN', async () => {
  let now = 1_770_000_000_000;

  // 1. Non-Windows host
  const linuxCore = new EvoDataCoreService(
    {
      pingAgent: async () => makeHealth({ isWindows: false, platform: 'linux' }),
      fetchMachineRaw: async () => makeRawMachine(now),
      fetchTelemetryStrict: async () => makeTelemetry(now, 1, { platform: 'linux' }),
      fetchWindowsServices: async () => makeServices(now),
    },
    undefined,
    () => now
  );

  const linuxSnap = await linuxCore.getSnapshot();
  assert.equal(linuxCore.getMonitorState().agentStatus, 'PLATFORM_UNSUPPORTED');
  assert.equal(linuxCore.getMonitorState().coreStatus, 'DEGRADED');
  assert.equal(linuxSnap.hardware?.canonicalMachine, null);
  assert.equal(linuxSnap.hardware?.cpu.model.value, null);
  assert.equal(linuxSnap.hardware?.cpu.model.provenance, 'UNKNOWN');
  assert.match(linuxSnap.errors.hardware || '', /PLATFORM_NOT_SUPPORTED/);
  assert.match(linuxSnap.errors.telemetry || '', /PLATFORM_NOT_SUPPORTED/);
  assert.match(linuxSnap.errors.services || '', /PLATFORM_NOT_SUPPORTED/);

  // 2. Agent telemetry anomalies (UNIT_MISMATCH, UNVERIFIED_SOURCE, LATENCY_EVIDENCE_MISMATCH)
  const badTelemetry = makeTelemetry(now, 1);
  badTelemetry.observability!.samples[0].unit = 'bytes'; // UNIT_MISMATCH
  badTelemetry.observability!.samples[1].source = 'SIMULATED'; // UNVERIFIED_SOURCE
  const latSample = badTelemetry.observability!.samples.find((s) => s.metricId === 'disk.readLatency')!;
  latSample.counterEvidence!.endTicks = '1'; // LATENCY_EVIDENCE_MISMATCH

  const errCore = new EvoDataCoreService(
    {
      pingAgent: async () => makeHealth(),
      fetchMachineRaw: async () => {
        throw new Error('HTTP_503_WMI_TIMEOUT');
      },
      fetchTelemetryStrict: async () => badTelemetry,
      fetchWindowsServices: async () => null,
    },
    undefined,
    () => now
  );

  const errSnap = await errCore.getSnapshot();
  assert.match(errSnap.errors.hardware || '', /HTTP_503_WMI_TIMEOUT/);
  assert.equal(errSnap.telemetry?.cpu.totalPercent.value, null);
  assert.equal(errSnap.telemetry?.cpu.totalPercent.errorMessage, 'UNIT_MISMATCH');
  assert.equal(errSnap.telemetry?.disk.readLatencyMs.value, null);
  assert.equal(errSnap.telemetry?.disk.readLatencyMs.errorMessage, 'LATENCY_EVIDENCE_MISMATCH');
  assert.equal(errSnap.services?.count.value, null);
  assert.equal(errSnap.stats.provenanceBreakdown.SIMULATED, 0);
});

test('engineBridge integrates EvoDataCore snapshots with Baseline, Bottleneck, Compatibility, Optimization, Thermal, Workload, and Integrity engines', async () => {
  const now = 1_770_000_000_000;
  const core = new EvoDataCoreService(
    {
      pingAgent: async () => makeHealth(),
      fetchMachineRaw: async () => makeRawMachine(now),
      fetchTelemetryStrict: async () => makeTelemetry(now, 1),
      fetchWindowsServices: async () => makeServices(now),
    },
    undefined,
    () => now
  );

  const snapshot = await core.getSnapshot();

  const baselineBridge = captureBaselineFromDataCore(snapshot);
  assert.ok(baselineBridge.machine);
  assert.ok(baselineBridge.baseline);
  assert.equal(baselineBridge.thermalSensorsAvailable, false);
  assert.ok(baselineBridge.liveReadings.some((r) => r.subsystem === 'thermal' && r.value === 'UNKNOWN'));

  const bottleneckRes = analyzeBottlenecksFromDataCore(snapshot, {
    id: 'test-gaming',
    name: '1440p Gaming',
    category: 'GAMING',
    cpuDemands: 'HIGH',
    gpuDemands: 'HIGH',
    ramCapacityDemandsGb: 16,
    ramBandwidthCritical: true,
    vramDemandsGb: 8,
    storageIopsCritical: true,
  });
  assert.ok(bottleneckRes.findings.length >= 1);

  const compatRes = evaluateCompatibilityFromDataCore(snapshot);
  assert.ok(compatRes.report);

  const experiments = getOptimizationExperimentsFromDataCore(snapshot);
  assert.ok(experiments.length >= 2);

  const thermalRes = analyzeThermalCausalityFromDataCore(snapshot);
  assert.ok(thermalRes.report);
  assert.equal(thermalRes.cpuTemperature?.provenance, 'UNKNOWN');
  assert.equal(thermalRes.cpuTemperature?.value, null);

  const workloadRes = evaluateWorkloadsFromDataCore(snapshot);
  assert.ok(workloadRes.length > 0);

  const integrityRes = evaluateIntegrityFromDataCore(snapshot.hardware, now);
  assert.equal(integrityRes.status, 'SUCCESS');
  assert.ok(integrityRes.discrepancies.some((d) => d.status === 'VERIFIED'));

  const agedIntegrity = evaluateIntegrityFromDataCore(snapshot.hardware, now + 300_001);
  assert.equal(agedIntegrity.status, 'UNAVAILABLE');
  assert.equal(agedIntegrity.machine, null);
  assert.equal(agedIntegrity.integrityScore, 0);
  assert.equal(agedIntegrity.message, 'STALE_CAPTURE');

  const degradedHardware = structuredClone(snapshot.hardware!);
  const staleField = Object.values(degradedHardware.fields).find(field => field.validity === 'VALID' && field.value !== null)!;
  staleField.validity = 'STALE';
  staleField.errorMessage = 'STALE_CAPTURE';
  const staleId = staleField.id;
  const degradedIntegrity = evaluateIntegrityFromDataCore(degradedHardware, now);
  const staleDiscrepancy = degradedIntegrity.discrepancies.find(item => item.field === staleId)!;
  assert.equal(staleDiscrepancy.status, 'DISCREPANCY_MARKED_UNKNOWN');
  assert.equal(staleDiscrepancy.detectedValue, 'UNKNOWN');
  assert.ok(!degradedIntegrity.discrepancies.some(item => item.status === 'VERIFIED' && item.field === staleId));
});

test('nested adapters/PIDs/services remain universal fields; process selection is not total and provenance distinguishes calculation', async () => {
  const now = Date.UTC(2026, 11, 12, 12);
  const core = new EvoDataCoreService({
    pingAgent: async () => makeHealth(),
    fetchMachineRaw: async () => makeRawMachine(now, {
      network: [{ name: 'Intel Ethernet TEST', adapterType: 'Ethernet 802.3', netConnectionID: 'Ethernet', speedBps: 1_000_000_000, provenance: 'SYSTEM_REPORTED' }],
    }),
    fetchTelemetryStrict: async () => makeTelemetry(now, 1, { processTotalCount: 147, processSelection: 'TOP_CPU_RAM_UNION' }),
    fetchWindowsServices: async () => makeServices(now),
  }, undefined, () => now);
  const snapshot = await core.getSnapshot();
  assert.equal(snapshot.network?.adapters[0].connectionId.value, 'Ethernet');
  assert.equal(snapshot.network?.adapters[0].linkSpeedBps.value, 1_000_000_000);
  assert.equal(snapshot.processes?.selectedCount.value, 2);
  assert.equal(snapshot.processes?.totalCount.value, 147);
  assert.equal(snapshot.processes?.selectedCount.id, 'processes.selectedCount');
  assert.equal(snapshot.telemetry?.memory.usedBytes.provenance, 'CALCULATED');
  assert.equal(snapshot.telemetry?.agent.rssBytes.provenance, 'SYSTEM_REPORTED');
  const allIds = new Set(core.getMonitorState().allFields.map(field => field.id));
  assert.ok(allIds.has('network.adapters.0.connectionId'));
  assert.ok(allIds.has('processes.101.workingSetBytes'));
  assert.ok(allIds.has('processes.totalCount'));
  assert.ok([...allIds].some(id => id.startsWith('services.') && id.endsWith('.state')));
  const baseline = captureBaselineFromDataCore(snapshot);
  assert.ok(baseline.liveReadings.every(reading => reading.status !== 'OPTIMAL'));
  assert.ok(baseline.liveReadings.filter(reading => reading.value !== 'UNKNOWN').every(reading => reading.status === 'OBSERVED'));
});
