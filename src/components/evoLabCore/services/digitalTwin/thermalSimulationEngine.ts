// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — THERMAL SIMULATION ENGINE
// Real-world Differential Heat Physics & Progressive Thermal Soak Model
// Formula: T(t+dt) = T(t) + (HeatGenerated - HeatDissipated) * dt / ThermalMass
// ============================================================================

import { Machine } from '../../types';

export interface ThermalSimulationState {
  cpuTemperatureC: number | null;
  gpuTemperatureC: number | null;
  ssdTemperatureC: number | null;
  ambientTemperatureC: number;
  caseInternalTemperatureC: number | null;
  cpuThermalHeadroomC: number | null;
  gpuThermalHeadroomC: number | null;
  cpuTjMaxC: number;
  gpuThermalLimitC: number;
  isCpuThrottling: boolean;
  isGpuThrottling: boolean;
  cpuEffectiveClockMhz: number | null;
  gpuEffectiveClockMhz: number | null;
  fanSpeedPct: number | null;
  cpuFanRpm: number | null;
  gpuFanRpm: number | null;
  thermalSoakFactorPct: number | null;
}

export class ThermalSimulationEngine {
  private static readonly DEFAULT_AMBIENT_C = 22.0;

  // Thermal Mass constants (Joules per degree Celsius)
  private static readonly CPU_COOLER_THERMAL_MASS = 180.0;  // Copper/Aluminum mass
  private static readonly GPU_COOLER_THERMAL_MASS = 240.0;  // Triple-fan heatsink mass
  private static readonly CHASSIS_AIR_THERMAL_MASS = 600.0; // Air volume inside case

