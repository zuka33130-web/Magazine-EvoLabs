// ============================================================================
// EVO LOCAL AGENT — WINDOWS NATIVE SERVICE
// Server: 127.0.0.1 : 43921 (STRICTLY LOCALHOST, NO 0.0.0.0)
// Endpoints:
//   - GET  /health
//   - GET  /v1/machine
//   - GET  /v1/capabilities
//   - GET  /v1/telemetry
//   - POST /v1/telemetry/start
//   - POST /v1/telemetry/stop
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// ============================================================================

import http from 'http';
import { EOE_AGENT_VERSION } from './observabilityProtocol.js';
import { AgentSecurityManager } from './security.js';
import { WindowsInventoryCollector } from './inventory.js';
import { AgentTelemetryManager } from './telemetry.js';
import { AgentCapabilitiesProvider } from './capabilities.js';
import { WindowsServicesExperimentManager } from './windowsServices.js';
import { AgentHealthResponse } from './types.js';
import { shutdownAgentSafely } from './lifecycle.js';

const HOST: string = '127.0.0.1';
const PORT = Number(process.env.EVO_AGENT_PORT ?? 43921);
if (!Number.isInteger(PORT) || PORT < 1024 || PORT > 65535) {
  console.error('[FATAL] EVO_AGENT_PORT debe ser un puerto TCP válido (1024–65535).');
  process.exit(1);
}

// Guard against misconfiguration: MUST NOT listen on 0.0.0.0
if (HOST.startsWith('0.0.0.0')) {
  console.error('[FATAL] EVO Local Agent is strictly forbidden from listening on 0.0.0.0');
  process.exit(1);
}

const security = new AgentSecurityManager(code => console.log(`[PAIRING] Código local (5 minutos, un uso): ${code}`));
const inventoryCollector = new WindowsInventoryCollector();
const telemetryManager = new AgentTelemetryManager();
const windowsServicesManager = new WindowsServicesExperimentManager();
let servicesRecoveryFinished = false;
let servicesRecoveryFailure: string | null = null;
let shuttingDown = false;
const servicesRecovery = windowsServicesManager.recoverFromJournal()
  .catch(error => {
    servicesRecoveryFailure = String(error instanceof Error ? error.message : error);
    console.error('[EvoAgent] Recuperación de servicios falló; mutaciones quedan bloqueadas:', error);
  })
  .finally(() => { servicesRecoveryFinished = true; });

function effectiveJournalStatus() {
  return servicesRecoveryFailure
    ? { protocol: 'UNVERIFIED' as const, error: servicesRecoveryFailure }
    : windowsServicesManager.getJournalStatus();
}

