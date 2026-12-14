import type { Machine } from '../components/evoLabCore/types';
import type {
  ActiveWorkloadInstance,
  DigitalTwinFrame,
  DigitalTwinSessionReport,
  GameWorkloadItem,
  WorkloadDemandDimension,
  WorkloadDemandProfile,
  WorkloadStack,
} from '../components/evoLabCore/services/digitalTwin/types';
import { EvoDigitalTwinEngine } from '../components/evoLabCore/services/digitalTwin/evoDigitalTwinEngine';
import type { ThermalSimulationState } from '../components/evoLabCore/services/digitalTwin/thermalSimulationEngine';
import { GameWorkloadRegistry } from '../components/evoLabCore/services/digitalTwin/gameWorkloadRegistry';
import {
  EVO_SIMULATION_ENGINE_ID,
  EVO_SIMULATION_ENGINE_VERSION,
  type EngineModelDocumentation,
  type SimulationScenario,
} from './contracts';
import { cloneData, hashCanonicalValue } from './machineWorkspace';
import { deterministicNoise } from './seededRandom';
import {
  simulatedTelemetrySample,
  UNIFIED_METRIC_IDS,
  UNIFIED_METRIC_UNITS,
  type TelemetryEnvelope,
  type UnifiedMetricId,
  type UnifiedSubsystemReading,
  type UnifiedTelemetryFrame,
} from './telemetry';

export const UNIFIED_ENGINE_DOCUMENTATION: EngineModelDocumentation = {
  engineId: EVO_SIMULATION_ENGINE_ID,
  version: EVO_SIMULATION_ENGINE_VERSION,
  deterministicInputs: ['canonical Machine', 'WorkloadStack + software del escenario', 'fallos virtuales', 'seed', 'second', 'ambientTemperatureC', 'engineVersion'],
  assumptions: [
    'Los perfiles de carga son índices educativos; no son benchmarks de un SKU exacto.',
    'La capacidad CPU se normaliza por hilos y reloj con IPC genérico; la GPU dedicada usa TGP/220 como índice grueso.',
    'La térmica integra masas térmicas lumped (180 J/°C CPU, 240 J/°C GPU, 600 J/°C gabinete) y TJMax/límite 100/83 °C como supuestos.',
    'La ambiente del escenario es una entrada declarada (22 °C inicial), no una medición de la habitación.',
    'DPC y jitter son salidas de un modelo causal de carga/drivers/frametime, no ETW ni PresentMon.',
    'La variación por semilla es ruido de modelo pequeño e indexado; nunca crea sensores ni completa UNKNOWN.',
  ],
  limitations: [
    'No predice FPS exactos, voltajes, salud SMART, estabilidad OC ni fallos físicos.',
    'Sin TDP/cooler, potencia GPU, canales/MT/s o topología PCIe explícita, los márgenes correspondientes quedan UNKNOWN.',
    'NCSI detenido afecta el sondeo de conectividad, no demuestra pérdida del enlace ni detiene sockets.',
    'Los fallos y cambios de software son exclusivamente virtuales y no se envían a EVO Local Agent.',
  ],
};

function demand(value: number): WorkloadDemandDimension<number> {
  return { value, source: 'USER_SCENARIO_SYNTHETIC_PROCESS', confidencePct: 100, provenance: 'SIMULATED' };
}

function scaleWorkload(instance: ActiveWorkloadInstance, multiplier: number): ActiveWorkloadInstance {
  const copy = cloneData(instance);
  const profile = copy.workload.demandProfile;
  const keys: Array<keyof WorkloadDemandProfile> = [
    'cpuSingleThreadDemand', 'cpuMultiThreadDemand', 'gpuRasterDemand', 'gpuComputeDemand',
    'vramDemandGb', 'ramDemandGb', 'storageReadMBps', 'storageWriteMBps',
    'networkBandwidthMbps', 'encoderDemandPct', 'decoderDemandPct',
  ];
  for (const key of keys) {
    const dimension = profile[key];
    if (dimension && typeof dimension === 'object' && 'value' in dimension) {
      (dimension as { value: number }).value = Math.max(0, (dimension as { value: number }).value * multiplier);
    }
  }
  return copy;
}