  /**
   * Advances the thermal state by dtSeconds using differential heat equations
   * ONLY for subsystems whose physical TDP/cooler specs are known.
   */
  static stepThermal(
    machine: Machine,
    prevState: ThermalSimulationState | null,
    cpuLoadPct: number,
    gpuLoadPct: number,
    ssdReadMBps: number,
    _elapsedSeconds: number,
    dtSeconds: number = 1.0,
    ambientTemperatureC: number = ThermalSimulationEngine.DEFAULT_AMBIENT_C
  ): ThermalSimulationState {
    const declaredAmbient = Number.isFinite(ambientTemperatureC)
      ? Math.max(-20, Math.min(60, ambientTemperatureC))
      : ThermalSimulationEngine.DEFAULT_AMBIENT_C;
    const ambient = prevState ? prevState.ambientTemperatureC : declaredAmbient;
    const cpuTjMax = 100.0;
    const gpuThermalLimit = 83.0;

    const hasKnownCpuTdp = machine.cpu.provenance !== 'UNKNOWN' && machine.cpu.tdpW > 0;
    const hasKnownCooler = machine.cooling?.provenance !== 'UNKNOWN' && (machine.cooling?.tdpCapacityW ?? 0) > 0;
    const canModelCpuThermal = hasKnownCpuTdp && hasKnownCooler;

    const hasKnownCpuBoost = machine.cpu.provenance !== 'UNKNOWN' && machine.cpu.boostClockGhz > 0;
    const hasKnownCpuBase = machine.cpu.provenance !== 'UNKNOWN' && machine.cpu.baseClockGhz > 0;

    const isDedicatedGpu = machine.gpu.isDedicated === true;
    const hasKnownGpuThermal =
      machine.gpu.provenance !== 'UNKNOWN' && machine.gpu.isDedicated !== null &&
      (!isDedicatedGpu || (machine.gpu.powerW ?? 0) > 0);
    const hasKnownStorage = machine.storage.provenance !== 'UNKNOWN' && machine.storage.type !== 'UNKNOWN';
    const hasKnownFans = Boolean(machine.fans && machine.fans.provenance !== 'UNKNOWN' && machine.fans.count > 0);

    // Initial state at t=0
    if (!prevState) {
      const initCpuTemp = canModelCpuThermal ? ambient + 12.0 : null;
      const initGpuTemp = hasKnownGpuThermal ? ambient + 10.0 : null;
      const initCaseTemp = canModelCpuThermal || hasKnownGpuThermal ? ambient + 4.0 : null;
      const initSsdTemp = hasKnownStorage && initCaseTemp !== null ? ambient + 14.0 : null;

      return {
        cpuTemperatureC: initCpuTemp,
        gpuTemperatureC: initGpuTemp,
        ssdTemperatureC: initSsdTemp,
        ambientTemperatureC: ambient,
        caseInternalTemperatureC: initCaseTemp,
        cpuThermalHeadroomC: initCpuTemp !== null ? cpuTjMax - initCpuTemp : null,
        gpuThermalHeadroomC: initGpuTemp !== null ? gpuThermalLimit - initGpuTemp : null,
        cpuTjMaxC: cpuTjMax,
        gpuThermalLimitC: gpuThermalLimit,
        isCpuThrottling: false,
        isGpuThrottling: false,
        cpuEffectiveClockMhz: hasKnownCpuBoost
          ? Math.round(machine.cpu.boostClockGhz * 1000)
          : hasKnownCpuBase
          ? Math.round(machine.cpu.baseClockGhz * 1000)
          : null,
        // MachineGPU does not carry verified base/boost clocks; never invent them.
        gpuEffectiveClockMhz: null,
        fanSpeedPct: hasKnownCooler || hasKnownFans ? 30 : null,
        cpuFanRpm: hasKnownCooler ? 800 : null,
        gpuFanRpm: isDedicatedGpu && hasKnownGpuThermal ? 0 : null,
        thermalSoakFactorPct: initCaseTemp !== null ? 0 : null,
      };
    }

    const prevCaseTemp = prevState.caseInternalTemperatureC ?? ambient + 4.0;

    // 1. Airflow / Fans
    const caseFansCount = hasKnownFans ? machine.fans.count : 0;
    const airflowEfficiency = hasKnownFans ? Math.min(1.2, 0.65 + caseFansCount * 0.12) : 0.75;

    const knownMaxTemp = Math.max(
      prevState.cpuTemperatureC ?? 0,
      prevState.gpuTemperatureC ?? 0
    );
    const prevFanPct = prevState.fanSpeedPct ?? 30;
    const targetFanSpeedPct = knownMaxTemp > 0
      ? Math.min(100, Math.max(30, Math.round(((knownMaxTemp - 40) / 45) * 100)))
      : 30;
    const fanSpeedPct = hasKnownCooler || hasKnownFans
      ? Math.round(prevFanPct + (targetFanSpeedPct - prevFanPct) * 0.15)
      : null;

    // 2. CPU Differential Thermal Step (only when CPU TDP & Cooler TDP are known)
    let newCpuTemp: number | null = null;
    let cpuInstantPowerW = 0;
    if (canModelCpuThermal && prevState.cpuTemperatureC !== null) {
      const cpuBaseTdp = machine.cpu.tdpW;
      const cpuMaxPower = cpuBaseTdp > 65 ? cpuBaseTdp * 1.8 : Math.max(cpuBaseTdp, 120);
      cpuInstantPowerW = 15 + (cpuMaxPower - 15) * Math.pow(cpuLoadPct / 100, 1.2);

      const coolerCapacityW = machine.cooling.tdpCapacityW;
      const effFan = (fanSpeedPct ?? 50) / 100;
      const cpuCoolerEffectiveness = (coolerCapacityW / 180.0) * effFan * airflowEfficiency;
      const cpuDeltaT = prevState.cpuTemperatureC - prevCaseTemp;
      const cpuHeatDissipatedW = Math.max(0, cpuDeltaT * 1.8 * cpuCoolerEffectiveness);
      const cpuTempChange = ((cpuInstantPowerW - cpuHeatDissipatedW) * dtSeconds) / this.CPU_COOLER_THERMAL_MASS;
      newCpuTemp = Math.max(ambient + 10, prevState.cpuTemperatureC + cpuTempChange);
    }

    // 3. GPU Differential Thermal Step (only when GPU power/provenance is known)
    let newGpuTemp: number | null = null;
    let gpuInstantPowerW = 0;
    if (hasKnownGpuThermal && prevState.gpuTemperatureC !== null) {
      const gpuTgp = isDedicatedGpu ? machine.gpu.powerW : 15;
      gpuInstantPowerW = isDedicatedGpu
        ? 12 + (gpuTgp - 12) * Math.pow(gpuLoadPct / 100, 1.3)
        : 8 + 15 * (gpuLoadPct / 100);

      const effFan = (fanSpeedPct ?? 50) / 100;
      const gpuDeltaT = prevState.gpuTemperatureC - prevCaseTemp;
      const gpuHeatDissipatedW = Math.max(0, gpuDeltaT * 2.2 * effFan * airflowEfficiency);
      const gpuTempChange = ((gpuInstantPowerW - gpuHeatDissipatedW) * dtSeconds) / this.GPU_COOLER_THERMAL_MASS;
      newGpuTemp = Math.max(ambient + 8, prevState.gpuTemperatureC + gpuTempChange);
    }

    // 4. Case Internal Thermal Soak (only if at least CPU or GPU heat is known)
    let newCaseTemp: number | null = null;
    if (canModelCpuThermal || hasKnownGpuThermal) {
      const totalInternalHeatW = (cpuInstantPowerW + gpuInstantPowerW) * 0.45;
      const effFan = (fanSpeedPct ?? 50) / 100;
      const caseExhaustW = (prevCaseTemp - ambient) * 6.5 * effFan * airflowEfficiency;
      const caseAirChange = ((totalInternalHeatW - caseExhaustW) * dtSeconds) / this.CHASSIS_AIR_THERMAL_MASS;
      newCaseTemp = Math.max(ambient, prevCaseTemp + caseAirChange);
    }

    // 5. SSD Temp
    let newSsdTemp: number | null = null;
    if (hasKnownStorage && newCaseTemp !== null) {
      const ssdReadLoadFactor = Math.min(1.0, ssdReadMBps / 3000);
      const ssdTargetTemp = newCaseTemp + 8 + ssdReadLoadFactor * 24;
      const prevSsd = prevState.ssdTemperatureC ?? ambient + 14.0;
      newSsdTemp = prevSsd + (ssdTargetTemp - prevSsd) * 0.05;
    }

    // 6. Throttling and Clock Reduction Feedback Loop
    const cpuThermalHeadroom = newCpuTemp !== null ? parseFloat((cpuTjMax - newCpuTemp).toFixed(1)) : null;
    const gpuThermalHeadroom = newGpuTemp !== null ? parseFloat((gpuThermalLimit - newGpuTemp).toFixed(1)) : null;

    const isCpuThrottling = cpuThermalHeadroom !== null && cpuThermalHeadroom <= 2.0;
    const isGpuThrottling = gpuThermalHeadroom !== null && gpuThermalHeadroom <= 1.0;

    let cpuEffectiveClockMhz: number | null = null;
    if (hasKnownCpuBoost) {
      const baseBoostMhz = Math.round(machine.cpu.boostClockGhz * 1000);
      const minBaseMhz = hasKnownCpuBase ? Math.round(machine.cpu.baseClockGhz * 1000) : Math.round(baseBoostMhz * 0.75);
      cpuEffectiveClockMhz = baseBoostMhz;
      if (cpuThermalHeadroom !== null && cpuThermalHeadroom < 10.0) {
        const penaltyMhz = Math.round((10.0 - Math.max(0, cpuThermalHeadroom)) * 45);
        cpuEffectiveClockMhz = Math.max(minBaseMhz, cpuEffectiveClockMhz - penaltyMhz);
      }
    } else if (hasKnownCpuBase) {
      cpuEffectiveClockMhz = Math.round(machine.cpu.baseClockGhz * 1000);
    }

    // Thermal headroom/throttling is modelled, but an effective GPU clock requires
    // a declared clock specification that MachineGPU currently does not provide.
    const gpuEffectiveClockMhz: number | null = null;

    const thermalSoakFactorPct =
      newCaseTemp !== null
        ? Math.min(100, Math.round(((newCaseTemp - ambient) / 20.0) * 100))
        : null;

    const cpuFanRpm = hasKnownCooler && fanSpeedPct !== null ? Math.round(600 + (fanSpeedPct / 100) * 1400) : null;
    const gpuFanRpm =
      isDedicatedGpu && hasKnownGpuThermal && fanSpeedPct !== null
        ? newGpuTemp !== null && newGpuTemp > 50
          ? Math.round(800 + (fanSpeedPct / 100) * 1600)
          : 0
        : null;

    return {
      cpuTemperatureC: newCpuTemp !== null ? parseFloat(newCpuTemp.toFixed(1)) : null,
      gpuTemperatureC: newGpuTemp !== null ? parseFloat(newGpuTemp.toFixed(1)) : null,
      ssdTemperatureC: newSsdTemp !== null ? parseFloat(newSsdTemp.toFixed(1)) : null,
      ambientTemperatureC: ambient,
      caseInternalTemperatureC: newCaseTemp !== null ? parseFloat(newCaseTemp.toFixed(1)) : null,
      cpuThermalHeadroomC: cpuThermalHeadroom,
      gpuThermalHeadroomC: gpuThermalHeadroom,
      cpuTjMaxC: cpuTjMax,
      gpuThermalLimitC: gpuThermalLimit,
      isCpuThrottling,
      isGpuThrottling,
      cpuEffectiveClockMhz,
      gpuEffectiveClockMhz,
      fanSpeedPct,
      cpuFanRpm,
      gpuFanRpm,
      thermalSoakFactorPct,
    };
  }
}
