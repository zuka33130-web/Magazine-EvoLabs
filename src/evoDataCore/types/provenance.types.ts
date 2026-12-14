import type { DerivationEvidence } from '../../../evo-agent/src/observabilityProtocol';
// ============================================================================
// EVO DATA CORE — PROVENANCE & UNIVERSAL DATA CONTRACTS
// "NO SE ADIVINA. SE MIDE. SI NO PUEDE COMPROBARSE: UNKNOWN."
// Legacy wire labels remain readable; canonicalProvenance is never upgraded
// from UNKNOWN and derived fields retain the provenance of their inputs.
// ============================================================================

export type DataProvenance =
  | 'MEASURED'
  | 'AGENT_REPORTED'
  | 'SYSTEM_REPORTED' // compatibility alias for AGENT_REPORTED inventory
  | 'DETECTED'        // compatibility alias; origin is still checked by adapters
  | 'BROWSER_REPORTED'
  | 'USER_ENTERED'
  | 'DERIVED'
  | 'CALCULATED'      // compatibility alias for DERIVED
  | 'ESTIMATED'
  | 'SIMULATED'
  | 'UNKNOWN';

export type CanonicalDataProvenance =
  | 'SIMULATED'
  | 'AGENT_REPORTED'
  | 'MEASURED'
  | 'BROWSER_REPORTED'
  | 'USER_ENTERED'
  | 'DERIVED'
  | 'ESTIMATED'
  | 'UNKNOWN';

export type DataValidity = 'VALID' | 'STALE' | 'UNAVAILABLE' | 'ERROR' | 'WARMUP' | 'UNKNOWN';
export type DataCategory = 'hardware' | 'telemetry' | 'processes' | 'network' | 'services' | 'system';
export type DataTimestampKind = 'SOURCE_CAPTURE' | 'RECEIVED_AT' | 'IMPORTED_AT';

export interface CounterEvidence {
  startTicks: string;
  endTicks: string;
  startBase: string;
  endBase: string;
  frequencyHz: string;
}

export function canonicalizeDataProvenance(provenance: DataProvenance | unknown): CanonicalDataProvenance {
  switch (provenance) {
    case 'AGENT_REPORTED':
    case 'SYSTEM_REPORTED':
    case 'DETECTED': return 'AGENT_REPORTED';
    case 'DERIVED':
    case 'CALCULATED': return 'DERIVED';
    case 'MEASURED': return 'MEASURED';
    case 'BROWSER_REPORTED': return 'BROWSER_REPORTED';
    case 'USER_ENTERED': return 'USER_ENTERED';
    case 'ESTIMATED': return 'ESTIMATED';
    case 'SIMULATED': return 'SIMULATED';
    default: return 'UNKNOWN';
  }
}

export function legacyProvenanceAlias(provenance: DataProvenance): 'SYSTEM_REPORTED' | 'CALCULATED' | undefined {
  if (provenance === 'AGENT_REPORTED') return 'SYSTEM_REPORTED';
  if (provenance === 'DERIVED') return 'CALCULATED';
  return undefined;
}

export interface UniversalDataField<T = unknown> {
  id: string;
  value: T | null;
  unit: string;
  source: string;
  provenance: DataProvenance;
  /** Present on every field created by DataCore; optional only for V1 persisted records. */
  canonicalProvenance?: CanonicalDataProvenance;
  legacyProvenance?: 'SYSTEM_REPORTED' | 'CALCULATED';
  capturedAtUtc: string;
  timestampKind?: DataTimestampKind;
  expiresAtUtc?: string;
  validity: DataValidity;
  errorMessage: string | null;
  category?: DataCategory;
  sequence?: number;
  sessionId?: string;
  counterEvidence?: CounterEvidence;
  derivationEvidence?: DerivationEvidence;
  /** IDs/providers and formula for calculated values. */
  derivedFrom?: string[];
  derivationMethod?: string;
  /** A DERIVED value from USER/BROWSER/SIMULATED inputs keeps that limitation here. */
  lineageProvenances?: CanonicalDataProvenance[];
  physicallyEligible?: boolean;
  timingStatus?: 'ON_TIME' | 'LATE' | 'STALE';
  sampleIntervalMs?: number;
  sourceFieldId?: string;
}

