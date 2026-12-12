// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — EVO LOCAL AGENT CLIENT
// Direct HTTP client for http://127.0.0.1:43921
// Protocol: EVO_LOCAL_AGENT_V1
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// ============================================================================

import type { ObservabilityFrame } from '../../../../evo-agent/src/observabilityProtocol';
import { Machine } from '../types';
import { MachineAdapter } from './machineAdapter';

export interface AgentHealth {
  status: 'OK' | 'DEGRADED';
  agent: string;
  version: string;
  protocol: string;
  platform: string;
  isWindows: boolean;
  pid: number;
  uptimeSeconds: number;
  address: string;
  port: number;
  pairingRequired?: boolean;
  timestamp: string;
}

export interface AgentLiveTelemetry {
  timestamp: string;
  cpu: {
    utilizationPercent: number | null;
    clockSpeedMhz?: number;
    provenance: string;
  };
  memory: {
    totalBytes: number;
    usedBytes: number;
    freeBytes: number;
    utilizationPercent: number;
    provenance: string;
  };
  process: {
    agentRssBytes: number;
    agentHeapUsedBytes: number;
    agentUptimeSeconds: number;
  };
  isSamplingActive: boolean;
  observability?: ObservabilityFrame;
}

export interface AgentWindowsService {
  name: string;
  displayName: string;
  state: string;
  startMode: string;
  processId: number | null;
  startName: string;
  workingSetMb: number | null;
  experimentAllowed: boolean;
}

export interface AgentServicesResponse {
  provenance: 'SYSTEM_REPORTED';
  services: AgentWindowsService[];
  experimentAllowlist: string[];
  timestamp: string;
  activeExperiment?: {
    experimentId: string; serviceName: string; restoreAction: 'STOP' | 'START';
    initialState: string; initialStartMode: string; autoRollbackAtUtc: string;
  } | null;
}

export interface AgentServiceExperimentOptions {
  autoRollbackMs?: number;
  rollbackExperimentId?: string;
}

export interface AgentServiceExperimentResponse {
  success: boolean;
  action: 'STOP' | 'START';
  serviceName: string;
  before: AgentWindowsService | null;
  after: AgentWindowsService | null;
  timestamp: string;
  message: string;
  provenance: 'SYSTEM_REPORTED';
  safety: string;
  experimentId?: string;
  autoRollbackAtUtc?: string | null;
  restoredBy?: 'USER' | 'AUTO_TIMER' | 'AGENT_SHUTDOWN';
}

export type EvoCaptureErrorCode =
  | 'AGENT_NOT_CONNECTED'
  | 'PAIRING_REQUIRED'
  | 'PLATFORM_UNSUPPORTED'
  | 'CAPTURE_FAILED';

export function classifyEvoCaptureError(
  error?: unknown,
  health?: AgentHealth | null
): EvoCaptureErrorCode {
  const message = String(error ?? '').toUpperCase();
  if (message.includes('PLATFORM_UNSUPPORTED') || message.includes('PLATFORM_NOT_SUPPORTED') || health?.isWindows === false) {
    return 'PLATFORM_UNSUPPORTED';
  }
  if (message.includes('PAIRING_REQUIRED') || message.includes('UNAUTHORIZED_TOKEN') || message.includes('HTTP_401')) {
    return 'PAIRING_REQUIRED';
  }
  if (message.includes('AGENT_NOT_CONNECTED') || message.includes('AGENT_UNREACHABLE') || (!message && !health)) {
    return 'AGENT_NOT_CONNECTED';
  }
  return 'CAPTURE_FAILED';
}

export interface AgentMachineImportResult {
  success: boolean;
  machine?: Machine;
  rawPayload?: any;
  health?: AgentHealth;
  error?: string;
  errorCode?: 'PAIRING_REQUIRED' | 'AGENT_NOT_CONNECTED' | 'PLATFORM_UNSUPPORTED' | 'HANDSHAKE_FAILED' | 'INVENTORY_QUERY_FAILED' | 'INVALID_PAYLOAD';
  stage?: 'HEALTH_CHECK' | 'HANDSHAKE' | 'MACHINE_QUERY' | 'VALIDATION' | 'ADAPTATION' | 'PERSISTENCE' | 'COMPLETED';
}