async function readJsonBody(req: http.IncomingMessage): Promise<any> {
  return await new Promise((resolve, reject) => {
    let body = '';
    let bytes = 0;
    const MAX_BODY = 64 * 1024;

    req.on('data', (chunk) => {
      bytes += Buffer.byteLength(chunk);
      if (bytes > MAX_BODY) {
        reject(new Error('REQUEST_TOO_LARGE'));
        req.destroy();
        return;
      }
      body += chunk.toString('utf8');
    });

    req.on('end', () => {
      if (!body.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('INVALID_JSON_BODY'));
      }
    });

    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const method = (req.method || 'GET').toUpperCase();
  const url = req.url || '/';

  // 1. CORS & Origin Validation
  const { isPreflight, isAllowed } = security.handleCorsAndSecurity(req, res);
  if (isPreflight) return;

  if (!isAllowed) {
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'FORBIDDEN_ORIGIN', message: 'Origen no autorizado.' }));
    return;
  }

  // 2. Path Sanitization & Route Matching
  let cleanPath: string;
  try { cleanPath = security.sanitizePath(url); }
  catch { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'INVALID_REQUEST_PATH' })); return; }

  // Prohibited commands / Arbitrary execution prevention
  if (
    cleanPath.includes('/exec') ||
    cleanPath.includes('/shell') ||
    cleanPath.includes('/cmd') ||
    cleanPath.includes('/run') ||
    cleanPath.includes('/eval')
  ) {
    console.warn(`[SECURITY ALERT] Blocked prohibited arbitrary execution attempt on ${cleanPath}`);
    res.writeHead(403, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error: 'ACTION_PROHIBITED',
        message:
          'La ejecución remota de comandos o shells está terminantemente prohibida en EVO Local Agent.',
        status: 403,
      })
    );
    return;
  }

  // 3. Security Token Check for Protected Endpoints:
  // GET /v1/machine, GET /v1/telemetry, POST /v1/telemetry/start, POST /v1/telemetry/stop
  // Require valid token. Without token -> 401.
  if (security.isProtectedEndpoint(method, cleanPath)) {
    if (!security.validateToken(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'UNAUTHORIZED_TOKEN',
          message: 'Emparejamiento requerido. Ingresá el código de la consola del agente en ANALIZAR MI PC → Observabilidad.',
        })
      );
      return;
    }
  }

  // 4. Allowed Endpoints Router
  try {
    if (cleanPath === '/v1/services' || cleanPath === '/v1/services/experiment') {
      await servicesRecovery;
    }
    if ((method === 'GET' || method === 'POST') && (cleanPath === '/health' || cleanPath === '/health/handshake' || cleanPath === '/v1/handshake')) {
      const journal = effectiveJournalStatus();
      const active = windowsServicesManager.getActiveExperiment();
      const hasCredential = Boolean(req.headers['x-evo-agent-token'] || req.headers.authorization);
      const validToken = security.validateToken(req);
      const recoveryState = shuttingDown ? 'SHUTTING_DOWN'
        : !servicesRecoveryFinished ? 'RECOVERING'
        : journal.protocol === 'UNVERIFIED' ? 'BLOCKED'
        : active?.journalPhase === 'UNVERIFIED' ? 'DEGRADED' : 'READY';
      const payload: AgentHealthResponse = {
        status: recoveryState === 'READY' ? 'OK' : 'DEGRADED',
        agent: 'EVO_LOCAL_AGENT',
        version: EOE_AGENT_VERSION,
        protocol: 'EVO_LOCAL_AGENT_V1',
        apiVersion: 1,
        platform: process.platform,
        isWindows: process.platform === 'win32',
        pid: process.pid,
        uptimeSeconds: Math.floor(process.uptime()),
        address: HOST,
        port: PORT,
        pairingRequired: !validToken,
        tokenStatus: validToken ? 'VALID' : hasCredential ? 'INVALID' : 'ABSENT',
        serviceJournal: journal.protocol,
        serviceJournalError: journal.error,
        recoveryState,
        timestamp: new Date().toISOString(),
      };

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload, null, 2));
      return;
    }

    if (method === 'POST' && cleanPath === '/v1/pair') {
      try {
        const body = await readJsonBody(req);
        const result = security.pair(body?.code, req.headers.origin);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (error: any) {
        const message = String(error?.message || 'PAIRING_FAILED');
        res.writeHead(message === 'PAIRING_RATE_LIMITED' ? 429 : 400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: message }));
      }
      return;
    }
    if (method === 'POST' && cleanPath === '/v1/pair/revoke') {
      security.revoke(req.headers.origin);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'REVOKED' }));
      return;
    }
    if (method === 'GET' && cleanPath === '/v1/capabilities') {
      const capabilities = AgentCapabilitiesProvider.getCapabilities();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(capabilities, null, 2));
      return;
    }

    if (method === 'GET' && cleanPath === '/v1/machine') {
      if (process.platform !== 'win32') {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify(
            {
              error: 'PLATFORM_UNSUPPORTED (PLATFORM_NOT_SUPPORTED)',
              code: 'PLATFORM_UNSUPPORTED',
              legacyCode: 'PLATFORM_NOT_SUPPORTED',
              message:
                'EVO Local Agent requiere Windows nativo para consultar proveedores CIM/WMI (Win32_*).',
              platform: process.platform,
              hardware: null,
            },
            null,
            2
          )
        );
        return;
      }

      try {
        const machineInventory = await inventoryCollector.collectInventory();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(machineInventory, null, 2));
      } catch (err: any) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify(
            {
              error: 'AUTODETECTION_FAILED',
              code: 'CAPTURE_FAILED',
              message: err?.message || 'Error al recolectar inventario.',
              hardware: null,
            },
            null,
            2
          )
        );
      }
      return;
    }

    if (method === 'GET' && cleanPath === '/v1/telemetry') {
      const telemetry = await telemetryManager.getLiveMetrics();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(telemetry, null, 2));
      return;
    }

    if (method === 'POST' && cleanPath === '/v1/telemetry/start') {
      const body = await readJsonBody(req);
      const result = telemetryManager.startSampling(Number(body?.intervalMs ?? 2000));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, ...result, timestamp: new Date().toISOString() }));
      return;
    }

    if (method === 'POST' && cleanPath === '/v1/telemetry/stop') {
      const result = telemetryManager.stopSampling();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, ...result, timestamp: new Date().toISOString() }));
      return;
    }

    if (method === 'GET' && cleanPath === '/v1/services') {
      if (process.platform !== 'win32') {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'PLATFORM_NOT_SUPPORTED',
            message: 'La auditoría de servicios EVO requiere Windows nativo.',
          })
        );
        return;
      }

      const services = await windowsServicesManager.listServices();
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify(
          {
            provenance: 'AGENT_REPORTED',
            legacyProvenance: 'SYSTEM_REPORTED',
            services,
            experimentAllowlist: WindowsServicesExperimentManager.getAllowedExperimentServices(),
            activeExperiment: windowsServicesManager.getActiveExperiment(),
            experimentJournal: windowsServicesManager.getExperimentJournal(),
            serviceJournal: effectiveJournalStatus().protocol,
            serviceJournalError: effectiveJournalStatus().error,
            timestamp: new Date().toISOString(),
          },
          null,
          2
        )
      );
      return;
    }

    if (method === 'POST' && cleanPath === '/v1/services/experiment') {
      if (shuttingDown) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'AGENT_SHUTTING_DOWN', message: 'El agente está restaurando leases antes de cerrar.' }));
        return;
      }
      const body = await readJsonBody(req);
      const serviceName = String(body?.serviceName || '');
      const action = String(body?.action || '').toUpperCase();

      if (action !== 'STOP' && action !== 'START') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'INVALID_ACTION',
            message: 'Acción inválida. Sólo se admite STOP o START.',
          })
        );
        return;
      }

      try {
        const result = await windowsServicesManager.applyExperiment(
          serviceName,
          action as 'STOP' | 'START',
          {
            autoRollbackMs: body?.autoRollbackMs === undefined ? undefined : Number(body.autoRollbackMs),
            rollbackExperimentId: typeof body?.rollbackExperimentId === 'string' ? body.rollbackExperimentId : undefined,
            clientTransactionId: typeof body?.clientTransactionId === 'string' ? body.clientTransactionId : undefined,
            expectedInitialState: typeof body?.expectedInitialState === 'string' ? body.expectedInitialState : undefined,
            expectedInitialStartMode: typeof body?.expectedInitialStartMode === 'string' ? body.expectedInitialStartMode : undefined,
            requestOrigin: req.headers.origin || 'LOCAL_CLI',
          }
        );
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify(
            {
              ...result,
              provenance: 'AGENT_REPORTED',
              legacyProvenance: 'SYSTEM_REPORTED',
              safety:
                'EXPERIMENTO REVERSIBLE: EVO sólo detiene/inicia servicios allowlisted. No modifica StartupType.',
            },
            null,
            2
          )
        );
      } catch (err: any) {
        const message = String(err?.message || 'SERVICE_EXPERIMENT_FAILED');
        const status = message.includes('SERVICE_NOT_ALLOWLISTED') ? 403
          : message.includes('PLATFORM_NOT_SUPPORTED') ? 503
          : /EXPERIMENT_ALREADY_ACTIVE|SERVICE_ALREADY|SERVICE_TRANSITIONAL|SERVICE_JOURNAL_RECOVERY_BLOCKED/.test(message) ? 409
          : /INVALID_|LEASE_|SERVICE_NOT_FOUND/.test(message) ? 400 : 500;
        res.writeHead(status, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify({
            error: 'SERVICE_EXPERIMENT_FAILED',
            message: err?.message || 'No se pudo ejecutar el experimento de servicio.',
          })
        );
      }
      return;
    }

    // Prohibited commands / Arbitrary execution prevention
    if (
      cleanPath.includes('/exec') ||
      cleanPath.includes('/shell') ||
      cleanPath.includes('/cmd') ||
      cleanPath.includes('/run') ||
      cleanPath.includes('/eval')
    ) {
      console.warn(`[SECURITY ALERT] Blocked prohibited arbitrary execution attempt on ${cleanPath}`);
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'ACTION_PROHIBITED',
          message:
            'La ejecución remota de comandos o shells está terminantemente prohibida en EVO Local Agent.',
          status: 403,
        })
      );
      return;
    }

    // Default: Not Found
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error: 'NOT_FOUND',
        message: `Endpoint '${cleanPath}' no existe en EVO Local Agent.`,
        allowedEndpoints: AgentCapabilitiesProvider.getCapabilities().allowedEndpoints,
      })
    );
  } catch (err: any) {
    console.error(`[EvoAgent] Error handling request ${method} ${cleanPath}:`, err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        error: 'INTERNAL_AGENT_ERROR',
        message: err?.message || 'Error interno del agente de telemetría local.',
      })
    );
  }
});

