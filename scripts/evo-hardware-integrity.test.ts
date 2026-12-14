import test from 'node:test';
import assert from 'node:assert/strict';
import { HardwareSensorService } from '../src/components/evoLabCore/services/hardwareSensorService.ts';
import { MachineAdapter } from '../src/components/evoLabCore/services/machineAdapter.ts';
import { WindowsDetectionService } from '../src/components/evoLabCore/services/windowsDetectionService.ts';
import { OptimizationEngine } from '../src/components/evoLabCore/services/optimizationEngine.ts';
import { normalizeHardwarePayload } from '../src/evoDataCore/normalization/hardwareNormalizer.ts';
import { EvoDataCoreService } from '../src/evoDataCore/services/EvoDataCore.ts';
import { TelemetryIntegrityService } from '../src/components/evoLabCore/services/telemetryIntegrityService.ts';
import { handleLiveScanRequest } from '../src/server/liveScanHandler.ts';
import { WindowsInventoryCollector } from '../evo-agent/src/inventory.ts';
import { summarizeBuildCosts } from '../src/components/evoLabCore/services/buildCostSummary.ts';

const CTX = { sessionId: 'HARDWARE-CONTRACT-TEST', sequence: 1, nowMs: Date.parse('2026-12-12T12:00:00Z') };

test('browser sin APIs: null + UNKNOWN, sin Windows/60 Hz/48 kHz/2 canales ni dispositivos mínimos', async () => {
  const { report, machine } = await HardwareSensorService.sampleLiveSilicon({
    navigator: {
      userAgent: 'CustomRuntime/1.0',
      mediaDevices: { enumerateDevices: async () => { throw new Error('PERMISSION_DENIED'); } },
    },
    window: { screen: {} },
    document: { createElement: () => ({ getContext: () => null }) },
    requestAnimationFrame: () => { throw new Error('RAF_UNAVAILABLE'); },
  });

  assert.equal(report.scope, 'BROWSER_RUNTIME_PARTIAL');
  assert.equal(report.os.name, null);
  assert.equal(report.os.arch, null);
  assert.equal(report.cpu.logicalCores, null);
  assert.equal(report.cpu.physicalCores, null);
  assert.equal(report.cpu.model, null);
  assert.equal(report.gpu.cleanModel, null);
  assert.equal(report.gpu.isDedicated, null);
  assert.equal(report.memory.deviceMemoryGb, null);
  assert.equal(report.display.refreshHz, null);
  assert.equal(report.display.colorDepth, null);
  assert.equal(report.audio.sampleRate, null);
  assert.equal(report.audio.channels, null);
  assert.equal(report.devices.microphonesCount, null);
  assert.equal(report.devices.audioOutputsCount, null);
  assert.equal(machine.isDetected, false);
  assert.equal(machine.readyState, 'INCOMPLETE');
  assert.equal(machine.os?.name, 'UNKNOWN');
  assert.equal(machine.psu.wattageW, null);
});

test('browser conserva ceros reportados, WebGL verbatim y mide 90 Hz sin snapping comercial', async () => {
  const renderer = 'ANGLE (Contoso Accelerator, Vulkan 1.3.0)';
  const debugInfo = { UNMASKED_RENDERER_WEBGL: 1, UNMASKED_VENDOR_WEBGL: 2 };
  const gl = {
    RENDERER: 3,
    getExtension: (name: string) => name === 'WEBGL_debug_renderer_info' ? debugInfo : null,
    getParameter: (key: number) => key === 1 ? renderer : key === 2 ? 'Contoso' : 'WebKit WebGL',
  };
  class FakeAudioContext {
    sampleRate = 44100;
    destination = { maxChannelCount: 0 };
    async close() {}
  }
  let simulatedTime = 0;
  const { report, machine } = await HardwareSensorService.sampleLiveSilicon({
    navigator: {
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) CustomBrowser/1.0',
      platform: 'Linux x86_64',
      hardwareConcurrency: 0,
      deviceMemory: 0,
      connection: { effectiveType: '4g', downlink: 0, rtt: 0 },
      mediaDevices: { enumerateDevices: async () => [] },
    },
    window: {
      screen: { width: 1920, height: 1080, colorDepth: 0 },
      devicePixelRatio: 1,
      AudioContext: FakeAudioContext,
    },
    document: { createElement: () => ({ getContext: (kind: string) => kind === 'webgl2' ? gl : null }) },
    requestAnimationFrame: (callback) => {
      setImmediate(() => {
        simulatedTime += 1000 / 90;
        callback(simulatedTime);
      });
      return 1;
    },
  });

  assert.equal(report.cpu.logicalCores, 0);
  assert.equal(report.memory.deviceMemoryGb, 0);
  assert.equal(report.display.colorDepth, 0);
  assert.equal(report.network.downlinkMbps, 0);
  assert.equal(report.network.rttMs, 0);
  assert.equal(report.network.downlinkProvenance, 'ESTIMATED');
  assert.equal(report.audio.sampleRate, 44100);
  assert.equal(report.audio.channels, 0);
  assert.equal(report.devices.microphonesCount, 0);
  assert.equal(report.devices.camerasCount, 0);
  assert.equal(report.devices.audioOutputsCount, 0);
  assert.equal(report.gpu.cleanModel, renderer);
  assert.equal(report.gpu.isDedicated, null);
  assert.equal(report.gpu.estimatedVramGb, null);
  assert.equal(report.display.refreshHz, 90);
  assert.equal(report.display.refreshProvenance, 'MEASURED');
  assert.equal(machine.display?.refreshHz, 90);
  assert.equal(machine.isDetected, false, 'la vista web parcial no reemplaza el inventario del agente');
});

