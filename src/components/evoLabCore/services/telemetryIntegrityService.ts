// ============================================================================
// EVO LABS — TELEMETRY INTEGRITY FACADE OVER EVO DATA CORE
// Single capture path: EVO Local Agent → HardwareCollector → HardwareNormalizer
// → EvoDataCore → EngineBridge. No server-host scan, no catalog-based erasure.
// ============================================================================

import type { Machine } from '../types';
import type { EvoCaptureErrorCode } from './evoAgentClient';
import {
  EvoDataCore,
  evaluateIntegrityFromDataCore,
  normalizeHardwarePayload,
  type EvoDataCoreService,
  type HardwareCategorySnapshot,
} from '../../../evoDataCore';

export interface DiscrepancyItem {
  subsystem:
    | 'CPU' | 'GPU' | 'RAM' | 'MOTHERBOARD' | 'STORAGE' | 'PSU'
    | 'COOLING' | 'CHASSIS' | 'FANS' | 'BIOS' | 'OS' | 'DISPLAY' | 'NETWORK';
  field: string;
  detectedValue: any;
  allowedMatch?: string;
  status: 'VERIFIED' | 'DISCREPANCY_MARKED_UNKNOWN' | 'ABSENT_MARKED_UNKNOWN';
  reason: string;
}

export interface LiveScanIntegrityResult {
  machine: Machine | null;
  status: 'SUCCESS' | 'UNAVAILABLE' | 'AUTODETECTION_FAILED';
  discrepancies: DiscrepancyItem[];
  integrityScore: number; // Cobertura de campos comprobados 0–100, no salud del PC.
  timestamp: string;
  sourceEndpoint: string;
  rawPayload: any;
  code?: EvoCaptureErrorCode | null;
  error?: string;
  message?: string;
}

export class TelemetryIntegrityService {
  /**
   * Nombre histórico conservado por compatibilidad. Ya NO consulta
   * /api/telemetry/live-scan: el hardware del servidor nunca representa al visitante.
   */
  static async scanAndValidateLiveEndpoint(
    core: Pick<EvoDataCoreService, 'getHardware'> = EvoDataCore
  ): Promise<LiveScanIntegrityResult> {
    try {
      const hardware = await core.getHardware({ forceRefresh: true });
      return {
        ...evaluateIntegrityFromDataCore(hardware),
        sourceEndpoint: 'evo-data-core://hardware (EVO Local Agent /v1/machine)',
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : 'CAPTURE_FAILED';
      const unavailable = normalizeHardwarePayload(
        { error: message, hardware: null },
        { sessionId: 'INTEGRITY-FACADE', sequence: 0 }
      );
      return {
        ...evaluateIntegrityFromDataCore(unavailable),
        status: 'AUTODETECTION_FAILED',
        sourceEndpoint: 'evo-data-core://hardware',
      };
    }
  }

  /**
   * Evalúa payloads ya recibidos sin volver a capturar. Los modelos reportados se
   * conservan verbatim aunque no estén en el catálogo comercial; las especificaciones
   * ausentes quedan null + UNKNOWN y nunca se rellenan con valores de catálogo.
   */
  static evaluateTelemetryIntegrity(
    rawPayload: any,
    endpoint = 'evo-data-core://hardware'
  ): LiveScanIntegrityResult {
    const isNormalized =
      rawPayload?.category === 'hardware' &&
      rawPayload?.fields &&
      typeof rawPayload.fields === 'object';
    const hardware: HardwareCategorySnapshot = isNormalized
      ? (rawPayload as HardwareCategorySnapshot)
      : normalizeHardwarePayload(rawPayload, {
          sessionId: 'INTEGRITY-EVALUATION',
          sequence: 0,
        });
    const result = evaluateIntegrityFromDataCore(hardware);
    if (rawPayload?.error === 'AUTODETECTION_FAILED') {
      result.status = 'AUTODETECTION_FAILED';
    }
    return { ...result, sourceEndpoint: endpoint };
  }
}
