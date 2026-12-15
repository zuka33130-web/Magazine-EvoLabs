import type { SystemSnapshot } from '../evoDataCore/types/system.types';
import { canonicalizeDataProvenance, type DataProvenance, type UniversalDataField } from '../evoDataCore/types/provenance.types';
import { hasAgentPhysicalIdentity } from './physicalIdentity';
import type { DigitalTwinFrame } from '../components/evoLabCore/services/digitalTwin/types';
import {
  EVO_SIMULATION_ENGINE_ID,
  EVO_SIMULATION_ENGINE_VERSION,
  type OperatingEnvironmentMode,
  type TelemetryProvenance,
  type TelemetrySample,
  type TelemetryValidity,
} from './contracts';

export const UNIFIED_METRIC_IDS = [
  'cpu.usage', 'cpu.clock', 'cpu.temperature',
  'gpu.usage', 'gpu.temperature', 'gpu.vramUsed',
  'ram.used', 'ram.pressure',
  'storage.activity', 'storage.read', 'storage.write', 'storage.readLatency', 'storage.writeLatency',
  'network.receive', 'network.send',
  'cooling.fan', 'psu.load', 'psu.headroom',
  'pcie.throughput', 'kernel.dpcLatency', 'display.fps', 'display.frametimeJitter',
] as const;
export type UnifiedMetricId = typeof UNIFIED_METRIC_IDS[number];

export interface UnifiedProcessReading {
  pid: number | null;
  name: string;
  cpuPercent: number | null;
  workingSetBytes: number | null;
  provenance: TelemetryProvenance;
}

export interface UnifiedServiceReading {
  name: string;
  state: string | null;
  startMode: string | null;
  provenance: TelemetryProvenance;
}

export interface UnifiedSubsystemReading {
  id: string;
  status: 'OPERATIVO' | 'DEGRADADO' | 'ANOMALÍA' | 'FALLO_CRÍTICO' | 'UNKNOWN';
  label: string;
  provenance: TelemetryProvenance;
  detail: string;
}

export interface UnifiedTelemetryFrame {
  mode: OperatingEnvironmentMode;
  machineId: string;
  scenarioId: string;
  /** Full canonical scenario hash; equal IDs with different inputs are not comparable. */
  scenarioHash: string;
  seed: string | null;
  sessionId: string;
  agentSessionId: string | null;
  sequence: number;
  capturedAtUtc: string;
  engineId: string;
  engineVersion: string;
  samples: Record<UnifiedMetricId, TelemetrySample<number>>;
  processes: UnifiedProcessReading[];
  services: UnifiedServiceReading[];
  subsystems: UnifiedSubsystemReading[];
  /** Present only in SIMULATED; retains events, limits and thermal state for Lab Core/Twin. */
  digitalTwinFrame: DigitalTwinFrame | null;
  notes: string[];
}

export interface TelemetryEnvelope {
  machineId: string;
  scenarioId: string;
  sessionId: string;
  agentSessionId?: string | null;
  sequence: number;
  observedAtUtc: string;
  engineId?: string;
  engineVersion?: string;
}

export function unknownTelemetrySample(
  metricId: UnifiedMetricId,
  unit: string,
  envelope: TelemetryEnvelope,
  error = 'METRIC_NOT_PROVIDED',
  source = 'UNKNOWN',
): TelemetrySample<number> {
  return {
    metricId, value: null, unit, observedAtUtc: envelope.observedAtUtc,
    sessionId: envelope.sessionId, ...(envelope.agentSessionId ? { agentSessionId: envelope.agentSessionId } : {}),
    sequence: envelope.sequence, machineId: envelope.machineId, scenarioId: envelope.scenarioId,
    engineId: envelope.engineId || EVO_SIMULATION_ENGINE_ID,
    engineVersion: envelope.engineVersion || EVO_SIMULATION_ENGINE_VERSION,
    provenance: 'UNKNOWN', validity: 'UNKNOWN', source, method: 'NONE', derivedFrom: [], error,
  };
}