test('errores de agente y payloads vacíos nunca producen máquinas AUTODETECT ficticias', async () => {
  for (const code of ['AGENT_NOT_CONNECTED', 'PAIRING_REQUIRED', 'PLATFORM_UNSUPPORTED', 'CAPTURE_FAILED']) {
    const normalized = normalizeHardwarePayload({ code, message: code }, CTX);
    assert.equal(normalized.canonicalMachine, null);
    assert.ok(normalized.error?.includes(code));
    const integrity = await TelemetryIntegrityService.scanAndValidateLiveEndpoint({
      getHardware: async () => normalized,
    });
    assert.equal(integrity.machine, null);
    assert.equal(integrity.code, code);
    assert.equal(MachineAdapter.fromDetectedHardware({ code }).isDetected, false);
    assert.throws(() => MachineAdapter.fromAgentPayload({ code }));
  }
  const empty = normalizeHardwarePayload({}, CTX);
  assert.match(empty.error || '', /CAPTURE_FAILED/);
  assert.equal(empty.canonicalMachine, null);
  assert.throws(() => WindowsDetectionService.buildMachineFromTelemetry({}), /AUTODETECTION_FAILED/);
});

test('transformación WMI del agente no inventa OS, arquitectura, SPD, SSD ni GPU dedicada; conserva cero libre', () => {
  const collector = new WindowsInventoryCollector() as any;
  const inventory = collector.transformRawWmiToMachine({
    Processor: { Name: null, NumberOfCores: null },
    PhysicalMemory: [{
      Capacity: 8 * 1024 ** 3,
      ConfiguredClockSpeed: 4800,
      Speed: null,
      SMBIOSMemoryType: 0,
    }],
    VideoControllers: [{ Name: 'Contoso Display Adapter', AdapterRAM: 2 * 1024 ** 3 }],
    DiskDrives: [{ Model: 'Fixed hard disk media', InterfaceType: 'SCSI', Size: 1024 ** 3 }],
    NetworkAdapters: [{ Name: 'Contoso NIC', Speed: 0 }],
    OperatingSystem: { Caption: null, Version: null, BuildNumber: null, OSArchitecture: null, FreePhysicalMemory: 0 },
  });

  assert.equal(inventory.os.caption, null);
  assert.equal(inventory.os.osArchitecture, null);
  assert.equal(inventory.os.freePhysicalMemoryKB, 0);
  assert.equal(inventory.os.provenance, 'UNKNOWN');
  assert.equal(inventory.ram.configuredSpeedMhz, 4800);
  assert.equal(inventory.ram.spdSpeedMhz, null);
  assert.equal(inventory.ram.type, 'UNKNOWN');
  assert.equal(inventory.ram.channels, null);
  assert.equal(inventory.primaryGpu.isDedicated, null);
  assert.equal(inventory.primaryGpu.adapterRAM_GB, null);
  assert.equal(inventory.primaryDisk.storageType, 'UNKNOWN');
  assert.equal(inventory.network[0].speedBps, null);
});

