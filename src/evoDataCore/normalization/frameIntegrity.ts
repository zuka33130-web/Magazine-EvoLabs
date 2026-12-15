import { EOE_LIMITS, EOE_SCHEMA_VERSION } from '../../../evo-agent/src/observabilityProtocol';

const validUtc = (value: unknown): value is string => typeof value === 'string' && /Z$/.test(value) && Number.isFinite(Date.parse(value));

export function validateFrameEnvelope(frame: any, nowMs: number): string | null {
  if (!frame || typeof frame !== 'object' || frame.schemaVersion !== EOE_SCHEMA_VERSION) {
    return 'AGENT_UPDATE_REQUIRED: esquema EOE 1.0 ausente o incompatible.';
  }
  if (frame.platform !== 'win32') return 'PLATFORM_UNSUPPORTED (PLATFORM_NOT_SUPPORTED): la captura del PC requiere Windows nativo.';
  if (!validUtc(frame.timestampUtc)) return 'INVALID_FRAME_TIMESTAMP';
  const stampMs = Date.parse(frame.timestampUtc);
  if (stampMs - nowMs > 120_000) return 'INVALID_FRAME_TIMESTAMP_CLOCK_SKEW';
  if (typeof frame.sessionId !== 'string' || !/^[A-Za-z0-9_.:-]{1,128}$/.test(frame.sessionId)) return 'INVALID_AGENT_SESSION_ID';
  if (!Number.isSafeInteger(frame.sequence) || frame.sequence < 1) return 'INVALID_AGENT_FRAME_SEQUENCE';
  if (typeof frame.agentVersion !== 'string' || !/^\d+\.\d+\.\d+(?:[-+][\w.-]+)?$/.test(frame.agentVersion)) return 'INVALID_AGENT_VERSION';
  if (!Array.isArray(frame.samples) || frame.samples.length > EOE_LIMITS.maxReadings) return 'INVALID_FRAME_SAMPLES';
  if (!Array.isArray(frame.processes) && !frame.processError) return 'INVALID_FRAME_PROCESSES';
  return null;
}

export interface FrameOrderObservation {
  error: string | null;
  warnings: string[];
  agentSequence: number | null;
  sequenceGap: number | null;
  sessionChanged: boolean;
}

interface SessionWatermark { sequence: number; timestampMs: number }

/** Stateful per-collector ordering guard. Sequence numbers from different sessions are never compared. */
export class AgentFrameOrderGuard {
  private readonly sessions = new Map<string, SessionWatermark>();
  private lastSessionId: string | null = null;

  public inspect(frame: any, nowMs: number, expectedIntervalMs = 2000): FrameOrderObservation {
    const envelopeError = validateFrameEnvelope(frame, nowMs);
    if (envelopeError) return { error: envelopeError, warnings: [], agentSequence: null, sequenceGap: null, sessionChanged: false };
    const sessionId = frame.sessionId as string;
    const sequence = frame.sequence as number;
    const timestampMs = Date.parse(frame.timestampUtc);
    const previous = this.sessions.get(sessionId) ?? null;
    if (previous) {
      if (sequence === previous.sequence) {
        return { error: `DUPLICATE_AGENT_FRAME: sesión ${sessionId}, secuencia ${sequence}.`, warnings: [], agentSequence: sequence, sequenceGap: null, sessionChanged: false };
      }
      if (sequence < previous.sequence) {
        return { error: `OUT_OF_ORDER_AGENT_FRAME: previo ${previous.sequence}/${new Date(previous.timestampMs).toISOString()}, recibido ${sequence}/${frame.timestampUtc}.`, warnings: [], agentSequence: sequence, sequenceGap: null, sessionChanged: false };
      }
      const stale = nowMs - timestampMs > Math.max(10_000, expectedIntervalMs * 3);
      if (!stale && timestampMs < previous.timestampMs) {
        return { error: `OUT_OF_ORDER_FRAME_TIMESTAMP: previo ${new Date(previous.timestampMs).toISOString()}, recibido ${frame.timestampUtc}.`, warnings: [], agentSequence: sequence, sequenceGap: null, sessionChanged: false };
      }
    }
    const sessionChanged = this.lastSessionId !== null && this.lastSessionId !== sessionId;
    const sequenceGap = previous ? Math.max(0, sequence - previous.sequence - 1) : null;
    const warnings: string[] = [];
    if (sessionChanged) warnings.push(`AGENT_SESSION_CHANGED: ${this.lastSessionId} → ${sessionId}; no se comparan secuencias entre sesiones.`);
    if (sequenceGap) warnings.push(`AGENT_SEQUENCE_GAP: ${sequenceGap} frame(s) no entregados entre ${previous!.sequence} y ${sequence}; no se interpolan valores.`);
    if (previous && timestampMs < previous.timestampMs) warnings.push('STALE_FRAME_OLDER_THAN_SESSION_WATERMARK: se conserva el watermark temporal de la sesión.');
    // LRU touch and bounded memory; a stale frame never moves the time watermark backwards.
    this.sessions.delete(sessionId);
    this.sessions.set(sessionId, { sequence, timestampMs: Math.max(previous?.timestampMs ?? timestampMs, timestampMs) });
    while (this.sessions.size > 128) this.sessions.delete(this.sessions.keys().next().value!);
    this.lastSessionId = sessionId;
    return { error: null, warnings, agentSequence: sequence, sequenceGap, sessionChanged };
  }

  public reset(): void { this.sessions.clear(); this.lastSessionId = null; }
}
