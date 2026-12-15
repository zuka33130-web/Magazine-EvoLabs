// ============================================================================
// EVO LOCAL AGENT CLIENT — loopback-only discovery, pairing and strict capture
// NO demo fallback. Absence is never converted into zero or physical evidence.
// ============================================================================

import type { ObservabilityFrame } from '../../../../evo-agent/src/observabilityProtocol';
import { Machine } from '../types';
import { MachineAdapter } from './machineAdapter';
import {
  AGENT_PRODUCT_ID,
  DEFAULT_EVO_AGENT_PORT,
  MIN_COMPATIBLE_AGENT_VERSION,
  SUPPORTED_AGENT_PROTOCOL,
  endpointForPort,
  isCompatibleAgentVersion,
  normalizeAgentPort,
  resolveAgentConfiguration,
  type AgentConnectionState,
  type AgentEnvironment,
} from './agentConnection';

export type { AgentConnectionState } from './agentConnection';
export type ServiceJournalProtocol = 'EVO_AGENT_SERVICE_JOURNAL_V1' | 'EVO_AGENT_SERVICE_JOURNAL_V2' | 'UNVERIFIED';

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
  tokenStatus?: 'VALID' | 'INVALID' | 'ABSENT';
  recoveryState?: 'RECOVERING' | 'READY' | 'DEGRADED' | 'BLOCKED' | 'SHUTTING_DOWN';
  serviceJournal?: ServiceJournalProtocol;
  serviceJournalError?: string | null;
  apiVersion?: number;
  timestamp: string;
}

export interface AgentConnectionDiagnostic {
  state: AgentConnectionState;
  endpoint: string;
  port: number;
  health: AgentHealth | null;
  message: string;
  checkedAtUtc: string;
  attemptedEndpoints: string[];
  alternatePort: boolean;
  discovered: boolean;
}

export class EvoAgentClientError extends Error {
  public constructor(
    public readonly code: AgentConnectionState | 'HTTP_ERROR' | 'SERVICE_EXPERIMENT_FAILED',
    message: string,
    public readonly endpoint?: string
  ) {
    super(message.startsWith(`${code}:`) ? message : `${code}: ${message}`);
    this.name = 'EvoAgentClientError';
  }
}

