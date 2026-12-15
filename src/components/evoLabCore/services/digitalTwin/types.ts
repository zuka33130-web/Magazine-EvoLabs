// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — DIGITAL TWIN DATA CONTRACTS
// Philosophy: "NO SE ADIVINA. SE MODELA CON DATOS. SE CALCULA. SE CALIBRA."
// ============================================================================

import { EpistemicProvenance, SubsystemType, Machine } from '../../types';

export type WorkloadCategory =
  | 'GAME_AAA'
  | 'GAME_ESPORTS'
  | 'GAME_SIMULATION'
  | 'STREAMING_OBS'
  | 'VOICE_CHAT'
  | 'WEB_BROWSER'
  | 'MUSIC_MEDIA'
  | 'VIDEO_EDITING'
  | '3D_RENDER'
  | 'COMPILATION'
  | 'BACKGROUND_SERVICE'
  | 'SYNTHETIC_STRESS';

export type LimitingFactorKind =
  | 'NONE_DETECTED'
  | 'HEALTHY_GPU_BOUND'
  | 'GPU_PERFORMANCE_LIMIT'
  | 'GPU_THERMAL_LIMIT'
  | 'GPU_POWER_LIMIT'
  | 'CPU_MAIN_THREAD_PRESSURE'
  | 'CPU_MULTITHREAD_LIMIT'
  | 'CPU_THERMAL_THROTTLING'
  | 'VRAM_PRESSURE'
  | 'RAM_CAPACITY_LIMIT'
  | 'RAM_BANDWIDTH_LIMIT'
  | 'STORAGE_STREAMING_LIMIT'
  | 'PSU_HEADROOM_REDUCED'
  | 'UNKNOWN';

export interface WorkloadDemandDimension<T = number> {
  value: T;
  source: string;
  confidencePct: number; // 0 - 100
  provenance: EpistemicProvenance; // MEASURED | DERIVED | CALIBRATED | ESTIMATED | SIMULATED | UNKNOWN
}

export interface WorkloadDemandProfile {
  cpuSingleThreadDemand: WorkloadDemandDimension<number>; // 0 to 100 index
  cpuMultiThreadDemand: WorkloadDemandDimension<number>;  // 0 to 100 index
  recommendedCpuCores: number;
  gpuRasterDemand: WorkloadDemandDimension<number>;       // 0 to 100 index
  gpuComputeDemand: WorkloadDemandDimension<number>;      // 0 to 100 index
  vramDemandGb: WorkloadDemandDimension<number>;          // GB required for active textures/shaders
  ramDemandGb: WorkloadDemandDimension<number>;           // GB RAM working set
  ramBandwidthSensitivity: 'LOW' | 'MEDIUM' | 'HIGH' | 'EXTREME';
  storageReadMBps: WorkloadDemandDimension<number>;       // Asset loading / streaming MB/s
  storageWriteMBps: WorkloadDemandDimension<number>;      // Recording / temp buffer MB/s
  networkBandwidthMbps: WorkloadDemandDimension<number>;  // Network packet flow
  encoderDemandPct: WorkloadDemandDimension<number>;      // Hardware video encoder (NVENC / QuickSync / AV1)
  decoderDemandPct: WorkloadDemandDimension<number>;      // Hardware video decoder
  supportsRayTracing?: boolean;
}

export interface OfficialGameRequirements {
  minimumCpu: string;
  recommendedCpu: string;
  minimumGpu: string;
  recommendedGpu: string;
  minimumRamGb: number;
  recommendedRamGb: number;
  minimumVramGb?: number;
  storageRequiredGb: number;
  directX: string;
  officialSourceUrl: string;
  lastVerifiedAt: string;
}

export interface GameWorkloadItem {
  id: string;
  title: string;
  publisher: string;
  category: WorkloadCategory;
  engine: string;
  executableNames: string[];
  launcher?: 'Steam' | 'EA App' | 'Epic Games' | 'Riot Client' | 'Battle.net' | 'Standalone' | 'Xbox App';
  officialRequirements?: OfficialGameRequirements;
  demandProfile: WorkloadDemandProfile;
  resolutionScaleFactors: {
    '1080p': number; // 1.0
    '1440p': number; // ~1.55x GPU demand
    '4K': number;    // ~2.8x GPU demand
  };
  qualityScaleFactors: {
    'LOW_COMPETITIVE': number;
    'MEDIUM': number;
    'HIGH': number;
    'ULTRA_RAYTRACING': number;
  };
  notes?: string;
}

export interface ActiveWorkloadInstance {
  instanceId: string;
  workload: GameWorkloadItem;
  role: 'PRIMARY' | 'SECONDARY' | 'BACKGROUND';
  addedAtSeconds: number;
  resolution?: '1080p' | '1440p' | '4K';
  quality?: 'LOW_COMPETITIVE' | 'MEDIUM' | 'HIGH' | 'ULTRA_RAYTRACING';
  targetFps?: number;
  isStreamingObs?: boolean;
  isRecording?: boolean;
}

export interface WorkloadStack {
  primary: ActiveWorkloadInstance | null;
  secondaries: ActiveWorkloadInstance[];
  backgrounds: ActiveWorkloadInstance[];
  isSyntheticCombined: boolean;
}

export interface BusState {
  utilizationEstimatePct: number | null; // 0 - 100 or null when bandwidth/topology unknown
  /** Gigabits per second (Gb/s), never GB/s or Mb/s despite legacy UI labels. */
  effectiveDemandGbps: number | null;
  availableBandwidthGbps: number | null;
  status: 'IDLE' | 'NORMAL' | 'HIGH_LOAD' | 'LIMITING' | 'SATURATED' | 'UNKNOWN';
  provenance: EpistemicProvenance;
  label: string;
}

