// ============================================================================
// EVO DATA CORE V1 — WINDOWS SERVICES COLLECTOR
// Reads Windows services inventory (/v1/services) via EvoAgentClient
// ============================================================================

import {
  EvoAgentClient,
  type AgentHealth,
  type AgentServicesResponse,
  type AgentConnectionDiagnostic,
} from '../../components/evoLabCore/services/evoAgentClient';
import {
  createUnavailableServicesSnapshot,
  normalizeServicesPayload,
} from '../normalization/telemetryNormalizer';
import type { ServicesCategorySnapshot } from '../types/process.types';

export interface ServicesTransport {
  pingAgent: (timeoutMs?: number) => Promise<AgentHealth | null>;
  getConnectionDiagnostic?: () => AgentConnectionDiagnostic | null;
  fetchWindowsServices: () => Promise<AgentServicesResponse | null>;
}

export const defaultServicesTransport: ServicesTransport = {
  pingAgent: (timeoutMs) => EvoAgentClient.pingAgent(timeoutMs),
  getConnectionDiagnostic: () => EvoAgentClient.getLastConnectionDiagnostic(),
  fetchWindowsServices: () => EvoAgentClient.fetchWindowsServicesStrict(),
};

export interface ServicesCollectResult {
  snapshot: ServicesCategorySnapshot;
  health: AgentHealth | null;
  error: string | null;
}

export class ServicesCollector {
  private readonly transport: ServicesTransport;

  constructor(transport: ServicesTransport = defaultServicesTransport) {
    this.transport = transport;
  }

  public async collect(params: {
    sessionId: string;
    sequence: number;
    nowMs?: number;
    health?: AgentHealth | null;
  }): Promise<ServicesCollectResult> {
    const nowMs = params.nowMs ?? Date.now();
    let health = params.health ?? null;

    if (!health) {
      health = await this.transport.pingAgent(1800).catch(() => null);
    }

    if (!health || health.status !== 'OK') {
      const err = this.transport.getConnectionDiagnostic?.()?.message || `AGENT_NOT_CONNECTED: EVO Local Agent no responde en ${EvoAgentClient.getAgentEndpoint()}.`;
      return {
        snapshot: createUnavailableServicesSnapshot(err, { ...params, nowMs }, 'UNAVAILABLE'),
        health,
        error: err,
      };
    }

    if (!health.isWindows) {
      const err = `PLATFORM_UNSUPPORTED (PLATFORM_NOT_SUPPORTED): plataforma ${health.platform} no posee servicios Windows.`;
      return {
        snapshot: createUnavailableServicesSnapshot(err, { ...params, nowMs }, 'UNAVAILABLE'),
        health,
        error: err,
      };
    }

    if (health.pairingRequired) {
      const diagnostic = this.transport.getConnectionDiagnostic?.();
      const err = diagnostic?.state === 'TOKEN_INVALID' ? diagnostic.message : 'PAIRING_REQUIRED: emparejá el origen para consultar servicios de Windows.';
      return {
        snapshot: createUnavailableServicesSnapshot(err, { ...params, nowMs }, 'UNAVAILABLE'),
        health,
        error: err,
      };
    }

    try {
      const raw = await this.transport.fetchWindowsServices();
      if (!raw) {
        const err = 'SERVICES_QUERY_FAILED: no se pudo obtener la lista de servicios.';
        return {
          snapshot: createUnavailableServicesSnapshot(err, { ...params, nowMs }, 'ERROR'),
          health,
          error: err,
        };
      }
      const snapshot = normalizeServicesPayload(raw, { ...params, nowMs });
      return {
        snapshot,
        health,
        error: snapshot.error,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'SERVICES_COLLECTION_FAILED';
      return {
        snapshot: createUnavailableServicesSnapshot(message, { ...params, nowMs }, 'ERROR'),
        health,
        error: message,
      };
    }
  }
}