function syntheticProcessWorkload(process: SimulationScenario['software']['syntheticProcesses'][number]): ActiveWorkloadInstance {
  const profile: WorkloadDemandProfile = {
    cpuSingleThreadDemand: demand(process.cpuDemandPct * 0.25),
    cpuMultiThreadDemand: demand(process.cpuDemandPct * 0.75),
    recommendedCpuCores: 1,
    gpuRasterDemand: demand(0), gpuComputeDemand: demand(0), vramDemandGb: demand(0),
    ramDemandGb: demand(process.ramDemandGb), ramBandwidthSensitivity: 'LOW',
    storageReadMBps: demand(0), storageWriteMBps: demand(0), networkBandwidthMbps: demand(0),
    encoderDemandPct: demand(0), decoderDemandPct: demand(0),
  };
  const workload: GameWorkloadItem = {
    id: `process-${process.id}`, title: process.name, publisher: 'Escenario EVO', category: 'BACKGROUND_SERVICE',
    engine: 'Proceso virtual declarado', executableNames: [process.name], demandProfile: profile,
    resolutionScaleFactors: { '1080p': 1, '1440p': 1, '4K': 1 },
    qualityScaleFactors: { LOW_COMPETITIVE: 1, MEDIUM: 1, HIGH: 1, ULTRA_RAYTRACING: 1 },
  };
  return { instanceId: `instance-${process.id}`, workload, role: 'BACKGROUND', addedAtSeconds: 0 };
}

function effectiveStack(scenario: SimulationScenario): WorkloadStack {
  if (scenario.stressMultiplier <= 0) {
    return { primary: null, secondaries: [], backgrounds: scenario.software.syntheticProcesses.map(syntheticProcessWorkload), isSyntheticCombined: false };
  }
  const multiplier = Math.max(0, Math.min(1.5, scenario.stressMultiplier));
  const driverFault = scenario.faults.find(fault => fault.id === 'GPU_DRIVER_MISSING' && fault.enabled);
  const mapInstance = (instance: ActiveWorkloadInstance): ActiveWorkloadInstance => {
    const scaled = scaleWorkload(instance, multiplier);
    if (driverFault) {
      const raster = scaled.workload.demandProfile.gpuRasterDemand.value;
      scaled.workload.demandProfile.gpuRasterDemand.value = 0;
      scaled.workload.demandProfile.gpuComputeDemand.value = 0;
      scaled.workload.demandProfile.encoderDemandPct.value = 0;
      // Software fallback shifts work to CPU; FPS projection is suppressed below.
      scaled.workload.demandProfile.cpuSingleThreadDemand.value += raster * (0.2 + driverFault.severity * 0.25);
    }
    return scaled;
  };
  const backgrounds = [
    ...scenario.workloadStack.backgrounds.map(mapInstance),
    ...scenario.software.syntheticProcesses.map(syntheticProcessWorkload),
  ];
  return {
    primary: scenario.workloadStack.primary ? mapInstance(scenario.workloadStack.primary) : null,
    secondaries: scenario.workloadStack.secondaries.map(mapInstance),
    backgrounds,
    isSyntheticCombined: scenario.workloadStack.isSyntheticCombined || scenario.software.syntheticProcesses.length > 0,
  };
}