export function simulatedTelemetrySample(
  metricId: UnifiedMetricId,
  value: number | null,
  unit: string,
  method: string,
  envelope: TelemetryEnvelope,
  derivedFrom: string[] = [],
  validity: TelemetryValidity = value === null ? 'UNKNOWN' : 'VALID',
): TelemetrySample<number> {
  const finite = value !== null && Number.isFinite(value);
  return {
    metricId, value: finite ? value : null, unit, observedAtUtc: envelope.observedAtUtc,
    sessionId: envelope.sessionId, ...(envelope.agentSessionId ? { agentSessionId: envelope.agentSessionId } : {}),
    sequence: envelope.sequence, machineId: envelope.machineId, scenarioId: envelope.scenarioId,
    engineId: envelope.engineId || EVO_SIMULATION_ENGINE_ID,
    engineVersion: envelope.engineVersion || EVO_SIMULATION_ENGINE_VERSION,
    provenance: finite ? 'SIMULATED' : 'UNKNOWN', validity: finite ? validity : 'UNKNOWN',
    source: finite ? `model:${EVO_SIMULATION_ENGINE_ID}@${EVO_SIMULATION_ENGINE_VERSION}` : 'UNKNOWN',
    method: finite ? method : 'INSUFFICIENT_MODEL_INPUT', derivedFrom: finite ? derivedFrom : [],
    error: finite ? null : 'SIMULATION_INPUT_UNKNOWN',
  };
}

export function dataCoreProvenance(provenance: DataProvenance): TelemetryProvenance {
  switch (provenance) {
    case 'MEASURED':
    case 'AGENT_REPORTED':
    case 'DETECTED':
    case 'SYSTEM_REPORTED': return 'AGENT_REPORTED';
    case 'BROWSER_REPORTED': return 'BROWSER_REPORTED';
    case 'DERIVED':
    case 'CALCULATED': return 'DERIVED';
    case 'USER_ENTERED': return 'USER_ENTERED';
    case 'SIMULATED': return 'SIMULATED';
    default: return 'UNKNOWN';
  }
}

const METRIC_UNITS: Record<UnifiedMetricId, string> = {
  'cpu.usage': '%', 'cpu.clock': 'MHz', 'cpu.temperature': '°C',
  'gpu.usage': '%', 'gpu.temperature': '°C', 'gpu.vramUsed': 'GiB',
  'ram.used': 'GiB', 'ram.pressure': '%',
  'storage.activity': '%', 'storage.read': 'MB/s', 'storage.write': 'MB/s',
  'storage.readLatency': 'ms', 'storage.writeLatency': 'ms',
  'network.receive': 'Mb/s', 'network.send': 'Mb/s',
  'cooling.fan': '%', 'psu.load': 'W', 'psu.headroom': 'W',
  'pcie.throughput': 'GB/s', 'kernel.dpcLatency': 'µs', 'display.fps': 'FPS', 'display.frametimeJitter': 'ms',
};

function trustedAgentField(field: UniversalDataField | undefined, evaluationAtMs: number): boolean {
  if (!field || field.value === null || field.validity !== 'VALID' || field.physicallyEligible === false) return false;
  if (!/^(cim:|node:|evo-agent:|derived:(?:cim:|node:|evo-agent:|Get-Process))/.test(field.source)) return false;
  if (field.timingStatus === 'STALE') return false;
  if (field.expiresAtUtc) {
    const expires = Date.parse(field.expiresAtUtc);
    if (!Number.isFinite(expires) || expires <= evaluationAtMs) return false;
  }
  const canonical = canonicalizeDataProvenance(field.provenance);
  if (canonical === 'AGENT_REPORTED' || canonical === 'MEASURED') return true;
  if (canonical !== 'DERIVED') return false;
  const lineage = field.lineageProvenances || [];
  return Boolean(field.derivedFrom?.length && field.derivationMethod && lineage.length > 0
    && lineage.every(item => item === 'AGENT_REPORTED' || item === 'MEASURED' || item === 'DERIVED'));
}

