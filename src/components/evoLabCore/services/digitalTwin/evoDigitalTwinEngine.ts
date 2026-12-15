// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — MASTER DIGITAL TWIN ENGINE
// Orchestrator for Real-Time Load, Thermals, Power, Buses & Bottlenecks
// ============================================================================

import { Machine, EpistemicProvenance, SubsystemType } from '../../types';
import {
  WorkloadStack,
  DigitalTwinFrame,
  DigitalTwinEventMarker,
  DigitalTwinSessionReport,
  BusState,
  ComponentLiveMetrics,
} from './types';
import { EvoSystemLoadSolver } from './evoSystemLoadSolver';
import { ThermalSimulationEngine, ThermalSimulationState } from './thermalSimulationEngine';
import { PSUStressModel } from './psuStressModel';
import { DynamicBottleneckEngine } from './dynamicBottleneckEngine';
import { knownRamTheoreticalBandwidthGbps } from '../../../../utils/ramBandwidth';

import { knownPcieBandwidthGbps } from '../../../../utils/pcieBandwidth';
export { knownPcieBandwidthGbps } from '../../../../utils/pcieBandwidth';

function isKnownModel(model?: string | null): model is string {
  return Boolean(model && model !== 'UNKNOWN' && !/no especificada|gen[eé]rica/i.test(model));
}