function applyHardwareFaults(source: Machine, scenario: SimulationScenario): { machine: Machine; notes: string[] } {
  const machine = cloneData(source);
  machine.isDetected = false;
  const notes: string[] = [];
  const ramFault = scenario.faults.find(fault => fault.id === 'RAM_MODULE_DISABLED' && fault.enabled);
  if (ramFault) {
    const modules = (machine.ramModules || []).flatMap(item => {
      const count = Math.max(1, Math.trunc(item.quantity ?? 1));
      return Array.from({ length: count }, (_, index) => ({
        ...item, quantity: 1,
        deviceLocator: item.deviceLocator || `${item.partNumber || item.model} · unidad virtual ${index + 1}`,
      }));
    });
    if (modules.length > 1) {
      const removed = modules[modules.length - 1];
      const remaining = modules.slice(0, -1);
      machine.ramModules = remaining;
      const capacities = remaining.map(item => item.capacityGb ?? item.sizeGb);
      machine.ram.sizeGb = capacities.every(value => value !== null && value > 0)
        ? capacities.reduce((sum, value) => sum + (value ?? 0), 0) : null;
      // Disabling a module does not prove the resulting electrical channel mode.
      machine.ram.channels = null;
      const speeds = new Set(remaining.map(item => item.configuredClockSpeedMts ?? item.configuredClockSpeed ?? item.speedMts).filter(Boolean));
      machine.ram.configuredSpeedMts = speeds.size === 1 ? [...speeds][0]! : null;
      notes.push(`Fallo virtual RAM: se deshabilitó ${removed.deviceLocator || removed.model}; canales resultantes UNKNOWN.`);
    } else {
      machine.ram.sizeGb = null;
      machine.ram.channels = null;
      machine.ram.configuredSpeedMts = null;
      machine.ram.provenance = 'UNKNOWN';
      notes.push('Fallo virtual RAM: no hay inventario de módulos suficiente para conocer la capacidad restante; permanece UNKNOWN.');
    }
  }
  const coolingFault = scenario.faults.find(fault => fault.id === 'COOLING_DEGRADED' && fault.enabled);
  if (coolingFault && machine.cooling.tdpCapacityW !== null && machine.cooling.provenance !== 'UNKNOWN') {
    machine.cooling.tdpCapacityW = parseFloat((machine.cooling.tdpCapacityW * (1 - 0.55 * coolingFault.severity)).toFixed(1));
    machine.cooling.provenance = 'SIMULATED';
    notes.push('Fallo virtual de refrigeración: capacidad efectiva reducida dentro del modelo.');
  }
  return { machine, notes };
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function noisy(value: number | null, seed: string, metric: string, second: number, amplitude: number, min = 0, max = Number.POSITIVE_INFINITY): number | null {
  return value === null ? null : round(Math.max(min, Math.min(max, value + deterministicNoise(seed, metric, second, amplitude))), 2);
}

function componentStatus(frame: DigitalTwinFrame, key: 'cpu' | 'gpu'): UnifiedSubsystemReading['status'] {
  const status = frame[key].status;
  if (status === 'UNKNOWN') return 'UNKNOWN';
  if (status === 'FAULT') return 'FALLO_CRÍTICO';
  if (status === 'LIMITING' || status === 'SATURATED') return 'DEGRADADO';
  return 'OPERATIVO';
}

export interface SimulationStepInput {
  machine: Machine;
  scenario: SimulationScenario;
  sessionId: string;
  second: number;
  observedAtUtc: string;
  userEnteredPsuAgeYears?: number;
  userEnteredMaintenanceMonths?: number;
}

/**
 * Versioned orchestration boundary over EvoDigitalTwinEngine, LoadSolver,
 * ThermalSimulationEngine, PSUStressModel and DynamicBottleneckEngine.
 */
export class EvoUnifiedSimulationEngine {
  private thermalState: ThermalSimulationState | null = null;
  private continuityKey = '';

  public reset(): void {
    this.thermalState = null;
    this.continuityKey = '';
  }

  /** Opaque checkpoint for deterministic scrubbing/branching at 1-second resolution. */
  public snapshot(): { thermalState: ThermalSimulationState | null; continuityKey: string } {
    return { thermalState: this.thermalState ? cloneData(this.thermalState) : null, continuityKey: this.continuityKey };
  }

  public restore(checkpoint: { thermalState: ThermalSimulationState | null; continuityKey: string }): void {
    this.thermalState = checkpoint.thermalState ? cloneData(checkpoint.thermalState) : null;
    this.continuityKey = checkpoint.continuityKey;
  }

  public step(input: SimulationStepInput): UnifiedTelemetryFrame {
    const second = Math.max(0, Math.trunc(input.second));
    const { machine, notes } = applyHardwareFaults(input.machine, input.scenario);
    const key = JSON.stringify({ machine, seed: input.scenario.seed, ambient: input.scenario.ambientTemperatureC });
    if (key !== this.continuityKey) {
      this.thermalState = null;
      this.continuityKey = key;
    }
    const bootFault = input.scenario.faults.find(fault => fault.id === 'BCD_CORRUPT' && fault.enabled);
    const driverFault = input.scenario.faults.find(fault => fault.id === 'GPU_DRIVER_MISSING' && fault.enabled);
    const storageFault = input.scenario.faults.find(fault => fault.id === 'STORAGE_THROTTLED' && fault.enabled);
    const stack = bootFault
      ? { primary: null, secondaries: [], backgrounds: [], isSyntheticCombined: false }
      : effectiveStack(input.scenario);
    const generated = EvoDigitalTwinEngine.generateFrame(
      machine, stack, second, this.thermalState, input.userEnteredPsuAgeYears, input.userEnteredMaintenanceMonths, input.scenario.ambientTemperatureC,
    );
    this.thermalState = generated.thermalState;
    const twin = cloneData(generated.frame);
    if (storageFault && twin.storage.readSpeedMBps !== null && twin.storage.writeSpeedMBps !== null) {
      const factor = Math.max(0.1, 1 - storageFault.severity * 0.75);
      twin.storage.readSpeedMBps = round(twin.storage.readSpeedMBps * factor);
      twin.storage.writeSpeedMBps = round(twin.storage.writeSpeedMBps * factor);
      twin.storage.queuePressurePct = Math.min(100, round((twin.storage.queuePressurePct ?? 0) / factor));
      twin.storage.status = twin.storage.queuePressurePct >= 90 ? 'SATURATED' : 'HIGH_LOAD';
      if (twin.fpsEstimate.low1PctFps !== null) twin.fpsEstimate.low1PctFps = Math.max(1, round(twin.fpsEstimate.low1PctFps * (1 - storageFault.severity * 0.3)));
    }
    if (driverFault || bootFault) {
      twin.fpsEstimate = { averageFps: null, low1PctFps: null, low01PctFps: null, frametimeMs: null, frametimeVarianceMs: null, confidence: 'LOW', provenance: 'UNKNOWN' };
    }
    if (driverFault) {
      twin.gpu.loadPct = 0;
      twin.gpu.rasterLoadPct = 0;
      twin.gpu.computeLoadPct = 0;
      twin.gpu.encoderLoadPct = 0;
      twin.gpu.status = 'LIMITING';
    }

    const envelope: TelemetryEnvelope = {
      machineId: input.machine.id, scenarioId: input.scenario.scenarioId, sessionId: input.sessionId,
      sequence: second, observedAtUtc: input.observedAtUtc,
    };
    const seed = input.scenario.seed;
    const cpuUsage = noisy(twin.cpu.loadPct, seed, 'cpu.usage', second, 0.8, 0, 100);
    const gpuUsage = noisy(twin.gpu.loadPct, seed, 'gpu.usage', second, 0.6, 0, 100);
    const networkDemand = stack.primary || stack.secondaries.length || stack.backgrounds.length
      ? [...(stack.primary ? [stack.primary] : []), ...stack.secondaries, ...stack.backgrounds]
          .reduce((sum, instance) => sum + instance.workload.demandProfile.networkBandwidthMbps.value, 0)
      : 0;
    const dpcBase = input.scenario.software.osProfile === 'UNKNOWN' || bootFault ? null
      : 85 + (cpuUsage ?? 0) * 1.25 + (driverFault ? 180 * driverFault.severity : 0)
        + (input.scenario.software.degradedDrivers.length * 35);
    const jitterBase = twin.fpsEstimate.frametimeVarianceMs !== null
      ? twin.fpsEstimate.frametimeVarianceMs * 0.45 + ((twin.ram.pressurePct ?? 0) > 90 ? 0.8 : 0) : null;
    const values: Record<UnifiedMetricId, { value: number | null; method: string; from?: string[] }> = {
      'cpu.usage': { value: cpuUsage, method: 'LoadSolver demand/capacity + indexed model noise', from: ['cpu.cores', 'cpu.threads', 'WorkloadStack'] },
      'cpu.clock': { value: twin.cpu.effectiveClockMhz, method: 'ThermalSimulationEngine clock-headroom model', from: ['cpu.boostClockGhz', 'cpu.temperature'] },
      'cpu.temperature': { value: twin.cpu.temperatureC, method: 'ThermalSimulationEngine differential heat step', from: ['cpu.tdpW', 'cooling.tdpCapacityW'] },
      'gpu.usage': { value: gpuUsage, method: 'LoadSolver GPU demand / TGP-class capacity', from: ['gpu.powerW', 'WorkloadStack'] },
      'gpu.temperature': { value: twin.gpu.temperatureC, method: 'ThermalSimulationEngine differential heat step', from: ['gpu.powerW', 'scenario.ambientTemperatureC'] },
      'gpu.vramUsed': { value: twin.gpu.vramUsedGb, method: 'WorkloadStack VRAM working set bounded by declared VRAM', from: ['gpu.vramGb', 'WorkloadStack'] },
      'ram.used': { value: twin.ram.usedGb, method: 'WorkloadStack working set bounded by declared RAM', from: ['ram.sizeGb', 'WorkloadStack'] },
      'ram.pressure': { value: twin.ram.pressurePct, method: 'ram.used / ram.sizeGb', from: ['ram.used', 'ram.sizeGb'] },
      'storage.activity': { value: twin.storage.queuePressurePct, method: 'Storage demand / interface-class model ceiling', from: ['storage.type', 'WorkloadStack'] },
      'storage.read': { value: twin.storage.readSpeedMBps, method: 'Storage streaming model + optional isolated fault', from: ['storage.type', 'WorkloadStack'] },
      'storage.write': { value: twin.storage.writeSpeedMBps, method: 'Storage write-demand model', from: ['storage.type', 'WorkloadStack'] },
      'storage.readLatency': { value: null, method: 'No calibrated storage latency curve' },
      'storage.writeLatency': { value: null, method: 'No calibrated storage latency curve' },
      'network.receive': { value: bootFault ? null : noisy(networkDemand * 0.8, seed, 'network.receive', second, networkDemand * 0.015), method: 'Declared workload network demand split (80% receive assumption)', from: ['WorkloadStack.networkBandwidthMbps'] },
      'network.send': { value: bootFault ? null : noisy(networkDemand * 0.2, seed, 'network.send', second, networkDemand * 0.015), method: 'Declared workload network demand split (20% send assumption)', from: ['WorkloadStack.networkBandwidthMbps'] },
      'cooling.fan': { value: twin.cooling.fanSpeedPct, method: 'ThermalSimulationEngine feedback fan controller', from: ['cpu.temperature', 'gpu.temperature'] },
      'psu.load': { value: twin.psu.estimatedLoadW, method: 'UNKNOWN: TDP/TGP y carga no determinan consumo DC (PSUStressModel)', from: ['cpu.tdpW', 'gpu.powerW', 'psu.wattageW'] },
      'psu.headroom': { value: twin.psu.headroomW, method: 'UNKNOWN: requiere carga DC compatible e instrumentación; no se resta desde TDP/TGP', from: ['psu.load', 'psu.wattageW'] },
      'pcie.throughput': { value: twin.buses.cpuGpu.effectiveDemandGbps !== null ? round(twin.buses.cpuGpu.effectiveDemandGbps / 8, 2) : null, method: 'PCIe demand share of explicit generation × lanes link; Gb/s ÷ 8', from: ['gpu.pcieGen', 'gpu.usage'] },
      'kernel.dpcLatency': { value: noisy(dpcBase, seed, 'kernel.dpcLatency', second, 8), method: 'Educational CPU/driver latency model (not ETW)', from: ['cpu.usage', 'scenario.software.degradedDrivers'] },
      'display.fps': { value: twin.fpsEstimate.averageFps, method: 'LoadSolver coarse CPU/GPU FPS ceiling with memory-pressure penalties', from: ['cpu.usage', 'gpu.usage', 'ram.pressure'] },
      'display.frametimeJitter': { value: noisy(jitterBase, seed, 'display.frametimeJitter', second, 0.06), method: 'Model frametime variance + RAM pressure (not PresentMon)', from: ['display.fps', 'ram.pressure'] },
    };
    if (bootFault) {
      for (const id of ['display.fps', 'display.frametimeJitter', 'kernel.dpcLatency'] as UnifiedMetricId[]) values[id].value = null;
      notes.push('Fallo virtual BCD: el kernel y las cargas de usuario no se inician; sus contadores no son aplicables.');
    }
    const samples = Object.fromEntries(UNIFIED_METRIC_IDS.map(id => [
      id, simulatedTelemetrySample(id, values[id].value, UNIFIED_METRIC_UNITS[id], values[id].method, envelope, values[id].from || []),
    ])) as UnifiedTelemetryFrame['samples'];

    const activeInstances = [...(stack.primary ? [stack.primary] : []), ...stack.secondaries, ...stack.backgrounds];
    const cpuWeightSum = activeInstances.reduce((sum, item) => sum + item.workload.demandProfile.cpuMultiThreadDemand.value, 0);
    const processes = activeInstances.map((instance, index) => ({
      pid: null,
      name: instance.workload.title,
      cpuPercent: cpuUsage !== null && machine.cpu.threads !== null && cpuWeightSum > 0
        ? round(cpuUsage * machine.cpu.threads * instance.workload.demandProfile.cpuMultiThreadDemand.value / cpuWeightSum, 2) : null,
      workingSetBytes: round(instance.workload.demandProfile.ramDemandGb.value * 1073741824, 0),
      provenance: 'SIMULATED' as const,
    }));
    const stopped = new Set(input.scenario.software.stoppedServices.map(name => name.toLowerCase()));
    if (input.scenario.faults.some(fault => fault.id === 'NCSI_STOPPED' && fault.enabled)) stopped.add('ncsi');
    const services = ['NCSI', 'SysMain', 'WSearch', 'Spooler', 'DiagTrack'].map(name => ({
      name, state: bootFault ? null : stopped.has(name.toLowerCase()) ? 'STOPPED' : 'RUNNING', startMode: 'UNCHANGED_VIRTUAL', provenance: 'SIMULATED' as const,
    }));
    const ramUnknown = twin.ram.pressurePct === null;
    const storageUnknown = twin.storage.queuePressurePct === null;
    const subsystems: UnifiedSubsystemReading[] = [
      { id: 'cpu', status: componentStatus(twin, 'cpu'), label: machine.cpu.model || 'CPU', provenance: samples['cpu.usage'].provenance, detail: twin.limitingFactorReasonEs },
      { id: 'gpu', status: driverFault ? 'DEGRADADO' : componentStatus(twin, 'gpu'), label: machine.gpu.model || 'GPU', provenance: samples['gpu.usage'].provenance, detail: driverFault ? 'Aceleración WDDM deshabilitada virtualmente; trabajo desplazado a CPU y FPS no proyectables.' : `Limitador global del modelo: ${twin.limitingFactor}.` },
      { id: 'ram', status: ramUnknown ? 'UNKNOWN' : (twin.ram.pressurePct ?? 0) >= 92 ? 'DEGRADADO' : 'OPERATIVO', label: 'Memoria RAM', provenance: samples['ram.pressure'].provenance, detail: ramUnknown ? 'Capacidad/canales insuficientes para calcular presión.' : `${twin.ram.usedGb} / ${twin.ram.totalGb} GB modelados.` },
      { id: 'storage', status: bootFault ? 'FALLO_CRÍTICO' : storageFault ? 'DEGRADADO' : storageUnknown ? 'UNKNOWN' : (twin.storage.queuePressurePct ?? 0) >= 90 ? 'DEGRADADO' : 'OPERATIVO', label: machine.storage.model || machine.storage.type, provenance: samples['storage.activity'].provenance, detail: bootFault ? 'Almacén BCD virtual inaccesible.' : storageUnknown ? 'Tipo/capacidad de medio desconocidos.' : 'Carga de streaming del escenario; no es SMART.' },
      { id: 'cooling', status: coolingStatus(twin), label: machine.cooling.model || machine.cooling.type, provenance: samples['cooling.fan'].provenance, detail: 'Curva térmica de escenario, no RPM leídas por sensor.' },
      { id: 'psu', status: twin.psu.stressState === 'UNKNOWN' ? 'UNKNOWN' : twin.psu.stressState === 'CRITICAL_HEADROOM' ? 'ANOMALÍA' : twin.psu.stressState === 'HEAVY' ? 'DEGRADADO' : 'OPERATIVO', label: 'Fuente PSU', provenance: twin.psu.provenance === 'UNKNOWN' ? 'UNKNOWN' : 'SIMULATED', detail: twin.psu.stressState === 'UNKNOWN' ? 'Carga DC y headroom UNKNOWN: TDP/TGP no prueban consumo ni medición de raíl +12 V.' : 'Estado de escenario; no hay medición física de raíl +12 V.' },
      { id: 'boot', status: bootFault ? 'FALLO_CRÍTICO' : 'OPERATIVO', label: 'POST / BCD virtual', provenance: 'SIMULATED', detail: bootFault ? 'Secuencia detenida antes de winload.efi; recuperación WinRE educativa.' : 'Secuencia nominal del escenario.' },
      { id: 'windows', status: bootFault ? 'FALLO_CRÍTICO' : 'OPERATIVO', label: machine.os?.name || input.scenario.software.osProfile, provenance: 'SIMULATED', detail: bootFault ? 'Kernel NT no montado por el fallo BCD virtual.' : 'Perfil de OS del escenario; no inventario físico nuevo.' },
      { id: 'drivers', status: driverFault || input.scenario.software.degradedDrivers.length ? 'ANOMALÍA' : 'OPERATIVO', label: 'Drivers virtuales', provenance: 'SIMULATED', detail: driverFault ? 'WDDM ausente en el escenario.' : 'Sin fallo de driver inyectado en el escenario.' },
      { id: 'services', status: stopped.size ? 'DEGRADADO' : bootFault ? 'FALLO_CRÍTICO' : 'OPERATIVO', label: 'Servicios virtuales', provenance: 'SIMULATED', detail: stopped.has('ncsi') ? 'NCSI no realiza su sondeo; no implica sockets detenidos ni enlace caído.' : 'Estados pertenecen sólo al escenario.' },
      { id: 'network', status: stopped.has('ncsi') ? 'DEGRADADO' : 'OPERATIVO', label: 'Red del escenario', provenance: samples['network.receive'].provenance, detail: stopped.has('ncsi') ? 'Diagnóstico NCSI degradado; throughput sigue siendo el declarado por la carga.' : 'Demanda de red modelada, no prueba de conectividad real.' },
    ];
    return {
      mode: 'SIMULATED', machineId: input.machine.id, scenarioId: input.scenario.scenarioId,
      scenarioHash: hashCanonicalValue(input.scenario), seed: input.scenario.seed,
      sessionId: input.sessionId, agentSessionId: null, sequence: second, capturedAtUtc: input.observedAtUtc,
      engineId: EVO_SIMULATION_ENGINE_ID, engineVersion: EVO_SIMULATION_ENGINE_VERSION,
      samples, processes, services, subsystems, digitalTwinFrame: twin,
      notes: [...notes, ...UNIFIED_ENGINE_DOCUMENTATION.limitations],
    };
  }

  public runSequence(input: Omit<SimulationStepInput, 'second' | 'observedAtUtc'> & { startAtUtc: string; seconds: number; intervalSeconds?: number }): UnifiedTelemetryFrame[] {
    this.reset();
    const interval = Math.max(1, Math.trunc(input.intervalSeconds ?? 1));
    const startMs = Date.parse(input.startAtUtc);
    if (!Number.isFinite(startMs)) throw new Error('INVALID_SIMULATION_START_UTC');
    const frames: UnifiedTelemetryFrame[] = [];
    for (let second = 0; second <= input.seconds; second += interval) {
      frames.push(this.step({ ...input, second, observedAtUtc: new Date(startMs + second * 1000).toISOString() }));
    }
    return frames;
  }
}

export interface DeterministicSessionOptions {
  machine: Machine;
  stack: WorkloadStack;
  durationSeconds: number;
  seed: string;
  sessionId: string;
  startAtUtc: string;
  ambientTemperatureC?: number;
  userEnteredPsuAgeYears?: number;
  userEnteredMaintenanceMonths?: number;
}

/**
 * Lab Core full-session adapter. The timeline is produced only by the unified
 * facade; the legacy report builder aggregates those exact frames and receives
 * stable identifiers instead of wall-clock IDs.
 */
export function runDeterministicDigitalTwinSession(options: DeterministicSessionOptions): DigitalTwinSessionReport {
  const durationSeconds = Math.max(0, Math.trunc(options.durationSeconds));
  const ambientTemperatureC = options.ambientTemperatureC ?? 22;
  const stack = cloneData(options.stack);
  const scenario: SimulationScenario = {
    ...createDefaultSimulationScenario(options.seed),
    scenarioId: `lab-core-load-${hashCanonicalValue(stack).slice(0, 16)}`,
    title: `Ensayo SIMULATED: ${stack.primary?.workload.title || 'sin carga principal'}`,
    seed: options.seed,
    workloadStack: stack,
    stressMultiplier: 1,
    ambientTemperatureC,
    ambientProvenance: 'SIMULATED',
    faults: [],
    software: { osProfile: 'WINDOWS_11', stoppedServices: [], degradedDrivers: [], syntheticProcesses: [] },
  };
  const engine = new EvoUnifiedSimulationEngine();
  const frames = engine.runSequence({
    machine: options.machine,
    scenario,
    sessionId: options.sessionId,
    startAtUtc: options.startAtUtc,
    seconds: durationSeconds,
    intervalSeconds: 1,
    userEnteredPsuAgeYears: options.userEnteredPsuAgeYears,
    userEnteredMaintenanceMonths: options.userEnteredMaintenanceMonths,
  });
  const twinFrames = frames.map(frame => {
    if (!frame.digitalTwinFrame) throw new Error('SIMULATED_FRAME_MISSING_DIGITAL_TWIN');
    return frame.digitalTwinFrame;
  });
  return aggregateDeterministicDigitalTwinSession({ ...options, frames: twinFrames });
}

export function aggregateDeterministicDigitalTwinSession(
  options: Omit<DeterministicSessionOptions, 'durationSeconds'> & { frames: DigitalTwinFrame[] },
): DigitalTwinSessionReport {
  if (options.frames.length === 0) throw new Error('EMPTY_SIMULATED_TIMELINE');
  options.frames.forEach((frame, second) => {
    if (frame.timestampSeconds !== second) throw new Error(`NON_CONSECUTIVE_SIMULATED_TIMELINE:${second}`);
  });
  return EvoDigitalTwinEngine.runFullSimulation(
    options.machine,
    options.stack,
    options.frames.length - 1,
    options.userEnteredPsuAgeYears,
    options.userEnteredMaintenanceMonths,
    {
      precomputedFrames: options.frames,
      sessionId: options.sessionId,
      createdAt: options.startAtUtc,
      ambientTemperatureC: options.ambientTemperatureC ?? 22,
    },
  );
}

function coolingStatus(frame: DigitalTwinFrame): UnifiedSubsystemReading['status'] {
  if (frame.cooling.fanSpeedPct === null) return 'UNKNOWN';
  if (frame.cpu.isThrottling || frame.gpu.isThrottling) return 'DEGRADADO';
  return 'OPERATIVO';
}

export function createDefaultSimulationScenario(seed = 'EVO-DEFAULT-SEED-2026'): SimulationScenario {
  GameWorkloadRegistry.init();
  const workload = GameWorkloadRegistry.get('cs2') || GameWorkloadRegistry.getAll()[0];
  const primary: ActiveWorkloadInstance | null = workload ? {
    instanceId: 'default-primary', workload, role: 'PRIMARY', addedAtSeconds: 0, resolution: '1080p', quality: 'MEDIUM', targetFps: 144,
  } : null;
  return {
    scenarioId: 'scenario-balanced-control-v1',
    title: 'Reposo ↔ carga controlada 1080p',
    seed,
    workloadStack: { primary, secondaries: [], backgrounds: [], isSyntheticCombined: false },
    stressMultiplier: 0,
    ambientTemperatureC: 22,
    ambientProvenance: 'SIMULATED',
    faults: [],
    software: { osProfile: 'WINDOWS_11', stoppedServices: [], degradedDrivers: [], syntheticProcesses: [] },
  };
}