function fromField(
  metricId: UnifiedMetricId,
  field: UniversalDataField<number> | undefined,
  envelope: TelemetryEnvelope,
  options: {
    convert?: (value: number) => number;
    conversionMethod?: string;
    derivedFrom?: string[];
    evaluationAtMs: number;
  },
): TelemetrySample<number> {
  if (!field || field.value === null || !Number.isFinite(field.value) || field.validity !== 'VALID') {
    const unknown = unknownTelemetrySample(metricId, METRIC_UNITS[metricId], envelope, field?.errorMessage || 'METRIC_NOT_PROVIDED', field?.source || 'UNKNOWN');
    return { ...unknown, validity: field?.validity || 'UNAVAILABLE' };
  }
  const provenance = dataCoreProvenance(field.provenance);
  if (!trustedAgentField(field, options.evaluationAtMs)) {
    const expired = Boolean(field.expiresAtUtc && Date.parse(field.expiresAtUtc) <= options.evaluationAtMs) || field.timingStatus === 'STALE';
    const derivedEvidenceMissing = canonicalizeDataProvenance(field.provenance) === 'DERIVED'
      && !(field.derivedFrom?.length && field.derivationMethod && field.lineageProvenances?.length);
    const reason = expired ? 'STALE_CAPTURE'
      : derivedEvidenceMissing ? 'DERIVATION_EVIDENCE_INSUFFICIENT'
      : 'UNACCEPTABLE_PHYSICAL_PROVENANCE';
    return unknownTelemetrySample(metricId, METRIC_UNITS[metricId], envelope, reason, field.source || 'UNKNOWN');
  }
  const value = options.convert ? options.convert(field.value) : field.value;
  if (!Number.isFinite(value)) return unknownTelemetrySample(metricId, METRIC_UNITS[metricId], envelope, 'UNIT_CONVERSION_INVALID', field.source);
  const upstream = field.derivedFrom || options.derivedFrom || [];
  const converted = Boolean(options.convert);
  return {
    metricId, value, unit: METRIC_UNITS[metricId], observedAtUtc: field.capturedAtUtc,
    sessionId: field.sessionId || envelope.sessionId,
    ...(envelope.agentSessionId ? { agentSessionId: envelope.agentSessionId } : {}),
    sequence: field.sequence ?? envelope.sequence, machineId: envelope.machineId, scenarioId: envelope.scenarioId,
    engineId: 'EVO_DATACORE_ADAPTER', engineVersion: '1.0.0', provenance: converted ? 'DERIVED' : provenance, validity: 'VALID',
    source: field.source,
    method: converted ? `${field.derivationMethod || 'AGENT_QUERY'} → ${options.conversionMethod || 'unit-conversion'}`
      : provenance === 'DERIVED' ? field.derivationMethod || field.source : 'AGENT_QUERY',
    derivedFrom: converted ? [field.id, ...upstream] : upstream,
    error: null,
  };
}

