import type { ConfidenceLevel, DataOrigin, EvidenceAssessmentKind } from './types';

export type { EvidenceAssessmentKind } from './types';

export interface PhysicalEvidenceProvenance {
  machineId: string | null;
  captureSessionId: string | null;
  agentSessionId: string | null;
  sequenceContiguous: boolean;
  allSamplesValid: boolean;
  sameMachineAndEnvironment: boolean;
}

export interface EvidenceQualityInput {
  dataOrigin: DataOrigin;
  samples?: number[];
  experimentValue: number | string;
  /** Required for REAL; a framework surface must explicitly opt in and supply capture provenance. */
  physical?: PhysicalEvidenceProvenance;
  allowPhysicalEvidence?: boolean;
}

export interface EvidenceQualityResult {
  samples: number[];
  medianValue: number | null;
  varianceValue: number | null;
  coefficientOfVariationPct: number | null;
  confidence: ConfidenceLevel;
  assessmentKind: EvidenceAssessmentKind;
  confidenceRationale: string;
}

function finiteFallback(value: number | string): number[] {
  if (typeof value === 'string' && !value.trim()) return [];
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? [numeric] : [];
}

/** Pure descriptive statistics + epistemic gate. Never converts missing/invalid values to zero. */
export function evaluateLabEvidenceQuality(input: EvidenceQualityInput): EvidenceQualityResult {
  const samples = (input.samples ?? finiteFallback(input.experimentValue)).filter(Number.isFinite);
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  const medianValue = n === 0 ? null : n % 2 === 1 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
  const mean = n > 0 ? samples.reduce((sum, value) => sum + value, 0) / n : null;
  const varianceValue = n >= 2 && mean !== null
    ? samples.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1)
    : null;
  const coefficientOfVariationPct = varianceValue !== null && mean !== null
    ? mean === 0
      ? samples.every(value => value === 0) ? 0 : null
      : (Math.sqrt(varianceValue) / Math.abs(mean)) * 100
    : null;
  const cvText = coefficientOfVariationPct === null ? 'CV UNKNOWN' : `CV ${coefficientOfVariationPct.toFixed(2)}%`;

  if (input.dataOrigin === 'SIMULATED') {
    const deterministicRepeat = n >= 3 && varianceValue === 0;
    return {
      samples, medianValue, varianceValue, coefficientOfVariationPct,
      confidence: deterministicRepeat ? 'HIGH' : n >= 3 ? 'MEDIUM' : 'LOW',
      assessmentKind: 'MODEL_CONSISTENCY',
      confidenceRationale: n === 0
        ? 'Escenario SIMULATED sin muestras numéricas válidas; no hay consistencia computable.'
        : deterministicRepeat
          ? `${n} salidas idénticas del modelo (${cvText}): repetibilidad del escenario, NO confianza física ni evidencia del host.`
          : `${n} salidas SIMULATED (${cvText}). Se describe consistencia del escenario; no se equipara a telemetría repetida ni a confianza física.`,
    };
  }

  if (input.dataOrigin === 'REAL') {
    const physical = input.physical;
    const provenanceComplete = input.allowPhysicalEvidence === true && Boolean(
      physical?.machineId?.trim() && physical.captureSessionId?.trim() && physical.agentSessionId?.trim()
      && physical.sequenceContiguous && physical.allSamplesValid && physical.sameMachineAndEnvironment
    );
    if (!provenanceComplete) {
      return {
        samples, medianValue, varianceValue, coefficientOfVariationPct,
        confidence: 'LOW', assessmentKind: 'UNVERIFIED_ORIGIN',
        confidenceRationale: 'Origen REAL NO ACREDITADO en esta superficie: faltan capacidad física, identidad de máquina/sesión/agente, continuidad o validez. No se promueve a evidencia física.',
      };
    }
    const stableHigh = n >= 5 && coefficientOfVariationPct !== null && coefficientOfVariationPct <= 5;
    const stableMedium = n >= 3 && coefficientOfVariationPct !== null && coefficientOfVariationPct <= 10;
    return {
      samples, medianValue, varianceValue, coefficientOfVariationPct,
      confidence: stableHigh ? 'HIGH' : stableMedium ? 'MEDIUM' : 'LOW',
      assessmentKind: 'PHYSICAL_CONFIDENCE',
      confidenceRationale: stableHigh
        ? `${n} muestras físicas válidas, misma máquina/sesión/agente y secuencia continua (${cvText} ≤ 5%). Describe estabilidad de esta ventana, no causalidad universal.`
        : `${n} muestras físicas con procedencia completa (${cvText}). HIGH exige ≥5 muestras y CV ≤5%; MEDIUM exige ≥3 y CV ≤10%.`,
    };
  }

  if (input.dataOrigin === 'NOT_AVAILABLE') {
    return {
      samples, medianValue, varianceValue, coefficientOfVariationPct,
      confidence: 'LOW', assessmentKind: 'INPUT_QUALITY',
      confidenceRationale: 'Dato NOT_AVAILABLE: no se calcula confianza ni se sustituye por cero.',
    };
  }

  return {
    samples, medianValue, varianceValue, coefficientOfVariationPct,
    confidence: n >= 3 ? 'MEDIUM' : 'LOW',
    assessmentKind: 'INPUT_QUALITY',
    confidenceRationale: n === 0
      ? 'Entrada sin muestras numéricas finitas; calidad UNKNOWN/LOW.'
      : input.dataOrigin === 'USER_INPUT'
        ? `${n} valor(es) USER_INPUT finitos; su exactitud física no queda verificada por la sintaxis.`
        : `${n} valor(es) DERIVED; la calidad depende de las fuentes y supuestos de origen.`,
  };
}

