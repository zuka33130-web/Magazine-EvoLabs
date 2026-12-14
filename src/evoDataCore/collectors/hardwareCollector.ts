// ============================================================================
// EVO DATA CORE V1 — HARDWARE COLLECTOR
// Queries EVO Local Agent inventory (/v1/machine) exclusively via EvoAgentClient
// ============================================================================

import { EvoAgentClient, type AgentHealth, type AgentConnectionDiagnostic } from '../../components/evoLabCore/services/evoAgentClient';
import {
  createUnavailableHardwareSnapshot,
  normalizeHardwarePayload,
} from '../normalization/hardwareNormalizer';
import type { HardwareCategorySnapshot } from '../types/hardware.types';

export interface AgentCollectorTransport {
  pingAgent: (timeoutMs?: number) => Promise<AgentHealth | null>;
  getConnectionDiagnostic?: () => AgentConnectionDiagnostic | null;
  fetchMachineRaw: (timeoutMs?: number) => Promise<any>;
}

export const defaultHardwareTransport: AgentCollectorTransport = {
  pingAgent: (timeoutMs) => EvoAgentClient.pingAgent(timeoutMs),
  getConnectionDiagnostic: () => EvoAgentClient.getLastConnectionDiagnostic(),
  fetchMachineRaw: (timeoutMs) => EvoAgentClient.fetchMachineRaw(timeoutMs),
};

export interface HardwareCollectResult {
  snapshot: HardwareCategorySnapshot;
  health: AgentHealth | null;
  error: string | null;
}

export class HardwareCollector {
  private readonly transport: AgentCollectorTransport;

  constructor(transport: AgentCollectorTransport = defaultHardwareTransport) {
    this.transport = transport;
  }

  public async collect(params: {
    sessionId: string;
    sequence: number;
    nowMs?: number;
    health?: AgentHealth | null;
  }): Promise<HardwareCollectResult> {
    const nowMs = params.nowMs ?? Date.now();
    let health = params.health ?? null;

    if (!health) {
      health = await this.transport.pingAgent(1800).catch(() => null);
    }

    if (!health || health.status !== 'OK') {
      const err = this.transport.getConnectionDiagnostic?.()?.message || `AGENT_NOT_CONNECTED: EVO Local Agent no responde en ${EvoAgentClient.getAgentEndpoint()}.`;
      return {
        snapshot: createUnavailableHardwareSnapshot(err, { ...params, nowMs }, 'UNAVAILABLE'),
        health,
        error: err,
      };
    }

    if (!health.isWindows) {
      const err = `PLATFORM_UNSUPPORTED (PLATFORM_NOT_SUPPORTED): plataforma ${health.platform} no soporta inventario CIM/WMI de Windows.`;
      return {
        snapshot: createUnavailableHardwareSnapshot(err, { ...params, nowMs }, 'UNAVAILABLE'),
        health,
        error: err,
      };
    }

    if (health.pairingRequired) {
      const err = 'PAIRING_REQUIRED: emparejá el origen con el código local del agente.';
      return {
        snapshot: createUnavailableHardwareSnapshot(err, { ...params, nowMs }, 'UNAVAILABLE'),
        health,
        error: err,
      };
    }

    try {
      const rawPayload = await this.transport.fetchMachineRaw(6000);
      const snapshot = normalizeHardwarePayload(rawPayload, { ...params, nowMs });
      return {
        snapshot,
        health,
        error: snapshot.error,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'HARDWARE_COLLECTION_FAILED';
      return {
        snapshot: createUnavailableHardwareSnapshot(message, { ...params, nowMs }, 'ERROR'),
        health,
        error: message,
      };
    }
  }
}