/** Strict REAL adapter: never falls back to the simulation engine. */
export function unifiedFrameFromDataCore(
  snapshot: SystemSnapshot | null,
  machineId: string,
  scenarioId: string,
  fallbackSessionId: string,
  fallbackAtUtc = new Date().toISOString(),
  experimentalIdentity: { scenarioHash?: string; seed?: string | null } = {},
): UnifiedTelemetryFrame {
  const telemetry = snapshot?.telemetry || null;
  const envelope: TelemetryEnvelope = {
    machineId, scenarioId,
    sessionId: telemetry?.sessionId || snapshot?.sessionId || fallbackSessionId,
    agentSessionId: telemetry?.agentSessionId && telemetry.agentSessionId !== 'UNKNOWN' ? telemetry.agentSessionId : null,
    sequence: telemetry?.sequence || snapshot?.sequence || 0,
    observedAtUtc: telemetry?.capturedAtUtc || snapshot?.capturedAtUtc || fallbackAtUtc,
    engineId: 'EVO_DATACORE_ADAPTER', engineVersion: '1.0.0',
  };
  const parsedEvaluation = Date.parse(fallbackAtUtc);
  const evaluationAtMs = Number.isFinite(parsedEvaluation) ? parsedEvaluation : Date.now();
  const identityBound = Boolean(snapshot?.hardware?.canonicalMachine && hasAgentPhysicalIdentity(snapshot.hardware.canonicalMachine) && snapshot.hardware.canonicalMachine.id === machineId);
  const initialError = snapshot && !identityBound ? 'MACHINE_IDENTITY_UNBOUND' : undefined;
  const samples = Object.fromEntries(UNIFIED_METRIC_IDS.map(id => [id, unknownTelemetrySample(id, METRIC_UNITS[id], envelope, initialError)])) as UnifiedTelemetryFrame['samples'];
  if (telemetry && snapshot && identityBound) {
    samples['cpu.usage'] = fromField('cpu.usage', telemetry.cpu.totalPercent, envelope, { evaluationAtMs });
    samples['cpu.clock'] = fromField('cpu.clock', telemetry.cpu.clockSpeedMhz, envelope, { evaluationAtMs });
    samples['cpu.temperature'] = fromField('cpu.temperature', telemetry.temperatures.cpuPackageCelsius, envelope, { evaluationAtMs });
    samples['gpu.temperature'] = fromField('gpu.temperature', telemetry.temperatures.gpuCoreCelsius, envelope, { evaluationAtMs });
    samples['ram.used'] = fromField('ram.used', telemetry.memory.usedBytes, envelope, { convert: value => value / 1073741824, conversionMethod: 'bytes/2^30', derivedFrom: ['memory.physical', 'memory.available'], evaluationAtMs });
    samples['ram.pressure'] = fromField('ram.pressure', telemetry.memory.pressurePercent, envelope, { derivedFrom: ['memory.used', 'memory.physical'], evaluationAtMs });
    samples['storage.activity'] = fromField('storage.activity', telemetry.disk.activityPercent, envelope, { evaluationAtMs });
    samples['storage.read'] = fromField('storage.read', telemetry.disk.readBytesPerSec, envelope, { convert: value => value / 1_000_000, conversionMethod: '(bytes/s)/10^6', evaluationAtMs });
    samples['storage.write'] = fromField('storage.write', telemetry.disk.writeBytesPerSec, envelope, { convert: value => value / 1_000_000, conversionMethod: '(bytes/s)/10^6', evaluationAtMs });
    samples['storage.readLatency'] = fromField('storage.readLatency', telemetry.disk.readLatencyMs, envelope, { derivedFrom: ['disk.readLatency.counterEvidence'], evaluationAtMs });
    samples['storage.writeLatency'] = fromField('storage.writeLatency', telemetry.disk.writeLatencyMs, envelope, { derivedFrom: ['disk.writeLatency.counterEvidence'], evaluationAtMs });
    if (snapshot.network) {
      samples['network.receive'] = fromField('network.receive', snapshot.network.receiveBytesPerSec, envelope, { convert: value => value * 8 / 1_000_000, conversionMethod: '(bytes/s)*8/10^6', evaluationAtMs });
      samples['network.send'] = fromField('network.send', snapshot.network.sendBytesPerSec, envelope, { convert: value => value * 8 / 1_000_000, conversionMethod: '(bytes/s)*8/10^6', evaluationAtMs });
    }
  }
  const processes: UnifiedProcessReading[] = identityBound ? (snapshot?.processes?.items || []).map(item => {
    const cpuValid = trustedAgentField(item.cpuPercent, evaluationAtMs);
    const ramValid = trustedAgentField(item.workingSetBytes, evaluationAtMs);
    return {
      pid: item.pid, name: item.name,
      cpuPercent: cpuValid ? item.cpuPercent.value as number : null,
      workingSetBytes: ramValid ? item.workingSetBytes.value as number : null,
      provenance: cpuValid || ramValid ? 'AGENT_REPORTED' : 'UNKNOWN',
    };
  }) : [];
  const services: UnifiedServiceReading[] = identityBound ? (snapshot?.services?.items || []).map(item => {
    const stateValid = trustedAgentField(item.state, evaluationAtMs);
    const modeValid = trustedAgentField(item.startMode, evaluationAtMs);
    return {
      name: item.name,
      state: stateValid ? item.state.value as string : null,
      startMode: modeValid ? item.startMode.value as string : null,
      provenance: stateValid || modeValid ? 'AGENT_REPORTED' : 'UNKNOWN',
    };
  }) : [];
  const verifiedServices = services.filter(service => service.provenance === 'AGENT_REPORTED').length;
  const physicalSample = (id: UnifiedMetricId) => samples[id].provenance === 'AGENT_REPORTED' || samples[id].provenance === 'DERIVED';
  const subsystems: UnifiedSubsystemReading[] = [
    { id: 'cpu', status: physicalSample('cpu.usage') ? 'OPERATIVO' : 'UNKNOWN', label: 'CPU / memoria del host', provenance: samples['cpu.usage'].provenance, detail: physicalSample('cpu.usage') ? 'Contadores reportados por EVO Local Agent.' : 'Sin muestra física válida en esta captura.' },
    { id: 'storage', status: physicalSample('storage.activity') ? 'OPERATIVO' : 'UNKNOWN', label: 'Almacenamiento agregado', provenance: samples['storage.activity'].provenance, detail: 'CIM _Total agrega discos; no certifica SMART ni salud física.' },
    { id: 'network', status: physicalSample('network.receive') || physicalSample('network.send') ? 'OPERATIVO' : 'UNKNOWN', label: 'Interfaces de red', provenance: samples['network.receive'].provenance, detail: 'Contadores agregados del agente; no equivalen a prueba de Internet.' },
    { id: 'gpu', status: 'UNKNOWN', label: 'GPU / PCIe', provenance: 'UNKNOWN', detail: 'El protocolo actual no entrega carga GPU ni throughput PCIe físico.' },
    { id: 'kernel', status: 'UNKNOWN', label: 'DPC / frametime', provenance: 'UNKNOWN', detail: 'DPC/ISR y frametime requieren ETW/PresentMon o instrumental no conectado.' },
    { id: 'services', status: verifiedServices ? 'OPERATIVO' : 'UNKNOWN', label: 'Servicios Windows', provenance: verifiedServices ? 'AGENT_REPORTED' : 'UNKNOWN', detail: verifiedServices ? `${verifiedServices}/${services.length} servicios CIM con estado elegible.` : 'Inventario de servicios no disponible o sin identidad física vinculada.' },
  ];
  return {
    mode: 'REAL', machineId, scenarioId,
    scenarioHash: experimentalIdentity.scenarioHash || `unbound:${scenarioId}`,
    seed: experimentalIdentity.seed ?? null,
    sessionId: envelope.sessionId, agentSessionId: envelope.agentSessionId || null,
    sequence: envelope.sequence, capturedAtUtc: envelope.observedAtUtc, engineId: 'EVO_DATACORE_ADAPTER', engineVersion: '1.0.0',
    samples, processes, services, subsystems, digitalTwinFrame: null,
    notes: [
      'REAL: sólo campos válidos de DataCore/EVO Local Agent; no se completa con simulación.',
      'GPU, DPC, jitter, PCIe, PSU y ventiladores permanecen UNKNOWN mientras el agente no exponga esos proveedores.',
      ...(!identityBound && snapshot ? ['MACHINE_IDENTITY_UNBOUND: la telemetría no se atribuye a una máquina distinta o no acreditada.'] : []),
    ],
  };
}