export interface ComponentLiveMetrics {
  loadPct: number | null;
  temperatureC: number | null;
  targetTempLimitC: number | null;
  thermalHeadroomC: number | null;
  isThermalLimiting: boolean;
  isPowerLimiting: boolean;
  isThrottling: boolean;
  effectiveClockMhz: number | null;
  baseClockMhz: number | null;
  boostClockMhz: number | null;
  clockDropMhz: number | null;
  powerW: number | null;
  ratedPowerW: number | null;
  status: 'IDLE' | 'NORMAL' | 'HIGH_LOAD' | 'LIMITING' | 'SATURATED' | 'FAULT' | 'UNKNOWN';
  provenance: EpistemicProvenance;
  details: Record<string, string | number | boolean | null>;
}

export interface DigitalTwinFrame {
  timestampSeconds: number;
  timeFormatted: string;
  fpsEstimate: {
    averageFps: number | null;
    low1PctFps: number | null;
    low01PctFps: number | null;
    frametimeMs: number | null;
    frametimeVarianceMs: number | null;
    confidence: 'HIGH' | 'MEDIUM' | 'LOW';
    provenance: EpistemicProvenance;
  };
  cpu: ComponentLiveMetrics & {
    singleThreadPressurePct: number | null;
    multiThreadLoadPct: number | null;
    threadsActive: number | null;
  };
  gpu: ComponentLiveMetrics & {
    vramUsedGb: number | null;
    vramTotalGb: number | null;
    vramPressurePct: number | null;
    rasterLoadPct: number | null;
    computeLoadPct: number | null;
    encoderLoadPct: number | null;
  };
  ram: {
    usedGb: number | null;
    totalGb: number | null;
    pressurePct: number | null;
    bandwidthUsagePct: number | null;
    configuredSpeedMts: number | null;
    status: 'NORMAL' | 'HIGH_LOAD' | 'LIMITING' | 'SATURATED' | 'UNKNOWN';
    provenance: EpistemicProvenance;
  };
  storage: {
    readSpeedMBps: number | null;
    writeSpeedMBps: number | null;
    temperatureC: number | null;
    queuePressurePct: number | null;
    interfaceSpeedMBps: number | null;
    status: 'NORMAL' | 'HIGH_LOAD' | 'LIMITING' | 'SATURATED' | 'UNKNOWN';
    provenance: EpistemicProvenance;
  };
  psu: {
    estimatedLoadW: number | null;
    ratedWattageW: number | null;
    headroomW: number | null;
    headroomPct: number | null;
    ageYears?: number;
    ageRiskFactor: 'NONE' | 'LOW' | 'MODERATE' | 'ELEVATED' | 'UNKNOWN';
    stressState: 'OPTIMAL' | 'MODERATE' | 'HEAVY' | 'CRITICAL_HEADROOM' | 'UNKNOWN';
    provenance: EpistemicProvenance;
  };
  cooling: {
    fanSpeedPct: number | null;
    cpuFanRpm?: number | null;
    gpuFanRpm?: number | null;
    coolerCapacityW: number | null;
    thermalSoakFactorPct: number | null; // 0 to 100 as chassis heats up
    ambientTempC: number;
  };
  buses: {
    cpuRam: BusState;
    cpuGpu: BusState;
    gpuVram: BusState;
    cpuStorage: BusState;
    chipsetNetwork: BusState;
  };
  limitingFactor: LimitingFactorKind;
  limitingFactorReasonEs: string;
  activeWorkloadsCount: number;
  activeWorkloadNames: string[];
}

export type DigitalTwinEventType =
  | 'WORKLOAD_ADDED'
  | 'WORKLOAD_REMOVED'
  | 'THERMAL_WARNING'
  | 'THERMAL_LIMIT'
  | 'POWER_WARNING'
  | 'CPU_MAIN_THREAD_SATURATION'
  | 'GPU_SATURATION'
  | 'VRAM_PRESSURE'
  | 'RAM_PRESSURE'
  | 'STORAGE_STREAMING_SPIKE'
  | 'CLOCK_DROP'
  | 'BOTTLENECK_CHANGED'
  | 'STUTTER_DETECTED';

export interface DigitalTwinEventMarker {
  id: string;
  timestampSeconds: number;
  timeFormatted: string;
  type: DigitalTwinEventType;
  title: string;
  description: string;
  affectedSubsystem: SubsystemType;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
}

export interface DigitalTwinSessionReport {
  sessionId: string;
  machine: Machine;
  stack: WorkloadStack;
  plannedDurationSeconds: number;
  simulatedDurationSeconds: number;
  summaryTextNonTechnical: string;
  whatYouCanDoRecommendations: {
    actionTitle: string;
    impact: 'HIGH' | 'MEDIUM' | 'LOW' | 'UNNECESSARY_EXPENSE';
    justification: string;
    estimatedCostUsd?: number;
  }[];
  dominantLimitingFactor: LimitingFactorKind;
  bottleneckTimelinePercentages: {
    factor: LimitingFactorKind;
    label: string;
    durationSeconds: number;
    percentage: number;
  }[];
  peakMetrics: {
    maxCpuTempC: number | null;
    maxGpuTempC: number | null;
    maxPsuLoadW: number | null;
    minThermalHeadroomC: number | null;
    minPowerHeadroomW: number | null;
    averageFps: number | null;
    min1PctFps: number | null;
  };
  events: DigitalTwinEventMarker[];
  frames: DigitalTwinFrame[];
  createdAt: string;
}