export interface CreateDataFieldParams<T> {
  id: string;
  value: T | null;
  unit: string;
  source: string;
  provenance: DataProvenance;
  capturedAtUtc?: string;
  timestampKind?: DataTimestampKind;
  expiresAtUtc?: string;
  validity?: DataValidity;
  errorMessage?: string | null;
  category?: DataCategory;
  sequence?: number;
  sessionId?: string;
  counterEvidence?: CounterEvidence;
  derivationEvidence?: DerivationEvidence;
  derivedFrom?: string[];
  derivationMethod?: string;
  lineageProvenances?: CanonicalDataProvenance[];
  physicallyEligible?: boolean;
  timingStatus?: 'ON_TIME' | 'LATE' | 'STALE';
  sampleIntervalMs?: number;
  sourceFieldId?: string;
}

export function createDataField<T>(params: CreateDataFieldParams<T>): UniversalDataField<T> {
  const hasExplicitCapture = typeof params.capturedAtUtc === 'string' && Number.isFinite(Date.parse(params.capturedAtUtc));
  const capturedAtUtc = hasExplicitCapture ? new Date(params.capturedAtUtc!).toISOString() : new Date().toISOString();
  const timestampKind = params.timestampKind || (hasExplicitCapture ? 'SOURCE_CAPTURE' : 'RECEIVED_AT');
  const hasInputValue = params.value !== null && params.value !== undefined
    && !(typeof params.value === 'number' && !Number.isFinite(params.value));
  const requestedProvenance = hasInputValue ? params.provenance : 'UNKNOWN';
  const requestedCanonical = canonicalizeDataProvenance(requestedProvenance);
  const unknownProvenance = hasInputValue && requestedCanonical === 'UNKNOWN';
  const derivedFrom = [...new Set((params.derivedFrom || []).map(item => item.trim()).filter(Boolean))];
  const derivationMethod = params.derivationMethod?.trim() || '';
  const lineageProvenances = [...new Set(params.lineageProvenances || [])];
  const derivationError = hasInputValue && requestedCanonical === 'DERIVED'
    ? !derivedFrom.length ? 'DERIVATION_INPUTS_REQUIRED'
      : !derivationMethod ? 'DERIVATION_METHOD_REQUIRED'
      : !lineageProvenances.length ? 'DERIVATION_LINEAGE_REQUIRED'
      : lineageProvenances.includes('UNKNOWN') ? 'DERIVATION_LINEAGE_UNKNOWN'
      : null
    : null;
  const acceptedValue = hasInputValue && !unknownProvenance && !derivationError;
  const provenance: DataProvenance = acceptedValue ? params.provenance : 'UNKNOWN';
  const canonicalProvenance = canonicalizeDataProvenance(provenance);
  const validity: DataValidity = !hasInputValue
    ? params.validity && params.validity !== 'VALID' ? params.validity : 'UNKNOWN'
    : derivationError ? 'ERROR'
    : unknownProvenance ? 'UNKNOWN'
    : params.validity ?? 'VALID';
  const legacy = legacyProvenanceAlias(provenance);
  const source = params.source?.trim() || 'UNKNOWN';
  const physicalLineage = canonicalProvenance === 'AGENT_REPORTED' || canonicalProvenance === 'MEASURED'
    || (canonicalProvenance === 'DERIVED' && !derivationError
      && lineageProvenances.every(item => item === 'AGENT_REPORTED' || item === 'MEASURED' || item === 'DERIVED'));
  // An override may only reduce eligibility, never promote provenance, stale
  // validity, an UNKNOWN provider or a timestamp that is not source capture.
  const physicallyEligible = validity === 'VALID' && physicalLineage && source !== 'UNKNOWN'
    && timestampKind === 'SOURCE_CAPTURE' && params.physicallyEligible !== false;

  return {
    id: params.id,
    value: acceptedValue ? params.value : null,
    unit: params.unit,
    source,
    provenance,
    canonicalProvenance,
    ...(legacy ? { legacyProvenance: legacy } : {}),
    capturedAtUtc,
    timestampKind,
    ...(params.expiresAtUtc ? { expiresAtUtc: params.expiresAtUtc } : {}),
    validity,
    errorMessage: derivationError ?? params.errorMessage ?? (!hasInputValue ? 'DATA_UNAVAILABLE' : unknownProvenance ? 'PROVENANCE_UNKNOWN' : null),
    ...(params.category ? { category: params.category } : {}),
    ...(params.sequence !== undefined ? { sequence: params.sequence } : {}),
    ...(params.sessionId ? { sessionId: params.sessionId } : {}),
    ...(params.counterEvidence ? { counterEvidence: params.counterEvidence } : {}),
    ...(params.derivationEvidence ? { derivationEvidence: params.derivationEvidence } : {}),
    ...(derivedFrom.length ? { derivedFrom } : {}),
    ...(derivationMethod ? { derivationMethod } : {}),
    ...(lineageProvenances.length ? { lineageProvenances } : {}),
    physicallyEligible,
    ...(params.timingStatus ? { timingStatus: params.timingStatus } : {}),
    ...(params.sampleIntervalMs !== undefined ? { sampleIntervalMs: params.sampleIntervalMs } : {}),
    ...(params.sourceFieldId ? { sourceFieldId: params.sourceFieldId } : {}),
  };
}

