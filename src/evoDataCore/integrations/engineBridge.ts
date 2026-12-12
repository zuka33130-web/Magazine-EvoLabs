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
import type { DataProvenance, UniversalDataField } from '../types/provenance.types';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type { TelemetryCategorySnapshot } from '../types/telemetry.types';
import type { SystemSnapshot } from '../types/system.types';

export function toEpistemicProvenance(provenance: DataProvenance): EpistemicProvenance {
  switch (provenance) {
    case 'MEASURED':
      return 'MEASURED';
    case 'SYSTEM_REPORTED':
      return 'SYSTEM_REPORTED';
    case 'BROWSER_REPORTED':
      return 'BROWSER_REPORTED';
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
  const isUnknown = field.value === null || field.provenance === 'UNKNOWN';
  return {
    subsystem,
    label,
    value: isUnknown ? 'UNKNOWN' : field.value!,
    unit: field.unit,
    provenance: toEpistemicProvenance(field.provenance),
    source: field.source,
    confidencePct: isUnknown || field.validity !== 'VALID' ? 0 : field.provenance === 'MEASURED' ? 95 : 85,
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
      (telemetry.temperatures.cpuPackageCelsius.value !== null ||
        telemetry.temperatures.gpuCoreCelsius.value !== null)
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

  if (cpuTemperature && cpuTemperature.value !== null) {
    report.historicalTelemetryStatus = 'AVAILABLE';
    report.reconstructionBasis.unshift(
      `Sensor térmico CPU medido: ${cpuTemperature.value} ${cpuTemperature.unit} (${cpuTemperature.source})`
    );
  } else {
    report.reconstructionBasis.push(
      `Sensor térmico CPU: UNKNOWN (${cpuTemperature?.errorMessage || 'Sin driver Ring-0'})`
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
  hardware: HardwareCategorySnapshot | null
): LiveScanIntegrityResult {
  const timestamp = hardware?.capturedAtUtc || new Date().toISOString();
  if (!hardware || !hardware.agentConnected || !hardware.canonicalMachine) {
    const code: EvoCaptureErrorCode = classifyEvoCaptureError(hardware?.error, hardware?.agentConnected ? undefined : null);
    return {
      machine: null,
      status: 'UNAVAILABLE',
      discrepancies: [
        {
          subsystem: 'CPU',
          field: 'model',
          detectedValue: 'UNKNOWN',
          status: 'ABSENT_MARKED_UNKNOWN',
          reason: hardware?.error || 'EVO Local Agent no conectado en EvoDataCore.',
        },
      ],
      integrityScore: 0,
      timestamp,
      sourceEndpoint: 'evo-data-core://hardware',
      rawPayload: hardware || { error: 'HARDWARE_UNAVAILABLE' },
      code,
      error: code,
      message: hardware?.error || 'Sin inventario de hardware disponible en EvoDataCore.',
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

    return {
      subsystem: sub,
      field: field.id,
      detectedValue: field.value === null ? 'UNKNOWN' : field.value,
      status: field.value !== null && field.provenance !== 'UNKNOWN'
        ? 'VERIFIED'
        : 'ABSENT_MARKED_UNKNOWN',
      reason:
        field.value !== null && field.provenance !== 'UNKNOWN'
          ? `Verificado (${field.provenance}) desde ${field.source}`
          : field.errorMessage || 'No expuesto por WMI/CIM',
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
