// ============================================================================
// EVO DATA CORE V1 — SYSTEM SNAPSHOT, CACHE & MONITOR TYPES
// ============================================================================

import type { AgentHealth } from '../../components/evoLabCore/services/evoAgentClient';
import type { CanonicalDataProvenance, DataCategory, DataProvenance, UniversalDataField } from './provenance.types';
import type { HardwareCategorySnapshot } from './hardware.types';
import type { TelemetryCategorySnapshot } from './telemetry.types';
import type {
  ProcessCategorySnapshot,
  NetworkCategorySnapshot,
  ServicesCategorySnapshot,
} from './process.types';

export type AgentConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTED_UNPAIRED'
  | 'CONNECTED_PAIRED'
  | 'PLATFORM_UNSUPPORTED'
  | 'ERROR';

export type CoreLifecycleStatus = 'UNINITIALIZED' | 'INITIALIZED' | 'REFRESHING' | 'DEGRADED';

export interface CategoryCacheEntry<T = unknown> {
  category: DataCategory;
  data: T | null;
  capturedAtUtc: string | null;
  expiresAtUtc: string | null;
  ttlMs: number;
  isStale: boolean;
  sequence: number;
  sessionId: string;
  lastError: string | null;
}

export interface EvoDataCoreConfig {
  ttlMs: {
    hardware: number;
    telemetry: number;
    processes: number;
    network: number;
    services: number;
  };
  maxSnapshots: number;
  maxTelemetryHistory: number;
  autoRefreshIntervalMs: number;
}

export interface SnapshotStatistics {
  totalFields: number;
  validFields: number;
  unknownFields: number;
  errorFields: number;
  totalSamplesCaptured: number;
  provenanceBreakdown: Record<DataProvenance, number>;
  canonicalProvenanceBreakdown: Record<CanonicalDataProvenance, number>;
}

export interface SystemSnapshot {
  snapshotId: string;
  sessionId: string;
  sequence: number;
  capturedAtUtc: string;
  agentStatus: AgentConnectionStatus;
  agentHealth: AgentHealth | null;
  hardware: HardwareCategorySnapshot | null;
  telemetry: TelemetryCategorySnapshot | null;
  processes: ProcessCategorySnapshot | null;
  network: NetworkCategorySnapshot | null;
  services: ServicesCategorySnapshot | null;
  errors: Record<'hardware' | 'telemetry' | 'processes' | 'network' | 'services', string | null>;
  stats: SnapshotStatistics;
}

export interface EvoEventLogEntry {
  id: string;
  event: string;
  timestampUtc: string;
  summary: string;
  error?: string | null;
}

export interface EvoDataMonitorState {
  coreStatus: CoreLifecycleStatus;
  sessionId: string;
  agentStatus: AgentConnectionStatus;
  agentHealth: AgentHealth | null;
  lastCaptureUtc: string | null;
  availableCategories: DataCategory[];
  refreshFrequencyMs: number;
  config: EvoDataCoreConfig;
  sampleCount: number;
  snapshotsCount: number;
  unknownFields: UniversalDataField[];
  allFields: UniversalDataField[];
  provenanceBreakdown: Record<DataProvenance, number>;
  canonicalProvenanceBreakdown: Record<CanonicalDataProvenance, number>;
  errors: Record<'hardware' | 'telemetry' | 'processes' | 'network' | 'services', string | null>;
  cacheEntries: Record<'hardware' | 'telemetry' | 'processes' | 'network' | 'services', CategoryCacheEntry>;
  latestSnapshot: SystemSnapshot | null;
  recentEvents: EvoEventLogEntry[];
}
