// ============================================================================
// EVO LOCAL AGENT — CORE TYPE DEFINITIONS
// Protocol: EVO_LOCAL_AGENT_V1
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// ============================================================================

export type EpistemicProvenance =
  | 'SYSTEM_REPORTED'
  | 'MEASURED'
  | 'DETECTED'
  | 'BROWSER_REPORTED'
  | 'DERIVED'
  | 'USER_ENTERED'
  | 'ESTIMATED'
  | 'REFERENCE'
  | 'SIMULATED'
  | 'UNKNOWN';

export interface AgentHealthResponse {
  status: 'OK' | 'DEGRADED';
  agent: string;
  version: string;
  protocol: 'EVO_LOCAL_AGENT_V1';
  platform: string;
  isWindows: boolean;
  pid: number;
  uptimeSeconds: number;
  address: string;
  port: number;
  pairingRequired: boolean;
  serviceJournal?: 'EVO_AGENT_SERVICE_JOURNAL_V1' | 'EVO_AGENT_SERVICE_JOURNAL_V2' | 'UNVERIFIED';
  serviceJournalError?: string | null;
  recoveryState?: 'RECOVERING' | 'READY' | 'DEGRADED' | 'BLOCKED' | 'SHUTTING_DOWN';
  tokenStatus?: 'VALID' | 'INVALID' | 'ABSENT';
  apiVersion?: 1;
  timestamp: string;
}

export interface AgentCapabilitiesResponse {
  agentVersion: string;
  protocol: string;
  platform: string;
  hostName: string;
  supportedCimClasses: string[];
  features: {
    hardwareInventory: boolean;
    realTimeTelemetry: boolean;
    telemetryStreaming: boolean;
    windowsServicesAudit: boolean;
    reversibleServiceExperiments: boolean;
    durableServiceJournal: boolean;
    secureSessionToken: boolean;
    originValidation: boolean;
    shellExecutionDisabled: boolean;
  };
  allowedEndpoints: string[];
  prohibitedActions: string[];
  timestamp: string;
}

export interface WindowsProcessorInventory {
  name: string | null;
  numberOfCores: number | null;
  numberOfLogicalProcessors: number | null;
  maxClockSpeedMhz: number | null;
  currentClockSpeedMhz: number | null;
  socketDesignation?: string;
  architecture?: string;
  provenance: EpistemicProvenance;
}

export interface WindowsBaseBoardInventory {
  manufacturer?: string;
  product?: string | null;
  version?: string;
  serialNumber?: string;
  provenance: EpistemicProvenance;
}

export interface WindowsBiosInventory {
  vendor?: string;
  version?: string;
  releaseDate?: string;
  provenance: EpistemicProvenance;
}

export interface WindowsPhysicalMemoryModule {
  capacityBytes: number | null;
  capacityGB: number | null;
  manufacturer?: string;
  partNumber?: string;
  configuredClockSpeedMhz?: number | null;
  speedMhz?: number | null;
  deviceLocator?: string;
  bankLabel?: string;
  smbiosMemoryType?: number;
  memoryTypeStr?: 'DDR5' | 'DDR4' | 'DDR3' | 'DDR2' | 'LPDDR5' | 'LPDDR4' | 'UNKNOWN';
  provenance: EpistemicProvenance;
}

export interface WindowsMemoryInventory {
  totalCapacityBytes: number | null;
  totalCapacityGB: number | null;
  modulesCount: number;
  modules: WindowsPhysicalMemoryModule[];
  configuredSpeedMhz?: number | null;
  spdSpeedMhz?: number | null;
  // Strict rule: Memory channels CANNOT be derived from slot count -> null (UNKNOWN)
  channels: number | null;
  type: 'DDR4' | 'DDR5' | 'DDR3' | 'UNKNOWN';
  provenance: EpistemicProvenance;
}

export interface WindowsVideoControllerItem {
  name: string | null;
  driverVersion?: string;
  adapterRAMBytes?: number | null;
  adapterRAM_GB?: number | null;
  currentHorizontalResolution?: number | null;
  currentVerticalResolution?: number | null;
  currentRefreshRate?: number | null;
  isDedicated: boolean | null;
  vramReliable: boolean;
  provenance: EpistemicProvenance;
}

export interface WindowsDiskDriveItem {
  model: string | null;
  interfaceType?: string;
  mediaType?: string;
  sizeBytes?: number | null;
  sizeGB?: number | null;
  storageType: 'NVMe M.2' | 'SATA SSD' | 'HDD' | 'UNKNOWN';
  provenance: EpistemicProvenance;
}

export interface WindowsNetworkAdapterItem {
  name: string | null;
  adapterType?: string;
  netConnectionID?: string;
  speedBps?: number | null;
  provenance: EpistemicProvenance;
}

export interface WindowsOperatingSystemInventory {
  caption: string | null;
  version: string | null;
  buildNumber: string | null;
  osArchitecture: string | null;
  lastBootUpTime?: string;
  totalVisibleMemorySizeKB?: number | null;
  freePhysicalMemoryKB?: number | null;
  provenance: EpistemicProvenance;
}

export interface UnknownSubsystem {
  status: 'UNKNOWN';
  reason: string;
  provenance: 'UNKNOWN';
}

export interface AgentMachineInventoryResponse {
  protocol: 'EVO_LOCAL_AGENT_V1';
  source: 'WINDOWS_CIM_WMI_DIRECT';
  overallProvenance: 'SYSTEM_REPORTED';
  /** Canonical DataCore category; overallProvenance remains as a V1 wire alias. */
  provenance?: 'AGENT_REPORTED';
  timestamp: string;
  machineId: string;
  machineIdentity?: { kind: string; stable: boolean; provenance: 'SYSTEM_REPORTED' };
  alias: string;

  // Real detected hardware subsystems (SYSTEM_REPORTED)
  cpu: WindowsProcessorInventory;
  motherboard: WindowsBaseBoardInventory;
  bios: WindowsBiosInventory;
  ram: WindowsMemoryInventory;
  gpu: WindowsVideoControllerItem[];
  primaryGpu: WindowsVideoControllerItem | null;
  storage: WindowsDiskDriveItem[];
  primaryDisk: WindowsDiskDriveItem | null;
  network: WindowsNetworkAdapterItem[];
  os: WindowsOperatingSystemInventory;

  // Subsystems that CANNOT be detected by software (Strictly UNKNOWN / null)
  psu: UnknownSubsystem & { wattageW: null; rating: 'UNKNOWN' };
  cooling: UnknownSubsystem & { type: 'UNKNOWN'; tdpCapacityW: null };
  chassis: UnknownSubsystem & { model: 'UNKNOWN'; formFactor: 'UNKNOWN' };
  fans: UnknownSubsystem & { count: null; sizeMm: null };

  // Verification metadata
  epistemicAudit: {
    prohibitedInventionsEnforced: boolean;
    realDetectedSubsystems: string[];
    unknownSubsystems: string[];
    rulesSummary: string[];
  };
}

export interface AgentTelemetryMetrics {
  timestamp: string;
  cpu: {
    utilizationPercent: number | null;
    clockSpeedMhz?: number;
    provenance: EpistemicProvenance;
  };
  memory: {
    totalBytes: number;
    usedBytes: number;
    freeBytes: number;
    utilizationPercent: number | null;
    provenance: EpistemicProvenance;
  };
  process: {
    agentRssBytes: number;
    agentHeapUsedBytes: number;
    agentUptimeSeconds: number;
  };
  isSamplingActive: boolean;
  observability: import("./observabilityProtocol.js").ObservabilityFrame;
}
