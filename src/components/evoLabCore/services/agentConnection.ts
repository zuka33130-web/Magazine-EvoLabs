/** Loopback-only endpoint configuration and compatibility rules for EVO Local Agent. */
export const DEFAULT_EVO_AGENT_PORT = 43921;
export const DEFAULT_EVO_AGENT_DISCOVERY_PORTS = [43921, 43922, 43923, 43924, 43925] as const;
export const MIN_COMPATIBLE_AGENT_VERSION = '1.2.0';
export const SUPPORTED_AGENT_PROTOCOL = 'EVO_LOCAL_AGENT_V1';
export const AGENT_PRODUCT_ID = 'EVO_LOCAL_AGENT';

export type AgentConnectionState =
  | 'CONNECTED'
  | 'PAIRING_REQUIRED'
  | 'TOKEN_INVALID'
  | 'AGENT_NOT_FOUND'
  | 'AGENT_TIMEOUT'
  | 'PORT_OCCUPIED'
  | 'ORIGIN_BLOCKED'
  | 'INCOMPATIBLE_VERSION'
  | 'AGENT_RECOVERING'
  | 'SERVICE_JOURNAL_UNVERIFIED'
  | 'AGENT_DEGRADED'
  | 'PLATFORM_UNSUPPORTED'
  | 'CAPTURE_FAILED'
  | 'INVALID_CONFIGURATION';

export interface AgentEnvironment {
  VITE_EVO_AGENT_URL?: string;
  VITE_EVO_AGENT_PORT?: string;
  VITE_EVO_AGENT_PORTS?: string;
}

export interface ResolvedAgentConfiguration {
  candidates: string[];
  error: string | null;
}

export function normalizeAgentPort(value: unknown): number | null {
  const text = String(value ?? '').trim();
  if (!/^\d{1,5}$/.test(text)) return null;
  const port = Number(text);
  return Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : null;
}

export function endpointForPort(port: number): string {
  return `http://127.0.0.1:${port}`;
}

export function parseLoopbackEndpoint(value: string): { endpoint: string; port: number } | null {
  try {
    const url = new URL(value);
    const hostname = url.hostname.toLowerCase();
    if (url.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(hostname)
      || url.username || url.password || (url.pathname && url.pathname !== '/') || url.search || url.hash) return null;
    const port = normalizeAgentPort(url.port || (url.protocol === 'http:' ? '80' : ''));
    // The agent refuses privileged ports; do not silently permit implicit :80.
    if (port === null || !url.port) return null;
    return { endpoint: endpointForPort(port), port };
  } catch { return null; }
}

export function resolveAgentConfiguration(
  env: AgentEnvironment = {},
  persistedPort?: number | null,
  sessionPort?: number | null
): ResolvedAgentConfiguration {
  const ports: number[] = [];
  let error: string | null = null;
  const add = (port: number | null) => { if (port !== null && !ports.includes(port)) ports.push(port); };
  add(sessionPort ?? null);
  add(persistedPort ?? null);
  if (env.VITE_EVO_AGENT_URL?.trim()) {
    const parsed = parseLoopbackEndpoint(env.VITE_EVO_AGENT_URL.trim());
    if (!parsed) error = 'INVALID_CONFIGURATION: VITE_EVO_AGENT_URL admite solo http://127.0.0.1:<puerto> o http://localhost:<puerto> (1024–65535).';
    else add(parsed.port);
  }
  if (env.VITE_EVO_AGENT_PORT?.trim()) {
    const port = normalizeAgentPort(env.VITE_EVO_AGENT_PORT);
    if (port === null) error = 'INVALID_CONFIGURATION: VITE_EVO_AGENT_PORT debe ser un entero entre 1024 y 65535.';
    else add(port);
  }
  if (env.VITE_EVO_AGENT_PORTS?.trim()) {
    const entries = env.VITE_EVO_AGENT_PORTS.split(',').map(item => item.trim()).filter(Boolean);
    if (entries.length > 8 || entries.some(item => normalizeAgentPort(item) === null)) {
      error = 'INVALID_CONFIGURATION: VITE_EVO_AGENT_PORTS admite hasta 8 puertos válidos separados por coma.';
    } else entries.forEach(item => add(normalizeAgentPort(item)));
  }
  DEFAULT_EVO_AGENT_DISCOVERY_PORTS.forEach(add);
  return { candidates: ports.slice(0, 8).map(endpointForPort), error };
}

export function parseAgentVersion(version: unknown): [number, number, number] | null {
  if (typeof version !== 'string') return null;
  const match = version.trim().match(/^(\d+)\.(\d+)\.(\d+)(?:[-+][0-9A-Za-z.-]+)?$/);
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function isCompatibleAgentVersion(version: unknown): boolean {
  const parsed = parseAgentVersion(version);
  const minimum = parseAgentVersion(MIN_COMPATIBLE_AGENT_VERSION)!;
  if (!parsed || parsed[0] !== minimum[0]) return false;
  if (parsed[1] !== minimum[1]) return parsed[1] > minimum[1];
  return parsed[2] >= minimum[2];
}
