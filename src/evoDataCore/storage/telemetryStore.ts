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
          entry.expiresAtUtc = new Date(capturedMs + value).toISOString();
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
    const capturedMs = Number.isFinite(Date.parse(capturedAtUtc)) ? Date.parse(capturedAtUtc) : nowMs;
    const ttlMs = this.cache[category].ttlMs;
    const expiresAtUtc = new Date(capturedMs + ttlMs).toISOString();

    const entry: CategoryCacheEntry<CategoryDataMap[K]> = {
      category,
      data,
      capturedAtUtc,
      expiresAtUtc,
      ttlMs,
      isStale: nowMs > capturedMs + ttlMs,
      sequence: data.sequence,
      sessionId: this.sessionId,
      lastError: options?.error ?? data.error ?? null,
    };

    (this.cache as Record<CacheableCategory, CategoryCacheEntry<unknown>>)[category] = entry;

    if (options?.sampleIncrement) {
      this.totalSamplesCaptured += options.sampleIncrement;
    }

    if (category === 'telemetry') {
      this.appendTelemetryHistory(data as TelemetryCategorySnapshot);
    }

    return { ...this.cache[category] };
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
      }
      return;
    }
    (Object.keys(cacheMap) as CacheableCategory[]).forEach((cat) => {
      cacheMap[cat] = this.createEmptyEntry(cat, cacheMap[cat].ttlMs);
    });
    this.history = [];
    this.totalSamplesCaptured = 0;
  }

  private appendTelemetryHistory(snapshot: TelemetryCategorySnapshot): void {
    this.history.push({
      sequence: snapshot.sequence,
      sessionId: snapshot.sessionId,
      capturedAtUtc: snapshot.capturedAtUtc,
      snapshot,
    });
    while (this.history.length > this.maxHistory) {
      this.history.shift();
    }
  }

  private computeIsStale(entry: CategoryCacheEntry, nowMs: number): boolean {
    if (!entry.data || !entry.capturedAtUtc) return true;
    const capturedMs = Date.parse(entry.capturedAtUtc);
    if (!Number.isFinite(capturedMs)) return true;
    // Also detect future clock skew or expired TTL
    return nowMs - capturedMs > entry.ttlMs;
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
