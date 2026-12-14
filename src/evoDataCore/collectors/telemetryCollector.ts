// ============================================================================
// EVO DATA CORE V1 — LIVE TELEMETRY COLLECTOR
// Captures CPU, memory, disk, and collector metrics via EvoAgentClient
// ============================================================================

import {
  EvoAgentClient,
  type AgentHealth,
  type AgentLiveTelemetry,
  type AgentConnectionDiagnostic,
} from '../../components/evoLabCore/services/evoAgentClient';
import {
  createUnavailableTelemetryBundle,
  normalizeTelemetryBundle,
} from '../normalization/telemetryNormalizer';
import { AgentFrameOrderGuard } from '../normalization/frameIntegrity';
import type { HardwareCategorySnapshot } from '../types/hardware.types';
import type { TelemetryCategorySnapshot } from '../types/telemetry.types';
import type {
  NetworkCategorySnapshot,
  ProcessCategorySnapshot,
} from '../types/process.types';

export interface LiveTelemetryTransport {
  pingAgent: (timeoutMs?: number) => Promise<AgentHealth | null>;
  fetchTelemetryStrict: (signal?: AbortSignal) => Promise<AgentLiveTelemetry>;
  getConnectionDiagnostic?: () => AgentConnectionDiagnostic | null;
}

export const defaultTelemetryTransport: LiveTelemetryTransport = {
  pingAgent: (timeoutMs) => EvoAgentClient.pingAgent(timeoutMs),
  fetchTelemetryStrict: (signal) => EvoAgentClient.fetchTelemetryStrict(signal),
  getConnectionDiagnostic: () => EvoAgentClient.getLastConnectionDiagnostic(),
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
  private readonly frameOrder = new AgentFrameOrderGuard();

  constructor(transport: LiveTelemetryTransport = defaultTelemetryTransport) {
    this.transport = transport;
  }

  public async collectBundle(params: {
    sessionId: string;
    sequence: number;
    processSequence?: number;
    networkSequence?: number;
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
      const err = this.transport.getConnectionDiagnostic?.()?.message || `AGENT_NOT_CONNECTED: EVO Local Agent no responde en ${EvoAgentClient.getAgentEndpoint()}.`;
      const unavailable = createUnavailableTelemetryBundle(err, { ...params, nowMs }, 'UNAVAILABLE');
      return { ...unavailable, health, error: err };
    }

    if (!health.isWindows) {
      const err = `PLATFORM_UNSUPPORTED (PLATFORM_NOT_SUPPORTED): plataforma ${health.platform} no soporta contadores CIM de Windows.`;
      const unavailable = createUnavailableTelemetryBundle(err, { ...params, nowMs }, 'UNAVAILABLE');
      return { ...unavailable, health, error: err };
    }

    if (health.pairingRequired) {
      const diagnostic = this.transport.getConnectionDiagnostic?.();
      const err = diagnostic?.state === 'TOKEN_INVALID' ? diagnostic.message : 'PAIRING_REQUIRED: ingresá el código local del agente para leer telemetría.';
      const unavailable = createUnavailableTelemetryBundle(err, { ...params, nowMs }, 'UNAVAILABLE');
      return { ...unavailable, health, error: err };
    }

    try {
      const rawTelemetry = await this.transport.fetchTelemetryStrict(params.signal);
      const order = this.frameOrder.inspect(rawTelemetry?.observability, nowMs, params.expectedIntervalMs ?? 2000);
      if (order.error) {
        const unavailable = createUnavailableTelemetryBundle(order.error, { ...params, nowMs }, 'ERROR');
        return { ...unavailable, health, error: order.error };
      }
      const normalized = normalizeTelemetryBundle(rawTelemetry, {
        agentSequenceGap: order.sequenceGap,
        frameWarnings: order.warnings,
        sessionId: params.sessionId,
        sequence: params.sequence,
        processSequence: params.processSequence,
        networkSequence: params.networkSequence,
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
