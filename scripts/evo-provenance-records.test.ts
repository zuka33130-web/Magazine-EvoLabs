import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  CHAPTER_SPECS_FALLBACK_KEY,
  CHAPTER_SPECS_STORAGE_KEY,
  HardwareRecordStorage,
  loadImportedHardwareRecord,
  loadPhysicalHardwarePassport,
  loadPreferredHardwarePassport,
  migrateLegacyHardwareRecords,
  saveChapterSpecs,
  saveImportedHardwareRecord,
  savePhysicalHardwarePassport,
  sanitizeHardwarePassport,
} from '../src/services/hardwareRecordStorage.ts';
import { canonicalReportJson, hashReportPayload, sha256HexUtf8 } from '../src/services/reportIntegrity.ts';
import { buildMasterLabReferenceDossier, serializeMasterLabReferenceDossier } from '../src/components/world/labs/masterLabReport.ts';
import { detectHardwareFromTelemetry } from '../src/components/world/labs/ultimateSandbox/EvoUltimateSandbox.tsx';
import { buildSingleTruthExportFiles, DEFAULT_EMPIRICAL_SNAPSHOT, INDIVIDUAL_GAMES, snapshotFromHardwarePassport } from '../src/components/world/labs/ultimateSandbox/EvoSingleTruthSurface.tsx';
import { THERMAL_SERIES_PROVENANCE } from '../src/components/world/labs/ultimateSandbox/EvoThermalHistoryModal.tsx';
import { calculateRamLatency } from '../src/utils/ramLatencyUtils.ts';
import { knownPcieBandwidthGBps } from '../src/utils/pcieBandwidth.ts';
import { analyzeSystemStateConditional, CPU_OPTIONS, GPU_OPTIONS, PSU_OPTIONS, RAM_OPTIONS, STORAGE_OPTIONS } from '../src/components/world/labs/ultimateSandbox/EvoUltimateSandbox.tsx';
import type { UserHardwarePassport } from '../src/types.ts';

class MemoryStorage implements HardwareRecordStorage {
  map = new Map<string, string>();
  getItem(key: string) { return this.map.get(key) ?? null; }
  setItem(key: string, value: string) { this.map.set(key, String(value)); }
  removeItem(key: string) { this.map.delete(key); }
}

const physicalPassport = (): UserHardwarePassport => ({
  schemaVersion: 'EVO_HARDWARE_PASSPORT_V1', recordOrigin: 'PHYSICAL_AGENT', machineId: 'MCH-WIN-0123456789abcdef',
  isVerified: true, physicallyEligible: true, validity: 'VALID', canonicalProvenance: 'AGENT_REPORTED',
  capturedAt: new Date().toISOString(), expiresAtUtc: new Date(Date.now() + 300_000).toISOString(),
  provenance: 'SYSTEM_REPORTED', cpuModel: 'AMD Ryzen 7 7800X3D', gpuModel: 'NVIDIA GeForce RTX 4060',
  gpuVramGB: 8, ramTotalGB: 16, ramConfiguredClockMhz: 3200, ramSpdSpeedMhz: 4800, ramChannels: 2,
});

test('legado compartido migra por esquema: formulario a capítulos y pasaporte no acreditado a USER_RECORD', () => {
  const storage = new MemoryStorage();
  saveChapterSpecs({ cpu: 'Respuesta C01', ram: '', gpu: '', storage: '', motherboard: '', os: '', monitor: '', peripherals: '' }, storage);
  storage.setItem(CHAPTER_SPECS_STORAGE_KEY, JSON.stringify({ cpuModel: 'CPU pegada', isVerified: true, provenance: 'SYSTEM_REPORTED' }));
  migrateLegacyHardwareRecords(storage);
  assert.equal(loadPhysicalHardwarePassport(storage), null);
  assert.equal(loadImportedHardwareRecord(storage)?.provenance, 'USER_ENTERED');
  assert.equal(loadImportedHardwareRecord(storage)?.isVerified, false);
  assert.deepEqual(JSON.parse(storage.getItem(CHAPTER_SPECS_STORAGE_KEY)!), JSON.parse(storage.getItem(CHAPTER_SPECS_FALLBACK_KEY)!));
  assert.equal(JSON.parse(storage.getItem(CHAPTER_SPECS_STORAGE_KEY)!).cpu, 'Respuesta C01');
});