export function createUnknownField<T = never>(
  id: string,
  unit: string,
  errorMessage: string,
  options?: {
    source?: string;
    capturedAtUtc?: string;
    timestampKind?: DataTimestampKind;
    expiresAtUtc?: string;
    validity?: DataValidity;
    category?: DataCategory;
    sequence?: number;
    sessionId?: string;
    derivedFrom?: string[];
    lineageProvenances?: CanonicalDataProvenance[];
  }
): UniversalDataField<T> {
  return {
    id,
    value: null,
    unit,
    source: options?.source || 'UNKNOWN',
    provenance: 'UNKNOWN',
    canonicalProvenance: 'UNKNOWN',
    capturedAtUtc: options?.capturedAtUtc || new Date().toISOString(),
    timestampKind: options?.timestampKind || (options?.capturedAtUtc ? 'SOURCE_CAPTURE' : 'RECEIVED_AT'),
    ...(options?.expiresAtUtc ? { expiresAtUtc: options.expiresAtUtc } : {}),
    validity: options?.validity || 'UNKNOWN',
    errorMessage,
    ...(options?.category ? { category: options.category } : {}),
    ...(options?.sequence !== undefined ? { sequence: options.sequence } : {}),
    ...(options?.sessionId ? { sessionId: options.sessionId } : {}),
    ...(options?.derivedFrom?.length ? { derivedFrom: [...options.derivedFrom] } : {}),
    ...(options?.lineageProvenances?.length ? { lineageProvenances: [...new Set(options.lineageProvenances)] } : {}),
    physicallyEligible: false,
  };
}

/** Reconciles derived metadata after a controlled provenance downgrade. */
export function downgradeFieldToUserEntered(field: UniversalDataField): void {
  const canonical = canonicalizeDataProvenance(field.provenance);
  if (canonical === 'DERIVED') {
    field.lineageProvenances = [...new Set([...(field.lineageProvenances || []), 'USER_ENTERED' as const])];
    field.physicallyEligible = false;
    return;
  }
  if (['AGENT_REPORTED', 'MEASURED', 'BROWSER_REPORTED'].includes(canonical)) {
    field.provenance = 'USER_ENTERED';
    field.canonicalProvenance = 'USER_ENTERED';
    field.legacyProvenance = undefined;
  }
  if (canonicalizeDataProvenance(field.provenance) === 'USER_ENTERED') {
    field.physicallyEligible = false;
    if (/^(cim:|node:|evo-agent:)/.test(field.source)) field.source = `user-record:${field.source}`;
  }
}

/**
 * Creates a formula result only when every input is VALID and fresh. The output
 * is DERIVED, but physical eligibility is inherited from the weakest input.
 */
export function createDerivedDataField<T>(params: Omit<CreateDataFieldParams<T>, 'provenance'> & {
  inputs: UniversalDataField[];
  formula: string;
}): UniversalDataField<T> {
  const badInput = params.inputs.find(input => input.value === null || input.validity !== 'VALID'
    || canonicalizeDataProvenance(input.provenance) === 'UNKNOWN');
  const inputIds = params.inputs.map(input => input.id);
  const lineage = [...new Set(params.inputs.flatMap(input => [
    canonicalizeDataProvenance(input.provenance), ...(input.lineageProvenances || []),
  ]))];
  if (!params.inputs.length || badInput || params.value === null || !Number.isFinite(params.value)) {
    return createUnknownField<T>(params.id, params.unit,
      !params.inputs.length ? 'DERIVATION_INPUTS_MISSING' : badInput ? `DERIVATION_INPUT_INVALID:${badInput.id}:${badInput.errorMessage || badInput.validity}` : 'DERIVATION_RESULT_INVALID',
      { ...params, derivedFrom: inputIds, lineageProvenances: lineage });
  }
  const physicallyEligible = params.inputs.every(input => input.physicallyEligible !== false)
    && lineage.every(item => item === 'AGENT_REPORTED' || item === 'MEASURED' || item === 'DERIVED');
  return createDataField({
    ...params,
    provenance: lineage.includes('SIMULATED') ? 'SIMULATED' : 'DERIVED',
    derivedFrom: inputIds,
    derivationMethod: params.formula,
    lineageProvenances: lineage,
    physicallyEligible,
  });
}