test('totales parciales de RAM/discos son UNKNOWN y una temperatura de 0 °C sigue siendo una medición válida', () => {
  const snapshot = normalizeHardwarePayload({
    timestamp: '2026-12-12T11:59:59Z',
    cpu: { name: 'CPU de contrato', provenance: 'SYSTEM_REPORTED' },
    ram: {
      modulesCount: 2,
      modules: [
        { capacityGB: 8, provenance: 'SYSTEM_REPORTED' },
        { capacityGB: null, provenance: 'UNKNOWN' },
      ],
      provenance: 'UNKNOWN',
    },
    gpu: [{ name: 'GPU de contrato', isDedicated: null, adapterRAM_GB: 8 }],
    storage: [
      { model: 'Disco conocido', sizeGB: 500, provenance: 'SYSTEM_REPORTED' },
      { model: 'Disco sin capacidad', sizeGB: null, provenance: 'UNKNOWN' },
    ],
    temperatures: { cpuPackageCelsius: { value: 0, unit: '°C', provenance: 'MEASURED', validity: 'VALID', source: 'evo-agent:TEST_STRUCTURED_SENSOR', timestampUtc: '2026-12-12T11:59:59Z' }, gpuCoreCelsius: 0 },
  }, CTX);

  assert.equal(snapshot.ram.totalGb.value, null);
  assert.equal(snapshot.ram.totalGb.provenance, 'UNKNOWN');
  assert.equal(snapshot.storage.totalCapacityGb.value, null);
  assert.equal(snapshot.storage.primaryCapacityGb.value, 500);
  assert.equal(snapshot.gpu.vramGb.value, null, 'AdapterRAM sin dedicación comprobada no se presenta como VRAM');
  assert.equal(snapshot.temperatures.cpuPackageCelsius.value, 0);
  assert.equal(snapshot.temperatures.cpuPackageCelsius.provenance, 'MEASURED');
  assert.equal(snapshot.temperatures.gpuCoreCelsius.value, null, 'a bare zero without sensor evidence stays UNKNOWN');
  assert.equal(snapshot.temperatures.gpuCoreCelsius.validity, 'ERROR');
});

test('JSON CIM importado queda USER_RECORD puro, no toca DataCore REAL ni fabrica DDR, iGPU ni canales', () => {
  const core = new EvoDataCoreService({} as any);
  let emitted: any = null;
  core.subscribe('EVO_HARDWARE_UPDATED', (snapshot) => { emitted = snapshot; });
  const snapshot = core.normalizeImportedHardwarePayload({
    Protocol: 'EVO_WINDOWS_TELEMETRY_V2',
    Timestamp: '2026-12-12T11:59:00Z',
    CPU: { Model: 'CPU CIM de contrato', Cores: 8, LogicalProcessors: 16 },
    RAM: {
      ModulesCount: 1,
      Modules: [{ CapacityGB: 16, ConfiguredClockMhz: 4800, SpeedMhz: null, SMBIOSMemoryType: 0 }],
    },
    GPU: [{ Model: 'Contoso Display Adapter', AdapterRAM_GB: 4 }],
    Storage: [{ Model: 'Fixed hard disk media', Interface: 'SCSI', SizeGB: 1000 }],
    Network: { Name: 'Contoso Ethernet', AdapterType: 'Ethernet' },
    OS: {},
  });

  assert.equal(snapshot.error, null);
  assert.equal(emitted, null, 'USER_RECORD nunca emite EVO_HARDWARE_UPDATED');
  assert.equal(snapshot.agentConnected, false);
  assert.equal(snapshot.cpu.model.provenance, 'USER_ENTERED');
  assert.match(snapshot.cpu.model.source, /^user-record:/);
  assert.equal(Object.values(snapshot.fields).some(field => ['SYSTEM_REPORTED', 'MEASURED', 'BROWSER_REPORTED'].includes(field.provenance)), false);
  const machine = snapshot.canonicalMachine!;
  assert.equal(machine.source, 'IMPORTED'); assert.equal(machine.isDetected, false);
  assert.equal(machine.overallProvenance, 'USER_ENTERED'); assert.equal(machine.cpu.provenance, 'USER_ENTERED');
  assert.match(machine.id, /^MCH-IMPORT-/);
  assert.equal(machine.ram.configuredSpeedMts, 4800);
  assert.equal(machine.ram.spdSpeedMts, null);
  assert.equal(machine.ramModules?.[0].speedMts, null);
  assert.equal(machine.ram.type, 'UNKNOWN');
  assert.equal(machine.ram.channels, null);
  assert.equal(machine.cpu.hasIGPU, null);
  assert.equal(machine.gpu.isDedicated, null);
  assert.equal(machine.gpu.vramGb, null);
  assert.equal(machine.storage.type, 'UNKNOWN');
  assert.equal(machine.os?.provenance, 'UNKNOWN');
  assert.equal(machine.network?.ethernet?.[0], 'Contoso Ethernet');
  assert.equal(OptimizationEngine.getAvailableExperiments(machine).some((e) => e.id === 'opt-ram-xmp'), false);
});

