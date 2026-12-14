// ============================================================================
// EVO DATA CORE V1 — CATEGORY CACHE & TEMPORAL TELEMETRY STORE
// Independent cache per category, UTC timestamps, stale control, bounded history
// ============================================================================

import type {
  TelemetryCategorySnapshot,
  TelemetryHistoryEntry,
} from '../types/telemetry.types';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type {
  ProcessCategorySnapshot,
  NetworkCategorySnapshot,
  ServicesCategorySnapshot,
} from '../types/process.types';
import type { CategoryCacheEntry } from '../types/system.types';
import { createUnknownField } from '../types/provenance.types';

export type CacheableCategory = 'hardware' | 'telemetry' | 'processes' | 'network' | 'services';

export interface CategoryDataMap {
  hardware: HardwareCategorySnapshot;
  telemetry: TelemetryCategorySnapshot;
  processes: ProcessCategorySnapshot;
  network: NetworkCategorySnapshot;
  services: ServicesCategorySnapshot;
}

export class TelemetryStore {
  private cache: { [K in CacheableCategory]: CategoryCacheEntry<CategoryDataMap[K]> };
  private history: TelemetryHistoryEntry[] = [];
  private sequences: Record<CacheableCategory, number> = {
    hardware: 0,
    telemetry: 0,
    processes: 0,
    network: 0,
    services: 0,
  };
  private totalSamplesCaptured = 0;
  private maxHistory: number;
  private sessionId: string;
  private lastHistoryAgentFrame: { sessionId: string; sequence: number; timestampMs: number } | null = null;

  constructor(
    sessionId: string,
    ttlMs: Record<CacheableCategory, number>,
    maxHistory = 180
  ) {
    this.sessionId = sessionId;
    this.maxHistory = Math.max(10, maxHistory);
    this.cache = {
      hardware: this.createEmptyEntry('hardware', ttlMs.hardware),
      telemetry: this.createEmptyEntry('telemetry', ttlMs.telemetry),
      processes: this.createEmptyEntry('processes', ttlMs.processes),
      network: this.createEmptyEntry('network', ttlMs.network),
      services: this.createEmptyEntry('services', ttlMs.services),
    };
  }

  public setSessionId(sessionId: string): void {
    this.sessionId = sessionId;
  }

