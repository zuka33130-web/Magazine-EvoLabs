// ============================================================================
// EVO DATA CORE V1 — REACT PROVIDER
// Connects React tree to EvoDataCore singleton with clean lifecycle management
// ============================================================================

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EvoDataCore, type EvoDataCoreService } from './EvoDataCore';
import { EvoDataContext, type EvoDataContextValue } from './EvoDataContext';
import type { CacheableCategory } from '../storage/telemetryStore';
import type { DataCategory } from '../types/provenance.types';
import type { EvoDataCoreConfig, EvoDataMonitorState } from '../types/system.types';
import { EvoOperatingProvider } from '../../evoLab/EvoOperatingProvider';
import { EvoLearningProvider } from '../../education/EvoLearningProvider';

export interface EvoDataProviderProps {
  children: React.ReactNode;
  core?: EvoDataCoreService;
  enableAutoProbeOnMount?: boolean;
}

export const EvoDataProvider: React.FC<EvoDataProviderProps> = ({
  children,
  core = EvoDataCore,
  enableAutoProbeOnMount = false,
}) => {
  const [monitorState, setMonitorState] = useState<EvoDataMonitorState>(() =>
    core.getMonitorState()
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [autoRefreshEnabled, setAutoRefreshEnabled] = useState(false);
  const mountedRef = useRef(true);

  const syncState = useCallback(() => {
    if (!mountedRef.current) return;
    setMonitorState(core.getMonitorState());
  }, [core]);

  useEffect(() => {
    mountedRef.current = true;
    const unsubscribe = core.subscribe(() => {
      syncState();
    });

    if (enableAutoProbeOnMount) {
      void core.checkAgentConnection().then(syncState);
    }

    return () => {
      mountedRef.current = false;
      unsubscribe();
    };
  }, [core, enableAutoProbeOnMount, syncState]);

  useEffect(() => {
    if (!autoRefreshEnabled) return;

    const intervalMs = monitorState.refreshFrequencyMs || 3000;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void core.refresh(['telemetry', 'processes', 'network']).catch(() => undefined);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [autoRefreshEnabled, core, monitorState.refreshFrequencyMs]);

  const refresh = useCallback(
    async (categories: CacheableCategory[] | 'all' = 'all') => {
      setIsRefreshing(true);
      try {
        const snap = await core.refresh(categories);
        syncState();
        return snap;
      } finally {
        if (mountedRef.current) setIsRefreshing(false);
      }
    },
    [core, syncState]
  );

  const checkConnection = useCallback(async () => {
    const status = await core.checkAgentConnection();
    syncState();
    return status;
  }, [core, syncState]);

  const pairAgent = useCallback(
    async (code: string) => {
      const status = await core.pairAgent(code);
      syncState();
      return status;
    },
    [core, syncState]
  );

  const disconnectAgent = useCallback(async () => {
    const status = await core.disconnectAgent();
    syncState();
    return status;
  }, [core, syncState]);

  const configure = useCallback(
    (partial: {
      ttlMs?: Partial<EvoDataCoreConfig['ttlMs']>;
      autoRefreshIntervalMs?: number;
    }) => {
      const next = core.configure(partial);
      syncState();
      return next;
    },
    [core, syncState]
  );

  const clearCache = useCallback(
    (category?: DataCategory) => {
      if (!category || category === 'system') {
        core.clearCache();
      } else {
        core.clearCache(category);
      }
      syncState();
    },
    [core, syncState]
  );

  const value = useMemo<EvoDataContextValue>(
    () => ({
      monitorState,
      snapshot: monitorState.latestSnapshot,
      isRefreshing,
      autoRefreshEnabled,
      setAutoRefreshEnabled,
      refresh,
      getHardware: (opts) => core.getHardware(opts),
      getTelemetry: (opts) => core.getTelemetry(opts),
      getProcesses: (opts) => core.getProcesses(opts),
      getNetwork: (opts) => core.getNetwork(opts),
      getServices: (opts) => core.getServices(opts),
      getSnapshot: (opts) => core.getSnapshot(opts),
      getTelemetryHistory: () => core.getTelemetryHistory(),
      getSnapshotHistory: () => core.getSnapshotHistory(),
      applyServiceExperiment: async (serviceName, action, options) => {
        const response = await core.applyServiceExperiment(serviceName, action, options);
        syncState();
        return response;
      },
      checkConnection,
      pairAgent,
      disconnectAgent,
      configure,
      clearCache,
    }),
    [
      monitorState,
      isRefreshing,
      autoRefreshEnabled,
      refresh,
      core,
      syncState,
      checkConnection,
      pairAgent,
      disconnectAgent,
      configure,
      clearCache,
    ]
  );

  return (
    <EvoDataContext.Provider value={value}>
      <EvoOperatingProvider><EvoLearningProvider>{children}</EvoLearningProvider></EvoOperatingProvider>
    </EvoDataContext.Provider>
  );
};