export interface EvidenceRecordQualityInput extends Omit<EvidenceQualityInput, 'samples'> {
  samples?: number[] | Array<{ value?: unknown }>;
  assessmentKind?: EvidenceAssessmentKind;
  confidence?: ConfidenceLevel;
  confidenceRationale?: string;
}

export interface NormalizedEvidenceQuality extends EvidenceQualityResult {
  wasNormalized: boolean;
  normalizationNotice: string | null;
}

/**
 * Re-evaluates persisted/imported evidence instead of trusting legacy confidence badges.
 * Physical confidence is opt-in and requires capture provenance; legacy REAL defaults to
 * UNVERIFIED_ORIGIN/LOW even when its old payload claimed HIGH.
 */
export function normalizeEvidenceRecordQuality(input: EvidenceRecordQualityInput): NormalizedEvidenceQuality {
  const samples = Array.isArray(input.samples)
    ? input.samples.map(sample => typeof sample === 'object' && sample !== null ? Number(sample.value) : sample)
    : undefined;
  const quality = evaluateLabEvidenceQuality({
    dataOrigin: input.dataOrigin,
    samples,
    experimentValue: input.experimentValue,
    physical: input.physical,
    allowPhysicalEvidence: input.allowPhysicalEvidence === true,
  });
  const legacy = input.assessmentKind === undefined;
  const changed = legacy || input.assessmentKind !== quality.assessmentKind || input.confidence !== quality.confidence;
  const demoted = input.confidence !== undefined && input.confidence !== quality.confidence;
  const normalizationNotice = changed
    ? legacy
      ? `Registro legacy sin assessmentKind: reclasificado como ${quality.assessmentKind}/${quality.confidence}; no se heredan insignias de versiones anteriores.`
      : `Clasificación almacenada inconsistente: recalculada como ${quality.assessmentKind}/${quality.confidence}.`
    : null;
  return {
    ...quality,
    wasNormalized: changed,
    normalizationNotice,
    confidenceRationale: normalizationNotice
      ? `${normalizationNotice}${demoted ? ' Se descartó el nivel de confianza previo.' : ''} ${quality.confidenceRationale}`
      : quality.confidenceRationale,
  };
}
