// ============================================================================
// EVO DATA CORE V1 — PROVENANCE & UNIVERSAL DATA CONTRACT TYPES
// Principle: "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// ============================================================================

export type DataProvenance =
  | 'MEASURED'
  | 'SYSTEM_REPORTED'
  | 'BROWSER_REPORTED'
  | 'CALCULATED'
  | 'ESTIMATED'
  | 'SIMULATED'
  | 'UNKNOWN';

export type DataValidity =
  | 'VALID'
  | 'STALE'
  | 'UNAVAILABLE'
  | 'ERROR'
  | 'WARMUP'
  | 'UNKNOWN';

export type DataCategory =
  | 'hardware'
  | 'telemetry'
  | 'processes'
  | 'network'
  | 'services'
  | 'system';

export interface CounterEvidence {
  startTicks: string;
  endTicks: string;
  startBase: string;
  endBase: string;
  frequencyHz: string;
}

export interface UniversalDataField<T = unknown> {
  id: string;
  value: T | null;
  unit: string;
  source: string;
  provenance: DataProvenance;
  capturedAtUtc: string;
  validity: DataValidity;
  errorMessage: string | null;
  category?: DataCategory;
  sequence?: number;
  sessionId?: string;
  counterEvidence?: CounterEvidence;
}

export interface CreateDataFieldParams<T> {
  id: string;
  value: T | null;
  unit: string;
  source: string;
  provenance: DataProvenance;
  capturedAtUtc?: string;
  validity?: DataValidity;
  errorMessage?: string | null;
  category?: DataCategory;
  sequence?: number;
  sessionId?: string;
  counterEvidence?: CounterEvidence;
}

export function createDataField<T>(params: CreateDataFieldParams<T>): UniversalDataField<T> {
  const capturedAtUtc = params.capturedAtUtc || new Date().toISOString();
  const hasValue = params.value !== null && params.value !== undefined && !(typeof params.value === 'number' && !Number.isFinite(params.value));

  return {
    id: params.id,
    value: hasValue ? params.value : null,
    unit: params.unit,
    source: params.source || 'UNKNOWN',
    provenance: hasValue ? params.provenance : 'UNKNOWN',
    capturedAtUtc,
    validity: hasValue
      ? params.validity ?? 'VALID'
      : params.validity && params.validity !== 'VALID'
      ? params.validity
      : 'UNKNOWN',
    errorMessage: params.errorMessage ?? (hasValue ? null : 'DATA_UNAVAILABLE'),
    ...(params.category ? { category: params.category } : {}),
    ...(params.sequence !== undefined ? { sequence: params.sequence } : {}),
    ...(params.sessionId ? { sessionId: params.sessionId } : {}),
    ...(params.counterEvidence ? { counterEvidence: params.counterEvidence } : {}),
  };
}

export function createUnknownField<T = never>(
  id: string,
  unit: string,
  errorMessage: string,
  options?: {
    source?: string;
    capturedAtUtc?: string;
    validity?: DataValidity;
    category?: DataCategory;
    sequence?: number;
    sessionId?: string;
  }
): UniversalDataField<T> {
  return {
    id,
    value: null,
    unit,
    source: options?.source || 'UNKNOWN',
    provenance: 'UNKNOWN',
    capturedAtUtc: options?.capturedAtUtc || new Date().toISOString(),
    validity: options?.validity || 'UNKNOWN',
    errorMessage,
    ...(options?.category ? { category: options.category } : {}),
    ...(options?.sequence !== undefined ? { sequence: options.sequence } : {}),
    ...(options?.sessionId ? { sessionId: options.sessionId } : {}),
  };
}