server.on('error', error => {
  console.error(`[FATAL] No se pudo abrir http://${HOST}:${PORT}: ${String(error)}`);
  process.exitCode = 1;
});
server.listen(PORT, HOST, () => {
  console.log('================================================================');
  console.log(' EVO LOCAL AGENT // SERVICIO DE TELEMETRÍA NATIVA DE WINDOWS    ');
  console.log('================================================================');
  console.log(` [OK] Servidor escuchando en: http://${HOST}:${PORT}`);
  console.log(` [OK] Plataforma detectada: ${process.platform} (${process.arch})`);
  console.log(' [OK] Emparejamiento por código local; /health no entrega credenciales.');
  console.log(' [OK] Endpoints activos:');
  console.log('      - GET  /health');
  console.log('      - GET  /v1/machine');
  console.log('      - GET  /v1/capabilities');
  console.log('      - GET  /v1/telemetry');
  console.log('      - POST /v1/telemetry/start');
  console.log('      - POST /v1/telemetry/stop');
  console.log('      - GET  /v1/services');
  console.log('      - POST /v1/services/experiment (allowlist reversible)');
  console.log(' [OK] Seguridad: Prohibido 0.0.0.0 | Prohibido Shell / Eval');
  console.log('================================================================');
});

// Restoration starts concurrently with HTTP drain; exit code never hides an
// unverified rollback. A bounded watchdog prevents a stuck child process from
// keeping the agent alive forever, while the durable lease recovers on restart.
let shutdownWatchdog: ReturnType<typeof setTimeout> | null = null;
const shutdown = (signal: string) => {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`\n[EvoAgent] Cierre ${signal}: bloqueando nuevas mutaciones y restaurando servicios...`);
  shutdownWatchdog = setTimeout(() => {
    console.error('[EvoAgent] AGENT_SHUTDOWN_WATCHDOG: cierre incompleto; journal durable disponible para recuperación.');
    process.exit(1);
  }, 25_000);
  void servicesRecovery.then(() => shutdownAgentSafely({
    server,
    services: windowsServicesManager,
    stopTelemetry: () => telemetryManager.stopSampling(),
  })).then(result => {
    if (shutdownWatchdog) clearTimeout(shutdownWatchdog);
    process.exitCode = result.ok ? 0 : 1;
    if (result.ok) console.log('[EvoAgent] Servidor cerrado; no quedan leases activos sin verificar.');
    else console.error(`[EvoAgent] Cierre NO limpio: ${result.error || 'UNKNOWN'}. El lease se recuperará al reiniciar.`);
  });
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
if (process.platform === 'win32') process.on('SIGBREAK', () => shutdown('SIGBREAK'));