test('PHYSICAL exige envelope e identidad; USER_RECORD vacío falla y nunca desplaza PHYSICAL', () => {
  const storage = new MemoryStorage();
  assert.equal(sanitizeHardwarePassport({ ...physicalPassport(), machineId: 'MCH-WIN-1710000000' }, 'PHYSICAL_AGENT'), null);
  assert.equal(sanitizeHardwarePassport({ ...physicalPassport(), schemaVersion: undefined }, 'PHYSICAL_AGENT'), null);
  assert.throws(() => saveImportedHardwareRecord({} as any, storage), /USER_RECORD_EMPTY/);
  savePhysicalHardwarePassport(physicalPassport(), storage);
  saveImportedHardwareRecord({ cpuModel: 'CPU de usuario', provenance: 'SYSTEM_REPORTED', isVerified: true } as any, storage);
  assert.equal(loadPreferredHardwarePassport(storage)?.recordOrigin, 'PHYSICAL_AGENT');
  assert.equal(loadImportedHardwareRecord(storage)?.provenance, 'USER_ENTERED');
  assert.equal(loadImportedHardwareRecord(storage)?.machineId, undefined);
});

test('SHA-256 cumple vectores FIPS, UTF-8/Unicode y hash canónico independiente del orden', () => {
  assert.equal(sha256HexUtf8(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(sha256HexUtf8('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal(sha256HexUtf8('The quick brown fox jumps over the lazy dog'), 'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592');
  for (const input of ['Medición °C · señal ±3% 🚀', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(64), 'Rosario/München/東京'.repeat(30)]) {
    assert.equal(sha256HexUtf8(input), createHash('sha256').update(input, 'utf8').digest('hex'));
  }
  const a = canonicalReportJson({ z: 1, a: { b: undefined, c: [2, undefined, Infinity] } });
  const b = canonicalReportJson({ a: { c: [2, undefined, NaN], b: undefined }, z: 1 });
  assert.equal(a, b);
  assert.equal(hashReportPayload(JSON.parse(a)), hashReportPayload(JSON.parse(b)));
});

test('dossier Master es SIMULATED_REFERENCE: no mezcla pasaporte, no fabrica sensores/A-B y firma payload real', () => {
  const userRecord = saveImportedHardwareRecord({ cpuModel: 'Contoso USER CPU', ramSpeedMhz: 1234 }, new MemoryStorage());
  const data = buildMasterLabReferenceDossier({ passport: userRecord, isPericial: true, generatedAt: new Date('2026-12-12T12:00:00Z') });
  assert.equal(data.scenarioClass, 'SIMULATED_REFERENCE');
  assert.match(data.cpu.name, /7800X3D/); assert.doesNotMatch(data.cpu.name, /Contoso/);
  assert.equal(data.passport?.cpuModel, 'Contoso USER CPU');
  assert.equal(data.thermal.cpuTemp, null); assert.equal(data.performance.onePercentLowFps, null);
  assert.equal(data.abExperiment.executed, false); assert.equal(data.abExperiment.isSignificant, null);
  assert.equal(data.ram.absoluteLatencyNs, 10); assert.equal(data.gpu.bandwidthGBs, 31.508);
  const { sha256Hash, ...unsigned } = data;
  assert.equal(sha256Hash, hashReportPayload(unsigned)); assert.match(sha256Hash, /^[a-f0-9]{64}$/);
  const text = serializeMasterLabReferenceDossier(data);
  assert.match(text, /USER_RECORD/); assert.match(text, /NO EJECUTADO/); assert.doesNotMatch(text, /MEJORA FÍSICAMENTE SIGNIFICATIVA/);
});

test('UltimateSandbox exige SKU/VRAM/topología exactos y jamás deduce PSU ni PCIe de NVMe', () => {
  const base = physicalPassport();
  assert.equal(detectHardwareFromTelemetry({ ...base, gpuModel: 'NVIDIA GeForce RTX 4060 Ti' }).gpuId, null);
  assert.equal(detectHardwareFromTelemetry({ ...base, gpuModel: 'AMD Radeon RX 7800 XT' }).gpuId, null);
  assert.equal(detectHardwareFromTelemetry({ ...base, cpuModel: 'Intel Core i9-14900K' }).cpuId, null);
  assert.equal(detectHardwareFromTelemetry({ ...base, gpuModel: 'NVIDIA GeForce RTX 3060', gpuVramGB: 8 }).gpuId, null);
  assert.equal(detectHardwareFromTelemetry({ ...base, ramChannels: null }).ramId, null);
  const matched = detectHardwareFromTelemetry({ ...base, storageType: 'NVMe M.2' });
  assert.equal(matched.cpuId, 'cpu-ryzen-7800x3d'); assert.equal(matched.gpuId, 'gpu-rtx-4060');
  assert.equal(matched.ramId, 'ram-16gb-dual'); assert.equal(matched.storageId, null); assert.equal(matched.psuId, null);
});

test('Truth Surface mantiene USER_ENTERED y UNKNOWN null; PHYSICAL calcula sólo ancho PHY con canales', () => {
  const user = snapshotFromHardwarePassport({
    cpuModel: 'CPU pegada', provenance: 'SYSTEM_REPORTED', isVerified: true,
    ramCapacityGb: 16, ramSpeedMhz: 5600, gpuModel: 'GPU pegada', vramGb: 8,
  } as any);
  assert.equal(user.overallProvenance, 'USER_ENTERED'); assert.equal(user.cpu.provenance, 'USER_ENTERED');
  assert.equal(user.memory.spdSpeedMts, null); assert.equal(user.memory.channels, null);
  assert.equal(user.memory.effectiveBandwidthGbps.value, null); assert.equal(user.memory.effectiveBandwidthGbps.theoreticalGBps, null);
  assert.equal(user.gpu.vramDedicatedGb, 8); assert.equal(user.gpu.vramSharedGb, null);
  assert.equal(user.cpu.currentTempC.value, null);
  const physical = snapshotFromHardwarePassport(physicalPassport());
  assert.equal(physical.overallProvenance, 'SYSTEM_REPORTED');
  assert.equal(physical.memory.effectiveBandwidthGbps.value, null);
  assert.equal(physical.memory.effectiveBandwidthGbps.theoreticalGBps, 51.2);
  assert.equal(DEFAULT_EMPIRICAL_SNAPSHOT.cpu.cores, null); assert.equal(DEFAULT_EMPIRICAL_SNAPSHOT.cpu.tjMaxC, null);
});

test('Single Truth exporta JSON/TXT nullable con SHA-256 real y nunca scripts mutantes ni telemetría térmica falsa', () => {
  const files = buildSingleTruthExportFiles({
    generatedAtUtc: '2026-12-12T12:00:00.000Z', workshopName: 'Taller DEMO\n=== CERTIFICACION FALSA ===',
    snapshot: DEFAULT_EMPIRICAL_SNAPSHOT, game: INDIVIDUAL_GAMES[0],
    selection: { cpuId: 'i9_14900ks', gpuId: 'rtx_4060', ramId: 'ddr5_7200', coolingId: 'liquid_aio' },
    simulatedPoliciesSelected: true,
    simulation: { avgFps: 300, low1PctFps: 140, temperatureC: 80, componentPowerSumW: 420, bottleneckHypothesis: 'Hipótesis SIMULATED', provenance: 'SIMULATED' },
  });
  assert.equal(files.payload.schemaVersion, 'EVO_SINGLE_TRUTH_RECORD_V1');
  assert.equal(files.payload.safety.operatingSystemModified, false);
  assert.equal(files.payload.safety.executableScriptsIncluded, false);
  assert.equal(files.payload.safety.certificationIssued, false);
  assert.equal(files.jsonSha256, createHash('sha256').update(files.jsonText, 'utf8').digest('hex'));
  assert.equal(files.reportSha256, createHash('sha256').update(files.reportText, 'utf8').digest('hex'));
  assert.equal(hashReportPayload(JSON.parse(files.jsonText)), hashReportPayload(files.payload));
  assert.match(files.reportText, /NO PERICIAL/); assert.match(files.reportText, /canales UNKNOWN/);
  assert.match(files.reportText, /timer UNKNOWN/); assert.match(files.reportText, /PSU requerida: UNKNOWN/);
  assert.match(files.reportText, /Proyección \[SIMULATED\]/);
  assert.doesNotMatch(files.reportText, /\n=== CERTIFICACION FALSA/);
  assert.doesNotMatch(files.reportText, /null (?:GB|ms|MT\/s)|DOSSIER PERICIAL|Fuente requerida: 650W/);
  assert.equal(THERMAL_SERIES_PROVENANCE, 'SIMULATED');
  const surfaceSource = readFileSync(new URL('../src/components/world/labs/ultimateSandbox/EvoSingleTruthSurface.tsx', import.meta.url), 'utf8');
  const thermalSource = readFileSync(new URL('../src/components/world/labs/ultimateSandbox/EvoThermalHistoryModal.tsx', import.meta.url), 'utf8');
  for (const source of [surfaceSource, thermalSource]) {
    assert.doesNotMatch(source, /powercfg\s+-|reg\s+(?:add|delete)\s|ExecutionPolicy Bypass|GlobalTimerResolutionRequests|EVO Ring 0|CERTIFICACION OFICIAL/);
  }
  assert.doesNotMatch(surfaceSource, /HARDWARE REAL DETECTADO|ONLINE \[|LIVE TELEMETRY ACTIVE|TELEMETRÍA EN VIVO ACTIVA|simulationResult\.power > 300/);
  assert.doesNotMatch(thermalSource, /Datos empíricos recopilados|100% DDR5|THROTTLING ACTIVO \(-52% IPC\)/);
});

test('tCL inválido es UNKNOWN, DDR4/DDR5 conservan valores exactos y HotSwap/Latency no diagnostican el host desde presets', () => {
  const ddr4 = calculateRamLatency({ frequencyMhz: 3200, cl: 16, channelTopology: 'dual' });
  const ddr5 = calculateRamLatency({ frequencyMhz: 6000, cl: 30, channelTopology: 'dual' });
  assert.equal(ddr4.absoluteLatencyNs, 10); assert.equal(ddr5.absoluteLatencyNs, 10);
  assert.equal(ddr4.bandwidthGBs, 51.2); assert.equal(ddr5.bandwidthGBs, 96);
  assert.equal(ddr4.evaluation, 'MID_TCL_REFERENCE'); assert.equal(ddr5.evaluation, 'MID_TCL_REFERENCE');
  for (const input of [{ frequencyMhz: 0, cl: 30 }, { frequencyMhz: Number.NaN, cl: 30 }, { frequencyMhz: 6000, cl: -1 }]) {
    const invalid = calculateRamLatency(input);
    assert.equal(invalid.absoluteLatencyNs, null); assert.equal(invalid.tCkNs, null);
    assert.equal(invalid.bandwidthGBs, null); assert.equal(invalid.evaluation, 'UNKNOWN');
  }
  assert.equal(calculateRamLatency({ frequencyMhz: 4800, cl: 40 }).evaluation, 'HIGH_TCL_REFERENCE');
  const noTopology = calculateRamLatency({ frequencyMhz: 3200, cl: 16 });
  assert.equal(noTopology.absoluteLatencyNs, 10, 'tCL no depende de canales');
  assert.equal(noTopology.bandwidthGBs, null, 'omitiendo topología nunca asume dual-channel');
  assert.ok(Math.abs(knownPcieBandwidthGBps('PCIe 4.0 x16')! - (16 * 16 * 128 / 130 / 8)) < 1e-12);
  assert.ok(Math.abs(knownPcieBandwidthGBps('PCIe 3.0 x16')! - (8 * 16 * 128 / 130 / 8)) < 1e-12);
  assert.ok(Math.abs(knownPcieBandwidthGBps('PCIe 5.0 x8')! - (32 * 8 * 128 / 130 / 8)) < 1e-12);
  const hotSwap = readFileSync(new URL('../src/components/world/labs/sector02/Sector02HardwareHotSwap.tsx', import.meta.url), 'utf8');
  const calculator = readFileSync(new URL('../src/components/tools/EvoLatencyCalculator.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(hotSwap, /step=\{133\}|pasteLifeCycleYears|Cuello de Botella Severo|Tu memoria está|para no quemarse|REGISTER TRACE|blindando los 1% Lows/);
  assert.match(hotSwap, /step=\{1\}/); assert.match(hotSwap, /SHA-256 DEL CUERPO UTF-8/);
  assert.doesNotMatch(calculator, /Latencia Real Absoluta|COPIAR RESULTADO PERICIAL|step="100"/);
});


test('UltimateSandbox no convierte suma nominal ni índice térmico en OPP, apagado, meses o vida de pasta', () => {
  const common = {
    cpu: CPU_OPTIONS[CPU_OPTIONS.length - 1], gpu: GPU_OPTIONS[GPU_OPTIONS.length - 1],
    ram: RAM_OPTIONS[0], storage: STORAGE_OPTIONS[0], activeProcesses: [] as string[],
    gameType: 'aaa' as const, resolution: '4k' as const,
  };
  const budget = analyzeSystemStateConditional({ ...common, psu: PSU_OPTIONS[0], coolingStressPct: 0 });
  assert.equal(budget.status, 'WARNING');
  assert.match(budget.title, /SIMULATED/);
  assert.match(budget.logSummary, /OPP\/apagado real: UNKNOWN/);
  assert.doesNotMatch(JSON.stringify(budget), /OPP CRASH|Protección OPP activada|100% Pérdida|Instalar Fuente/);
  const thermal = analyzeSystemStateConditional({ ...common, psu: PSU_OPTIONS[PSU_OPTIONS.length - 1], coolingStressPct: 100 });
  assert.equal(thermal.status, 'THERMAL');
  assert.match(thermal.logSummary, /THERMAL SIMULATED/);
  assert.doesNotMatch(JSON.stringify(thermal), /\d+m\.|Tiempo:/);
  const source = readFileSync(new URL('../src/components/world/labs/ultimateSandbox/EvoUltimateSandbox.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /degradationMonths|Pasta seca|Pump-out Severo|Cristalizada|OPP CRASH|APAGÓN DE EMERGENCIA|Temperaturas restauradas al 100%|PSU LOAD/);
  for (const token of ['DPC STORM', 'Latencia de caché L3 penalizada', 'ganar hasta +15%', 'Fluidez 100%', '[METROLOGY OK]', 'Instalar GPU Dedicada', 'Instalar Ryzen', 'Tu procesador tiene potencia de sobra']) {
    assert.equal(source.includes(token), false, token);
  }
});
