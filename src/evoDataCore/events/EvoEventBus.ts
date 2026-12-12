// ============================================================================
// EVO DATA CORE V1 — INTERNAL EVENT BUS
// Typed publish/subscribe with deduplication, error isolation & leak prevention
// ============================================================================

import type { AgentHealth } from '../../components/evoLabCore/services/evoAgentClient';
import type { DataCategory } from '../types/provenance.types';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type { TelemetryCategorySnapshot } from '../types/telemetry.types';
import type {
  ProcessCategorySnapshot,
  NetworkCategorySnapshot,
  ServicesCategorySnapshot,
} from '../types/process.types';
import type { AgentConnectionStatus, EvoEventLogEntry, SystemSnapshot } from '../types/system.types';

export type EvoCoreEventName =
  | 'EVO_CORE_INITIALIZED'
  | 'EVO_AGENT_CONNECTED'
  | 'EVO_AGENT_DISCONNECTED'
  | 'EVO_HARDWARE_UPDATED'
  | 'EVO_TELEMETRY_UPDATED'
  | 'EVO_PROCESS_UPDATED'
  | 'EVO_NETWORK_UPDATED'
  | 'EVO_SERVICES_UPDATED'
  | 'EVO_DATA_UNAVAILABLE'
  | 'EVO_SNAPSHOT_CREATED';

export interface EvoEventPayloadMap {
  EVO_CORE_INITIALIZED: { sessionId: string; timestampUtc: string };
  EVO_AGENT_CONNECTED: {
    status: AgentConnectionStatus;
    health: AgentHealth | null;
    timestampUtc: string;
  };
  EVO_AGENT_DISCONNECTED: {
    status: AgentConnectionStatus;
    reason: string;
    timestampUtc: string;
  };
  EVO_HARDWARE_UPDATED: HardwareCategorySnapshot;
  EVO_TELEMETRY_UPDATED: TelemetryCategorySnapshot;
  EVO_PROCESS_UPDATED: ProcessCategorySnapshot;
  EVO_NETWORK_UPDATED: NetworkCategorySnapshot;
  EVO_SERVICES_UPDATED: ServicesCategorySnapshot;
  EVO_DATA_UNAVAILABLE: {
    category: DataCategory;
    error: string;
    timestampUtc: string;
  };
  EVO_SNAPSHOT_CREATED: SystemSnapshot;
}

export type EvoEventListener<E extends EvoCoreEventName> = (payload: EvoEventPayloadMap[E]) => void;
export type EvoAnyEventListener = <E extends EvoCoreEventName>(
  event: E,
  payload: EvoEventPayloadMap[E]
) => void;

export interface ListenerErrorRecord {
  event: EvoCoreEventName;
  error: string;
  timestampUtc: string;
}

export class EvoEventBus {
  private listeners = new Map<EvoCoreEventName, Set<EvoEventListener<any>>>();
  private wildcardListeners = new Set<EvoAnyEventListener>();
  private eventLog: EvoEventLogEntry[] = [];
  private listenerErrors: ListenerErrorRecord[] = [];
  private readonly maxLogEntries: number;

  constructor(maxLogEntries = 60) {
    this.maxLogEntries = Math.max(10, maxLogEntries);
  }

