import crypto from 'crypto';
import type { IncomingMessage, ServerResponse } from 'http';

export interface LiveScanCompatibilityResponse {
  error: 'SERVER_LIVE_SCAN_DISABLED';
  code: 'LOCAL_AGENT_REQUIRED';
  hardware: null;
  machine: null;
  source: 'EVO_LOCAL_AGENT_VIA_EVO_DATA_CORE';
  message: string;
  clientErrorCodes: ['AGENT_NOT_CONNECTED', 'PAIRING_REQUIRED', 'PLATFORM_UNSUPPORTED', 'CAPTURE_FAILED'];
  timestamp: string;
  requestId: string;
}

/**
 * Un servidor remoto no puede inspeccionar la PC del visitante: 127.0.0.1 en el
 * servidor es el propio servidor. Esta ruta queda sólo como contrato de
 * compatibilidad explícito. La captura real vive en el navegador:
 * EvoAgentClient (127.0.0.1:43921) → HardwareCollector → EvoDataCore.
 */
export function buildLiveScanCompatibilityResponse(
  now: Date = new Date(),
  requestId: string = crypto.randomUUID()
): LiveScanCompatibilityResponse {
  return {
    error: 'SERVER_LIVE_SCAN_DISABLED',
    code: 'LOCAL_AGENT_REQUIRED',
    hardware: null,
    machine: null,
    source: 'EVO_LOCAL_AGENT_VIA_EVO_DATA_CORE',
    message:
      'El escaneo PowerShell del servidor fue deshabilitado porque mediría el host, no tu PC. La captura se realiza desde esta página mediante EVO Local Agent y EvoDataCore. Iniciá/emparejá el agente en ANALIZAR MI PC.',
    clientErrorCodes: ['AGENT_NOT_CONNECTED', 'PAIRING_REQUIRED', 'PLATFORM_UNSUPPORTED', 'CAPTURE_FAILED'],
    timestamp: now.toISOString(),
    requestId,
  };
}

export async function handleLiveScanRequest(
  _req: IncomingMessage,
  res: ServerResponse
): Promise<void> {
  res.statusCode = 410;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Evo-Hardware-Source', 'EVO_LOCAL_AGENT_ONLY');
  res.end(JSON.stringify(buildLiveScanCompatibilityResponse()));
}
