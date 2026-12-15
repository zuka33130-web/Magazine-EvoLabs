import type { UserHardwarePassport } from '../../../types';
import type { EvoMasterLabPrintData } from './EvoMasterLabPrintDossier';
import { hashReportPayload } from '../../../services/reportIntegrity';
import { knownPcieBandwidthGbps } from '../../evoLabCore/services/digitalTwin/evoDigitalTwinEngine';

export function buildMasterLabReferenceDossier(options: {
  passport: UserHardwarePassport | null;
  isPericial: boolean;
  generatedAt: Date;
}): EvoMasterLabPrintData {
  const timestamp = options.generatedAt.toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const modelId = 'EVO_MASTER_REFERENCE_SCENARIO_V1';
  const ramFrequencyMt = 6000;
  const ramCl = 30;
  const ramChannels = 2;
  const casNs = +((ramCl * 2000) / ramFrequencyMt).toFixed(2);
  const pcieGbps = knownPcieBandwidthGbps('PCIe 4.0 x16');
  if (pcieGbps === null) throw new Error('REFERENCE_PCIE_CONTRACT_INVALID');
  const sessionId = `EVO-SIM-${hashReportPayload({ modelId, timestamp, ramFrequencyMt, ramCl, ramChannels }).slice(0, 12).toUpperCase()}`;
  const unsigned: Omit<EvoMasterLabPrintData, 'sha256Hash'> = {
    schemaVersion: 'EVO_SIMULATED_DOSSIER_V1',
    scenarioClass: 'SIMULATED_REFERENCE',
    modelId,
    scopeNotice: 'Escenario de referencia SIMULATED. No contiene sensores, FPS ni ensayo A/B del host; no es certificado ni evidencia pericial.',
    timestamp,
    sessionId,
    isPericial: options.isPericial,
    passport: options.passport,
    cpu: {
      name: 'AMD Ryzen 7 7800X3D (PRESET DE REFERENCIA)',
      cores: '8C / 16T (preset)',
      l3CacheMb: 96,
      imcMode: 'SUPUESTO DEL ESCENARIO: UCLK=MCLK (1:1)',
      tjMaxC: 89,
      tdpWatt: 120,
    },
    ram: {
      frequencyMt: ramFrequencyMt,
      cl: ramCl,
      tCkNs: +(2000 / ramFrequencyMt).toFixed(3),
      absoluteLatencyNs: casNs,
      status: casNs <= 10 ? 'tCL TEÓRICO ≤10 ns' : casNs <= 13.5 ? 'tCL TEÓRICO NOMINAL' : 'tCL TEÓRICO >13,5 ns',
      bandwidthGBs: +((ramFrequencyMt * 8 * ramChannels) / 1000).toFixed(1),
      topology: 'SUPUESTO: Dual-Channel (2×64-bit)',
      totalLatencyNs: null,
    },
    gpu: {
      name: 'NVIDIA GeForce RTX 4070 Ti SUPER (PRESET DE REFERENCIA)',
      vramGb: 16,
      vramType: 'GDDR6X (preset)',
      generation: 'PCIe 4.0 (supuesto)',
      lanes: 'x16 (supuesto)',
      bandwidthGBs: +(pcieGbps / 8).toFixed(3),
      isBifurcated: false,
      saturationRiskPct: null,
    },
    thermal: {
      cpuTemp: null,
      vrmTemp: null,
      isThrottling: null,
      isOtpCutoff: null,
      pasteDegradationIndex: null,
      pasteLifeCycle: 'UNKNOWN — sin medición ni modelo ejecutado',
    },
    performance: {
      targetFps: 144,
      onePercentLowFps: null,
      onePercentDeltaPct: null,
      spikeFrametimeMs: null,
    },
    abExperiment: {
      executed: false,
      protocol: 'NO EJECUTADO EN MASTER LAB — usar Evidence Lab con agente REAL',
      varianceThresholdPct: null,
      verdict: 'A/B NO EJECUTADO',
      isSignificant: null,
    },
  };
  return { ...unsigned, sha256Hash: hashReportPayload(unsigned) };
}