  public subscribe<E extends EvoCoreEventName>(
    event: E,
    listener: EvoEventListener<E>
  ): () => void {
    let set = this.listeners.get(event);
    if (!set) {
      set = new Set();
      this.listeners.set(event, set);
    }
    // Set semantics automatically prevent duplicate registration of the same function
    set.add(listener);

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      const current = this.listeners.get(event);
      if (current) {
        current.delete(listener);
        if (current.size === 0) {
          this.listeners.delete(event);
        }
      }
    };
  }

  public subscribeAll(listener: EvoAnyEventListener): () => void {
    this.wildcardListeners.add(listener);
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      this.wildcardListeners.delete(listener);
    };
  }

  public once<E extends EvoCoreEventName>(
    event: E,
    listener: EvoEventListener<E>
  ): () => void {
    const wrapped: EvoEventListener<E> = (payload) => {
      unsubscribe();
      listener(payload);
    };
    const unsubscribe = this.subscribe(event, wrapped);
    return unsubscribe;
  }

  public emit<E extends EvoCoreEventName>(event: E, payload: EvoEventPayloadMap[E]): void {
    const timestampUtc = new Date().toISOString();
    this.recordLog(event, payload, timestampUtc);

    const specific = this.listeners.get(event);
    if (specific && specific.size > 0) {
      for (const listener of [...specific]) {
        try {
          listener(payload);
        } catch (err) {
          this.recordListenerError(event, err, timestampUtc);
        }
      }
    }

    if (this.wildcardListeners.size > 0) {
      for (const listener of [...this.wildcardListeners]) {
        try {
          listener(event, payload);
        } catch (err) {
          this.recordListenerError(event, err, timestampUtc);
        }
      }
    }
  }

  public listenerCount(event?: EvoCoreEventName): number {
    if (event) {
      return (this.listeners.get(event)?.size ?? 0) + this.wildcardListeners.size;
    }
    let total = this.wildcardListeners.size;
    for (const set of this.listeners.values()) {
      total += set.size;
    }
    return total;
  }

  public getRecentEvents(): EvoEventLogEntry[] {
    return [...this.eventLog];
  }

  public getListenerErrors(): ListenerErrorRecord[] {
    return [...this.listenerErrors];
  }

  public clear(): void {
    this.listeners.clear();
    this.wildcardListeners.clear();
    this.eventLog = [];
    this.listenerErrors = [];
  }

  private recordListenerError(event: EvoCoreEventName, err: unknown, timestampUtc: string): void {
    const message = err instanceof Error ? err.message : String(err || 'LISTENER_ERROR');
    this.listenerErrors.push({ event, error: message, timestampUtc });
    if (this.listenerErrors.length > this.maxLogEntries) {
      this.listenerErrors.shift();
    }
  }

  private recordLog<E extends EvoCoreEventName>(
    event: E,
    payload: EvoEventPayloadMap[E],
    timestampUtc: string
  ): void {
    let summary = event as string;
    let error: string | null = null;

    if (event === 'EVO_DATA_UNAVAILABLE') {
      const p = payload as EvoEventPayloadMap['EVO_DATA_UNAVAILABLE'];
      summary = `${p.category}: ${p.error}`;
      error = p.error;
    } else if (event === 'EVO_AGENT_DISCONNECTED') {
      const p = payload as EvoEventPayloadMap['EVO_AGENT_DISCONNECTED'];
      summary = `${p.status} (${p.reason})`;
      error = p.reason;
    } else if (event === 'EVO_AGENT_CONNECTED') {
      const p = payload as EvoEventPayloadMap['EVO_AGENT_CONNECTED'];
      summary = `${p.status} (${p.health?.platform || 'win32'})`;
    } else if (event === 'EVO_SNAPSHOT_CREATED') {
      const p = payload as EvoEventPayloadMap['EVO_SNAPSHOT_CREATED'];
      summary = `Snapshot #${p.sequence} (${p.stats.validFields}/${p.stats.totalFields} válidos)`;
    } else if (event === 'EVO_TELEMETRY_UPDATED') {
      const p = payload as EvoEventPayloadMap['EVO_TELEMETRY_UPDATED'];
      summary = `Seq #${p.sequence} · CPU ${p.cpu.totalPercent.value ?? 'UNKNOWN'}%`;
      error = p.error;
    } else if (event === 'EVO_HARDWARE_UPDATED') {
      const p = payload as EvoEventPayloadMap['EVO_HARDWARE_UPDATED'];
      summary = `CPU ${p.cpu.model.value ?? 'UNKNOWN'}`;
      error = p.error;
    }

    this.eventLog.unshift({
      id: `${event}-${timestampUtc}-${Math.random().toString(36).slice(2, 7)}`,
      event,
      timestampUtc,
      summary,
      error,
    });
    if (this.eventLog.length > this.maxLogEntries) {
      this.eventLog.length = this.maxLogEntries;
    }
  }
}
