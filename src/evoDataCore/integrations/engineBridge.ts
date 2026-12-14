// ============================================================================
// EVO DATA CORE V1 — EXISTING ENGINES COMPATIBILITY BRIDGE
// Progressive non-breaking integration layer connecting EvoDataCore snapshots
// to Baseline, Bottleneck, Compatibility, Optimization, Thermal, Workload,
// Integrity, and Observability engines without rewriting those engines.
// ============================================================================

import type {
  BuildComponentItem,
  BuildSessionData,
  CompatibilityReport,
  EpistemicProvenance,
  Machine,
  ThermalCausalReport,
  WorkloadTarget,
} from '../../components/evoLabCore/types';
import {
  BaselineEngine,
  type BaselineMetricReading,
  type BaselineSnapshot,
} from '../../components/evoLabCore/services/baselineEngine';
import {
  BottleneckEngine,
  type BottleneckFinding,
  type WorkloadProfile,
} from '../../components/evoLabCore/services/bottleneckEngine';
import { DeterministicCompatibilityEngine } from '../../components/evoLabCore/services/compatibilityEngine';
import {
  OptimizationEngine,
  type OptimizationExperiment,
} from '../../components/evoLabCore/services/optimizationEngine';
import { ThermalCausalityEngine } from '../../components/evoLabCore/services/thermalCausalityEngine';
import {
  PRESET_WORKLOAD_TARGETS,
  WorkloadEngine,
  type WorkloadAuditReport,
} from '../../components/evoLabCore/services/workloadEngine';
import type {
  DiscrepancyItem,
  LiveScanIntegrityResult,
} from '../../components/evoLabCore/services/telemetryIntegrityService';
import { classifyEvoCaptureError, type EvoCaptureErrorCode } from '../../components/evoLabCore/services/evoAgentClient';
import { MachineAdapter } from '../../components/evoLabCore/services/machineAdapter';
import { physicalHardwarePassportRejection, PHYSICAL_PASSPORT_MAX_AGE_MS, PHYSICAL_PASSPORT_MAX_CLOCK_SKEW_MS } from '../../services/hardwareRecordStorage';
import { canonicalizeDataProvenance, type DataProvenance, type UniversalDataField } from '../types/provenance.types';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type { TelemetryCategorySnapshot } from '../types/telemetry.types';
import type { SystemSnapshot } from '../types/system.types';

export function toEpistemicProvenance(provenance: DataProvenance): EpistemicProvenance {
  switch (provenance) {
    case 'MEASURED':
      return 'MEASURED';
    case 'AGENT_REPORTED':
    case 'SYSTEM_REPORTED':
      return 'SYSTEM_REPORTED';
    case 'DETECTED':
      return 'DETECTED';
    case 'USER_ENTERED':
      return 'USER_ENTERED';
    case 'BROWSER_REPORTED':
      return 'BROWSER_REPORTED';
    case 'DERIVED':
    case 'CALCULATED':
      return 'DERIVED';
    case 'ESTIMATED':
      return 'ESTIMATED';
    case 'SIMULATED':
      return 'SIMULATED';
    default:
      return 'UNKNOWN';
  }
}

export function hardwareSnapshotToMachine(
  hardware: HardwareCategorySnapshot | null | undefined
): Machine | null {
  return hardware?.canonicalMachine ?? null;
}