const shown = (value: unknown, unit = ''): string => value === null || value === undefined ? 'UNKNOWN' : `${value}${unit}`;

export function serializeMasterLabReferenceDossier(data: EvoMasterLabPrintData): string {
  const p = data.passport;
  return `================================================================================
EVO LABS // DOSSIER DE ESCENARIO DE REFERENCIA SIMULATED
${data.scopeNotice}
================================================================================
GENERADO (UTC)       : ${data.timestamp}
SESIÓN               : ${data.sessionId}
MODELO               : ${data.modelId}
MODO UI              : ${data.isPericial ? 'PERICIAL (no cambia la clase SIMULATED)' : 'ESENCIAL'}

[1] CPU DE REFERENCIA (PRESET)
${data.cpu.name} | ${data.cpu.cores} | L3 ${data.cpu.l3CacheMb} MB | ${data.cpu.imcMode}

[2] MEMORIA: SUPUESTOS Y CÁLCULO
${data.ram.frequencyMt} MT/s | CL ${data.ram.cl} | ${data.ram.topology}
tCK = ${data.ram.tCkNs} ns | tCL teórico = CL×2000/MT/s = ${data.ram.absoluteLatencyNs} ns
Ancho PHY teórico = ${data.ram.bandwidthGBs} GB/s | Latencia total sistema = ${shown(data.ram.totalLatencyNs, ' ns')}

[3] GPU / PCIe: PRESET Y ANCHO PHY
${data.gpu.name} | ${data.gpu.vramGb} GB ${data.gpu.vramType}
${data.gpu.generation} ${data.gpu.lanes} | ${data.gpu.bandwidthGBs} GB/s decimales por dirección tras 128b/130b, antes de overhead TLP/DLLP
Penalización por saturación = ${shown(data.gpu.saturationRiskPct, ' %')} (no inferida del ancho PHY)

[4] TÉRMICA DEL HOST
CPU = ${shown(data.thermal.cpuTemp, ' °C')} | VRM = ${shown(data.thermal.vrmTemp, ' °C')}
Throttling = ${shown(data.thermal.isThrottling)} | OTP = ${shown(data.thermal.isOtpCutoff)}
TIM = ${shown(data.thermal.pasteDegradationIndex)} | ${data.thermal.pasteLifeCycle}

[5] RENDIMIENTO Y A/B
Objetivo de escenario = ${data.performance.targetFps} FPS (entrada, no medición)
1% low = ${shown(data.performance.onePercentLowFps, ' FPS')} | Delta = ${shown(data.performance.onePercentDeltaPct, ' %')} | Pico frametime = ${shown(data.performance.spikeFrametimeMs, ' ms')}
${data.abExperiment.protocol}

[6] REGISTRO ADJUNTO (SEPARADO DEL ESCENARIO)
${p ? `Origen = ${p.recordOrigin ?? 'LEGACY_UNVERIFIED'} | Provenance = ${p.provenance ?? 'UNKNOWN'} | machineId = ${p.machineId ?? 'NO ACREDITADO'}
CPU = ${p.cpuModel ?? 'UNKNOWN'} | GPU = ${p.gpuModel ?? 'UNKNOWN'} | RAM = ${shown(p.ramTotalGB ?? p.ramCapacityGb ?? p.ramSizeGb, ' GB')} @ ${shown(p.ramConfiguredClockMhz ?? p.ramSpeedMhz, ' MT/s')}
Canales = ${shown(p.ramChannels)} | Capturado = ${p.capturedAt ?? 'UNKNOWN'}` : 'NINGUNO'}

INTEGRIDAD DEL PAYLOAD CANÓNICO (NO FIRMA PERICIAL)
SHA-256 = ${data.sha256Hash}
Alcance = ${data.schemaVersion}, excluyendo únicamente el propio campo sha256Hash.
================================================================================`;
}
