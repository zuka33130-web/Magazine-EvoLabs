// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — SYSTEM LOAD SOLVER
// Demand / known-capacity equations used by EvoDigitalTwinEngine and the
// unified operating context. Unknown capacity yields null, never zero load.
// ============================================================================

import { Machine } from '../../types';
import { WorkloadStack } from './types';
import { knownRamTheoreticalBandwidthGBps } from '../../../../utils/ramBandwidth';

export interface InstantaneousSystemLoad {
  cpuDemandPct: number | null;
  cpuSingleThreadPct: number | null;
  cpuMultiThreadPct: number | null;
  gpuRasterPct: number | null;
  gpuComputePct: number | null;
  vramUsedGb: number | null;
  vramTotalGb: number | null;
  vramPressurePct: number | null;
  ramUsedGb: number | null;
  ramTotalGb: number | null;
  ramPressurePct: number | null;
  ramBandwidthUsagePct: number | null;
  storageReadMBps: number | null;
  storageWriteMBps: number | null;
  storageQueuePressurePct: number | null;
  networkDemandMbps: number | null;
  encoderLoadPct: number | null;
  fpsEstimate: number | null;
  low1PctFps: number | null;
}

export class EvoSystemLoadSolver {
  /** Deterministic model step; workload demand profiles are educational inputs. */
  static solveInstantaneousLoad(
    machine: Machine,
    stack: WorkloadStack,
    currentSimulatedSeconds: number
  ): InstantaneousSystemLoad {
    const activeInstances = [
      ...(stack.primary ? [stack.primary] : []),
      ...stack.secondaries,
      ...stack.backgrounds,
    ];

    const hasKnownRam = machine.ram.provenance !== 'UNKNOWN' && (machine.ram.sizeGb ?? 0) > 0;
    const hasKnownRamBandwidth =
      hasKnownRam && (machine.ram.configuredSpeedMts ?? 0) > 0 && (machine.ram.channels ?? 0) > 0;
    const hasKnownCpu = machine.cpu.provenance !== 'UNKNOWN' && (machine.cpu.cores ?? 0) > 0;
    const hasKnownGpu =
      machine.gpu.provenance !== 'UNKNOWN' &&
      Boolean(machine.gpu.model && machine.gpu.model !== 'UNKNOWN') &&
      machine.gpu.isDedicated !== null;
    const isDedicatedGpu = machine.gpu.isDedicated === true;
    const hasKnownGpuCapacity = hasKnownGpu && (!isDedicatedGpu || (machine.gpu.powerW ?? 0) > 0);
    const hasKnownVram =
      hasKnownGpu &&
      (isDedicatedGpu ? (machine.gpu.vramGb ?? 0) > 0 : hasKnownRam);
    const hasKnownStorage = machine.storage.provenance !== 'UNKNOWN' && machine.storage.type !== 'UNKNOWN';

    if (activeInstances.length === 0) {
      const ramTotal = hasKnownRam ? machine.ram.sizeGb : null;
      // Explicit Windows-like idle working-set assumption for the educational model.
      const ramUsed = ramTotal !== null ? parseFloat(Math.min(3.8, ramTotal * 0.3).toFixed(1)) : null;
      const ramPressure = ramTotal !== null && ramTotal > 0 && ramUsed !== null
        ? parseFloat(((ramUsed / ramTotal) * 100).toFixed(1)) : null;
      const vramTotal = hasKnownVram
        ? isDedicatedGpu ? machine.gpu.vramGb : Math.min(4, (ramTotal ?? 0) * 0.25)
        : null;
      const vramUsed = vramTotal !== null ? parseFloat(Math.min(0.4, vramTotal).toFixed(1)) : null;
      return {
        cpuDemandPct: hasKnownCpu ? 3 : null,
        cpuSingleThreadPct: hasKnownCpu ? 4 : null,
        cpuMultiThreadPct: hasKnownCpu ? 2 : null,
        gpuRasterPct: hasKnownGpuCapacity ? 1 : null,
        gpuComputePct: hasKnownGpuCapacity ? 0 : null,
        vramUsedGb: vramUsed,
        vramTotalGb: vramTotal,
        vramPressurePct: vramTotal !== null && vramTotal > 0 && vramUsed !== null ? Math.round((vramUsed / vramTotal) * 100) : null,
        ramUsedGb: ramUsed,
        ramTotalGb: ramTotal,
        ramPressurePct: ramPressure,
        ramBandwidthUsagePct: hasKnownRamBandwidth ? 4 : null,
        storageReadMBps: hasKnownStorage ? 2 : null,
        storageWriteMBps: hasKnownStorage ? 1 : null,
        storageQueuePressurePct: hasKnownStorage ? 1 : null,
        networkDemandMbps: 0,
        encoderLoadPct: hasKnownGpuCapacity ? 0 : null,
        fpsEstimate: null,
        low1PctFps: null,
      };
    }

    let totalCpuSingleThread = 0;
    let totalCpuMultiThread = 0;
    let totalGpuRaster = 0;
    let totalGpuCompute = 0;
    let totalVramDemand = 0.5;
    let totalRamDemand = 3.6;
    let totalStorageRead = 5;
    let totalStorageWrite = 3;
    let totalNetworkMbps = 0;
    let totalEncoder = 0;

    for (const inst of activeInstances) {
      const p = inst.workload.demandProfile;
      const resFactor = inst.resolution ? inst.workload.resolutionScaleFactors[inst.resolution] : 1.0;
      const qualFactor = inst.quality ? inst.workload.qualityScaleFactors[inst.quality] : 1.0;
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
      totalNetworkMbps += p.networkBandwidthMbps.value;
      totalEncoder += p.encoderDemandPct.value;
    }

    const cpuThreads = hasKnownCpu ? Math.max(1, machine.cpu.threads ?? machine.cpu.cores ?? 1) : 0;
    const knownClockGhz = (machine.cpu.boostClockGhz ?? 0) > 0
      ? machine.cpu.boostClockGhz!
      : (machine.cpu.baseClockGhz ?? 0) > 0 ? machine.cpu.baseClockGhz! : 0;
    // Clock-normalized IPC is a documented coarse assumption, not a CPU benchmark.
    const cpuIpcFactor = knownClockGhz > 0 ? knownClockGhz / 4.5 : 1.0;
    const normalizedSingleThread = hasKnownCpu
      ? Math.min(100, Math.round(totalCpuSingleThread / (cpuIpcFactor * 1.05))) : null;
    const normalizedMultiThread = hasKnownCpu && cpuThreads > 0
      ? Math.min(100, Math.round((totalCpuMultiThread * 6) / (cpuThreads * cpuIpcFactor))) : null;
    const cpuTotalLoad = normalizedSingleThread !== null && normalizedMultiThread !== null
      ? Math.min(100, Math.round(normalizedSingleThread * 0.35 + normalizedMultiThread * 0.65)) : null;

    const gpuRawPower = isDedicatedGpu ? machine.gpu.powerW ?? 0 : 35;
    const gpuCapacityFactor = hasKnownGpuCapacity
      ? isDedicatedGpu ? Math.max(0.2, gpuRawPower / 220) : 0.18
      : 0;
    const gpuRasterPct = gpuCapacityFactor > 0 ? Math.min(100, Math.round(totalGpuRaster / gpuCapacityFactor)) : null;
    const gpuComputePct = gpuCapacityFactor > 0 ? Math.min(100, Math.round(totalGpuCompute / gpuCapacityFactor)) : null;

    const vramTotalGb = hasKnownVram
      ? isDedicatedGpu ? machine.gpu.vramGb : Math.min(4, (machine.ram.sizeGb ?? 0) * 0.25)
      : null;
    const vramUsedGb = vramTotalGb !== null
      ? Math.min(parseFloat((vramTotalGb * 1.15).toFixed(1)), parseFloat(totalVramDemand.toFixed(1))) : null;
    const vramPressurePct = vramTotalGb !== null && vramTotalGb > 0 && vramUsedGb !== null
      ? Math.min(100, Math.round((vramUsedGb / vramTotalGb) * 100)) : null;

    const ramTotalGb = hasKnownRam ? machine.ram.sizeGb : null;
    const ramUsedGb = ramTotalGb !== null ? Math.min(ramTotalGb, parseFloat(totalRamDemand.toFixed(1))) : null;
    const ramPressurePct = ramTotalGb !== null && ramTotalGb > 0 && ramUsedGb !== null
      ? Math.min(100, Math.round((ramUsedGb / ramTotalGb) * 100)) : null;

    let ramBandwidthUsagePct: number | null = null;
    if (hasKnownRamBandwidth && cpuTotalLoad !== null) {
      const maxTheoreticalBandwidthGBps = knownRamTheoreticalBandwidthGBps(machine.ram.configuredSpeedMts, machine.ram.channels) ?? 0;
      const effectiveRamDemandGBps = cpuTotalLoad * 0.3 + (isDedicatedGpu ? 12 : 35) + totalStorageRead / 1000;
      ramBandwidthUsagePct = maxTheoreticalBandwidthGBps > 0
        ? Math.min(100, Math.round((effectiveRamDemandGBps / maxTheoreticalBandwidthGBps) * 100)) : null;
    }

    const storageType = machine.storage.type;
    // Coarse interface-class ceilings are model assumptions, not a drive benchmark.
    const maxReadMBps = storageType === 'NVMe M.2' ? 5000 : storageType === 'SATA SSD' ? 540 : 160;
    const maxWriteMBps = storageType === 'NVMe M.2' ? 4200 : storageType === 'SATA SSD' ? 500 : 140;
    const loadPhaseFactor = currentSimulatedSeconds < 15 ? 1.8 : 1.0;
    const storageReadMBps = hasKnownStorage ? Math.min(maxReadMBps, Math.round(totalStorageRead * loadPhaseFactor)) : null;
    const storageWriteMBps = hasKnownStorage ? Math.min(maxWriteMBps, Math.round(totalStorageWrite)) : null;
    const storageQueuePressurePct = hasKnownStorage && storageReadMBps !== null
      ? Math.min(100, Math.round((storageReadMBps / maxReadMBps) * 100)) : null;

    let estimatedFps: number | null = null;
    let low1Fps: number | null = null;
    if (stack.primary && normalizedSingleThread !== null && gpuRasterPct !== null) {
      const cpuLimitFps = Math.round((300 / Math.max(20, normalizedSingleThread)) * 60);
      const gpuLimitFps = Math.round((300 / Math.max(15, gpuRasterPct)) * 55);
      const vramBottleneckFactor = vramPressurePct !== null && vramPressurePct > 98 ? 0.65
        : vramPressurePct !== null && vramPressurePct > 92 ? 0.88 : 1.0;
      const ramPressureFactor = ramPressurePct !== null && ramPressurePct > 95 ? 0.72
        : ramPressurePct !== null && ramPressurePct > 88 ? 0.92 : 1.0;
      estimatedFps = Math.max(12, Math.round(Math.min(cpuLimitFps, gpuLimitFps) * vramBottleneckFactor * ramPressureFactor));
      const frametimeVariancePct = (vramPressurePct !== null && vramPressurePct > 95 ? 0.45 : 0.15)
        + (ramPressurePct !== null && ramPressurePct > 90 ? 0.25 : 0.08);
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
      networkDemandMbps: totalNetworkMbps,
      encoderLoadPct: hasKnownGpuCapacity ? Math.min(100, totalEncoder) : null,
      fpsEstimate: estimatedFps,
      low1PctFps: low1Fps,
    };
  }
}
