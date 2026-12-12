// ============================================================================
// EVO DATA CORE V1 — REACT CONTEXT DEFINITION
// ============================================================================

import { createContext, useContext } from 'react';
import type { DataCategory } from '../types/provenance.types';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type { TelemetryCategorySnapshot, TelemetryHistoryEntry } from '../types/telemetry.types';
import type {
  NetworkCategorySnapshot,
  ProcessCategorySnapshot,
  ServicesCategorySnapshot,
} from '../types/process.types';
import type {
  AgentConnectionStatus,
  EvoDataCoreConfig,
  EvoDataMonitorState,
  SystemSnapshot,
} from '../types/system.types';
import type { AgentServiceExperimentResponse, AgentServiceExperimentOptions } from '../../components/evoLabCore/services/evoAgentClient';
import type { CacheableCategory } from '../storage/telemetryStore';

export interface EvoDataContextValue {
  monitorState: EvoDataMonitorState;
  snapshot: SystemSnapshot | null;
  isRefreshing: boolean;
  autoRefreshEnabled: boolean;
  setAutoRefreshEnabled: (enabled: boolean) => void;
  refresh: (categories?: CacheableCategory[] | 'all') => Promise<SystemSnapshot>;
  getHardware: (options?: { forceRefresh?: boolean }) => Promise<HardwareCategorySnapshot>;
  getTelemetry: (options?: { forceRefresh?: boolean }) => Promise<TelemetryCategorySnapshot>;
  getProcesses: (options?: { forceRefresh?: boolean }) => Promise<ProcessCategorySnapshot>;
  getNetwork: (options?: { forceRefresh?: boolean }) => Promise<NetworkCategorySnapshot>;
  getServices: (options?: { forceRefresh?: boolean }) => Promise<ServicesCategorySnapshot>;
  getSnapshot: (options?: { forceRefresh?: boolean; includeServices?: boolean }) => Promise<SystemSnapshot>;
  getTelemetryHistory: () => TelemetryHistoryEntry[];
  getSnapshotHistory: () => SystemSnapshot[];
  applyServiceExperiment: (serviceName: string, action: 'STOP' | 'START', options?: AgentServiceExperimentOptions) => Promise<AgentServiceExperimentResponse | null>;
  checkConnection: () => Promise<AgentConnectionStatus>;
  pairAgent: (code: string) => Promise<AgentConnectionStatus>;
  disconnectAgent: () => Promise<AgentConnectionStatus>;
  configure: (partial: {
    ttlMs?: Partial<EvoDataCoreConfig['ttlMs']>;
    autoRefreshIntervalMs?: number;
  }) => EvoDataCoreConfig;
  clearCache: (category?: DataCategory) => void;
}

export const EvoDataContext = createContext<EvoDataContextValue | null>(null);

export function useEvoData(): EvoDataContextValue {
  const ctx = useContext(EvoDataContext);
  if (!ctx) {
    throw new Error('useEvoData must be used inside EvoDataProvider');
  }
  return ctx;
}