export class EvoDigitalTwinEngine {
  /**
   * Generates a single digital twin frame for a given second
   */
  static generateFrame(
    machine: Machine,
    stack: WorkloadStack,
    second: number,
    prevThermalState: ThermalSimulationState | null,
    userEnteredPsuAgeYears?: number,
    userEnteredMaintenanceMonths?: number,
    ambientTemperatureC?: number
  ): { frame: DigitalTwinFrame; thermalState: ThermalSimulationState } {
    // 1. Solve Load across Subsystems
    const load = EvoSystemLoadSolver.solveInstantaneousLoad(machine, stack, second);

    // 2. Step Thermal Differential Physics
    const thermal = ThermalSimulationEngine.stepThermal(
      machine,
      prevThermalState,
      load.cpuDemandPct ?? 0,
      load.gpuRasterPct ?? 0,
      load.storageReadMBps ?? 0,
      second,
      1.0,
      ambientTemperatureC
    );

    // 3. Declared PSU rating only; DC load/margins fail closed as UNKNOWN.
    const psu = PSUStressModel.evaluate(
      machine,
      load.cpuDemandPct ?? 0,
      load.gpuRasterPct ?? 0,
      userEnteredPsuAgeYears
    );

    // 4. Classify Bottleneck. Every output of this method is SIMULATED, even
    // when its input specifications originated from a detected physical PC.
    const hasKnownCpu = machine.cpu.provenance !== 'UNKNOWN' && (machine.cpu.cores ?? 0) > 0;
    const hasKnownRam = machine.ram.provenance !== 'UNKNOWN' && (machine.ram.sizeGb ?? 0) > 0;
    const hasKnownGpu = machine.gpu.provenance !== 'UNKNOWN' && isKnownModel(machine.gpu.model) && machine.gpu.isDedicated !== null;

    const bottleneck = DynamicBottleneckEngine.classifyInstantaneous({
      cpuSingleThreadPct: load.cpuSingleThreadPct,
      cpuTotalLoadPct: load.cpuDemandPct,
      cpuThermalHeadroomC: thermal.cpuThermalHeadroomC,
      isCpuThrottling: thermal.isCpuThrottling,
      gpuRasterPct: load.gpuRasterPct,
      gpuThermalHeadroomC: thermal.gpuThermalHeadroomC,
      isGpuThrottling: thermal.isGpuThrottling,
      vramPressurePct: load.vramPressurePct,
      ramPressurePct: load.ramPressurePct,
      ramBandwidthUsagePct: load.ramBandwidthUsagePct,
      storageQueuePressurePct: load.storageQueuePressurePct,
      psuHeadroomPct: psu.powerHeadroomPct,
      hasKnownSpecs: hasKnownCpu && hasKnownRam && hasKnownGpu,
    });

    // 5. Bus states use Gb/s consistently. Capacity remains null unless topology is known.
    const hasKnownRamBus =
      hasKnownRam && (machine.ram.configuredSpeedMts ?? 0) > 0 && (machine.ram.channels ?? 0) > 0;
    const maxRamBwGbps = hasKnownRamBus
      ? knownRamTheoreticalBandwidthGbps(machine.ram.configuredSpeedMts, machine.ram.channels)
      : null;
    const cpuRamBusStatus: BusState['status'] =
      load.ramBandwidthUsagePct === null ? 'UNKNOWN'
        : load.ramBandwidthUsagePct > 90 ? 'SATURATED'
        : load.ramBandwidthUsagePct > 75 ? 'HIGH_LOAD' : 'NORMAL';
    const cpuRamBus: BusState = {
      utilizationEstimatePct: load.ramBandwidthUsagePct,
      effectiveDemandGbps: load.ramBandwidthUsagePct !== null && maxRamBwGbps !== null
        ? parseFloat(((load.ramBandwidthUsagePct / 100) * maxRamBwGbps).toFixed(1)) : null,
      availableBandwidthGbps: maxRamBwGbps,
      status: cpuRamBusStatus,
      provenance: hasKnownRamBus ? 'SIMULATED' : 'UNKNOWN',
      label: (machine.ram.configuredSpeedMts ?? 0) > 0 ? `${machine.ram.configuredSpeedMts} MT/s Bus` : 'Bus DDR: UNKNOWN',
    };

    const isDedicatedGpu = machine.gpu.isDedicated === true;
    const pcieSpec = machine.gpu.pcieGen;
    const availablePcieGbps = isDedicatedGpu ? knownPcieBandwidthGbps(pcieSpec) : null;
    const rawPcieDemand = isDedicatedGpu && load.gpuRasterPct !== null && availablePcieGbps !== null
      ? Math.min(100, Math.round(load.gpuRasterPct * 0.75 + ((load.vramPressurePct ?? 0) > 95 ? 25 : 0)))
      : null;
    const cpuGpuBus: BusState = {
      utilizationEstimatePct: rawPcieDemand,
      effectiveDemandGbps: rawPcieDemand !== null && availablePcieGbps !== null
        ? parseFloat(((rawPcieDemand / 100) * availablePcieGbps).toFixed(1)) : null,
      availableBandwidthGbps: availablePcieGbps,
      status: rawPcieDemand === null ? 'UNKNOWN' : rawPcieDemand > 90 ? 'HIGH_LOAD' : rawPcieDemand > 40 ? 'NORMAL' : 'IDLE',
      provenance: rawPcieDemand !== null ? 'SIMULATED' : 'UNKNOWN',
      label: !isDedicatedGpu ? 'GPU integrada / enlace PCIe dGPU no aplicable'
        : availablePcieGbps !== null ? `${pcieSpec} Link` : 'PCIe generación/carriles: UNKNOWN',
    };

    const vramBusDemand = load.vramPressurePct !== null && load.gpuRasterPct !== null
      ? Math.min(100, Math.round(load.gpuRasterPct * 0.85 + load.vramPressurePct * 0.15)) : null;
    const gpuVramBus: BusState = {
      utilizationEstimatePct: vramBusDemand,
      // Capacity in GB VRAM does not reveal memory bus width or data rate.
      effectiveDemandGbps: null,
      availableBandwidthGbps: null,
      status: vramBusDemand === null ? 'UNKNOWN' : vramBusDemand > 90 ? 'HIGH_LOAD' : 'NORMAL',
      provenance: vramBusDemand !== null ? 'SIMULATED' : 'UNKNOWN',
      label: isDedicatedGpu ? 'VRAM GDDR (ancho de banda UNKNOWN)' : 'Memoria compartida',
    };

    const hasKnownStorage = machine.storage.provenance !== 'UNKNOWN' && machine.storage.type !== 'UNKNOWN';
    const storageBusDemand = load.storageQueuePressurePct;
    const primaryStorageInterface = machine.storageDrives?.[0]?.interface || '';
    const storageAvailableGbps = /SATA\s*(III|6\s*Gb\/s)/i.test(primaryStorageInterface) ? 6
      : /SATA\s*(II|3\s*Gb\/s)/i.test(primaryStorageInterface) ? 3
      : /SATA\s*(I|1\.5\s*Gb\/s)/i.test(primaryStorageInterface) ? 1.5
      : knownPcieBandwidthGbps(primaryStorageInterface);
    const cpuStorageBus: BusState = {
      utilizationEstimatePct: storageBusDemand,
      effectiveDemandGbps: load.storageReadMBps !== null ? parseFloat((load.storageReadMBps * 8 / 1000).toFixed(3)) : null,
      availableBandwidthGbps: storageAvailableGbps,
      status: storageBusDemand === null ? 'UNKNOWN' : storageBusDemand > 85 ? 'HIGH_LOAD' : 'NORMAL',
      provenance: hasKnownStorage ? 'SIMULATED' : 'UNKNOWN',
      label: !hasKnownStorage ? 'Almacenamiento: UNKNOWN'
        : machine.storage.type === 'NVMe M.2' ? 'NVMe (enlace PCIe según unidad)' : 'SATA / clase de medio',
    };

    const networkDemandGbps = load.networkDemandMbps !== null ? parseFloat((load.networkDemandMbps / 1000).toFixed(4)) : null;
    const chipsetNetworkBus: BusState = {
      utilizationEstimatePct: null,
      effectiveDemandGbps: networkDemandGbps,
      // Machine.network contains adapter names, not negotiated link speed.
      availableBandwidthGbps: null,
      status: networkDemandGbps === null ? 'UNKNOWN' : 'NORMAL',
      provenance: networkDemandGbps !== null ? 'SIMULATED' : 'UNKNOWN',
      label: 'Demanda de red del escenario; velocidad de enlace UNKNOWN',
    };

    // 6. Assemble Component Live Metrics
    const hasKnownCpuTdp = hasKnownCpu && machine.cpu.tdpW > 0;
    const hasKnownCpuBase = hasKnownCpu && machine.cpu.baseClockGhz > 0;
    const hasKnownCpuBoost = hasKnownCpu && machine.cpu.boostClockGhz > 0;
    const cpuBaseClockMhz = hasKnownCpuBase ? Math.round(machine.cpu.baseClockGhz * 1000) : null;
    const cpuBoostClockMhz = hasKnownCpuBoost ? Math.round(machine.cpu.boostClockGhz * 1000) : null;
    const cpuClockDropMhz =
      cpuBoostClockMhz !== null && thermal.cpuEffectiveClockMhz !== null
        ? Math.max(0, cpuBoostClockMhz - thermal.cpuEffectiveClockMhz)
        : null;

    const cpuStatus: ComponentLiveMetrics['status'] = !hasKnownCpu
      ? 'UNKNOWN'
      : thermal.isCpuThrottling
      ? 'LIMITING'
      : load.cpuDemandPct > 85
      ? 'HIGH_LOAD'
      : load.cpuDemandPct > 10
      ? 'NORMAL'
      : 'IDLE';

    const cpuMetrics: DigitalTwinFrame['cpu'] = {
      loadPct: load.cpuDemandPct,
      temperatureC: thermal.cpuTemperatureC,
      targetTempLimitC: thermal.cpuTjMaxC,
      thermalHeadroomC: thermal.cpuThermalHeadroomC,
      isThermalLimiting: thermal.cpuThermalHeadroomC !== null && thermal.cpuThermalHeadroomC < 5.0,
      isPowerLimiting: false,
      isThrottling: thermal.isCpuThrottling,
      effectiveClockMhz: thermal.cpuEffectiveClockMhz,
      baseClockMhz: cpuBaseClockMhz,
      boostClockMhz: cpuBoostClockMhz,
      clockDropMhz: cpuClockDropMhz,
      powerW: hasKnownCpuTdp && load.cpuDemandPct !== null
        ? Math.round(15 + ((machine.cpu.tdpW ?? 0) * 1.5 - 15) * (load.cpuDemandPct / 100)) : null,
      ratedPowerW: hasKnownCpuTdp ? Math.round((machine.cpu.tdpW ?? 0) * 1.8) : null,
      status: cpuStatus,
      provenance: hasKnownCpu ? 'SIMULATED' : 'UNKNOWN',
      details: {
        cores: hasKnownCpu ? machine.cpu.cores : null,
        threads: hasKnownCpu ? machine.cpu.threads : null,
        socket: machine.cpu.socket || 'UNKNOWN',
      },
      singleThreadPressurePct: load.cpuSingleThreadPct,
      multiThreadLoadPct: load.cpuMultiThreadPct,
      threadsActive: hasKnownCpu && machine.cpu.threads !== null && load.cpuDemandPct !== null
        ? Math.round(machine.cpu.threads * (load.cpuDemandPct / 100)) : null,
    };

    const hasKnownGpuPower = hasKnownGpu && (!isDedicatedGpu || (machine.gpu.powerW ?? 0) > 0);
    const gpuStatus: ComponentLiveMetrics['status'] = !hasKnownGpu
      ? 'UNKNOWN'
      : thermal.isGpuThrottling
      ? 'LIMITING'
      : load.gpuRasterPct > 85
      ? 'HIGH_LOAD'
      : load.gpuRasterPct > 10
      ? 'NORMAL'
      : 'IDLE';

    const gpuMetrics: DigitalTwinFrame['gpu'] = {
      loadPct: load.gpuRasterPct,
      temperatureC: thermal.gpuTemperatureC,
      targetTempLimitC: hasKnownGpuPower ? thermal.gpuThermalLimitC : null,
      thermalHeadroomC: thermal.gpuThermalHeadroomC,
      isThermalLimiting: thermal.gpuThermalHeadroomC !== null && thermal.gpuThermalHeadroomC < 3.0,
      isPowerLimiting: hasKnownGpuPower && (load.gpuRasterPct ?? 0) > 98,
      isThrottling: thermal.isGpuThrottling,
      effectiveClockMhz: thermal.gpuEffectiveClockMhz,
      baseClockMhz: null,
      boostClockMhz: null,
      clockDropMhz: null,
      powerW: hasKnownGpuPower && load.gpuRasterPct !== null
        ? isDedicatedGpu
          ? Math.round(14 + ((machine.gpu.powerW ?? 0) - 14) * (load.gpuRasterPct / 100))
          : Math.round(8 + 15 * (load.gpuRasterPct / 100))
        : null,
      ratedPowerW: hasKnownGpuPower && isDedicatedGpu ? machine.gpu.powerW : null,
      status: gpuStatus,
      provenance: hasKnownGpu ? 'SIMULATED' : 'UNKNOWN',
      details: {
        vramTotal: load.vramTotalGb !== null ? `${load.vramTotalGb} GB` : 'UNKNOWN',
        dedicated: isDedicatedGpu,
      },
      vramUsedGb: load.vramUsedGb,
      vramTotalGb: load.vramTotalGb,
      vramPressurePct: load.vramPressurePct,
      rasterLoadPct: load.gpuRasterPct,
      computeLoadPct: load.gpuComputePct,
      encoderLoadPct: load.encoderLoadPct,
    };

    const ramStatus: DigitalTwinFrame['ram']['status'] =
      load.ramPressurePct === null
        ? 'UNKNOWN'
        : load.ramPressurePct > 92
        ? 'SATURATED'
        : load.ramPressurePct > 78
        ? 'HIGH_LOAD'
        : 'NORMAL';

    const storageStatus: DigitalTwinFrame['storage']['status'] = !hasKnownStorage
      ? 'UNKNOWN'
      : load.storageQueuePressurePct > 90
      ? 'SATURATED'
      : load.storageQueuePressurePct > 70
      ? 'HIGH_LOAD'
      : 'NORMAL';

    // Format time (MM:SS)
    const minutes = Math.floor(second / 60);
    const secs = second % 60;
    const timeFormatted = `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

    const activeWorkloadNames = [
      ...(stack.primary ? [stack.primary.workload.title] : []),
      ...stack.secondaries.map((s) => s.workload.title),
      ...stack.backgrounds.map((b) => b.workload.title),
    ];

    const hasKnownCooler = machine.cooling?.provenance !== 'UNKNOWN' && (machine.cooling?.tdpCapacityW ?? 0) > 0;

    const frame: DigitalTwinFrame = {
      timestampSeconds: second,
      timeFormatted,
      fpsEstimate: {
        averageFps: load.fpsEstimate,
        low1PctFps: load.low1PctFps,
        low01PctFps: load.low1PctFps !== null ? Math.max(1, Math.round(load.low1PctFps * 0.75)) : null,
        frametimeMs: load.fpsEstimate !== null && load.fpsEstimate > 0 ? parseFloat((1000 / load.fpsEstimate).toFixed(1)) : null,
        frametimeVarianceMs: load.low1PctFps !== null && load.low1PctFps > 0 && load.fpsEstimate !== null && load.fpsEstimate > 0
          ? parseFloat((1000 / load.low1PctFps - 1000 / load.fpsEstimate).toFixed(1)) : null,
        // Model quality is never physical HIGH confidence merely because specs were detected.
        confidence: stack.primary && Object.values(stack.primary.workload.demandProfile)
          .filter(value => value && typeof value === 'object' && 'provenance' in value)
          .every((value: any) => value.provenance === 'CALIBRATED' || value.provenance === 'MEASURED') ? 'MEDIUM' : 'LOW',
        provenance: load.fpsEstimate !== null ? 'SIMULATED' : 'UNKNOWN',
      },
      cpu: cpuMetrics,
      gpu: gpuMetrics,
      ram: {
        usedGb: load.ramUsedGb,
        totalGb: load.ramTotalGb,
        pressurePct: load.ramPressurePct,
        bandwidthUsagePct: load.ramBandwidthUsagePct,
        configuredSpeedMts: (machine.ram.configuredSpeedMts ?? 0) > 0 ? machine.ram.configuredSpeedMts : null,
        status: ramStatus,
        provenance: hasKnownRam ? 'SIMULATED' : 'UNKNOWN',
      },
      storage: {
        readSpeedMBps: load.storageReadMBps,
        writeSpeedMBps: load.storageWriteMBps,
        temperatureC: thermal.ssdTemperatureC,
        queuePressurePct: load.storageQueuePressurePct,
        interfaceSpeedMBps: /SATA\s*(III|6\s*Gb\/s)/i.test(primaryStorageInterface) ? 600 : null,
        status: storageStatus,
        provenance: hasKnownStorage ? 'SIMULATED' : 'UNKNOWN',
      },
      psu: {
        estimatedLoadW: psu.estimatedSystemLoadW,
        ratedWattageW: psu.psuRatedPowerW,
        headroomW: psu.powerHeadroomW,
        headroomPct: psu.powerHeadroomPct,
        ageYears: psu.ageYears,
        ageRiskFactor: psu.ageRiskFactor,
        stressState: psu.stressState,
        provenance: psu.stressState === 'UNKNOWN' ? 'UNKNOWN' : 'SIMULATED',
      },
      cooling: {
        fanSpeedPct: thermal.fanSpeedPct,
        cpuFanRpm: thermal.cpuFanRpm,
        gpuFanRpm: thermal.gpuFanRpm,
        coolerCapacityW: hasKnownCooler ? machine.cooling.tdpCapacityW : null,
        thermalSoakFactorPct: thermal.thermalSoakFactorPct,
        ambientTempC: thermal.ambientTemperatureC,
      },
      buses: {
        cpuRam: cpuRamBus,
        cpuGpu: cpuGpuBus,
        gpuVram: gpuVramBus,
        cpuStorage: cpuStorageBus,
        chipsetNetwork: chipsetNetworkBus,
      },
      limitingFactor: bottleneck.factor,
      limitingFactorReasonEs: bottleneck.reasonEs,
      activeWorkloadsCount: activeWorkloadNames.length,
      activeWorkloadNames,
    };

    return { frame, thermalState: thermal };
  }

  /**
   * Generates a full session timeline simulation
   */
  static runFullSimulation(
    machine: Machine,
    stack: WorkloadStack,
    durationSeconds: number,
    userEnteredPsuAgeYears?: number,
    userEnteredMaintenanceMonths?: number,
    options: { precomputedFrames?: DigitalTwinFrame[]; sessionId?: string; createdAt?: string; ambientTemperatureC?: number } = {}
  ): DigitalTwinSessionReport {
    if (options.precomputedFrames && options.precomputedFrames.length !== durationSeconds + 1) {
      throw new Error('PRECOMPUTED_TIMELINE_LENGTH_MISMATCH');
    }
    const frames: DigitalTwinFrame[] = [];
    const events: DigitalTwinEventMarker[] = [];
    let prevThermal: ThermalSimulationState | null = null;
    let prevBottleneck = 'NONE_DETECTED';

    let maxCpuTemp: number | null = null;
    let maxGpuTemp: number | null = null;
    let maxPsuLoad: number | null = null;
    let minThermalHeadroom: number | null = null;
    let minPowerHeadroom: number | null = null;
    let totalFps = 0;
    let min1PctFps = 9999;
    let fpsCount = 0;

    // Simulation steps (1s resolution)
    for (let s = 0; s <= durationSeconds; s++) {
      const { frame, thermalState } = options.precomputedFrames
        ? { frame: options.precomputedFrames[s], thermalState: prevThermal }
        : this.generateFrame(machine, stack, s, prevThermal, userEnteredPsuAgeYears, userEnteredMaintenanceMonths, options.ambientTemperatureC);
      prevThermal = thermalState;
      frames.push(frame);

      // Track peaks only on non-null measured/modeled values
      if (frame.cpu.temperatureC !== null && (maxCpuTemp === null || frame.cpu.temperatureC > maxCpuTemp)) {
        maxCpuTemp = frame.cpu.temperatureC;
      }
      if (frame.gpu.temperatureC !== null && (maxGpuTemp === null || frame.gpu.temperatureC > maxGpuTemp)) {
        maxGpuTemp = frame.gpu.temperatureC;
      }
      if (frame.psu.estimatedLoadW !== null && (maxPsuLoad === null || frame.psu.estimatedLoadW > maxPsuLoad)) {
        maxPsuLoad = frame.psu.estimatedLoadW;
      }
      if (
        frame.cpu.thermalHeadroomC !== null &&
        (minThermalHeadroom === null || frame.cpu.thermalHeadroomC < minThermalHeadroom)
      ) {
        minThermalHeadroom = frame.cpu.thermalHeadroomC;
      }
      if (
        frame.gpu.thermalHeadroomC !== null &&
        (minThermalHeadroom === null || frame.gpu.thermalHeadroomC < minThermalHeadroom)
      ) {
        minThermalHeadroom = frame.gpu.thermalHeadroomC;
      }
      if (
        frame.psu.headroomW !== null &&
        (minPowerHeadroom === null || frame.psu.headroomW < minPowerHeadroom)
      ) {
        minPowerHeadroom = frame.psu.headroomW;
      }

      if (frame.fpsEstimate.averageFps !== null && frame.fpsEstimate.averageFps > 0) {
        totalFps += frame.fpsEstimate.averageFps;
        fpsCount++;
        if (frame.fpsEstimate.low1PctFps !== null && frame.fpsEstimate.low1PctFps < min1PctFps) {
          min1PctFps = frame.fpsEstimate.low1PctFps;
        }
      }

      // Event detection
      if (s === 0 && stack.primary) {
        events.push({
          id: `ev-start-${s}-${events.length}`,
          timestampSeconds: s,
          timeFormatted: frame.timeFormatted,
          type: 'WORKLOAD_ADDED',
          title: `Carga Iniciada: ${stack.primary.workload.title}`,
          description: `Comienza la ejecución de ${stack.primary.workload.title} (${stack.primary.resolution || '1080p'} / ${stack.primary.quality || 'HIGH'}).`,
          affectedSubsystem: 'gpu',
          severity: 'INFO',
        });
      }

      if (frame.limitingFactor !== prevBottleneck && s > 0) {
        events.push({
          id: `ev-bottle-${s}-${events.length}`,
          timestampSeconds: s,
          timeFormatted: frame.timeFormatted,
          type: 'BOTTLENECK_CHANGED',
          title: `Cambio de Régimen: ${DynamicBottleneckEngine.getFactorLabel(frame.limitingFactor)}`,
          description: frame.limitingFactorReasonEs,
          affectedSubsystem: frame.limitingFactor.includes('GPU') ? 'gpu' : frame.limitingFactor.includes('CPU') ? 'cpu' : 'ram',
          severity: frame.limitingFactor.includes('LIMIT') || frame.limitingFactor.includes('THROTTLING') ? 'WARNING' : 'INFO',
        });
        prevBottleneck = frame.limitingFactor;
      }

      if (
        frame.gpu.isThermalLimiting &&
        frame.gpu.temperatureC !== null &&
        !events.some((e) => e.type === 'THERMAL_LIMIT' && s - e.timestampSeconds < 60)
      ) {
        events.push({
          id: `ev-therm-gpu-${s}-${events.length}`,
          timestampSeconds: s,
          timeFormatted: frame.timeFormatted,
          type: 'THERMAL_LIMIT',
          title: 'Límite Térmico de GPU Alcanzado',
          description: `Temperatura de GPU a ${frame.gpu.temperatureC}°C (margen térmico: ${frame.gpu.thermalHeadroomC ?? 'UNKNOWN'}°C).`,
          affectedSubsystem: 'gpu',
          severity: 'CRITICAL',
        });
      }

      if (
        frame.gpu.clockDropMhz !== null &&
        frame.gpu.clockDropMhz > 150 &&
        !events.some((e) => e.type === 'CLOCK_DROP' && s - e.timestampSeconds < 60)
      ) {
        events.push({
          id: `ev-clock-drop-${s}-${events.length}`,
          timestampSeconds: s,
          timeFormatted: frame.timeFormatted,
          type: 'CLOCK_DROP',
          title: `Caída de Frecuencia GPU (-${frame.gpu.clockDropMhz} MHz)`,
          description: `Frecuencia reducida a ${frame.gpu.effectiveClockMhz} MHz por control térmico del silicio.`,
          affectedSubsystem: 'gpu',
          severity: 'WARNING',
        });
      }

      if (
        frame.gpu.vramPressurePct !== null &&
        frame.gpu.vramPressurePct >= 96 &&
        !events.some((e) => e.type === 'VRAM_PRESSURE' && s - e.timestampSeconds < 60)
      ) {
        events.push({
          id: `ev-vram-press-${s}-${events.length}`,
          timestampSeconds: s,
          timeFormatted: frame.timeFormatted,
          type: 'VRAM_PRESSURE',
          title: 'Saturación Crítica de VRAM',
          description: `Uso de VRAM: ${frame.gpu.vramUsedGb ?? 'UNKNOWN'} GB / ${frame.gpu.vramTotalGb ?? 'UNKNOWN'} GB. El motor gráfico requiere paginar texturas a la RAM del sistema.`,
          affectedSubsystem: 'gpu',
          severity: 'WARNING',
        });
      }
    }

    const { dominantFactor, percentages } = DynamicBottleneckEngine.computeSessionBottleneckTimeline(frames);

    // Generate Non-Technical Summary
    let summaryTextNonTechnical = '';
    const recommendations: { actionTitle: string; impact: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNNECESSARY_EXPENSE'; justification: string; estimatedCostUsd?: number }[] = [];

    const primaryTitle = stack.primary?.workload.title || 'la carga seleccionada';
    const avgFpsFinal = fpsCount > 0 ? Math.round(totalFps / fpsCount) : null;
    const min1PctFinal = min1PctFps === 9999 ? null : min1PctFps;
    const fpsText = avgFpsFinal !== null && min1PctFinal !== null
      ? `~${avgFpsFinal} FPS promedio y ${min1PctFinal} FPS en 1% Low proyectados por el modelo`
      : 'FPS UNKNOWN por falta de entradas calibradas o aceleración en el escenario';

    if (dominantFactor === 'UNKNOWN') {
      summaryTextNonTechnical = `SIMULATED / UNKNOWN: no es posible calcular márgenes térmicos, eléctricos ni FPS proyectados para ${primaryTitle} porque faltan componentes clave (TDP, potencia de GPU, cooler o PSU no declarados).`;
      recommendations.push({
        actionTitle: 'Completar Datos Manuales de Fuente y Refrigeración',
        impact: 'HIGH',
        justification: 'El sistema operativo no expone la potencia de la PSU ni el cooler instalado. Ingresá esos datos para habilitar el modelado completo.',
      });
    } else if (dominantFactor === 'HEALTHY_GPU_BOUND') {
      summaryTextNonTechnical = `SIMULATED: en este escenario, la configuración modelada ejecuta ${primaryTitle} con limitación principal en GPU (${fpsText}). Esto no certifica salud ni FPS de una PC física.`;
      recommendations.push({
        actionTitle: 'Configuración Óptima Actual',
        impact: 'LOW',
        justification: 'El sistema no requiere modificaciones de hardware para este perfil de carga.',
      });
    } else if (dominantFactor === 'GPU_THERMAL_LIMIT' || dominantFactor === 'CPU_THERMAL_THROTTLING') {
      summaryTextNonTechnical = `SIMULATED: el modelo térmico alcanza límites bajo la carga declarada (${maxGpuTemp ?? 'UNKNOWN'}°C en GPU y ${maxCpuTemp ?? 'UNKNOWN'}°C en CPU) y proyecta reducción de reloj (${fpsText}). Requiere contrastación con sensores físicos.`;
      recommendations.push({
        actionTitle: 'Optimizar Curva de Ventiladores y Flujo de Aire',
        impact: 'HIGH',
        justification: 'Hipótesis a contrastar: revisar curva de ventiladores, flujo de aire y montaje/pasta; el modelo no garantiza la recuperación térmica.',
      });
      recommendations.push({
        actionTitle: 'Upgrade de Cooler / Gabinete con Mesh Frontal',
        impact: 'MEDIUM',
        justification: 'Puede ampliar la capacidad de disipación del escenario; debe reevaluarse compatibilidad y resultado térmico.',
      });
    } else if (dominantFactor === 'VRAM_PRESSURE') {
      summaryTextNonTechnical = `SIMULATED: el working set declarado para ${primaryTitle} supera la VRAM configurada (${machine.gpu.vramGb ?? 'UNKNOWN'} GB). El modelo penaliza frametimes por transferencias a RAM; no afirma paging medido en el host.`;
      recommendations.push({
        actionTitle: 'Reducir Calidad de Texturas a Medio / Alto',
        impact: 'HIGH',
        justification: 'Puede reducir el working set de texturas en el escenario; el ahorro exacto y el efecto físico deben medirse.',
      });
      recommendations.push({
        actionTitle: 'Upgrade a GPU con 12GB+ de VRAM (ej: RTX 4070 / RX 7800 XT)',
        impact: 'MEDIUM',
        justification: 'Amplía el margen de capacidad para evaluar en el modelo; no garantiza un preset ni FPS sin repetir el ensayo.',
      });
    } else if (dominantFactor === 'CPU_MAIN_THREAD_PRESSURE') {
      summaryTextNonTechnical = `SIMULATED: el perfil de ${primaryTitle} presiona el hilo principal de la CPU configurada y limita la proyección de render (${fpsText}).`;
      recommendations.push({
        actionTitle: 'Subir Resolución a 1440p o Aumentar Calidad Gráfica',
        impact: 'HIGH',
        justification: 'Desplaza carga hacia GPU en el modelo; puede reducir FPS y debe verificarse con una nueva corrida A/B.',
      });
      recommendations.push({
        actionTitle: 'Cambiar GPU actual',
        impact: 'UNNECESSARY_EXPENSE',
        justification: 'Comprar una GPU más cara no aumentará los FPS porque el limitante actual es el procesador.',
      });
    } else {
      summaryTextNonTechnical = `SIMULATED: ninguna regla del modelo alcanzó un umbral crítico en esta corrida (${fpsText}). No certifica estabilidad, salud ni ausencia de fallos físicos.`;
      recommendations.push({
        actionTitle: 'Mantener Mantenimiento Periódico',
        impact: 'LOW',
        justification: 'Limpieza de polvo cada 6 meses para preservar el rendimiento térmico actual.',
      });
    }

    if (userEnteredPsuAgeYears && userEnteredPsuAgeYears >= 6 && minPowerHeadroom !== null && minPowerHeadroom < 120) {
      recommendations.push({
        actionTitle: 'Monitorear Raíl de 12V de Fuente con Edad Declarada',
        impact: 'MEDIUM',
        justification: `Edad declarada: ${userEnteredPsuAgeYears} años; margen del modelo: ${minPowerHeadroom} W. Esto no determina daño ni estabilidad: el raíl +12 V requiere instrumental físico.`,
      });
    }

    return {
      sessionId: options.sessionId || `EVO-LOAD-${Date.now()}`,
      machine,
      stack,
      plannedDurationSeconds: durationSeconds,
      simulatedDurationSeconds: durationSeconds,
      summaryTextNonTechnical,
      whatYouCanDoRecommendations: recommendations,
      dominantLimitingFactor: dominantFactor,
      bottleneckTimelinePercentages: percentages,
      peakMetrics: {
        maxCpuTempC: maxCpuTemp,
        maxGpuTempC: maxGpuTemp,
        maxPsuLoadW: maxPsuLoad,
        minThermalHeadroomC: minThermalHeadroom,
        minPowerHeadroomW: minPowerHeadroom,
        averageFps: avgFpsFinal,
        min1PctFps: min1PctFinal,
      },
      events,
      frames,
      createdAt: options.createdAt || new Date().toISOString(),
    };
  }
}
