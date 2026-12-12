// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — SYSTEM LOAD SOLVER
// Mathematical Capacity vs Demand Equation Engine
// Principle: "NO USAR PORCENTAJES ALEATORIOS. CALCULAR DEMANDA / CAPACIDAD."
// ============================================================================

import { Machine } from '../../types';
import { WorkloadStack } from './types';

export class EvoSystemLoadSolver {
  /**
   * Solves instantaneous system load for all subsystems given the Machine and the active WorkloadStack.
   * Emits null for capacity/pressure ratios when backing hardware dimensions are UNKNOWN.
   */
  static solveInstantaneousLoad(
    machine: Machine,
    stack: WorkloadStack,
    currentSimulatedSeconds: number
  ): {
    cpuDemandPct: number;
    cpuSingleThreadPct: number;
    cpuMultiThreadPct: number;
    gpuRasterPct: number;
    gpuComputePct: number;
    vramUsedGb: number | null;
    vramTotalGb: number | null;
    vramPressurePct: number | null;
    ramUsedGb: number | null;
    ramTotalGb: number | null;
    ramPressurePct: number | null;
    ramBandwidthUsagePct: number | null;
    storageReadMBps: number;
    storageWriteMBps: number;
    storageQueuePressurePct: number;
    encoderLoadPct: number;
    fpsEstimate: number;
    low1PctFps: number;
  } {
    const activeInstances = [
      ...(stack.primary ? [stack.primary] : []),
      ...stack.secondaries,
      ...stack.backgrounds,
    ];

    const hasKnownRam = machine.ram.provenance !== 'UNKNOWN' && machine.ram.sizeGb > 0;
    const hasKnownRamBandwidth =
      hasKnownRam && machine.ram.configuredSpeedMts > 0 && machine.ram.channels > 0;
    const isDedicatedGpu = machine.gpu.isDedicated;
    const hasKnownVram =
      machine.gpu.provenance !== 'UNKNOWN' &&
      (isDedicatedGpu ? machine.gpu.vramGb > 0 : hasKnownRam);

    if (activeInstances.length === 0) {
      const ramTotal = hasKnownRam ? machine.ram.sizeGb : null;
      const ramUsed = ramTotal !== null ? parseFloat(Math.min(3.8, ramTotal * 0.3).toFixed(1)) : null;
      const ramPressure =
        ramTotal !== null && ramUsed !== null ? parseFloat(((ramUsed / ramTotal) * 100).toFixed(1)) : null;

      const vramTotal = hasKnownVram
        ? isDedicatedGpu
          ? machine.gpu.vramGb
          : Math.min(4, (ramTotal ?? 8) * 0.25)
        : null;
      const vramUsed = vramTotal !== null ? parseFloat(Math.min(0.4, vramTotal).toFixed(1)) : null;
      const vramPressure =
        vramTotal !== null && vramUsed !== null ? Math.round((vramUsed / vramTotal) * 100) : null;

      return {
        cpuDemandPct: 3,
        cpuSingleThreadPct: 4,
        cpuMultiThreadPct: 2,
        gpuRasterPct: 1,
        gpuComputePct: 0,
        vramUsedGb: vramUsed,
        vramTotalGb: vramTotal,
        vramPressurePct: vramPressure,
        ramUsedGb: ramUsed,
        ramTotalGb: ramTotal,
        ramPressurePct: ramPressure,
        ramBandwidthUsagePct: hasKnownRamBandwidth ? 4 : null,
        storageReadMBps: 2,
        storageWriteMBps: 1,
        storageQueuePressurePct: machine.storage.provenance !== 'UNKNOWN' ? 1 : 0,
        encoderLoadPct: 0,
        fpsEstimate: 0,
        low1PctFps: 0,
      };
    }

    // Accumulate total raw demands from all active workloads
    let totalCpuSingleThread = 0;
    let totalCpuMultiThread = 0;
    let totalGpuRaster = 0;
    let totalGpuCompute = 0;
    let totalVramDemand = 0.5;
    let totalRamDemand = 3.6;
    let totalStorageRead = 5;
    let totalStorageWrite = 3;
    let totalEncoder = 0;

    for (const inst of activeInstances) {
      const p = inst.workload.demandProfile;
      const resFactor = inst.resolution
        ? inst.workload.resolutionScaleFactors[inst.resolution]
        : 1.0;
      const qualFactor = inst.quality
        ? inst.workload.qualityScaleFactors[inst.quality]
        : 1.0;

      const isPrimary = inst.role === 'PRIMARY';
      const effectiveRes = isPrimary ? resFactor : 1.0;
      const effectiveQual = isPrimary ? qualFactor : 1.0;

      totalCpuSingleThread += p.cpuSingleThreadDemand.value * (isPrimary ? (effectiveQual > 1.2 ? 1.1 : 1.0) : 0.6);
      totalCpuMultiThread += p.cpuMultiThreadDemand.value * (isPrimary ? 1.0 : 0.7);
      totalGpuRaster += p.gpuRasterDemand.value * effectiveRes * effectiveQual;
      totalGpuCompute += p.gpuComputeDemand.value * (effectiveQual > 1.2 ? 1.4 : 1.0);
      totalVramDemand += p.vramDemandGb.value * (isPrimary ? effectiveRes * 0.9 + effectiveQual * 0.3 : 1.0);
      totalRamDemand += p.ramDemandGb.value;
      totalStorageRead += p.storageReadMBps.value;
      totalStorageWrite += p.storageWriteMBps.value;
      totalEncoder += p.encoderDemandPct.value;
    }

    // ------------------------------------------------------------------------
    // Capacity normalization against KNOWN Machine capabilities only
    // ------------------------------------------------------------------------
    // 1. CPU
    const hasKnownCpu = machine.cpu.provenance !== 'UNKNOWN' && machine.cpu.cores > 0;
    const cpuThreads = hasKnownCpu
      ? Math.max(1, machine.cpu.threads > 0 ? machine.cpu.threads : machine.cpu.cores)
      : 0;
    const knownClockGhz =
      machine.cpu.boostClockGhz > 0
        ? machine.cpu.boostClockGhz
        : machine.cpu.baseClockGhz > 0
        ? machine.cpu.baseClockGhz
        : 0;
    const cpuIpcFactor = knownClockGhz > 0 ? knownClockGhz / 4.5 : 1.0;

    const normalizedSingleThread = hasKnownCpu
      ? Math.min(100, Math.round(totalCpuSingleThread / (cpuIpcFactor * 1.05)))
      : 0;
    const normalizedMultiThread =
      hasKnownCpu && cpuThreads > 0
        ? Math.min(100, Math.round((totalCpuMultiThread * 6) / (cpuThreads * cpuIpcFactor)))
        : 0;
    const cpuTotalLoad = hasKnownCpu
      ? Math.min(100, Math.round(normalizedSingleThread * 0.35 + normalizedMultiThread * 0.65))
      : 0;

    // 2. GPU
    const hasKnownGpu = machine.gpu.provenance !== 'UNKNOWN' && machine.gpu.model !== 'UNKNOWN';
    const hasKnownGpuPower = !isDedicatedGpu || machine.gpu.powerW > 0;
    const gpuRawPower = isDedicatedGpu ? (hasKnownGpuPower ? machine.gpu.powerW : 0) : 35;
    const gpuCapacityFactor = hasKnownGpu
      ? isDedicatedGpu
        ? gpuRawPower > 0
          ? Math.max(0.2, gpuRawPower / 220)
          : 0
        : 0.18
      : 0;

    const gpuRasterPct =
      gpuCapacityFactor > 0 ? Math.min(100, Math.round(totalGpuRaster / gpuCapacityFactor)) : 0;
    const gpuComputePct =
      gpuCapacityFactor > 0 ? Math.min(100, Math.round(totalGpuCompute / gpuCapacityFactor)) : 0;

    // 3. VRAM
    const vramTotalGb = hasKnownVram
      ? isDedicatedGpu
        ? machine.gpu.vramGb
        : Math.min(4, machine.ram.sizeGb * 0.25)
      : null;
    const vramUsedGb =
      vramTotalGb !== null
        ? Math.min(parseFloat((vramTotalGb * 1.15).toFixed(1)), parseFloat(totalVramDemand.toFixed(1)))
        : null;
    const vramPressurePct =
      vramTotalGb !== null && vramTotalGb > 0 && vramUsedGb !== null
        ? Math.min(100, Math.round((vramUsedGb / vramTotalGb) * 100))
        : null;

    // 4. RAM
    const ramTotalGb = hasKnownRam ? machine.ram.sizeGb : null;
    const ramUsedGb =
      ramTotalGb !== null ? Math.min(ramTotalGb, parseFloat(totalRamDemand.toFixed(1))) : null;
    const ramPressurePct =
      ramTotalGb !== null && ramTotalGb > 0 && ramUsedGb !== null
        ? Math.min(100, Math.round((ramUsedGb / ramTotalGb) * 100))
        : null;

    // Memory Bandwidth calculation ONLY when speed & channels are known
    let ramBandwidthUsagePct: number | null = null;
    if (hasKnownRamBandwidth) {
      const maxTheoreticalBandwidthGBps =
        (machine.ram.configuredSpeedMts * 8 * machine.ram.channels) / 1000;
      const effectiveRamDemandGBps =
        cpuTotalLoad * 0.3 + (isDedicatedGpu ? 12 : 35) + totalStorageRead / 1000;
      ramBandwidthUsagePct =
        maxTheoreticalBandwidthGBps > 0
          ? Math.min(100, Math.round((effectiveRamDemandGBps / maxTheoreticalBandwidthGBps) * 100))
          : null;
    }

    // 5. Storage
    const storageType = machine.storage.type;
    const hasKnownStorage = machine.storage.provenance !== 'UNKNOWN' && storageType !== 'UNKNOWN';
    const maxReadMBps = storageType === 'NVMe M.2' ? 5000 : storageType === 'SATA SSD' ? 540 : 160;
    const maxWriteMBps = storageType === 'NVMe M.2' ? 4200 : storageType === 'SATA SSD' ? 500 : 140;

    const loadPhaseFactor = currentSimulatedSeconds < 15 ? 1.8 : 1.0;
    const storageReadMBps = hasKnownStorage
      ? Math.min(maxReadMBps, Math.round(totalStorageRead * loadPhaseFactor))
      : 0;
    const storageWriteMBps = hasKnownStorage ? Math.min(maxWriteMBps, Math.round(totalStorageWrite)) : 0;
    const storageQueuePressurePct = hasKnownStorage
      ? Math.min(100, Math.round((storageReadMBps / maxReadMBps) * 100))
      : 0;

    // 6. FPS Projections (Only when CPU & GPU baselines exist)
    let estimatedFps = 0;
    let low1Fps = 0;

    if (stack.primary && hasKnownCpu && gpuCapacityFactor > 0) {
      const cpuLimitFps = Math.round((300 / Math.max(20, normalizedSingleThread)) * 60);
      const gpuLimitFps = Math.round((300 / Math.max(15, gpuRasterPct)) * 55);
      const vramBottleneckFactor =
        vramPressurePct !== null && vramPressurePct > 98
          ? 0.65
          : vramPressurePct !== null && vramPressurePct > 92
          ? 0.88
          : 1.0;
      const ramPressureFactor =
        ramPressurePct !== null && ramPressurePct > 95
          ? 0.72
          : ramPressurePct !== null && ramPressurePct > 88
          ? 0.92
          : 1.0;

      const rawFps = Math.min(cpuLimitFps, gpuLimitFps) * vramBottleneckFactor * ramPressureFactor;
      estimatedFps = Math.max(12, Math.round(rawFps));

      const frametimeVariancePct =
        (vramPressurePct !== null && vramPressurePct > 95 ? 0.45 : 0.15) +
        (ramPressurePct !== null && ramPressurePct > 90 ? 0.25 : 0.08);
      low1Fps = Math.max(5, Math.round(estimatedFps * (1 - frametimeVariancePct)));
    }

    return {
      cpuDemandPct: cpuTotalLoad,
      cpuSingleThreadPct: normalizedSingleThread,
      cpuMultiThreadPct: normalizedMultiThread,
      gpuRasterPct,
      gpuComputePct,
      vramUsedGb,
      vramTotalGb,
      vramPressurePct,
      ramUsedGb,
      ramTotalGb,
      ramPressurePct,
      ramBandwidthUsagePct,
      storageReadMBps,
      storageWriteMBps,
      storageQueuePressurePct,
      encoderLoadPct: Math.min(100, totalEncoder),
      fpsEstimate: estimatedFps,
      low1PctFps: low1Fps,
    };
  }
}