export function buildComponentsInputFromHardware(
  hardware: HardwareCategorySnapshot | null | undefined
): BuildSessionData['selectedComponents'] {
  const machine = hardwareSnapshotToMachine(hardware);
  if (!machine) return {};

  const components: BuildSessionData['selectedComponents'] = {};

  if (machine.cpu.model && machine.cpu.model !== 'UNKNOWN') {
    components.cpu = {
      id: 'dc-cpu',
      subsystem: 'cpu',
      model: machine.cpu.model,
      specsSummary: [
        machine.cpu.socket !== 'UNKNOWN' ? `Socket: ${machine.cpu.socket}` : '',
        machine.cpu.cores > 0 ? `${machine.cpu.cores} Cores` : '',
        machine.cpu.tdpW > 0 ? `${machine.cpu.tdpW}W TDP` : '',
        machine.cpu.hasIGPU ? 'iGPU' : '',
      ]
        .filter(Boolean)
        .join(' · '),
      valueRating: 'BALANCED',
      valueRationale: `Origen EvoDataCore (${machine.cpu.provenance})`,
    };
  }

  if (machine.motherboard.model && machine.motherboard.model !== 'UNKNOWN') {
    components.motherboard = {
      id: 'dc-motherboard',
      subsystem: 'motherboard',
      model: machine.motherboard.model,
      specsSummary: [
        machine.motherboard.socket !== 'UNKNOWN' ? `Socket: ${machine.motherboard.socket}` : '',
        machine.motherboard.ramType !== 'UNKNOWN' ? machine.motherboard.ramType : '',
        machine.motherboard.formFactor !== 'UNKNOWN' ? machine.motherboard.formFactor : '',
      ]
        .filter(Boolean)
        .join(' · '),
      valueRating: 'BALANCED',
      valueRationale: `Origen EvoDataCore (${machine.motherboard.provenance})`,
    };
  }

  if (machine.ram.sizeGb > 0) {
    components.ram = {
      id: 'dc-ram',
      subsystem: 'ram',
      model: `${machine.ram.sizeGb}GB ${machine.ram.type !== 'UNKNOWN' ? machine.ram.type : ''} ${machine.ram.configuredSpeedMts > 0 ? `${machine.ram.configuredSpeedMts} MT/s` : ''}`.trim(),
      specsSummary: [
        `${machine.ram.sizeGb}GB`,
        machine.ram.type !== 'UNKNOWN' ? machine.ram.type : '',
        machine.ram.configuredSpeedMts > 0 ? `${machine.ram.configuredSpeedMts} MT/s` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      valueRating: 'BALANCED',
      valueRationale: `Origen EvoDataCore (${machine.ram.provenance})`,
    };
  }

  if (machine.gpu.model && machine.gpu.model !== 'UNKNOWN') {
    components.gpu = {
      id: 'dc-gpu',
      subsystem: 'gpu',
      model: machine.gpu.model,
      specsSummary: [
        machine.gpu.vramGb > 0 ? `${machine.gpu.vramGb} GB` : '',
        machine.gpu.powerW > 0 ? `${machine.gpu.powerW}W` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      valueRating: 'BALANCED',
      valueRationale: `Origen EvoDataCore (${machine.gpu.provenance})`,
    };
  }

  if (machine.storage.model && machine.storage.model !== 'UNKNOWN') {
    components.storage = {
      id: 'dc-storage',
      subsystem: 'storage',
      model: machine.storage.model,
      specsSummary: [
        machine.storage.type !== 'UNKNOWN' ? machine.storage.type : '',
        machine.storage.capacityGb > 0 ? `${machine.storage.capacityGb} GB` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      valueRating: 'BALANCED',
      valueRationale: `Origen EvoDataCore (${machine.storage.provenance})`,
    };
  }

  return components;
}

function fieldToBaselineReading(
  subsystem: BaselineMetricReading['subsystem'],
  label: string,
  field: UniversalDataField<number>,
  notes: string
): BaselineMetricReading {
  const canonical = canonicalizeDataProvenance(field.provenance);
  const isUnknown = field.value === null || field.validity !== 'VALID' || field.timingStatus === 'LATE' || field.physicallyEligible === false
    || !['AGENT_REPORTED', 'MEASURED', 'DERIVED'].includes(canonical);
  return {
    subsystem,
    label,
    value: isUnknown ? 'UNKNOWN' : field.value!,
    unit: field.unit,
    provenance: toEpistemicProvenance(field.provenance),
    source: field.source,
    confidencePct: null, // a single field read has no statistical confidence interval
    status: isUnknown ? 'UNKNOWN' : 'OBSERVED',
    notes: isUnknown ? `${notes} (${field.errorMessage || 'NO_DISPONIBLE'})` : notes,
  };
}

export interface DataCoreBaselineBridgeResult {
  machine: Machine | null;
  baseline: BaselineSnapshot | null;
  liveReadings: BaselineMetricReading[];
  thermalSensorsAvailable: boolean;
}

export function captureBaselineFromDataCore(
  snapshot: SystemSnapshot | null
): DataCoreBaselineBridgeResult {
  const machine = hardwareSnapshotToMachine(snapshot?.hardware);
  const baseline = machine ? BaselineEngine.captureBaseline(machine) : null;
  const telemetry: TelemetryCategorySnapshot | null = snapshot?.telemetry ?? null;
  const liveReadings: BaselineMetricReading[] = [];

  if (telemetry) {
    liveReadings.push(
      fieldToBaselineReading(
        'cpu',
        'Uso Total de CPU (En Vivo)',
        telemetry.cpu.totalPercent,
        'Lectura en tiempo real desde EvoDataCore'
      ),
      fieldToBaselineReading(
        'ram',
        'Presión de Memoria Física',
        telemetry.memory.pressurePercent,
        'Presión instantánea de memoria Windows'
      ),
      fieldToBaselineReading(
        'storage',
        'Actividad de Disco Físico',
        telemetry.disk.activityPercent,
        'Actividad medida por contador de rendimiento'
      ),
      fieldToBaselineReading(
        'thermal',
        'Temperatura CPU Package',
        telemetry.temperatures.cpuPackageCelsius,
        'Sensor térmico de encapsulado CPU'
      )
    );
  }

  const thermalSensorsAvailable = Boolean(
    telemetry &&
      ([telemetry.temperatures.cpuPackageCelsius, telemetry.temperatures.gpuCoreCelsius].some(field =>
        field.value !== null && field.validity === 'VALID' && field.physicallyEligible !== false))
  );

  if (baseline && liveReadings.length > 0) {
    baseline.readings = [...baseline.readings, ...liveReadings];
  }

  return {
    machine,
    baseline,
    liveReadings,
    thermalSensorsAvailable,
  };
}

export function analyzeBottlenecksFromDataCore(
  snapshot: SystemSnapshot | null,
  workload: WorkloadProfile
): { machine: Machine | null; findings: BottleneckFinding[] } {
  const machine = hardwareSnapshotToMachine(snapshot?.hardware);
  if (!machine) {
    return { machine: null, findings: [] };
  }
  return {
    machine,
    findings: BottleneckEngine.analyzeBottlenecks(machine, workload),
  };
}

export function evaluateCompatibilityFromDataCore(
  snapshot: SystemSnapshot | null,
  overrides?: Partial<BuildSessionData['selectedComponents']>
): {
  components: BuildSessionData['selectedComponents'];
  report: CompatibilityReport | null;
} {
  const baseComponents = buildComponentsInputFromHardware(snapshot?.hardware);
  const components: BuildSessionData['selectedComponents'] = {
    ...baseComponents,
    ...(overrides || {}),
  };

  if (Object.keys(components).length === 0) {
    return { components, report: null };
  }

  const engine = new DeterministicCompatibilityEngine();
  return {
    components,
    report: engine.evaluateCompatibility(components),
  };
}

export function getOptimizationExperimentsFromDataCore(
  snapshot: SystemSnapshot | null
): OptimizationExperiment[] {
  const machine = hardwareSnapshotToMachine(snapshot?.hardware);
  if (!machine) return [];
  return OptimizationEngine.getAvailableExperiments(machine);
}

export interface DataCoreThermalBridgeResult {
  machine: Machine | null;
  report: ThermalCausalReport | null;
  cpuTemperature: UniversalDataField<number> | null;
  gpuTemperature: UniversalDataField<number> | null;
}

export function analyzeThermalCausalityFromDataCore(
  snapshot: SystemSnapshot | null,
  answers: Record<string, string> = {},
  completedTests: Record<string, any> = {}
): DataCoreThermalBridgeResult {
  const machine = hardwareSnapshotToMachine(snapshot?.hardware);
  const cpuTemperature =
    snapshot?.telemetry?.temperatures.cpuPackageCelsius ??
    snapshot?.hardware?.temperatures.cpuPackageCelsius ??
    null;
  const gpuTemperature =
    snapshot?.telemetry?.temperatures.gpuCoreCelsius ??
    snapshot?.hardware?.temperatures.gpuCoreCelsius ??
    null;

  if (!machine) {
    return {
      machine: null,
      report: null,
      cpuTemperature,
      gpuTemperature,
    };
  }

  const report = ThermalCausalityEngine.analyzeMachineThermalCausality(
    machine,
    answers,
    completedTests
  );

  const validCurrentCpuSample = cpuTemperature
    && cpuTemperature.validity === 'VALID'
    && typeof cpuTemperature.value === 'number'
    && Number.isFinite(cpuTemperature.value)
    && canonicalizeDataProvenance(cpuTemperature.provenance) === 'MEASURED'
    && cpuTemperature.physicallyEligible !== false
    && cpuTemperature.unit === '°C'
    && Boolean(cpuTemperature.source?.trim()) && cpuTemperature.source !== 'UNKNOWN';
  if (validCurrentCpuSample && cpuTemperature) {
    report.historicalTelemetryStatus = 'CURRENT_SAMPLE_ONLY';
    report.reconstructionBasis.unshift(
      `Muestra instantánea CPU (no historial ni diagnóstico): ${cpuTemperature.value} ${cpuTemperature.unit} · ${cpuTemperature.provenance} (${cpuTemperature.source})`
    );
  } else {
    report.historicalTelemetryStatus = 'NOT_AVAILABLE';
    report.reconstructionBasis.push(
      `Serie térmica histórica CPU: NOT_AVAILABLE; muestra actual UNKNOWN (${cpuTemperature?.errorMessage || cpuTemperature?.validity || 'sin muestra atribuida'}; causa/driver no inferidos)`
    );
  }

  return {
    machine,
    report,
    cpuTemperature,
    gpuTemperature,
  };
}

export function evaluateWorkloadsFromDataCore(
  snapshot: SystemSnapshot | null,
  targets: WorkloadTarget[] = PRESET_WORKLOAD_TARGETS
): WorkloadAuditReport[] {
  const components = buildComponentsInputFromHardware(snapshot?.hardware);
  if (!components.cpu && !components.ram && !components.gpu) {
    return [];
  }
  return WorkloadEngine.evaluateWorkloads(
    components,
    targets,
    snapshot?.hardware?.canonicalMachine?.displayDetailed
  );
}

export function evaluateIntegrityFromDataCore(
  hardware: HardwareCategorySnapshot | null,
  nowMs: number = Date.now()
): LiveScanIntegrityResult {
  // Report evaluation time when no source capture exists; never expose it as a measurement timestamp.
  const capturedMs = hardware ? Date.parse(hardware.capturedAtUtc) : Number.NaN;
  const timestamp = Number.isFinite(capturedMs) ? new Date(capturedMs).toISOString() : (Number.isFinite(nowMs) ? new Date(nowMs).toISOString() : new Date().toISOString());
  const hasCandidate = Boolean(hardware?.agentConnected && hardware.canonicalMachine);
  const passport = hasCandidate ? MachineAdapter.toHardwarePassport(hardware!.canonicalMachine!, nowMs) : null;
  const passportRejection = hasCandidate ? (passport ? physicalHardwarePassportRejection(passport, nowMs) : 'PHYSICAL_PASSPORT_INVALID') : null;
  const envelopeRejection = hasCandidate
    ? hardware!.error?.split(' · ').find(part => part && part !== 'THERMAL_PAYLOAD_REJECTED_WITHOUT_SENSOR_EVIDENCE') || null
    : null;
  const temporalRejection = !hasCandidate ? null
    : !Number.isFinite(nowMs) ? 'INVALID_TEMPORAL_EVALUATION_CONTEXT'
    : !Number.isFinite(capturedMs) ? 'INVALID_HARDWARE_TIMESTAMP'
    : capturedMs - nowMs > PHYSICAL_PASSPORT_MAX_CLOCK_SKEW_MS ? 'INVALID_HARDWARE_TIMESTAMP_CLOCK_SKEW'
    : nowMs - capturedMs > PHYSICAL_PASSPORT_MAX_AGE_MS ? 'STALE_CAPTURE' : null;
  const rejection = envelopeRejection || temporalRejection || passportRejection;
  if (!hasCandidate || rejection) {
    const reason = rejection || hardware?.error || 'EVO Local Agent no conectado en EvoDataCore.';
    const code: EvoCaptureErrorCode = classifyEvoCaptureError(reason, hardware?.agentConnected ? undefined : null);
    return {
      machine: null,
      status: 'UNAVAILABLE',
      discrepancies: [
        {
          subsystem: 'CPU',
          field: 'model',
          detectedValue: 'UNKNOWN',
          status: 'ABSENT_MARKED_UNKNOWN',
          reason,
        },
      ],
      integrityScore: 0,
      timestamp,
      sourceEndpoint: 'evo-data-core://hardware',
      rawPayload: hardware || { error: 'HARDWARE_UNAVAILABLE' },
      code,
      error: code,
      message: reason,
    };
  }

  const fields = Object.values(hardware.fields);
  const discrepancies: DiscrepancyItem[] = fields.map((field) => {
    const sub: DiscrepancyItem['subsystem'] = field.id.includes('.cpu.')
      ? 'CPU'
      : field.id.includes('.gpu.')
      ? 'GPU'
      : field.id.includes('.ram.')
      ? 'RAM'
      : field.id.includes('.storage.')
      ? 'STORAGE'
      : field.id.includes('.motherboard.')
      ? 'MOTHERBOARD'
      : field.id.includes('.bios.')
      ? 'BIOS'
      : field.id.includes('.os.')
      ? 'OS'
      : field.id.includes('.temperatures.')
      ? 'DISPLAY'
      : 'CPU';

    const fieldCapturedMs = Date.parse(field.capturedAtUtc);
    const fieldExpiresMs = field.expiresAtUtc ? Date.parse(field.expiresAtUtc) : Number.NaN;
    const fieldFresh = Number.isFinite(fieldCapturedMs)
      && fieldCapturedMs - nowMs <= PHYSICAL_PASSPORT_MAX_CLOCK_SKEW_MS
      && nowMs - fieldCapturedMs <= PHYSICAL_PASSPORT_MAX_AGE_MS
      && (!field.expiresAtUtc || (Number.isFinite(fieldExpiresMs) && fieldExpiresMs > nowMs));
    const verified = field.value !== null
      && field.validity === 'VALID'
      && field.provenance !== 'UNKNOWN'
      && field.physicallyEligible === true
      && field.timestampKind === 'SOURCE_CAPTURE'
      && field.timingStatus !== 'STALE'
      && fieldFresh;
    return {
      subsystem: sub,
      field: field.id,
      detectedValue: verified ? field.value : 'UNKNOWN',
      status: verified ? 'VERIFIED' : field.value !== null ? 'DISCREPANCY_MARKED_UNKNOWN' : 'ABSENT_MARKED_UNKNOWN',
      reason: verified
        ? `Verificado (${field.provenance}) desde ${field.source}`
        : field.errorMessage || (field.value !== null ? 'Campo no elegible, inválido o fuera de vigencia; valor retirado de la cobertura.' : 'No expuesto por WMI/CIM'),
    };
  });

  const verifiedCount = discrepancies.filter((d) => d.status === 'VERIFIED').length;
  const integrityScore = Math.round((verifiedCount / Math.max(1, discrepancies.length)) * 100);

  return {
    machine: hardware.canonicalMachine,
    status: 'SUCCESS',
    discrepancies,
    integrityScore,
    timestamp,
    sourceEndpoint: 'evo-data-core://hardware',
    rawPayload: hardware,
    code: null,
  };
}

export function buildObservabilitySummaryFromDataCore(snapshot: SystemSnapshot | null): {
  capturedAtUtc: string | null;
  agentStatus: string;
  validMetrics: number;
  unknownMetrics: number;
  cpuPercent: number | null;
  memoryPressurePercent: number | null;
  diskActivityPercent: number | null;
  processesCount: number | null;
  servicesCount: number | null;
} {
  return {
    capturedAtUtc: snapshot?.capturedAtUtc ?? null,
    agentStatus: snapshot?.agentStatus ?? 'DISCONNECTED',
    validMetrics: snapshot?.stats.validFields ?? 0,
    unknownMetrics: snapshot?.stats.unknownFields ?? 0,
    cpuPercent: snapshot?.telemetry?.cpu.totalPercent.value ?? null,
    memoryPressurePercent: snapshot?.telemetry?.memory.pressurePercent.value ?? null,
    diskActivityPercent: snapshot?.telemetry?.disk.activityPercent.value ?? null,
    processesCount: snapshot?.processes?.count.value ?? null,
    servicesCount: snapshot?.services?.count.value ?? null,
  };
}

export type EngineBridgeComponent = BuildComponentItem;
