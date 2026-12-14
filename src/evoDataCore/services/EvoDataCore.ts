// ============================================================================
// EVO DATA CORE V1 — CENTRAL SYSTEM DATA ENGINE
// Centralized acquisition, normalization, caching, snapshots & event bus.
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// ============================================================================

import {
  EvoAgentClient,
  type AgentHealth,
  type AgentLiveTelemetry,
  type AgentServiceExperimentResponse,
  type AgentServiceExperimentOptions,
  type AgentServicesResponse,
} from '../../components/evoLabCore/services/evoAgentClient';
import { normalizeHardwarePayload } from '../normalization/hardwareNormalizer';
import {
  EvoEventBus,
  type EvoAnyEventListener,
  type EvoCoreEventName,
  type EvoEventListener,
} from '../events/EvoEventBus';
import {
  HardwareCollector,
  type AgentCollectorTransport,
} from '../collectors/hardwareCollector';
import {
  TelemetryCollector,
  type LiveTelemetryTransport,
  type TelemetryBundleResult,
} from '../collectors/telemetryCollector';
import { ProcessCollector } from '../collectors/processCollector';
import { NetworkCollector } from '../collectors/networkCollector';
import {
  ServicesCollector,
  type ServicesTransport,
} from '../collectors/servicesCollector';
import {
  TelemetryStore,
  type CacheableCategory,
} from '../storage/telemetryStore';
import { SnapshotStore } from '../storage/snapshotStore';
import { canonicalizeDataProvenance } from '../types/provenance.types';
import type {
  CanonicalDataProvenance,
  DataCategory,
  DataProvenance,
  UniversalDataField,
} from '../types/provenance.types';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type {
  TelemetryCategorySnapshot,
  TelemetryHistoryEntry,
} from '../types/telemetry.types';
import type {
  NetworkCategorySnapshot,
  ProcessCategorySnapshot,
  ServicesCategorySnapshot,
} from '../types/process.types';
import type {
  AgentConnectionStatus,
  CoreLifecycleStatus,
  EvoDataCoreConfig,
  EvoDataMonitorState,
  SnapshotStatistics,
  SystemSnapshot,
} from '../types/system.types';

export interface EvoDataCoreTransport
  extends AgentCollectorTransport,
    LiveTelemetryTransport,
    ServicesTransport {
  pair?: (code: string) => Promise<void>;
  disconnect?: () => Promise<void>;
  startTelemetrySampling?: () => Promise<boolean>;
  stopTelemetrySampling?: () => Promise<boolean>;
  applyServiceExperiment?: (
    serviceName: string,
    action: 'STOP' | 'START',
    options?: AgentServiceExperimentOptions
  ) => Promise<AgentServiceExperimentResponse | null>;
}

export const defaultEvoDataCoreTransport: EvoDataCoreTransport = {
  pingAgent: (timeoutMs) => EvoAgentClient.pingAgent(timeoutMs),
  getConnectionDiagnostic: () => EvoAgentClient.getLastConnectionDiagnostic(),
  fetchMachineRaw: (timeoutMs) => EvoAgentClient.fetchMachineRaw(timeoutMs),
  fetchTelemetryStrict: (signal) => EvoAgentClient.fetchTelemetryStrict(signal),
  fetchWindowsServices: () => EvoAgentClient.fetchWindowsServicesStrict(),
  pair: (code) => EvoAgentClient.pair(code),
  disconnect: () => EvoAgentClient.disconnect(),
  startTelemetrySampling: () => EvoAgentClient.startTelemetrySampling(),
  stopTelemetrySampling: () => EvoAgentClient.stopTelemetrySampling(),
  applyServiceExperiment: (serviceName, action, options) =>
    EvoAgentClient.applyServiceExperiment(serviceName, action, options),
};