  public updateTtls(ttlMs: Partial<Record<CacheableCategory, number>>): void {
    (Object.keys(ttlMs) as CacheableCategory[]).forEach((category) => {
      const value = ttlMs[category];
      if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
        this.cache[category].ttlMs = value;
        const entry = this.cache[category];
        if (entry.capturedAtUtc) {
          const capturedMs = Date.parse(entry.capturedAtUtc);
          entry.expiresAtUtc = new Date(Math.min(capturedMs, Date.now()) + value).toISOString();
        }
      }
    });
  }

  public setMaxHistory(maxHistory: number): void {
    this.maxHistory = Math.max(10, maxHistory);
    while (this.history.length > this.maxHistory) {
      this.history.shift();
    }
  }

  public nextSequence(category: CacheableCategory): number {
    this.sequences[category] += 1;
    return this.sequences[category];
  }

  public getEntry<K extends CacheableCategory>(
    category: K,
    nowMs: number = Date.now()
  ): CategoryCacheEntry<CategoryDataMap[K]> {
    const entry = this.cache[category];
    const isStale = this.computeIsStale(entry, nowMs);
    return { ...entry, isStale };
  }

  public getValidCached<K extends CacheableCategory>(
    category: K,
    nowMs: number = Date.now()
  ): CategoryDataMap[K] | null {
    const entry = this.cache[category];
    if (!entry.data || !entry.capturedAtUtc) return null;
    if (this.computeIsStale(entry, nowMs)) {
      entry.isStale = true;
      return null;
    }
    return entry.data;
  }

  public setCategoryData<K extends CacheableCategory>(
    category: K,
    data: CategoryDataMap[K],
    options?: {
      capturedAtUtc?: string;
      error?: string | null;
      sampleIncrement?: number;
      nowMs?: number;
    }
  ): CategoryCacheEntry<CategoryDataMap[K]> {
    const nowMs = options?.nowMs ?? Date.now();
    const capturedAtUtc = options?.capturedAtUtc || data.capturedAtUtc || new Date(nowMs).toISOString();
    const parsedCaptureMs = Date.parse(capturedAtUtc);
    const timingError = !Number.isFinite(parsedCaptureMs)
      ? 'INVALID_CAPTURE_TIMESTAMP'
      : parsedCaptureMs - nowMs > 120_000 ? 'INVALID_CAPTURE_TIMESTAMP_CLOCK_SKEW' : null;
    const ttlMs = this.cache[category].ttlMs;
    // A tolerated future skew must never extend a receipt-based cache TTL.
    const expiresMs = (Number.isFinite(parsedCaptureMs) ? Math.min(parsedCaptureMs, nowMs) : nowMs) + ttlMs;
    const expiresAtUtc = new Date(expiresMs).toISOString();

    const entry: CategoryCacheEntry<CategoryDataMap[K]> = {
      category,
      data,
      capturedAtUtc: Number.isFinite(parsedCaptureMs) ? new Date(parsedCaptureMs).toISOString() : null,
      expiresAtUtc,
      ttlMs,
      isStale: Boolean(timingError) || nowMs > expiresMs,
      sequence: data.sequence,
      sessionId: this.sessionId,
      lastError: timingError || options?.error || data.error || null,
    };

    let historyError: string | null = null;
    if (category === 'telemetry' && !timingError) {
      historyError = this.appendTelemetryHistory(data as TelemetryCategorySnapshot);
    }
    if (historyError) {
      const message = [entry.lastError, historyError].filter(Boolean).join(' · ');
      entry.lastError = message;
      entry.isStale = true;
      entry.data = this.maskRejectedTelemetry(data as TelemetryCategorySnapshot, message) as CategoryDataMap[K];
    }
    (this.cache as Record<CacheableCategory, CategoryCacheEntry<unknown>>)[category] = entry;

    if (options?.sampleIncrement && !timingError && !historyError) {
      this.totalSamplesCaptured += options.sampleIncrement;
    }

    return { ...entry };
  }

  public recordCategoryError(category: CacheableCategory, error: string): void {
    this.cache[category].lastError = error;
    if (this.cache[category].data) {
      this.cache[category].isStale = true;
    }
  }

  public invalidate(category?: CacheableCategory): void {
    if (category) {
      this.cache[category].isStale = true;
      this.cache[category].expiresAtUtc = new Date(0).toISOString();
      return;
    }
    (Object.keys(this.cache) as CacheableCategory[]).forEach((cat) => {
      this.cache[cat].isStale = true;
      this.cache[cat].expiresAtUtc = new Date(0).toISOString();
    });
  }

  public getAllCacheEntries(
    nowMs: number = Date.now()
  ): Record<CacheableCategory, CategoryCacheEntry> {
    return {
      hardware: this.getEntry('hardware', nowMs),
      telemetry: this.getEntry('telemetry', nowMs),
      processes: this.getEntry('processes', nowMs),
      network: this.getEntry('network', nowMs),
      services: this.getEntry('services', nowMs),
    };
  }

  public getTelemetryHistory(): TelemetryHistoryEntry[] {
    return [...this.history];
  }

  public getTotalSamplesCaptured(): number {
    return this.totalSamplesCaptured;
  }

  public clear(category?: CacheableCategory): void {
    const cacheMap = this.cache as Record<CacheableCategory, CategoryCacheEntry<unknown>>;
    if (category) {
      const ttl = cacheMap[category].ttlMs;
      cacheMap[category] = this.createEmptyEntry(category, ttl);
      if (category === 'telemetry') {
        this.history = [];
        this.lastHistoryAgentFrame = null;
      }
      return;
    }
    (Object.keys(cacheMap) as CacheableCategory[]).forEach((cat) => {
      cacheMap[cat] = this.createEmptyEntry(cat, cacheMap[cat].ttlMs);
    });
    this.history = [];
    this.lastHistoryAgentFrame = null;
    this.totalSamplesCaptured = 0;
  }

  private appendTelemetryHistory(snapshot: TelemetryCategorySnapshot): string | null {
    const previousDataCore = [...this.history].reverse().find(item => item.sessionId === snapshot.sessionId);
    if (previousDataCore && snapshot.sequence <= previousDataCore.sequence) {
      return `OUT_OF_ORDER_DATACORE_SEQUENCE: previo ${previousDataCore.sequence}, recibido ${snapshot.sequence}.`;
    }
    const timestampMs = Date.parse(snapshot.capturedAtUtc);
    if (snapshot.agentSequence !== null && snapshot.agentSessionId && snapshot.agentSessionId !== 'UNKNOWN') {
      const previous = this.lastHistoryAgentFrame;
      if (previous?.sessionId === snapshot.agentSessionId) {
        if (snapshot.agentSequence === previous.sequence) return `DUPLICATE_AGENT_FRAME: sesión ${previous.sessionId}, secuencia ${previous.sequence}.`;
        if (snapshot.agentSequence < previous.sequence) return `OUT_OF_ORDER_AGENT_FRAME: previo ${previous.sequence}, recibido ${snapshot.agentSequence}.`;
        if (timestampMs < previous.timestampMs && !snapshot.error?.includes('STALE_CAPTURE')) return 'OUT_OF_ORDER_FRAME_TIMESTAMP';
      }
      this.lastHistoryAgentFrame = { sessionId: snapshot.agentSessionId, sequence: snapshot.agentSequence, timestampMs };
    }
    this.history.push({
      sequence: snapshot.sequence,
      sessionId: snapshot.sessionId,
      capturedAtUtc: snapshot.capturedAtUtc,
      snapshot,
    });
    while (this.history.length > this.maxHistory) {
      this.history.shift();
    }
    return null;
  }

  private maskRejectedTelemetry(snapshot: TelemetryCategorySnapshot, message: string): TelemetryCategorySnapshot {
    const visit = (value: any): any => {
      if (!value || typeof value !== 'object') return value;
      if (typeof value.id === 'string' && 'value' in value && 'provenance' in value && 'unit' in value) {
        return createUnknownField(value.id, String(value.unit), message, {
          source: 'UNKNOWN', capturedAtUtc: value.capturedAtUtc, timestampKind: value.timestampKind,
          expiresAtUtc: value.expiresAtUtc, validity: 'ERROR', category: value.category,
          sequence: value.sequence, sessionId: value.sessionId,
        });
      }
      if (Array.isArray(value)) return value.map(visit);
      return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, key === 'observabilityFrame' ? null : visit(child)]));
    };
    return { ...visit(snapshot), error: message };
  }

  private computeIsStale(entry: CategoryCacheEntry, nowMs: number): boolean {
    if (entry.isStale || !entry.data || !entry.capturedAtUtc) return true;
    const capturedMs = Date.parse(entry.capturedAtUtc);
    if (!Number.isFinite(capturedMs)) return true;
    if (capturedMs - nowMs > 120_000) return true;
    const expiresMs = entry.expiresAtUtc ? Date.parse(entry.expiresAtUtc) : Number.NaN;
    return Number.isFinite(expiresMs) ? nowMs > expiresMs : nowMs - capturedMs > entry.ttlMs;
  }

  private createEmptyEntry<K extends CacheableCategory>(
    category: K,
    ttlMs: number
  ): CategoryCacheEntry<CategoryDataMap[K]> {
    return {
      category,
      data: null,
      capturedAtUtc: null,
      expiresAtUtc: null,
      ttlMs,
      isStale: true,
      sequence: 0,
      sessionId: this.sessionId,
      lastError: null,
    };
  }
}