export function emptyUnifiedTelemetryFrame(
  mode: OperatingEnvironmentMode,
  machineId: string,
  scenarioId: string,
  sessionId: string,
  atUtc = new Date().toISOString(),
  experimentalIdentity: { scenarioHash?: string; seed?: string | null } = {},
): UnifiedTelemetryFrame {
  const envelope = { machineId, scenarioId, sessionId, sequence: 0, observedAtUtc: atUtc };
  return {
    mode, machineId, scenarioId,
    scenarioHash: experimentalIdentity.scenarioHash || `unbound:${scenarioId}`,
    seed: experimentalIdentity.seed ?? null,
    sessionId, agentSessionId: null, sequence: 0, capturedAtUtc: atUtc,
    engineId: mode === 'SIMULATED' ? EVO_SIMULATION_ENGINE_ID : 'EVO_DATACORE_ADAPTER',
    engineVersion: mode === 'SIMULATED' ? EVO_SIMULATION_ENGINE_VERSION : '1.0.0',
    samples: Object.fromEntries(UNIFIED_METRIC_IDS.map(id => [id, unknownTelemetrySample(id, METRIC_UNITS[id], envelope)])) as UnifiedTelemetryFrame['samples'],
    processes: [], services: [], subsystems: [], digitalTwinFrame: null,
    notes: ['Todavía no hay una captura válida para este entorno.'],
  };
}

export { METRIC_UNITS as UNIFIED_METRIC_UNITS };