export interface AgentLiveTelemetry {
  timestamp: string;
  cpu: { utilizationPercent: number | null; clockSpeedMhz?: number; provenance: string };
  memory: { totalBytes: number; usedBytes: number; freeBytes: number; utilizationPercent: number; provenance: string };
  process: { agentRssBytes: number; agentHeapUsedBytes: number; agentUptimeSeconds: number };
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

export interface AgentServiceExperimentLease {
  experimentId: string;
  clientTransactionId: string | null;
  serviceName: string;
  action: 'STOP' | 'START';
  restoreAction: 'STOP' | 'START';
  initialState: string;
  initialStartMode: string;
  journalPhase: 'PREPARED' | 'ACTIVE' | 'ROLLBACK_REQUESTED' | 'RESTORED' | 'UNVERIFIED';
  autoRollbackAtUtc: string;
  changeTimestamp: string | null;
  rollbackResult: AgentServiceExperimentResponse | null;
  requestedState?: 'Running' | 'Stopped';
  requestedStartMode?: string;
  observedState?: string | null;
  observedStartMode?: string | null;
  restoredState?: string | null;
  restoredStartMode?: string | null;
  requestedAtUtc?: string;
  preparedAtUtc?: string | null;
  appliedAtUtc?: string | null;
  verifiedAtUtc?: string | null;
  restoreRequestedAtUtc?: string | null;
  restoredAtUtc?: string | null;
  rollbackVerifiedAtUtc?: string | null;
  completedAtUtc?: string | null;
  originalSnapshot?: AgentWindowsService | null;
  appliedSnapshot?: AgentWindowsService | null;
  restoredSnapshot?: AgentWindowsService | null;
  changeAttempts?: number;
  rollbackAttempts?: number;
  lastError?: string | null;
  history?: Array<{ sequence: number; atUtc: string; type: string; phase: string; detail: string; observedState?: string | null; observedStartMode?: string | null }>;
}

export interface AgentServicesResponse {
  provenance: 'AGENT_REPORTED' | 'SYSTEM_REPORTED';
  legacyProvenance?: 'SYSTEM_REPORTED';
  services: AgentWindowsService[];
  experimentAllowlist: string[];
  timestamp: string;
  activeExperiment?: AgentServiceExperimentLease | null;
  experimentJournal?: AgentServiceExperimentLease[];
  serviceJournal?: ServiceJournalProtocol;
  serviceJournalError?: string | null;
}

export interface AgentServiceExperimentOptions {
  autoRollbackMs?: number;
  rollbackExperimentId?: string;
  clientTransactionId?: string;
  expectedInitialState?: string;
  expectedInitialStartMode?: string;
}

export interface AgentServiceExperimentResponse {
  success: boolean;
  action: 'STOP' | 'START';
  serviceName: string;
  before: AgentWindowsService | null;
  after: AgentWindowsService | null;
  timestamp: string;
  message: string;
  provenance: 'AGENT_REPORTED' | 'SYSTEM_REPORTED';
  legacyProvenance?: 'SYSTEM_REPORTED';
  safety: string;
  experimentId?: string;
  clientTransactionId?: string;
  autoRollbackAtUtc?: string | null;
  restoredBy?: 'USER' | 'AUTO_TIMER' | 'AGENT_SHUTDOWN' | 'AGENT_RECOVERY';
}

export type EvoCaptureErrorCode = 'AGENT_NOT_CONNECTED' | 'PAIRING_REQUIRED' | 'PLATFORM_UNSUPPORTED' | 'CAPTURE_FAILED';

export function classifyEvoCaptureError(error?: unknown, health?: AgentHealth | null): EvoCaptureErrorCode {
  const message = String(error ?? '').toUpperCase();
  if (message.includes('PLATFORM_UNSUPPORTED') || message.includes('PLATFORM_NOT_SUPPORTED') || health?.isWindows === false) return 'PLATFORM_UNSUPPORTED';
  if (message.includes('PAIRING_REQUIRED') || message.includes('UNAUTHORIZED_TOKEN') || message.includes('TOKEN_INVALID') || message.includes('HTTP_401')) return 'PAIRING_REQUIRED';
  if (message.includes('AGENT_NOT_CONNECTED') || message.includes('AGENT_NOT_FOUND') || message.includes('AGENT_UNREACHABLE') || message.includes('AGENT_TIMEOUT') || (!message && !health)) return 'AGENT_NOT_CONNECTED';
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

type ProbeOutcome = {
  endpoint: string;
  state: AgentConnectionState | 'VALID';
  health: AgentHealth | null;
  message: string;
};

const PORT_STORAGE_KEY = 'evo.agent.port.v1';
function runtimeEnv(): AgentEnvironment {
  return ((import.meta as ImportMeta & { env?: AgentEnvironment }).env || {});
}
function readPersistedPort(): number | null {
  try {
    const raw = globalThis.localStorage?.getItem(PORT_STORAGE_KEY);
    if (!raw) return null;
    const port = normalizeAgentPort(raw);
    if (port === null) globalThis.localStorage?.removeItem(PORT_STORAGE_KEY);
    return port;
  } catch { return null; }
}
function initialConfiguration() {
  return resolveAgentConfiguration(runtimeEnv(), readPersistedPort());
}

export class EvoAgentClient {
  private static configuration = initialConfiguration();
  private static activeBaseUrl = EvoAgentClient.configuration.candidates[0] || endpointForPort(DEFAULT_EVO_AGENT_PORT);
  private static sessionPort: number | null = null;
  private static cachedSessionToken: string | null = null;
  private static lastDiagnostic: AgentConnectionDiagnostic | null = null;
  private static discoveryInFlight: Promise<AgentConnectionDiagnostic> | null = null;
  private static telemetryRequest: { promise: Promise<AgentLiveTelemetry>; controller: AbortController; users: Set<symbol> } | null = null;

  /** Compatibility getter: existing consumers always see the currently selected loopback endpoint. */
  public static get AGENT_BASE_URL(): string { return this.activeBaseUrl; }

  public static getAgentEndpoint(): string { return this.activeBaseUrl; }
  public static getCandidateEndpoints(): string[] { return [...this.configuration.candidates]; }
  public static getLastConnectionDiagnostic(): AgentConnectionDiagnostic | null {
    return this.lastDiagnostic ? { ...this.lastDiagnostic, attemptedEndpoints: [...this.lastDiagnostic.attemptedEndpoints] } : null;
  }

  /** Persists only a numeric loopback port; remote hosts and privileged ports are rejected. */
  public static setAgentPort(port: number | null): void {
    this.cachedSessionToken = null;
    this.sessionPort = port;
    try {
      if (port === null) globalThis.localStorage?.removeItem(PORT_STORAGE_KEY);
      else {
        if (normalizeAgentPort(port) !== port) throw new Error('INVALID_CONFIGURATION: puerto fuera de 1024–65535.');
        globalThis.localStorage?.setItem(PORT_STORAGE_KEY, String(port));
      }
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('INVALID_CONFIGURATION')) throw error;
      // Session configuration remains usable when storage is blocked; it is not
      // represented as durable across reloads.
    }
    this.configuration = resolveAgentConfiguration(runtimeEnv(), port, port);
    this.activeBaseUrl = this.configuration.candidates[0] || endpointForPort(DEFAULT_EVO_AGENT_PORT);
    this.lastDiagnostic = null;
  }

  public static async pingAgent(timeoutMs: number = 1800): Promise<AgentHealth | null> {
    const diagnostic = await this.diagnoseConnection(timeoutMs);
    return diagnostic.health;
  }

  public static async diagnoseConnection(timeoutMs: number = 1800, forceRediscovery = false): Promise<AgentConnectionDiagnostic> {
    if (this.discoveryInFlight && !forceRediscovery) return this.discoveryInFlight;
    const operation = this.discoverAndDiagnose(timeoutMs, forceRediscovery);
    this.discoveryInFlight = operation;
    try { return await operation; }
    finally { if (this.discoveryInFlight === operation) this.discoveryInFlight = null; }
  }

  private static async discoverAndDiagnose(timeoutMs: number, forceRediscovery: boolean): Promise<AgentConnectionDiagnostic> {
    const startedAt = Date.now();
    if (this.configuration.error) {
      return this.rememberDiagnostic('INVALID_CONFIGURATION', null, this.configuration.error, [], false);
    }
    const candidates = forceRediscovery
      ? this.configuration.candidates
      : [this.activeBaseUrl, ...this.configuration.candidates.filter(item => item !== this.activeBaseUrl)];
    const first = await this.probeHealth(candidates[0], timeoutMs, this.cachedSessionToken);
    let outcomes: ProbeOutcome[] = [first];
    // A recognized, compatible agent is authoritative even when it reports a
    // degraded journal: do not hide that fault by silently switching ports.
    if (first.state !== 'VALID' && first.state !== 'PAIRING_REQUIRED' && first.state !== 'TOKEN_INVALID'
      && first.state !== 'AGENT_RECOVERING' && first.state !== 'SERVICE_JOURNAL_UNVERIFIED' && first.state !== 'AGENT_DEGRADED') {
      const rest = await Promise.all(candidates.slice(1).map(endpoint => this.probeHealth(endpoint, timeoutMs, undefined)));
      outcomes = outcomes.concat(rest);
    }
    const attemptedEndpoints = outcomes.map(item => item.endpoint);
    const validIndex = outcomes.findIndex(item => ['VALID', 'PAIRING_REQUIRED', 'TOKEN_INVALID', 'AGENT_RECOVERING', 'SERVICE_JOURNAL_UNVERIFIED', 'AGENT_DEGRADED'].includes(item.state));
    if (validIndex >= 0) {
      const selected = outcomes[validIndex];
      const discovered = selected.endpoint !== this.activeBaseUrl;
      if (discovered) {
        this.activeBaseUrl = selected.endpoint;
        this.cachedSessionToken = null;
        try { globalThis.localStorage?.setItem(PORT_STORAGE_KEY, String(selected.health!.port)); } catch { /* non-durable fallback is explicit in endpoint UI */ }
      }
      let state = selected.state as AgentConnectionState;
      if (state === 'TOKEN_INVALID') this.cachedSessionToken = null;
      // Probing an alternate endpoint without a credential can only establish
      // PAIRING_REQUIRED, never that the old endpoint's token was invalid.
      if (discovered && state === 'TOKEN_INVALID') state = 'PAIRING_REQUIRED';
      const port = selected.health?.port ?? Number(new URL(selected.endpoint).port);
      const suffix = discovered || port !== DEFAULT_EVO_AGENT_PORT ? ` Agente detectado en puerto alternativo ${port}.` : '';
      return this.rememberDiagnostic(state, selected.health, `${selected.message}${suffix}`, attemptedEndpoints, discovered, Date.now() - startedAt);
    }
    const priority: AgentConnectionState[] = ['INCOMPATIBLE_VERSION', 'ORIGIN_BLOCKED', 'AGENT_TIMEOUT', 'PORT_OCCUPIED'];
    const selectedState = priority.find(state => outcomes.some(item => item.state === state)) || 'AGENT_NOT_FOUND';
    const selected = outcomes.find(item => item.state === selectedState);
    const message = selectedState === 'AGENT_NOT_FOUND'
      ? `AGENT_NOT_FOUND: no se encontró EVO Local Agent compatible en ${attemptedEndpoints.join(', ')}. Esto no prueba si el proceso existe; puede estar sin iniciar, en otro puerto o bloqueado por el navegador.`
      : selected?.message || selectedState;
    return this.rememberDiagnostic(selectedState, selected?.health || null, message, attemptedEndpoints, false, Date.now() - startedAt);
  }

  private static rememberDiagnostic(
    state: AgentConnectionState,
    health: AgentHealth | null,
    message: string,
    attemptedEndpoints: string[],
    discovered: boolean,
    _elapsedMs = 0
  ): AgentConnectionDiagnostic {
    const endpoint = health ? endpointForPort(health.port) : this.activeBaseUrl;
    this.lastDiagnostic = {
      state,
      endpoint,
      port: health?.port ?? Number(new URL(endpoint).port),
      health,
      message,
      checkedAtUtc: new Date().toISOString(),
      attemptedEndpoints,
      alternatePort: (health?.port ?? DEFAULT_EVO_AGENT_PORT) !== DEFAULT_EVO_AGENT_PORT,
      discovered,
    };
    return this.getLastConnectionDiagnostic()!;
  }

  private static async probeHealth(endpoint: string, timeoutMs: number, token?: string | null): Promise<ProbeOutcome> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.max(100, timeoutMs));
    try {
      const response = await fetch(`${endpoint}/health`, {
        method: 'GET',
        headers: { Accept: 'application/json', ...(token ? { 'X-Evo-Agent-Token': token } : {}) },
        signal: controller.signal,
      });
      const body = await response.json().catch(() => null) as Partial<AgentHealth> & { error?: string } | null;
      if (response.status === 403 && (!body?.agent || body.agent !== AGENT_PRODUCT_ID)) {
        return { endpoint, state: 'ORIGIN_BLOCKED', health: null, message: `ORIGIN_BLOCKED: ${body?.error || 'el origen del navegador no está autorizado por el agente'}.` };
      }
      if (!body || body.agent !== AGENT_PRODUCT_ID) {
        return { endpoint, state: 'PORT_OCCUPIED', health: null, message: `PORT_OCCUPIED: ${endpoint} respondió HTTP ${response.status}, pero no se identificó como EVO Local Agent.` };
      }
      const health = body as AgentHealth;
      const expectedPort = Number(new URL(endpoint).port);
      if (health.protocol !== SUPPORTED_AGENT_PROTOCOL || !['127.0.0.1', 'localhost'].includes(String(health.address).toLowerCase()) || health.port !== expectedPort) {
        return { endpoint, state: 'INCOMPATIBLE_VERSION', health, message: `INCOMPATIBLE_VERSION: identidad/protocolo o binding no compatibles en ${endpoint}.` };
      }
      if (!isCompatibleAgentVersion(health.version)) {
        return { endpoint, state: 'INCOMPATIBLE_VERSION', health, message: `INCOMPATIBLE_VERSION: agente ${health.version || 'UNKNOWN'}; se requiere >=${MIN_COMPATIBLE_AGENT_VERSION} con protocolo V1 compatible.` };
      }
      if (health.tokenStatus === 'INVALID' || (token && health.pairingRequired === true)) {
        return { endpoint, state: 'TOKEN_INVALID', health, message: 'TOKEN_INVALID: la credencial en memoria expiró, fue revocada o el agente se reinició; volvé a emparejar.' };
      }
      if (health.status !== 'OK') {
        const state: AgentConnectionState = health.recoveryState === 'RECOVERING' ? 'AGENT_RECOVERING'
          : health.serviceJournal === 'UNVERIFIED' || health.recoveryState === 'BLOCKED' ? 'SERVICE_JOURNAL_UNVERIFIED' : 'AGENT_DEGRADED';
        return { endpoint, state, health, message: `${state}: ${health.serviceJournalError || `el agente informa ${health.recoveryState || health.status}`}.` };
      }
      if (health.pairingRequired !== false) {
        return { endpoint, state: 'PAIRING_REQUIRED', health, message: 'PAIRING_REQUIRED: agente compatible encontrado; ingresá el código local de 6 dígitos.' };
      }
      return { endpoint, state: 'VALID', health, message: 'CONNECTED: agente compatible, origen autorizado y sesión válida.' };
    } catch (error: any) {
      if (error?.name === 'AbortError' || controller.signal.aborted) {
        return { endpoint, state: 'AGENT_TIMEOUT', health: null, message: `AGENT_TIMEOUT: ${endpoint}/health superó ${timeoutMs} ms; no se asume ausencia del proceso.` };
      }
      return { endpoint, state: 'AGENT_NOT_FOUND', health: null, message: `AGENT_UNREACHABLE: ${endpoint} no respondió (${String(error?.message || error)}).` };
    } finally { clearTimeout(timer); }
  }

  private static connectionError(diagnostic: AgentConnectionDiagnostic): EvoAgentClientError {
    if (diagnostic.health && !diagnostic.health.isWindows) {
      return new EvoAgentClientError('PLATFORM_UNSUPPORTED', `PLATFORM_UNSUPPORTED: EVO Local Agent requiere Windows nativo; plataforma actual ${diagnostic.health.platform}.`, diagnostic.endpoint);
    }
    return new EvoAgentClientError(diagnostic.state, diagnostic.message, diagnostic.endpoint);
  }

  public static async ensureHandshake(timeoutMs: number = 2000): Promise<string> {
    if (this.cachedSessionToken) return this.cachedSessionToken;
    const diagnostic = await this.diagnoseConnection(timeoutMs);
    if (diagnostic.health && !diagnostic.health.isWindows) throw this.connectionError(diagnostic);
    if (diagnostic.state !== 'CONNECTED' && diagnostic.state !== 'PAIRING_REQUIRED') throw this.connectionError(diagnostic);
    if (diagnostic.health?.pairingRequired === undefined) {
      throw new EvoAgentClientError('INCOMPATIBLE_VERSION', 'INCOMPATIBLE_VERSION: health antiguo no permite emparejamiento seguro; actualizá el agente.', diagnostic.endpoint);
    }
    throw new EvoAgentClientError('PAIRING_REQUIRED', 'PAIRING_REQUIRED: ingresá el código de la consola del agente en ANALIZAR MI PC → Observabilidad.', diagnostic.endpoint);
  }

  public static async pair(code: string): Promise<void> {
    if (!/^\d{6}$/.test(code)) throw new EvoAgentClientError('PAIRING_REQUIRED', 'PAIRING_CODE_INVALID: el código debe tener exactamente 6 dígitos.');
    const diagnostic = await this.diagnoseConnection(2000);
    if (!diagnostic.health || ['AGENT_NOT_FOUND', 'AGENT_TIMEOUT', 'PORT_OCCUPIED', 'ORIGIN_BLOCKED', 'INCOMPATIBLE_VERSION', 'INVALID_CONFIGURATION'].includes(diagnostic.state)) {
      throw this.connectionError(diagnostic);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);
    try {
      const response = await fetch(`${this.activeBaseUrl}/v1/pair`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ code }), signal: controller.signal,
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) {
        const state: AgentConnectionState = response.status === 403 ? 'ORIGIN_BLOCKED' : 'PAIRING_REQUIRED';
        throw new EvoAgentClientError(state, String(body.error || `PAIRING_HTTP_${response.status}`), this.activeBaseUrl);
      }
      if (typeof body.sessionToken !== 'string' || !/^[a-f0-9]{64}$/.test(body.sessionToken)) {
        throw new EvoAgentClientError('CAPTURE_FAILED', 'PAIRING_INVALID_RESPONSE: el agente no entregó una credencial válida.', this.activeBaseUrl);
      }
      this.cachedSessionToken = body.sessionToken;
      const health = { ...diagnostic.health, pairingRequired: false, tokenStatus: 'VALID' as const };
      this.rememberDiagnostic(health.status === 'OK' ? 'CONNECTED' : diagnostic.state, health, 'CONNECTED: emparejamiento válido para este origen; credencial solo en memoria.', diagnostic.attemptedEndpoints, diagnostic.discovered);
    } catch (error) { throw this.normalizeTransportError(error, 'PAIRING_FAILED'); }
    finally { clearTimeout(timeout); }
  }

  public static async disconnect(): Promise<void> {
    const token = this.cachedSessionToken;
    const endpoint = this.activeBaseUrl;
    this.resetSessionToken();
    if (token) await fetch(`${endpoint}/v1/pair/revoke`, { method: 'POST', headers: { 'X-Evo-Agent-Token': token }, signal: AbortSignal.timeout(2000) }).catch(() => undefined);
    this.lastDiagnostic = null;
  }

  public static resetSessionToken(): void { this.cachedSessionToken = null; }

  private static markTokenInvalid(message = 'TOKEN_INVALID: sesión expirada, revocada o agente reiniciado; volvé a emparejar.'): void {
    const previous = this.lastDiagnostic;
    this.cachedSessionToken = null;
    this.rememberDiagnostic('TOKEN_INVALID', previous?.health || null, message, previous?.attemptedEndpoints || [this.activeBaseUrl], false);
  }

  private static normalizeTransportError(error: unknown, fallback: string): Error {
    if (error instanceof EvoAgentClientError) return error;
    const anyError = error as any;
    if (anyError?.name === 'AbortError' || anyError?.name === 'TimeoutError') {
      return new EvoAgentClientError('AGENT_TIMEOUT', `AGENT_TIMEOUT: ${fallback}; la operación puede ser incierta y debe reconciliarse por ID.`, this.activeBaseUrl);
    }
    if (anyError instanceof TypeError) {
      return new EvoAgentClientError('AGENT_NOT_FOUND', `AGENT_UNREACHABLE: ${fallback}; sin respuesta de ${this.activeBaseUrl} (${anyError.message}).`, this.activeBaseUrl);
    }
    return error instanceof Error ? error : new EvoAgentClientError('CAPTURE_FAILED', `${fallback}: ${String(error)}`, this.activeBaseUrl);
  }

  public static async importThisPc(timeoutMs: number = 6000): Promise<AgentMachineImportResult> {
    let token = '';
    let health: AgentHealth | null = null;
    try {
      const diagnostic = await this.diagnoseConnection(2000);
      health = diagnostic.health;
      if (!health || diagnostic.state === 'AGENT_NOT_FOUND' || diagnostic.state === 'AGENT_TIMEOUT' || diagnostic.state === 'PORT_OCCUPIED') {
        return { success: false, error: diagnostic.message, errorCode: 'AGENT_NOT_CONNECTED', stage: 'HEALTH_CHECK', health };
      }
      if (!health.isWindows) return { success: false, error: `PLATFORM_UNSUPPORTED: el inventario CIM/WMI requiere Windows nativo (${health.platform}).`, errorCode: 'PLATFORM_UNSUPPORTED', stage: 'HEALTH_CHECK', health };
      token = await this.ensureHandshake(2000);
    } catch (error) {
      const code = classifyEvoCaptureError(error, health);
      return { success: false, error: error instanceof Error ? error.message : 'AGENT_NOT_CONNECTED', errorCode: code === 'CAPTURE_FAILED' ? 'HANDSHAKE_FAILED' : code, stage: 'HEALTH_CHECK', health };
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    let rawPayload: any = null;
    try {
      const response = await fetch(`${this.activeBaseUrl}/v1/machine`, { method: 'GET', headers: { Accept: 'application/json', 'X-Evo-Agent-Token': token }, signal: controller.signal });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 401) this.markTokenInvalid();
        return { success: false, error: errorData.message || `ERROR EN /v1/machine: HTTP ${response.status} en ${this.activeBaseUrl}.`, errorCode: response.status === 401 ? 'PAIRING_REQUIRED' : 'INVENTORY_QUERY_FAILED', stage: 'MACHINE_QUERY', health };
      }
      rawPayload = await response.json();
    } catch (error) {
      const normalized = this.normalizeTransportError(error, 'consulta CIM/WMI de inventario');
      return { success: false, error: normalized.message, errorCode: 'INVENTORY_QUERY_FAILED', stage: 'MACHINE_QUERY', health };
    } finally { clearTimeout(timeout); }

    if (!rawPayload || typeof rawPayload !== 'object' || (!rawPayload.cpu && !rawPayload.CPU)) {
      return { success: false, error: 'INVALID_PAYLOAD: la respuesta no contiene datos válidos de procesador o memoria.', errorCode: 'INVALID_PAYLOAD', stage: 'VALIDATION', rawPayload, health };
    }
    let canonicalMachine: Machine;
    try { canonicalMachine = MachineAdapter.fromAgentPayload(rawPayload, { nowMs: Date.now() }); }
    catch (error: any) { return { success: false, error: `MACHINE_ADAPTER_FAILED: ${error?.message || 'Fallo en la construcción canónica.'}`, errorCode: 'INVALID_PAYLOAD', stage: 'ADAPTATION', rawPayload, health }; }
    try { MachineAdapter.saveActiveMachine(canonicalMachine); }
    catch (error) { console.warn('[EvoAgentClient] Active machine persistence failed:', error); }
    return { success: true, machine: canonicalMachine, rawPayload, health, stage: 'COMPLETED' };
  }

  public static async fetchMachineInventory(timeoutMs: number = 6000): Promise<{ machine: Machine; rawPayload: any }> {
    const result = await this.importThisPc(timeoutMs);
    if (!result.success || !result.machine) throw new Error(result.error || 'AUTODETECTION_FAILED');
    return { machine: result.machine, rawPayload: result.rawPayload };
  }

  public static async fetchMachineRaw(timeoutMs: number = 6000): Promise<any> {
    const token = await this.ensureHandshake(Math.min(timeoutMs, 2000));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${this.activeBaseUrl}/v1/machine`, { method: 'GET', headers: { Accept: 'application/json', 'X-Evo-Agent-Token': token }, signal: controller.signal });
      if (response.status === 401) { this.markTokenInvalid(); throw new EvoAgentClientError('TOKEN_INVALID', 'TOKEN_INVALID: sesión expirada o agente reiniciado.', this.activeBaseUrl); }
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new EvoAgentClientError(response.status === 403 ? 'ORIGIN_BLOCKED' : 'CAPTURE_FAILED', String(body?.message || body?.error || `MACHINE_HTTP_${response.status}`), this.activeBaseUrl);
      if (!body || typeof body !== 'object') throw new EvoAgentClientError('CAPTURE_FAILED', 'MACHINE_INVALID_PAYLOAD', this.activeBaseUrl);
      return body;
    } catch (error) { throw this.normalizeTransportError(error, 'consulta de inventario'); }
    finally { clearTimeout(timer); }
  }

  public static async fetchCapabilities(timeoutMs: number = 2000): Promise<any | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetch(`${this.activeBaseUrl}/v1/capabilities`, { method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal });
      if (!response.ok) return null;
      return await response.json();
    } catch { return null; }
    finally { clearTimeout(timer); }
  }

  public static async fetchTelemetryStrict(signal?: AbortSignal): Promise<AgentLiveTelemetry> {
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    const token = await this.ensureHandshake(1500);
    if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
    if (!this.telemetryRequest) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 6500);
      const promise = fetch(`${this.activeBaseUrl}/v1/telemetry`, { headers: { Accept: 'application/json', 'X-Evo-Agent-Token': token }, signal: controller.signal })
        .then(async response => {
          if (response.status === 401) { this.markTokenInvalid(); throw new EvoAgentClientError('TOKEN_INVALID', 'TOKEN_INVALID: sesión expirada o agente reiniciado.', this.activeBaseUrl); }
          if (!response.ok) throw new EvoAgentClientError('CAPTURE_FAILED', `TELEMETRY_HTTP_${response.status}`, this.activeBaseUrl);
          return await response.json() as AgentLiveTelemetry;
        })
        .catch(error => { throw this.normalizeTransportError(error, 'captura de telemetría'); })
        .finally(() => { clearTimeout(timer); if (this.telemetryRequest?.controller === controller) this.telemetryRequest = null; });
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

  public static async fetchLiveTelemetry(): Promise<AgentLiveTelemetry | null> { return this.fetchTelemetryStrict().catch(() => null); }

  public static async startTelemetrySampling(): Promise<boolean> {
    try {
      const token = await this.ensureHandshake(1500);
      const response = await fetch(`${this.activeBaseUrl}/v1/telemetry/start`, { method: 'POST', headers: { Accept: 'application/json', 'X-Evo-Agent-Token': token }, signal: AbortSignal.timeout(4000) });
      if (response.status === 401) this.markTokenInvalid();
      return response.ok;
    } catch { return false; }
  }

  public static async stopTelemetrySampling(): Promise<boolean> {
    try {
      const token = await this.ensureHandshake(1500);
      const response = await fetch(`${this.activeBaseUrl}/v1/telemetry/stop`, { method: 'POST', headers: { Accept: 'application/json', 'X-Evo-Agent-Token': token }, signal: AbortSignal.timeout(4000) });
      if (response.status === 401) this.markTokenInvalid();
      return response.ok;
    } catch { return false; }
  }

  /** Strict reader used by DataCore: errors retain their cause and endpoint. */
  public static async fetchWindowsServicesStrict(): Promise<AgentServicesResponse> {
    const token = await this.ensureHandshake(1800);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const response = await fetch(`${this.activeBaseUrl}/v1/services`, { method: 'GET', headers: { Accept: 'application/json', 'X-Evo-Agent-Token': token }, signal: controller.signal });
      const body = await response.json().catch(() => null);
      if (response.status === 401) { this.markTokenInvalid(); throw new EvoAgentClientError('TOKEN_INVALID', 'TOKEN_INVALID: sesión expirada o agente reiniciado.', this.activeBaseUrl); }
      if (!response.ok) throw new EvoAgentClientError(response.status === 403 ? 'ORIGIN_BLOCKED' : 'CAPTURE_FAILED', String(body?.message || body?.error || `SERVICES_HTTP_${response.status}`), this.activeBaseUrl);
      if (!body || !Array.isArray(body.services)) throw new EvoAgentClientError('CAPTURE_FAILED', 'SERVICES_INVALID_PAYLOAD: no se acepta una lista ausente como cero servicios.', this.activeBaseUrl);
      return body as AgentServicesResponse;
    } catch (error) { throw this.normalizeTransportError(error, 'consulta CIM de servicios'); }
    finally { clearTimeout(timer); }
  }

  /** Legacy nullable adapter; new acquisition paths should use fetchWindowsServicesStrict. */
  public static async fetchWindowsServices(): Promise<AgentServicesResponse | null> { return this.fetchWindowsServicesStrict().catch(() => null); }

  public static async applyServiceExperiment(
    serviceName: string,
    action: 'STOP' | 'START',
    options: AgentServiceExperimentOptions = {}
  ): Promise<AgentServiceExperimentResponse> {
    const token = await this.ensureHandshake(1800);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25_000);
    try {
      const response = await fetch(`${this.activeBaseUrl}/v1/services/experiment`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-Evo-Agent-Token': token },
        body: JSON.stringify({ serviceName, action, ...options }),
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => null);
      if (response.status === 401) this.markTokenInvalid();
      if (!response.ok || !payload?.success) {
        throw new EvoAgentClientError(response.status === 401 ? 'TOKEN_INVALID' : response.status === 403 ? 'ORIGIN_BLOCKED' : 'SERVICE_EXPERIMENT_FAILED', String(payload?.message || payload?.error || `SERVICE_EXPERIMENT_HTTP_${response.status}`), this.activeBaseUrl);
      }
      return payload as AgentServiceExperimentResponse;
    } catch (error) {
      if ((error as any)?.name === 'AbortError' || (error as any)?.name === 'TimeoutError' || controller.signal.aborted) {
        throw new EvoAgentClientError('AGENT_TIMEOUT', `AGENT_RESPONSE_UNCERTAIN: timeout; reconciliar clientTransactionId=${options.clientTransactionId || 'rollback:' + options.rollbackExperimentId} antes de cualquier reintento.`, this.activeBaseUrl);
      }
      throw this.normalizeTransportError(error, 'experimento reversible de servicio');
    } finally { clearTimeout(timeout); }
  }
}
