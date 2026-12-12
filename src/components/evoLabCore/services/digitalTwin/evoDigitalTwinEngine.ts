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
    userEnteredMaintenanceMonths?: number
  ): { frame: DigitalTwinFrame; thermalState: ThermalSimulationState } {
    // 1. Solve Load across Subsystems
    const load = EvoSystemLoadSolver.solveInstantaneousLoad(machine, stack, second);

    // 2. Step Thermal Differential Physics
    const thermal = ThermalSimulationEngine.stepThermal(
      machine,
      prevThermalState,
      load.cpuDemandPct,
      load.gpuRasterPct,
      load.storageReadMBps,
      second,
      1.0
    );

    // 3. Evaluate PSU Power Draw and Margins
    const psu = PSUStressModel.evaluate(
      machine,
      load.cpuDemandPct,
      load.gpuRasterPct,
      userEnteredPsuAgeYears
    );

    // 4. Classify Bottleneck
    const hasKnownCpu = machine.cpu.provenance !== 'UNKNOWN' && machine.cpu.cores > 0;
    const hasKnownRam = machine.ram.provenance !== 'UNKNOWN' && machine.ram.sizeGb > 0;
    const hasKnownGpu = machine.gpu.provenance !== 'UNKNOWN' && machine.gpu.model !== 'UNKNOWN';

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

    // 5. Construct Interconnecting Bus States (never invent 6000 MT/s or bandwidth when UNKNOWN)
    const hasKnownRamBus =
      hasKnownRam && machine.ram.configuredSpeedMts > 0 && machine.ram.channels > 0;
    const maxRamBwGbps = hasKnownRamBus
      ? parseFloat(((machine.ram.configuredSpeedMts * 8 * machine.ram.channels) / 1000).toFixed(1))
      : null;
    const cpuRamBusStatus: BusState['status'] =
      load.ramBandwidthUsagePct === null
        ? 'UNKNOWN'
        : load.ramBandwidthUsagePct > 90
        ? 'SATURATED'
        : load.ramBandwidthUsagePct > 75
        ? 'HIGH_LOAD'
        : 'NORMAL';
    const cpuRamBus: BusState = {
      utilizationEstimatePct: load.ramBandwidthUsagePct,
      effectiveDemandGbps:
        load.ramBandwidthUsagePct !== null && maxRamBwGbps !== null
          ? parseFloat(((load.ramBandwidthUsagePct / 100) * maxRamBwGbps).toFixed(1))
          : null,
      availableBandwidthGbps: maxRamBwGbps,
      status: cpuRamBusStatus,
      provenance: !hasKnownRamBus ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
      label:
        machine.ram.configuredSpeedMts > 0
          ? `${machine.ram.configuredSpeedMts} MT/s Bus`
          : 'Bus DDR: UNKNOWN',
    };

    const isDedicatedGpu = machine.gpu.isDedicated;
    const hasKnownPcie = Boolean(machine.gpu.pcieGen && machine.gpu.pcieGen !== 'UNKNOWN');
    const pcieGen = hasKnownPcie ? machine.gpu.pcieGen! : 'PCIe: UNKNOWN';
    const pcieDemand = hasKnownGpu
      ? isDedicatedGpu
        ? Math.min(
            100,
            Math.round(load.gpuRasterPct * 0.75 + (load.vramPressurePct !== null && load.vramPressurePct > 95 ? 25 : 0))
          )
        : 90
      : null;
    const cpuGpuBusStatus: BusState['status'] =
      pcieDemand === null ? 'UNKNOWN' : pcieDemand > 90 ? 'HIGH_LOAD' : pcieDemand > 40 ? 'NORMAL' : 'IDLE';
    const cpuGpuBus: BusState = {
      utilizationEstimatePct: pcieDemand,
      effectiveDemandGbps: pcieDemand !== null ? parseFloat((pcieDemand * 0.315).toFixed(1)) : null,
      availableBandwidthGbps: hasKnownPcie ? 31.5 : null,
      status: cpuGpuBusStatus,
      provenance: !hasKnownGpu ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
      label: hasKnownPcie ? `${pcieGen} Link` : 'PCIe: UNKNOWN',
    };

    const hasKnownVram = load.vramPressurePct !== null;
    const vramBusDemand = hasKnownVram
      ? Math.min(100, Math.round(load.gpuRasterPct * 0.85 + (load.vramPressurePct ?? 0) * 0.15))
      : null;
    const gpuVramBus: BusState = {
      utilizationEstimatePct: vramBusDemand,
      effectiveDemandGbps: vramBusDemand !== null ? parseFloat((vramBusDemand * 5.04).toFixed(1)) : null,
      availableBandwidthGbps: hasKnownVram ? 504.0 : null,
      status: vramBusDemand === null ? 'UNKNOWN' : vramBusDemand > 90 ? 'HIGH_LOAD' : 'NORMAL',
      provenance: !hasKnownVram ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
      label: isDedicatedGpu ? 'VRAM GDDR Bus' : 'Memoria Compartida',
    };

    const hasKnownStorage = machine.storage.provenance !== 'UNKNOWN' && machine.storage.type !== 'UNKNOWN';
    const storageBusDemand = hasKnownStorage ? Math.min(100, Math.round(load.storageQueuePressurePct)) : null;
    const cpuStorageBus: BusState = {
      utilizationEstimatePct: storageBusDemand,
      effectiveDemandGbps: hasKnownStorage ? parseFloat((load.storageReadMBps / 125).toFixed(1)) : null,
      availableBandwidthGbps: hasKnownStorage ? (machine.storage.type === 'NVMe M.2' ? 64.0 : 6.0) : null,
      status: storageBusDemand === null ? 'UNKNOWN' : storageBusDemand > 85 ? 'HIGH_LOAD' : 'NORMAL',
      provenance: !hasKnownStorage ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
      label: !hasKnownStorage
        ? 'Almacenamiento: UNKNOWN'
        : machine.storage.type === 'NVMe M.2'
        ? 'Direct PCIe NVMe'
        : 'SATA 6Gb/s',
    };

    const chipsetNetworkBus: BusState = {
      utilizationEstimatePct: 15,
      effectiveDemandGbps: 0.15,
      availableBandwidthGbps: 2.5,
      status: 'NORMAL',
      provenance: 'DERIVED',
      label: 'Enlace LAN',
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

    const cpuMetrics: ComponentLiveMetrics & {
      singleThreadPressurePct: number;
      multiThreadLoadPct: number;
      threadsActive: number;
    } = {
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
      powerW: hasKnownCpuTdp
        ? Math.round(15 + (machine.cpu.tdpW * 1.5 - 15) * (load.cpuDemandPct / 100))
        : null,
      ratedPowerW: hasKnownCpuTdp ? Math.round(machine.cpu.tdpW * 1.8) : null,
      status: cpuStatus,
      provenance: !hasKnownCpu ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
      details: {
        cores: hasKnownCpu ? machine.cpu.cores : null,
        threads: hasKnownCpu ? machine.cpu.threads : null,
        socket: machine.cpu.socket || 'UNKNOWN',
      },
      singleThreadPressurePct: load.cpuSingleThreadPct,
      multiThreadLoadPct: load.cpuMultiThreadPct,
      threadsActive: hasKnownCpu ? Math.round(machine.cpu.threads * (load.cpuDemandPct / 100)) : 0,
    };

    const hasKnownGpuPower = hasKnownGpu && (!isDedicatedGpu || machine.gpu.powerW > 0);
    const gpuStatus: ComponentLiveMetrics['status'] = !hasKnownGpu
      ? 'UNKNOWN'
      : thermal.isGpuThrottling
      ? 'LIMITING'
      : load.gpuRasterPct > 85
      ? 'HIGH_LOAD'
      : load.gpuRasterPct > 10
      ? 'NORMAL'
      : 'IDLE';

    const gpuClockDropMhz =
      thermal.gpuEffectiveClockMhz !== null
        ? Math.max(0, (isDedicatedGpu ? 2650 : 1500) - thermal.gpuEffectiveClockMhz)
        : null;

    const gpuMetrics: ComponentLiveMetrics & {
      vramUsedGb: number | null;
      vramTotalGb: number | null;
      vramPressurePct: number | null;
      rasterLoadPct: number;
      computeLoadPct: number;
      encoderLoadPct: number;
    } = {
      loadPct: load.gpuRasterPct,
      temperatureC: thermal.gpuTemperatureC,
      targetTempLimitC: thermal.gpuThermalLimitC,
      thermalHeadroomC: thermal.gpuThermalHeadroomC,
      isThermalLimiting: thermal.gpuThermalHeadroomC !== null && thermal.gpuThermalHeadroomC < 3.0,
      isPowerLimiting: hasKnownGpuPower && load.gpuRasterPct > 98,
      isThrottling: thermal.isGpuThrottling,
      effectiveClockMhz: thermal.gpuEffectiveClockMhz,
      baseClockMhz: hasKnownGpuPower ? (isDedicatedGpu ? 2200 : 1100) : null,
      boostClockMhz: hasKnownGpuPower ? (isDedicatedGpu ? 2650 : 1500) : null,
      clockDropMhz: gpuClockDropMhz,
      powerW:
        hasKnownGpuPower && isDedicatedGpu
          ? Math.round(14 + (machine.gpu.powerW - 14) * (load.gpuRasterPct / 100))
          : hasKnownGpuPower && !isDedicatedGpu
          ? Math.round(8 + 15 * (load.gpuRasterPct / 100))
          : null,
      ratedPowerW: hasKnownGpuPower && isDedicatedGpu ? machine.gpu.powerW : null,
      status: gpuStatus,
      provenance: !hasKnownGpu ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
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
        low01PctFps: load.low1PctFps > 0 ? Math.max(1, Math.round(load.low1PctFps * 0.75)) : 0,
        frametimeMs: load.fpsEstimate > 0 ? parseFloat((1000 / load.fpsEstimate).toFixed(1)) : 0,
        frametimeVarianceMs:
          load.low1PctFps > 0 && load.fpsEstimate > 0
            ? parseFloat((1000 / load.low1PctFps - 1000 / load.fpsEstimate).toFixed(1))
            : 0,
        confidence: machine.isDetected && hasKnownGpuPower ? 'HIGH' : 'MEDIUM',
        provenance: !hasKnownCpu || !hasKnownGpuPower ? 'UNKNOWN' : machine.isDetected ? 'ESTIMATED' : 'SIMULATED',
      },
      cpu: cpuMetrics,
      gpu: gpuMetrics,
      ram: {
        usedGb: load.ramUsedGb,
        totalGb: load.ramTotalGb,
        pressurePct: load.ramPressurePct,
        bandwidthUsagePct: load.ramBandwidthUsagePct,
        configuredSpeedMts: machine.ram.configuredSpeedMts > 0 ? machine.ram.configuredSpeedMts : null,
        status: ramStatus,
        provenance: !hasKnownRam ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
      },
      storage: {
        readSpeedMBps: load.storageReadMBps,
        writeSpeedMBps: load.storageWriteMBps,
        temperatureC: thermal.ssdTemperatureC,
        queuePressurePct: load.storageQueuePressurePct,
        interfaceSpeedMBps: hasKnownStorage ? (machine.storage.type === 'NVMe M.2' ? 5000 : 540) : 0,
        status: storageStatus,
        provenance: !hasKnownStorage ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
      },
      psu: {
        estimatedLoadW: psu.estimatedSystemLoadW,
        ratedWattageW: psu.psuRatedPowerW,
        headroomW: psu.powerHeadroomW,
        headroomPct: psu.powerHeadroomPct,
        ageYears: psu.ageYears,
        ageRiskFactor: psu.ageRiskFactor,
        stressState: psu.stressState,
        provenance:
          psu.stressState === 'UNKNOWN' ? 'UNKNOWN' : machine.isDetected ? 'DERIVED' : 'SIMULATED',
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
    userEnteredMaintenanceMonths?: number
  ): DigitalTwinSessionReport {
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
      const { frame, thermalState } = this.generateFrame(
        machine,
        stack,
        s,
        prevThermal,
        userEnteredPsuAgeYears,
        userEnteredMaintenanceMonths
      );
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

      if (frame.fpsEstimate.averageFps > 0) {
        totalFps += frame.fpsEstimate.averageFps;
        fpsCount++;
        if (frame.fpsEstimate.low1PctFps < min1PctFps) {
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
    const avgFpsFinal = fpsCount > 0 ? Math.round(totalFps / fpsCount) : 0;
    const min1PctFinal = min1PctFps === 9999 ? 0 : min1PctFps;

    if (dominantFactor === 'UNKNOWN') {
      summaryTextNonTechnical = `No es posible calcular márgenes térmicos, eléctricos ni FPS proyectados para ${primaryTitle} porque la máquina activa tiene componentes clave en estado UNKNOWN (TDP, potencia de GPU, cooler o PSU no declarados).`;
      recommendations.push({
        actionTitle: 'Completar Datos Manuales de Fuente y Refrigeración',
        impact: 'HIGH',
        justification: 'El sistema operativo no expone la potencia de la PSU ni el cooler instalado. Ingresá esos datos para habilitar el modelado completo.',
      });
    } else if (dominantFactor === 'HEALTHY_GPU_BOUND') {
      summaryTextNonTechnical = `Tu PC ejecuta ${primaryTitle} con un comportamiento equilibrado y saludable. La placa de video trabaja a plena utilización (~${avgFpsFinal} FPS promedio con ${min1PctFinal} FPS en 1% Low), mientras el procesador y la memoria mantienen margen de seguridad disponible.`;
      recommendations.push({
        actionTitle: 'Configuración Óptima Actual',
        impact: 'LOW',
        justification: 'El sistema no requiere modificaciones de hardware para este perfil de carga.',
      });
    } else if (dominantFactor === 'GPU_THERMAL_LIMIT' || dominantFactor === 'CPU_THERMAL_THROTTLING') {
      summaryTextNonTechnical = `Tu PC puede iniciar ${primaryTitle} con buen rendimiento, pero tras unos minutos bajo carga continua el sistema satura su disipación térmica (alcanzó ${maxGpuTemp ?? 'UNKNOWN'}°C en GPU y ${maxCpuTemp ?? 'UNKNOWN'}°C en CPU). El silicio reduce su frecuencia para protegerse, afectando los FPS mínimos.`;
      recommendations.push({
        actionTitle: 'Optimizar Curva de Ventiladores y Flujo de Aire',
        impact: 'HIGH',
        justification: 'Aumentar las RPM de ventiladores del gabinete o cambiar pasta térmica recuperará el margen térmico perdido sin costo significativo.',
        estimatedCostUsd: 15,
      });
      recommendations.push({
        actionTitle: 'Upgrade de Cooler / Gabinete con Mesh Frontal',
        impact: 'MEDIUM',
        justification: 'Permitirá disipar la carga continua sin que el silicio alcance los límites térmicos operativos.',
        estimatedCostUsd: 45,
      });
    } else if (dominantFactor === 'VRAM_PRESSURE') {
      summaryTextNonTechnical = `El juego requiere más memoria de video (${primaryTitle} exige más de ${machine.gpu.vramGb > 0 ? machine.gpu.vramGb : 'la disponible'} GB en este preset) de la que posee tu placa física. Cada vez que la VRAM se llena, la placa debe pedir texturas a la memoria RAM general, lo que genera tirones y micro-congelamientos.`;
      recommendations.push({
        actionTitle: 'Reducir Calidad de Texturas a Medio / Alto',
        impact: 'HIGH',
        justification: 'Ajuste inmediato sin gasto que reducirá el consumo de VRAM en ~2.5 GB, eliminando los tirones.',
      });
      recommendations.push({
        actionTitle: 'Upgrade a GPU con 12GB+ de VRAM (ej: RTX 4070 / RX 7800 XT)',
        impact: 'MEDIUM',
        justification: 'Garantizará soporte nativo de texturas Ultra en resoluciones 1440p y 4K.',
        estimatedCostUsd: 549,
      });
    } else if (dominantFactor === 'CPU_MAIN_THREAD_PRESSURE') {
      summaryTextNonTechnical = `El hilo principal de ${primaryTitle} satura un núcleo de procesamiento de tu CPU, impidiendo que la placa de video reciba los comandos de render con la suficiente rapidez.`;
      recommendations.push({
        actionTitle: 'Subir Resolución a 1440p o Aumentar Calidad Gráfica',
        impact: 'HIGH',
        justification: 'Aumentar la carga en la GPU no bajará tus FPS y aprovechará mejor el silicio gráfico sin gastar dinero.',
      });
      recommendations.push({
        actionTitle: 'Cambiar GPU actual',
        impact: 'UNNECESSARY_EXPENSE',
        justification: 'Comprar una GPU más cara no aumentará los FPS porque el limitante actual es el procesador.',
      });
    } else {
      summaryTextNonTechnical = `Ensayo completado satisfactoriamente. Todos los subsistemas medibles operaron dentro de parámetros normales sin desbordamientos críticos.`;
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
        justification: `La fuente tiene ${userEnteredPsuAgeYears} años declarados y opera con ${minPowerHeadroom}W de margen ante picos transitorios. No está dañada, pero conviene verificar estabilidad de voltajes.`,
      });
    }

    return {
      sessionId: `EVO-LOAD-${Date.now()}`,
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
      createdAt: new Date().toISOString(),
    };
  }
}