test('ruta web histórica devuelve 410 JSON sin ejecutar captura del host', async () => {
  let statusCode = 0;
  let body = '';
  const headers: Record<string, string> = {};
  const response = {
    set statusCode(value: number) { statusCode = value; },
    get statusCode() { return statusCode; },
    setHeader(key: string, value: string) { headers[key] = value; },
    end(chunk: string) { body = chunk; },
  };
  await handleLiveScanRequest({} as any, response as any);
  const payload = JSON.parse(body);
  assert.equal(statusCode, 410);
  assert.equal(headers['X-Evo-Hardware-Source'], 'EVO_LOCAL_AGENT_ONLY');
  assert.equal(payload.code, 'LOCAL_AGENT_REQUIRED');
  assert.equal(payload.hardware, null);
  assert.equal(payload.machine, null);
  assert.deepEqual(payload.clientErrorCodes, ['AGENT_NOT_CONNECTED', 'PAIRING_REQUIRED', 'PLATFORM_UNSUPPORTED', 'CAPTURE_FAILED']);
});

test('presupuesto sin piezas permanece EMPTY/UNKNOWN y nunca fabrica $0', () => {
  const costs = summarizeBuildCosts([]);
  for (const part of [costs.total, costs.owned, costs.toBuy]) {
    assert.equal(part.status, 'EMPTY');
    assert.equal(part.valueUsd, null);
    assert.equal(part.itemCount, 0);
  }
});

test('presupuesto con precios UNKNOWN conserva subtotal conocido pero niega total y compra', () => {
  const costs = summarizeBuildCosts([
    { estimatedPriceUsd: undefined, ownershipState: 'TO_BUY' },
    { estimatedPriceUsd: 120, ownershipState: 'SELECTED' },
    { estimatedPriceUsd: Number.NaN, ownershipState: 'PLANNED' },
    { estimatedPriceUsd: -1, ownershipState: 'TO_BUY' },
  ]);
  assert.equal(costs.total.valueUsd, null);
  assert.equal(costs.total.status, 'PARTIAL_UNKNOWN');
  assert.equal(costs.total.knownSubtotalUsd, 120);
  assert.equal(costs.total.unknownPriceCount, 3);
  assert.equal(costs.owned.valueUsd, 0, 'sin piezas OWNED el ahorro owned es cero conocido');
  assert.equal(costs.toBuy.valueUsd, null);
  assert.equal(costs.toBuy.knownSubtotalUsd, 120);
});

test('presupuesto distingue cero declarado de ausencia y calcula compra aunque valor OWNED sea UNKNOWN', () => {
  const costs = summarizeBuildCosts([
    { estimatedPriceUsd: 100, ownershipState: 'OWNED' },
    { estimatedPriceUsd: undefined, ownershipState: 'OWNED' },
    { estimatedPriceUsd: 250, ownershipState: 'TO_BUY' },
    { estimatedPriceUsd: 0, ownershipState: 'PLANNED' },
  ]);
  assert.equal(costs.total.valueUsd, null);
  assert.equal(costs.total.knownSubtotalUsd, 350);
  assert.equal(costs.owned.valueUsd, null);
  assert.equal(costs.owned.knownSubtotalUsd, 100);
  assert.equal(costs.toBuy.valueUsd, 250);
  assert.equal(costs.toBuy.status, 'KNOWN');
  assert.equal(costs.toBuy.knownPriceCount, 2, 'un precio cero declarado sí está resuelto');
});

test('presupuesto todo OWNED tiene compra $0 conocida aunque el valor histórico sea UNKNOWN', () => {
  const costs = summarizeBuildCosts([
    { estimatedPriceUsd: undefined, ownershipState: 'OWNED' },
    { estimatedPriceUsd: 300, ownershipState: 'OWNED' },
  ]);
  assert.equal(costs.total.valueUsd, null);
  assert.equal(costs.owned.valueUsd, null);
  assert.equal(costs.toBuy.valueUsd, 0);
  assert.equal(costs.toBuy.status, 'KNOWN');
});
