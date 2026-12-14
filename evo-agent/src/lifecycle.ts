import type http from 'http';
import type { WindowsServicesExperimentManager } from './windowsServices.js';

export interface AgentShutdownResult {
  ok: boolean;
  restored: boolean;
  serverClosed: boolean;
  error: string | null;
}

const wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
function cancellableDelay(ms: number, onTimeout?: () => void): { promise: Promise<void>; cancel: () => void } {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let settled = false;
  const promise = new Promise<void>(resolve => {
    timer = setTimeout(() => { settled = true; onTimeout?.(); resolve(); }, ms);
    // A losing race timer must never keep a cleanly closed agent alive.
    (timer as any).unref?.();
  });
  return {
    promise,
    cancel: () => { if (!settled && timer) clearTimeout(timer); settled = true; },
  };
}

/**
 * Stops accepting work and restores the lease concurrently with HTTP drain.
 * Waiting for keep-alive connections before restoration can exceed the lease.
 */
export async function shutdownAgentSafely(options: {
  server: http.Server;
  services: Pick<WindowsServicesExperimentManager, 'restoreActiveExperiment' | 'getActiveExperiment'>;
  stopTelemetry?: () => void;
  restoreTimeoutMs?: number;
  drainTimeoutMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}): Promise<AgentShutdownResult> {
  const now = options.now ?? Date.now;
  const sleep = options.sleep ?? wait;
  const restoreTimeoutMs = options.restoreTimeoutMs ?? 15_000;
  const drainTimeoutMs = options.drainTimeoutMs ?? 3_000;
  try { options.stopTelemetry?.(); } catch { /* service restoration remains the priority */ }

  let closed = false;
  const serverClosed = new Promise<void>(resolve => {
    if (!options.server.listening) { closed = true; resolve(); return; }
    options.server.close(() => { closed = true; resolve(); });
    options.server.closeIdleConnections?.();
  });
  const forceConnections = cancellableDelay(Math.min(1_500, drainTimeoutMs), () => {
    if (!closed) options.server.closeAllConnections?.();
  });

  const deadline = now() + restoreTimeoutMs;
  let restored = false;
  let lastError: string | null = null;
  // Invoke at least once: it also adopts a durable stranded lease if necessary.
  let attempted = false;
  while (!restored && (!attempted || now() < deadline)) {
    attempted = true;
    try {
      await options.services.restoreActiveExperiment('AGENT_SHUTDOWN');
      restored = options.services.getActiveExperiment() === null;
      if (restored) lastError = null;
    } catch (error) {
      lastError = String(error instanceof Error ? error.message : error);
    }
    if (!restored && now() < deadline) await sleep(250);
  }
  if (!restored && !lastError) lastError = 'AGENT_SHUTDOWN_RESTORE_TIMEOUT: lease activo sin verificación CIM.';

  const drainDeadline = cancellableDelay(drainTimeoutMs);
  await Promise.race([serverClosed, drainDeadline.promise]);
  drainDeadline.cancel();
  if (closed) forceConnections.cancel();
  else await forceConnections.promise;
  if (!closed) options.server.closeAllConnections?.();
  const finalClose = cancellableDelay(100);
  await Promise.race([serverClosed, finalClose.promise]);
  finalClose.cancel();
  return {
    ok: restored && closed,
    restored,
    serverClosed: closed,
    error: restored ? (closed ? null : 'AGENT_SHUTDOWN_HTTP_DRAIN_TIMEOUT') : lastError,
  };
}