export const DEFAULT_EVO_DATA_CORE_CONFIG: EvoDataCoreConfig = {
  ttlMs: {
    hardware: 60_000,
    telemetry: 2_000,
    processes: 3_000,
    network: 2_000,
    services: 15_000,
  },
  maxSnapshots: 40,
  maxTelemetryHistory: 180,
  autoRefreshIntervalMs: 3_000,
};

function generateId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export class EvoDataCoreService {
  private readonly transport: EvoDataCoreTransport;
  private readonly now: () => number;
  private readonly eventBus: EvoEventBus;
  private readonly store: TelemetryStore;
  private readonly snapshotStore: SnapshotStore;

  private readonly hardwareCollector: HardwareCollector;
  private readonly telemetryCollector: TelemetryCollector;
  private readonly processCollector: ProcessCollector;
  private readonly networkCollector: NetworkCollector;
  private readonly servicesCollector: ServicesCollector;

  private config: EvoDataCoreConfig;
  private sessionId: string;
  private coreStatus: CoreLifecycleStatus = 'UNINITIALIZED';
  private agentStatus: AgentConnectionStatus = 'DISCONNECTED';
  private agentHealth: AgentHealth | null = null;
  private snapshotSequence = 0;

  // In-flight deduplication locks
  private inFlightHardware: Promise<HardwareCategorySnapshot> | null = null;
  private inFlightTelemetryBundle: Promise<TelemetryBundleResult> | null = null;
  private inFlightServices: Promise<ServicesCategorySnapshot> | null = null;
  private inFlightSnapshot: Promise<SystemSnapshot> | null = null;
  private inFlightHealthCheck: Promise<AgentConnectionStatus> | null = null;

  constructor(
    transport: EvoDataCoreTransport = defaultEvoDataCoreTransport,
    initialConfig?: Partial<EvoDataCoreConfig>,
    clock: () => number = () => Date.now()
  ) {
    this.transport = transport;
    this.now = clock;
    this.sessionId = generateId('EVO-CORE');
    this.config = {
      ttlMs: {
        ...DEFAULT_EVO_DATA_CORE_CONFIG.ttlMs,
        ...(initialConfig?.ttlMs || {}),
      },
      maxSnapshots: initialConfig?.maxSnapshots ?? DEFAULT_EVO_DATA_CORE_CONFIG.maxSnapshots,
      maxTelemetryHistory:
        initialConfig?.maxTelemetryHistory ?? DEFAULT_EVO_DATA_CORE_CONFIG.maxTelemetryHistory,
      autoRefreshIntervalMs:
        initialConfig?.autoRefreshIntervalMs ?? DEFAULT_EVO_DATA_CORE_CONFIG.autoRefreshIntervalMs,
    };

    this.eventBus = new EvoEventBus(80);
    this.store = new TelemetryStore(this.sessionId, this.config.ttlMs, this.config.maxTelemetryHistory);
    this.snapshotStore = new SnapshotStore(this.config.maxSnapshots);

    this.hardwareCollector = new HardwareCollector(this.transport);
    this.telemetryCollector = new TelemetryCollector(this.transport);
    this.processCollector = new ProcessCollector(this.telemetryCollector);
    this.networkCollector = new NetworkCollector(this.telemetryCollector);
    this.servicesCollector = new ServicesCollector(this.transport);

    this.coreStatus = 'INITIALIZED';
    this.eventBus.emit('EVO_CORE_INITIALIZED', {
      sessionId: this.sessionId,
      timestampUtc: new Date(this.now()).toISOString(),
    });
  }

  // --------------------------------------------------------------------------
  // CONFIGURATION & LIFECYCLE
  // --------------------------------------------------------------------------

  public getConfig(): EvoDataCoreConfig {
    return {
      ...this.config,
      ttlMs: { ...this.config.ttlMs },
    };
  }

  public configure(partial: {
    ttlMs?: Partial<EvoDataCoreConfig['ttlMs']>;
    maxSnapshots?: number;
    maxTelemetryHistory?: number;
    autoRefreshIntervalMs?: number;
  }): EvoDataCoreConfig {
    if (partial.ttlMs) {
      this.config.ttlMs = { ...this.config.ttlMs, ...partial.ttlMs };
      this.store.updateTtls(partial.ttlMs);
    }
    if (typeof partial.maxSnapshots === 'number' && Number.isFinite(partial.maxSnapshots)) {
      this.config.maxSnapshots = Math.max(5, Math.round(partial.maxSnapshots));
      this.snapshotStore.setMaxSnapshots(this.config.maxSnapshots);
    }
    if (
      typeof partial.maxTelemetryHistory === 'number' &&
      Number.isFinite(partial.maxTelemetryHistory)
    ) {
      this.config.maxTelemetryHistory = Math.max(10, Math.round(partial.maxTelemetryHistory));
      this.store.setMaxHistory(this.config.maxTelemetryHistory);
    }
    if (
      typeof partial.autoRefreshIntervalMs === 'number' &&
      Number.isFinite(partial.autoRefreshIntervalMs)
    ) {
      this.config.autoRefreshIntervalMs = Math.max(
        1000,
        Math.min(60_000, Math.round(partial.autoRefreshIntervalMs))
      );
    }
    return this.getConfig();
  }

  // --------------------------------------------------------------------------
  // SUBSCRIPTIONS (EVENT BUS)
  // --------------------------------------------------------------------------

  public subscribe<E extends EvoCoreEventName>(
    event: E,
    listener: EvoEventListener<E>
  ): () => void;
  public subscribe(listener: EvoAnyEventListener): () => void;
  public subscribe<E extends EvoCoreEventName>(
    eventOrListener: E | EvoAnyEventListener,
    maybeListener?: EvoEventListener<E>
  ): () => void {
    if (typeof eventOrListener === 'function') {
      return this.eventBus.subscribeAll(eventOrListener);
    }
    if (!maybeListener) {
      throw new Error('Listener is required when subscribing to a specific event');
    }
    return this.eventBus.subscribe(eventOrListener, maybeListener);
  }

  public getEventBus(): EvoEventBus {
    return this.eventBus;
  }

  // --------------------------------------------------------------------------
  // AGENT CONNECTION & PAIRING
  // --------------------------------------------------------------------------

  public async checkAgentConnection(): Promise<AgentConnectionStatus> {
    if (this.inFlightHealthCheck) return this.inFlightHealthCheck;

    this.inFlightHealthCheck = (async () => {
      const health = await this.transport.pingAgent(1800).catch(() => null);
      return this.updateAgentConnectionState(health, health ? null : 'AGENT_UNREACHABLE');
    })().finally(() => {
      this.inFlightHealthCheck = null;
    });

    return this.inFlightHealthCheck;
  }

  public async pairAgent(code: string): Promise<AgentConnectionStatus> {
    if (!this.transport.pair) {
      throw new Error('PAIRING_NOT_SUPPORTED_BY_TRANSPORT');
    }
    await this.transport.pair(code);
    this.store.invalidate();
    return this.checkAgentConnection();
  }

  public async disconnectAgent(): Promise<AgentConnectionStatus> {
    if (this.transport.disconnect) {
      await this.transport.disconnect();
    }
    this.store.invalidate();
    return this.updateAgentConnectionState(this.agentHealth ? { ...this.agentHealth, pairingRequired: true } : null, 'DISCONNECTED_BY_USER');
  }

  private updateAgentConnectionState(
    health: AgentHealth | null,
    reason: string | null
  ): AgentConnectionStatus {
    const previous = this.agentStatus;
    this.agentHealth = health;
    const timestampUtc = new Date(this.now()).toISOString();

    let next: AgentConnectionStatus;
    if (!health || health.status !== 'OK') {
      next = 'DISCONNECTED';
    } else if (!health.isWindows) {
      next = 'PLATFORM_UNSUPPORTED';
    } else if (health.pairingRequired) {
      next = 'CONNECTED_UNPAIRED';
    } else {
      next = 'CONNECTED_PAIRED';
    }

    this.agentStatus = next;

    if (next === 'CONNECTED_PAIRED' && previous !== 'CONNECTED_PAIRED') {
      this.eventBus.emit('EVO_AGENT_CONNECTED', { status: next, health, timestampUtc });
    } else if (
      next !== 'CONNECTED_PAIRED' &&
      (previous === 'CONNECTED_PAIRED' || (next === 'DISCONNECTED' && previous !== 'DISCONNECTED'))
    ) {
      this.eventBus.emit('EVO_AGENT_DISCONNECTED', {
        status: next,
        reason: reason || next,
        timestampUtc,
      });
    }

    if (next === 'DISCONNECTED' || next === 'PLATFORM_UNSUPPORTED') {
      this.coreStatus = 'DEGRADED';
    } else if (this.coreStatus === 'DEGRADED') {
      this.coreStatus = 'INITIALIZED';
    }

    return next;
  }

  // --------------------------------------------------------------------------
  // CATEGORY GETTERS WITH CACHE + IN-FLIGHT DEDUPLICATION
  // --------------------------------------------------------------------------

  public async getHardware(options?: {
    forceRefresh?: boolean;
  }): Promise<HardwareCategorySnapshot> {
    const nowMs = this.now();
    if (!options?.forceRefresh) {
      const cached = this.store.getValidCached('hardware', nowMs);
      if (cached) return cached;
    }

    if (this.inFlightHardware) {
      return this.inFlightHardware;
    }

    this.inFlightHardware = (async () => {
      const sequence = this.store.nextSequence('hardware');
      const result = await this.hardwareCollector.collect({
        sessionId: this.sessionId,
        sequence,
        nowMs: this.now(),
      });

      this.updateAgentConnectionState(result.health, result.error);
      this.store.setCategoryData('hardware', result.snapshot, {
        error: result.error,
        sampleIncrement: Object.keys(result.snapshot.fields).length,
        nowMs: this.now(),
      });

      this.eventBus.emit('EVO_HARDWARE_UPDATED', result.snapshot);
      if (result.error) {
        this.eventBus.emit('EVO_DATA_UNAVAILABLE', {
          category: 'hardware',
          error: result.error,
          timestampUtc: result.snapshot.capturedAtUtc,
        });
      }

      return result.snapshot;
    })().finally(() => {
      this.inFlightHardware = null;
    });

    return this.inFlightHardware;
  }

  /**
   * Pure USER_RECORD normalization for pasted CIM/JSON. It never mutates the
   * authenticated host store, agent connection state, or EVO_HARDWARE_UPDATED.
   */
  public normalizeImportedHardwarePayload(rawPayload: any): HardwareCategorySnapshot {
    return normalizeHardwarePayload(rawPayload, {
      sessionId: `USER_RECORD_${this.sessionId}`,
      sequence: 0,
      nowMs: this.now(),
      origin: 'USER_RECORD',
    });
  }

  public async startTelemetrySampling(): Promise<boolean> {
    if (!this.transport.startTelemetrySampling) return false;
    return this.transport.startTelemetrySampling();
  }

  private async collectTelemetryBundleShared(options?: {
    signal?: AbortSignal;
  }): Promise<TelemetryBundleResult> {
    if (this.inFlightTelemetryBundle) {
      return this.inFlightTelemetryBundle;
    }

    this.inFlightTelemetryBundle = (async () => {
      const nowMs = this.now();
      const sequence = this.store.nextSequence('telemetry');
      const procSeq = this.store.nextSequence('processes');
      const netSeq = this.store.nextSequence('network');
      // getSnapshot()/refresh('all') start hardware first. Join that same in-flight
      // capture before normalizing network so adapter metadata is never lost to a race.
      let hwEntry = this.store.getEntry('hardware', nowMs);
      if (!hwEntry.data && this.inFlightHardware) {
        await this.inFlightHardware;
        hwEntry = this.store.getEntry('hardware', this.now());
      }

      const bundle = await this.telemetryCollector.collectBundle({
        sessionId: this.sessionId,
        sequence,
        processSequence: procSeq,
        networkSequence: netSeq,
        expectedIntervalMs: this.config.autoRefreshIntervalMs,
        nowMs,
        hardwareSnapshot: hwEntry.data,
        signal: options?.signal,
      });


      this.updateAgentConnectionState(bundle.health, bundle.error);

      const updateTime = this.now();
      this.store.setCategoryData('telemetry', bundle.telemetry, {
        error: bundle.telemetry.error,
        sampleIncrement: Object.keys(bundle.telemetry.fields).length,
        nowMs: updateTime,
      });
      this.store.setCategoryData('processes', bundle.processes, {
        error: bundle.processes.error,
        sampleIncrement: bundle.processes.items.length + 1,
        nowMs: updateTime,
      });
      this.store.setCategoryData('network', bundle.network, {
        error: bundle.network.error,
        sampleIncrement: Object.keys(bundle.network.fields).length,
        nowMs: updateTime,
      });

      this.eventBus.emit('EVO_TELEMETRY_UPDATED', bundle.telemetry);
      this.eventBus.emit('EVO_PROCESS_UPDATED', bundle.processes);
      this.eventBus.emit('EVO_NETWORK_UPDATED', bundle.network);

      if (bundle.error) {
        this.eventBus.emit('EVO_DATA_UNAVAILABLE', {
          category: 'telemetry',
          error: bundle.error,
          timestampUtc: bundle.telemetry.capturedAtUtc,
        });
      }

      return bundle;
    })().finally(() => {
      this.inFlightTelemetryBundle = null;
    });

    return this.inFlightTelemetryBundle;
  }

  public async getTelemetry(options?: {
    forceRefresh?: boolean;
    signal?: AbortSignal;
  }): Promise<TelemetryCategorySnapshot> {
    const nowMs = this.now();
    if (!options?.forceRefresh) {
      const cached = this.store.getValidCached('telemetry', nowMs);
      if (cached) return cached;
    }

    const bundle = await this.collectTelemetryBundleShared({ signal: options?.signal });
    return bundle.telemetry;
  }

  public async getProcesses(options?: {
    forceRefresh?: boolean;
  }): Promise<ProcessCategorySnapshot> {
    const nowMs = this.now();
    if (!options?.forceRefresh) {
      const cached = this.store.getValidCached('processes', nowMs);
      if (cached) return cached;
    }

    const result = await this.processCollector.collect({
      sessionId: this.sessionId,
      nowMs,
      sharedBundlePromise: this.collectTelemetryBundleShared(),
    });
    return result.snapshot;
  }

  public async getNetwork(options?: {
    forceRefresh?: boolean;
  }): Promise<NetworkCategorySnapshot> {
    const nowMs = this.now();
    if (!options?.forceRefresh) {
      const cached = this.store.getValidCached('network', nowMs);
      if (cached) return cached;
    }

    const hwEntry = this.store.getEntry('hardware', nowMs);
    const result = await this.networkCollector.collect({
      sessionId: this.sessionId,
      nowMs,
      hardwareSnapshot: hwEntry.data,
      sharedBundlePromise: this.collectTelemetryBundleShared(),
    });
    return result.snapshot;
  }

  public async getServices(options?: {
    forceRefresh?: boolean;
  }): Promise<ServicesCategorySnapshot> {
    const nowMs = this.now();
    if (!options?.forceRefresh) {
      const cached = this.store.getValidCached('services', nowMs);
      if (cached) return cached;
    }

    if (this.inFlightServices) {
      return this.inFlightServices;
    }

    this.inFlightServices = (async () => {
      const sequence = this.store.nextSequence('services');
      const result = await this.servicesCollector.collect({
        sessionId: this.sessionId,
        sequence,
        nowMs: this.now(),
      });

      this.updateAgentConnectionState(result.health, result.error);
      this.store.setCategoryData('services', result.snapshot, {
        error: result.error,
        sampleIncrement: result.snapshot.items.length + 1,
        nowMs: this.now(),
      });

      this.eventBus.emit('EVO_SERVICES_UPDATED', result.snapshot);
      if (result.error) {
        this.eventBus.emit('EVO_DATA_UNAVAILABLE', {
          category: 'services',
          error: result.error,
          timestampUtc: result.snapshot.capturedAtUtc,
        });
      }

      return result.snapshot;
    })().finally(() => {
      this.inFlightServices = null;
    });

    return this.inFlightServices;
  }

  // --------------------------------------------------------------------------
  // UNIFIED SYSTEM SNAPSHOT & REFRESH
  // --------------------------------------------------------------------------

  public async getSnapshot(options?: {
    forceRefresh?: boolean;
    includeServices?: boolean;
  }): Promise<SystemSnapshot> {
    if (!options?.forceRefresh && this.inFlightSnapshot) {
      return this.inFlightSnapshot;
    }

    const run = async (): Promise<SystemSnapshot> => {
      const force = Boolean(options?.forceRefresh);
      const includeServices = options?.includeServices ?? true;

      const [hardware, telemetry, processes, network, services] = await Promise.all([
        this.getHardware({ forceRefresh: force }),
        this.getTelemetry({ forceRefresh: force }),
        this.getProcesses({ forceRefresh: force }),
        this.getNetwork({ forceRefresh: force }),
        includeServices
          ? this.getServices({ forceRefresh: force })
          : Promise.resolve(this.store.getEntry('services', this.now()).data),
      ]);

      return this.buildAndStoreSnapshot({
        hardware,
        telemetry,
        processes,
        network,
        services,
      });
    };

    if (options?.forceRefresh) {
      return run();
    }

    this.inFlightSnapshot = run().finally(() => {
      this.inFlightSnapshot = null;
    });
    return this.inFlightSnapshot;
  }

  public async refresh(
    categories: CacheableCategory[] | 'all' = 'all'
  ): Promise<SystemSnapshot> {
    const prevStatus = this.coreStatus;
    this.coreStatus = 'REFRESHING';

    try {
      const targetList: CacheableCategory[] =
        categories === 'all'
          ? ['hardware', 'telemetry', 'processes', 'network', 'services']
          : categories;

      const tasks: Promise<unknown>[] = [];
      if (targetList.includes('hardware')) {
        tasks.push(this.getHardware({ forceRefresh: true }));
      }

      const needsTelemetryBundle =
        targetList.includes('telemetry') ||
        targetList.includes('processes') ||
        targetList.includes('network');

      if (needsTelemetryBundle) {
        tasks.push(this.collectTelemetryBundleShared());
      }

      if (targetList.includes('services')) {
        tasks.push(this.getServices({ forceRefresh: true }));
      }

      await Promise.all(tasks);

      const nowMs = this.now();
      return this.buildAndStoreSnapshot({
        hardware: this.store.getEntry('hardware', nowMs).data,
        telemetry: this.store.getEntry('telemetry', nowMs).data,
        processes: this.store.getEntry('processes', nowMs).data,
        network: this.store.getEntry('network', nowMs).data,
        services: this.store.getEntry('services', nowMs).data,
      });
    } finally {
      if (this.coreStatus === 'REFRESHING') {
        this.coreStatus =
          this.agentStatus === 'DISCONNECTED' || this.agentStatus === 'PLATFORM_UNSUPPORTED'
            ? 'DEGRADED'
            : prevStatus === 'UNINITIALIZED'
            ? 'INITIALIZED'
            : prevStatus;
      }
    }
  }

  public async applyServiceExperiment(
    serviceName: string,
    action: 'STOP' | 'START',
    options: AgentServiceExperimentOptions = {}
  ): Promise<AgentServiceExperimentResponse | null> {
    if (!this.transport.applyServiceExperiment) {
      return null;
    }
    const response = await this.transport.applyServiceExperiment(serviceName, action, options);
    if (response) {
      this.store.invalidate('services');
      this.store.invalidate('telemetry');
      await Promise.all([
        this.getServices({ forceRefresh: true }),
        this.getTelemetry({ forceRefresh: true }),
      ]);
    }
    return response;
  }

  // --------------------------------------------------------------------------
  // MONITOR & INSPECTION STATE
  // --------------------------------------------------------------------------

  public getTelemetryHistory(): TelemetryHistoryEntry[] {
    return this.store.getTelemetryHistory();
  }

  public getSnapshotHistory(): SystemSnapshot[] {
    return this.snapshotStore.getHistory();
  }

  public getMonitorState(): EvoDataMonitorState {
    const nowMs = this.now();
    const cacheEntries = this.store.getAllCacheEntries(nowMs);
    const latestSnapshot = this.snapshotStore.getLatest();
    const fields = this.collectAllFieldsFromCache(cacheEntries);
    const stats = this.computeStatistics(fields);

    const availableCategories: DataCategory[] = [];
    (['hardware', 'telemetry', 'processes', 'network', 'services'] as CacheableCategory[]).forEach(
      (cat) => {
        if (cacheEntries[cat].data && !cacheEntries[cat].lastError) {
          availableCategories.push(cat);
        }
      }
    );

    const captureDates = Object.values(cacheEntries)
      .map((e) => e.capturedAtUtc)
      .filter((d): d is string => Boolean(d))
      .sort();

    return {
      coreStatus: this.coreStatus,
      sessionId: this.sessionId,
      agentStatus: this.agentStatus,
      agentHealth: this.agentHealth,
      lastCaptureUtc: captureDates.at(-1) ?? latestSnapshot?.capturedAtUtc ?? null,
      availableCategories,
      refreshFrequencyMs: this.config.autoRefreshIntervalMs,
      config: this.getConfig(),
      sampleCount: this.store.getTotalSamplesCaptured(),
      snapshotsCount: this.snapshotStore.count(),
      unknownFields: fields.filter((f) => f.provenance === 'UNKNOWN' || f.value === null),
      allFields: fields,
      provenanceBreakdown: stats.provenanceBreakdown,
      canonicalProvenanceBreakdown: stats.canonicalProvenanceBreakdown,
      errors: {
        hardware: cacheEntries.hardware.lastError,
        telemetry: cacheEntries.telemetry.lastError,
        processes: cacheEntries.processes.lastError,
        network: cacheEntries.network.lastError,
        services: cacheEntries.services.lastError,
      },
      cacheEntries,
      latestSnapshot,
      recentEvents: this.eventBus.getRecentEvents(),
    };
  }

  public clearCache(category?: CacheableCategory): void {
    this.store.clear(category);
    if (!category) {
      this.snapshotStore.clear();
    }
  }

  public reset(): void {
    this.inFlightHardware = null;
    this.inFlightTelemetryBundle = null;
    this.inFlightServices = null;
    this.inFlightSnapshot = null;
    this.inFlightHealthCheck = null;
    this.store.clear();
    this.snapshotStore.clear();
    this.eventBus.clear();
    this.sessionId = generateId('EVO-CORE');
    this.store.setSessionId(this.sessionId);
    this.snapshotSequence = 0;
    this.agentStatus = 'DISCONNECTED';
    this.agentHealth = null;
    this.coreStatus = 'INITIALIZED';
    this.eventBus.emit('EVO_CORE_INITIALIZED', {
      sessionId: this.sessionId,
      timestampUtc: new Date(this.now()).toISOString(),
    });
  }

  // --------------------------------------------------------------------------
  // INTERNAL SNAPSHOT & STATS HELPERS
  // --------------------------------------------------------------------------

  private buildAndStoreSnapshot(parts: {
    hardware: HardwareCategorySnapshot | null;
    telemetry: TelemetryCategorySnapshot | null;
    processes: ProcessCategorySnapshot | null;
    network: NetworkCategorySnapshot | null;
    services: ServicesCategorySnapshot | null;
  }): SystemSnapshot {
    this.snapshotSequence += 1;
    const capturedAtUtc = new Date(this.now()).toISOString();

    const allFields: UniversalDataField[] = [
      ...(parts.hardware ? Object.values(parts.hardware.fields) : []),
      ...(parts.telemetry ? Object.values(parts.telemetry.fields) : []),
      ...(parts.processes ? Object.values(parts.processes.fields) : []),
      ...(parts.network ? Object.values(parts.network.fields) : []),
      ...(parts.services ? Object.values(parts.services.fields) : []),
    ];

    const stats = this.computeStatistics(allFields);

    const snapshot: SystemSnapshot = {
      snapshotId: `SNAP-${this.sessionId}-${this.snapshotSequence}`,
      sessionId: this.sessionId,
      sequence: this.snapshotSequence,
      capturedAtUtc,
      agentStatus: this.agentStatus,
      agentHealth: this.agentHealth,
      hardware: parts.hardware,
      telemetry: parts.telemetry,
      processes: parts.processes,
      network: parts.network,
      services: parts.services,
      errors: {
        hardware: parts.hardware?.error ?? null,
        telemetry: parts.telemetry?.error ?? null,
        processes: parts.processes?.error ?? null,
        network: parts.network?.error ?? null,
        services: parts.services?.error ?? null,
      },
      stats,
    };

    this.snapshotStore.save(snapshot);
    this.eventBus.emit('EVO_SNAPSHOT_CREATED', snapshot);
    return snapshot;
  }

  private collectAllFieldsFromCache(
    entries: ReturnType<TelemetryStore['getAllCacheEntries']>
  ): UniversalDataField[] {
    const out: UniversalDataField[] = [];
    (['hardware', 'telemetry', 'processes', 'network', 'services'] as CacheableCategory[]).forEach(
      (cat) => {
        const data = entries[cat].data as { fields?: Record<string, UniversalDataField> } | null;
        if (data?.fields) {
          out.push(...Object.values(data.fields));
        }
      }
    );
    return out;
  }

  private computeStatistics(fields: UniversalDataField[]): SnapshotStatistics {
    const provenanceBreakdown: Record<DataProvenance, number> = {
      MEASURED: 0,
      AGENT_REPORTED: 0,
      DETECTED: 0,
      DERIVED: 0,
      SYSTEM_REPORTED: 0,
      BROWSER_REPORTED: 0,
      USER_ENTERED: 0,
      CALCULATED: 0,
      ESTIMATED: 0,
      SIMULATED: 0,
      UNKNOWN: 0,
    };

    const canonicalProvenanceBreakdown: Record<CanonicalDataProvenance, number> = {
      SIMULATED: 0, AGENT_REPORTED: 0, MEASURED: 0, BROWSER_REPORTED: 0,
      USER_ENTERED: 0, DERIVED: 0, ESTIMATED: 0, UNKNOWN: 0,
    };

    let validFields = 0;
    let unknownFields = 0;
    let errorFields = 0;

    for (const f of fields) {
      provenanceBreakdown[f.provenance] = (provenanceBreakdown[f.provenance] ?? 0) + 1;
      const canonical = f.canonicalProvenance || canonicalizeDataProvenance(f.provenance);
      canonicalProvenanceBreakdown[canonical] += 1;
      if (f.validity === 'VALID' && f.value !== null) {
        validFields += 1;
      }
      if (f.provenance === 'UNKNOWN' || f.value === null) {
        unknownFields += 1;
      }
      if (f.validity === 'ERROR' || f.validity === 'UNAVAILABLE') {
        errorFields += 1;
      }
    }

    return {
      totalFields: fields.length,
      validFields,
      unknownFields,
      errorFields,
      totalSamplesCaptured: this.store.getTotalSamplesCaptured(),
      provenanceBreakdown,
      canonicalProvenanceBreakdown,
    };
  }
}

export const EvoDataCore = new EvoDataCoreService();