export class EvoAgentClient {
  public static readonly AGENT_BASE_URL = 'http://127.0.0.1:43921';
  private static cachedSessionToken: string | null = null;

  /**
   * Pings the local agent to check if it is running on 127.0.0.1:43921
   */
  public static async pingAgent(timeoutMs: number = 1800): Promise<AgentHealth | null> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(`${this.AGENT_BASE_URL}/health`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...(this.cachedSessionToken ? { 'X-Evo-Agent-Token': this.cachedSessionToken } : {}),
        },
        signal: controller.signal,
      });

      if (!response.ok) return null;
      const data: AgentHealth = await response.json();
      return data;
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Performs handshake if session token does not exist yet.
   * If Agent does not respond: throws or returns error with code AGENT_NOT_CONNECTED.
   * NO fallback demo.
   */
  public static async ensureHandshake(timeoutMs: number = 2000): Promise<string> {
    if (this.cachedSessionToken) {
      return this.cachedSessionToken;
    }

    const health = await this.pingAgent(timeoutMs);
    if (!health || health.status !== 'OK') throw new Error('AGENT_NOT_CONNECTED: iniciá EVO Local Agent en 127.0.0.1:43921.');
    if (!health.isWindows) throw new Error(`PLATFORM_UNSUPPORTED: EVO Local Agent requiere Windows nativo; plataforma actual ${health.platform}.`);
    if (health.pairingRequired === undefined) throw new Error('AGENT_UPDATE_REQUIRED: actualizá el agente a 1.1.0; health antiguo no permite emparejamiento seguro.');
    throw new Error('PAIRING_REQUIRED: ingresá el código de la consola del agente en ANALIZAR MI PC → Observabilidad.');
  }

  /** The one-time code is entered explicitly. Bearer credentials stay in memory only. */
  public static async pair(code: string): Promise<void> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch(`${this.AGENT_BASE_URL}/v1/pair`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code }), signal: controller.signal });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || `PAIRING_HTTP_${response.status}`);
      if (typeof body.sessionToken !== 'string' || !/^[a-f0-9]{64}$/.test(body.sessionToken)) throw new Error('PAIRING_INVALID_RESPONSE');
      this.cachedSessionToken = body.sessionToken;
    } finally { clearTimeout(timeout); }
  }
  public static async disconnect(): Promise<void> {
    const token = this.cachedSessionToken;
    this.resetSessionToken();
    if (token) await fetch(`${this.AGENT_BASE_URL}/v1/pair/revoke`, { method: 'POST', headers: { 'X-Evo-Agent-Token': token }, signal: AbortSignal.timeout(2000) }).catch(() => undefined);
  }

  /**
   * Clears the cached session token (used for re-handshake testing or re-connection)
   */
  public static resetSessionToken(): void {
    this.cachedSessionToken = null;
  }

  /**
   * Performs the mandatory 7-step hardware intake flow from EVO Local Agent:
   * IMPORTAR ESTA PC
   * → comprobar http://127.0.0.1:43921/health
   * → handshake (token & origin)
   * → /v1/machine
   * → validar respuesta
   * → MachineAdapter
   * → Canonical Machine
   * → guardar Active Machine
   * → mostrar Machine detectada.
   *
   * If Agent does not respond: STRICTLY NO BROWSER COMPLETE FALLBACK, NO DEMO, NO FIXTURE.
   */
  public static async importThisPc(timeoutMs: number = 6000): Promise<AgentMachineImportResult> {
    // Step 1 & 2: Comprobar health y handshake (guardar token de sesión)
    let token = '';
    let health: AgentHealth | null = null;
    try {
      health = await this.pingAgent(2000);
      if (!health || health.status !== 'OK') {
        return {
          success: false,
          error: 'AGENT_NOT_CONNECTED: No se pudo establecer conexión con http://127.0.0.1:43921. Verificá que el agente local esté iniciado ejecutando START-EVO-AGENT.cmd.',
          errorCode: 'AGENT_NOT_CONNECTED',
          stage: 'HEALTH_CHECK',
        };
      }
      if (!health.isWindows) {
        return {
          success: false,
          error: `PLATFORM_UNSUPPORTED: el inventario CIM/WMI requiere Windows nativo (${health.platform}).`,
          errorCode: 'PLATFORM_UNSUPPORTED',
          stage: 'HEALTH_CHECK',
          health,
        };
      }
      token = await this.ensureHandshake(2000);
    } catch (error) {
      const code = classifyEvoCaptureError(error, health);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'AGENT_NOT_CONNECTED',
        errorCode: code === 'CAPTURE_FAILED' ? 'HANDSHAKE_FAILED' : code,
        stage: 'HEALTH_CHECK',
        health,
      };
    }

    // Step 3: GET /v1/machine
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    let rawPayload: any = null;
    try {
      const response = await fetch(`${this.AGENT_BASE_URL}/v1/machine`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-Evo-Agent-Token': token,
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 401) this.resetSessionToken();
        return {
          success: false,
          error: errorData.message || `ERROR EN /v1/machine: HTTP ${response.status} en EVO Local Agent.`,
          errorCode: response.status === 401 ? 'PAIRING_REQUIRED' : 'INVENTORY_QUERY_FAILED',
          stage: 'MACHINE_QUERY',
          health,
        };
      }

      rawPayload = await response.json();
    } catch (err: any) {
      return {
        success: false,
        error: `ERROR EN CONSULTA DE INVENTARIO: ${err?.message || 'Tiempo de espera agotado al consultar CIM/WMI.'}`,
        errorCode: 'INVENTORY_QUERY_FAILED',
        stage: 'MACHINE_QUERY',
        health,
      };
    } finally {
      clearTimeout(timeout);
    }

    // Step 4: Validar respuesta
    if (!rawPayload || typeof rawPayload !== 'object' || (!rawPayload.cpu && !rawPayload.CPU)) {
      return {
        success: false,
        error: 'RESPUESTA DE AGENTE INVÁLIDA: La telemetría de hardware no contiene datos válidos de procesador o memoria.',
        errorCode: 'INVALID_PAYLOAD',
        stage: 'VALIDATION',
        rawPayload,
        health,
      };
    }

    // Step 5 & 6: MachineAdapter → Canonical Machine
    let canonicalMachine: Machine;
    try {
      canonicalMachine = MachineAdapter.fromAgentPayload(rawPayload);
    } catch (adapterErr: any) {
      return {
        success: false,
        error: `ERROR EN MACHINE ADAPTER: ${adapterErr?.message || 'Fallo en la construcción canónica.'}`,
        errorCode: 'INVALID_PAYLOAD',
        stage: 'ADAPTATION',
        rawPayload,
        health,
      };
    }

    // Step 7: Guardar Active Machine
    try {
      MachineAdapter.saveActiveMachine(canonicalMachine);
    } catch (saveErr) {
      console.warn('[EvoAgentClient] Warning saving active machine:', saveErr);
    }

    return {
      success: true,
      machine: canonicalMachine,
      rawPayload,
      health,
      stage: 'COMPLETED',
    };
  }

  /**
   * Direct fetch of machine inventory payload
   */
  public static async fetchMachineInventory(timeoutMs: number = 6000): Promise<{
    machine: Machine;
    rawPayload: any;
  }> {
    const result = await this.importThisPc(timeoutMs);
    if (!result.success || !result.machine) {
      throw new Error(result.error || 'AUTODETECTION_FAILED');
    }
    return { machine: result.machine, rawPayload: result.rawPayload };
  }

  /**
   * Non-mutating fetch of raw /v1/machine payload for EVO DATA CORE normalization
   */
  public static async fetchMachineRaw(timeoutMs: number = 6000): Promise<any> {
    const token = await this.ensureHandshake(Math.min(timeoutMs, 2000));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${this.AGENT_BASE_URL}/v1/machine`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-Evo-Agent-Token': token,
        },
        signal: controller.signal,
      });
      if (response.status === 401) {
        this.resetSessionToken();
        throw new Error('PAIRING_REQUIRED: sesión expirada o agente reiniciado.');
      }
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || errorData.error || `MACHINE_HTTP_${response.status}`);
      }
      return await response.json();
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetches agent capabilities metadata (/v1/capabilities)
   */
  public static async fetchCapabilities(timeoutMs: number = 2000): Promise<any | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${this.AGENT_BASE_URL}/v1/capabilities`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetches real-time telemetry metrics
   */
  private static telemetryRequest: { promise: Promise<AgentLiveTelemetry>; controller: AbortController; users: Set<symbol> } | null = null;
  /** Coalesces concurrent legacy/EOE readers; abort only when the last reader leaves. */
  public static async fetchTelemetryStrict(signal?: AbortSignal): Promise<AgentLiveTelemetry> {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    const token = await this.ensureHandshake(1500);
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    if (!this.telemetryRequest) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6500);
      const promise = fetch(`${this.AGENT_BASE_URL}/v1/telemetry`, { headers: { Accept: 'application/json', 'X-Evo-Agent-Token': token }, signal: controller.signal }).then(async response => {
        if (response.status === 401) { this.resetSessionToken(); throw new Error('PAIRING_REQUIRED: sesión expirada o agente reiniciado.'); }
        if (!response.ok) throw new Error(`TELEMETRY_HTTP_${response.status}`);
        return await response.json() as AgentLiveTelemetry;
      }).finally(() => { clearTimeout(timer); if (this.telemetryRequest?.controller === controller) this.telemetryRequest = null; });
      this.telemetryRequest = { promise, controller, users: new Set() };
    }
    const request = this.telemetryRequest, user = Symbol();
    request.users.add(user);
    return new Promise((resolve, reject) => {
      const leave = () => { signal?.removeEventListener('abort', cancel); request.users.delete(user); };
      const cancel = () => { leave(); if (!request.users.size) { if (this.telemetryRequest === request) this.telemetryRequest = null; request.controller.abort(); } reject(new DOMException('Cancelled', 'AbortError')); };
      signal?.addEventListener('abort', cancel, { once: true });
      request.promise.then(value => { leave(); resolve(value); }, error => { leave(); reject(error); });
      if (signal?.aborted) cancel();
    });
  }
  public static async fetchLiveTelemetry(): Promise<AgentLiveTelemetry | null> {
    return this.fetchTelemetryStrict().catch(() => null);
  }

  /**
   * Starts background telemetry sampling on agent
   */
  public static async startTelemetrySampling(): Promise<boolean> {
    try {
      const token = await this.ensureHandshake(1500);
      const response = await fetch(`${this.AGENT_BASE_URL}/v1/telemetry/start`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Evo-Agent-Token': token,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Stops background telemetry sampling on agent
   */
  public static async stopTelemetrySampling(): Promise<boolean> {
    try {
      const token = await this.ensureHandshake(1500);
      const response = await fetch(`${this.AGENT_BASE_URL}/v1/telemetry/stop`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Evo-Agent-Token': token,
        },
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * Reads the current Windows service inventory from the local agent.
   * This endpoint is read-only and SYSTEM_REPORTED.
   */
  public static async fetchWindowsServices(): Promise<AgentServicesResponse | null> {
    try {
      const token = await this.ensureHandshake(1800);
      const response = await fetch(`${this.AGENT_BASE_URL}/v1/services`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'X-Evo-Agent-Token': token,
        },
      });
      if (!response.ok) return null;
      return await response.json();
    } catch {
      return null;
    }
  }

  /**
   * Applies a reversible, allowlisted service experiment.
   * The agent only supports STOP/START and never changes StartupType here.
   */
  public static async applyServiceExperiment(
    serviceName: string,
    action: 'STOP' | 'START',
    options: AgentServiceExperimentOptions = {}
  ): Promise<AgentServiceExperimentResponse> {
    const token = await this.ensureHandshake(1800);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    try {
      const response = await fetch(`${this.AGENT_BASE_URL}/v1/services/experiment`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Evo-Agent-Token': token,
        },
        body: JSON.stringify({ serviceName, action, ...options }),
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.success) {
        throw new Error(String(payload?.message || payload?.error || `SERVICE_EXPERIMENT_HTTP_${response.status}`));
      }
      return payload as AgentServiceExperimentResponse;
    } finally {
      clearTimeout(timeout);
    }
  }
}
