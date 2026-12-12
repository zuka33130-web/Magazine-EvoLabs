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

  // 3b. Windows service experiment endpoints are protected even though they are
  // intentionally not generic command endpoints. They accept only fixed, allowlisted actions.
  if (
    (method === 'GET' && cleanPath === '/v1/services') ||
    (method === 'POST' && cleanPath === '/v1/services/experiment')
  ) {
    if (!security.validateToken(req)) {
      res.writeHead(401, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          error: 'UNAUTHORIZED_TOKEN',
          message: 'Token de sesión local no válido o ausente.',
        })
      );
      return;
    }
  }

  // 4. Allowed Endpoints Router
  try {
    if ((method === 'GET' || method === 'POST') && (cleanPath === '/health' || cleanPath === '/health/handshake' || cleanPath === '/v1/handshake')) {
      const payload: AgentHealthResponse = {
        status: 'OK',
        agent: 'EVO_LOCAL_AGENT',
        version: EOE_AGENT_VERSION,
        protocol: 'EVO_LOCAL_AGENT_V1',
        platform: process.platform,
        isWindows: process.platform === 'win32',
        pid: process.pid,
        uptimeSeconds: Math.floor(process.uptime()),
        address: HOST,
        port: PORT,
        pairingRequired: !security.validateToken(req),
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
            provenance: 'SYSTEM_REPORTED',
            services,
            experimentAllowlist: WindowsServicesExperimentManager.getAllowedExperimentServices(),
            activeExperiment: windowsServicesManager.getActiveExperiment(),
            timestamp: new Date().toISOString(),
          },
          null,
          2
        )
      );
      return;
    }

    if (method === 'POST' && cleanPath === '/v1/services/experiment') {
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
          }
        );
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(
          JSON.stringify(
            {
              ...result,
              provenance: 'SYSTEM_REPORTED',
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
          : /EXPERIMENT_ALREADY_ACTIVE|SERVICE_ALREADY|SERVICE_TRANSITIONAL/.test(message) ? 409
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

// Graceful shutdown
const shutdown = () => {
  console.log('\n[EvoAgent] Deteniendo servidor local...');
  telemetryManager.stopSampling();
  server.close(() => {
    console.log('[EvoAgent] Servidor cerrado con éxito.');
    process.exit(0);
  });
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
