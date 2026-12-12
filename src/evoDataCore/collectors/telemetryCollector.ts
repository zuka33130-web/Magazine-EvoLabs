// ============================================================================
// EVO DATA CORE V1 — LIVE TELEMETRY COLLECTOR
// Captures CPU, memory, disk, and collector metrics via EvoAgentClient
// ============================================================================

import {
  EvoAgentClient,
  type AgentHealth,
  type AgentLiveTelemetry,
} from '../../components/evoLabCore/services/evoAgentClient';
import {
  createUnavailableTelemetryBundle,
  normalizeTelemetryBundle,
} from '../normalization/telemetryNormalizer';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type { TelemetryCategorySnapshot } from '../types/telemetry.types';
import type {
  NetworkCategorySnapshot,
  ProcessCategorySnapshot,
} from '../types/process.types';

export interface LiveTelemetryTransport {
  pingAgent: (timeoutMs?: number) => Promise<AgentHealth | null>;
  fetchTelemetryStrict: (signal?: AbortSignal) => Promise<AgentLiveTelemetry>;
}

export const defaultTelemetryTransport: LiveTelemetryTransport = {
  pingAgent: (timeoutMs) => EvoAgentClient.pingAgent(timeoutMs),
  fetchTelemetryStrict: (signal) => EvoAgentClient.fetchTelemetryStrict(signal),
};

export interface TelemetryBundleResult {
  telemetry: TelemetryCategorySnapshot;
  processes: ProcessCategorySnapshot;
  network: NetworkCategorySnapshot;
  health: AgentHealth | null;
  error: string | null;
}

export class TelemetryCollector {
  private readonly transport: LiveTelemetryTransport;

  constructor(transport: LiveTelemetryTransport = defaultTelemetryTransport) {
    this.transport = transport;
  }

  public async collectBundle(params: {
    sessionId: string;
    sequence: number;
    expectedIntervalMs?: number;
    nowMs?: number;
    health?: AgentHealth | null;
    hardwareSnapshot?: HardwareCategorySnapshot | null;
    signal?: AbortSignal;
  }): Promise<TelemetryBundleResult> {
    const nowMs = params.nowMs ?? Date.now();
    let health = params.health ?? null;

    if (!health) {
      health = await this.transport.pingAgent(1800).catch(() => null);
    }

    if (!health || health.status !== 'OK') {
      const err = 'AGENT_NOT_CONNECTED: EVO Local Agent no responde en 127.0.0.1:43921.';
      const unavailable = createUnavailableTelemetryBundle(err, { ...params, nowMs }, 'UNAVAILABLE');
      return { ...unavailable, health, error: err };
    }

    if (!health.isWindows) {
      const err = `PLATFORM_UNSUPPORTED (PLATFORM_NOT_SUPPORTED): plataforma ${health.platform} no soporta contadores CIM de Windows.`;
      const unavailable = createUnavailableTelemetryBundle(err, { ...params, nowMs }, 'UNAVAILABLE');
      return { ...unavailable, health, error: err };
    }

    if (health.pairingRequired) {
      const err = 'PAIRING_REQUIRED: ingresá el código local del agente para leer telemetría.';
      const unavailable = createUnavailableTelemetryBundle(err, { ...params, nowMs }, 'UNAVAILABLE');
      return { ...unavailable, health, error: err };
    }

    try {
      const rawTelemetry = await this.transport.fetchTelemetryStrict(params.signal);
      const normalized = normalizeTelemetryBundle(rawTelemetry, {
        sessionId: params.sessionId,
        sequence: params.sequence,
        expectedIntervalMs: params.expectedIntervalMs,
        nowMs,
        hardwareSnapshot: params.hardwareSnapshot,
      });
      return {
        ...normalized,
        health,
        error: normalized.telemetry.error,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TELEMETRY_COLLECTION_FAILED';
      const unavailable = createUnavailableTelemetryBundle(message, { ...params, nowMs }, 'ERROR');
      return { ...unavailable, health, error: message };
    }
  }
}
