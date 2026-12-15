import type { CompetencyStatus, EvoMethodStage, LearningEvidence } from '../../education/contracts';

export const METHOD_STAGE_ORDER: EvoMethodStage[] = ['COMPRENDER', 'EXPLORAR', 'APLICAR', 'EXPERIMENTAR', 'DIAGNOSTICAR', 'RESOLVER', 'DISEÑAR', 'DOMINAR'];

export const STATUS_LABELS: Record<CompetencyStatus, string> = {
  NOT_STARTED: 'SIN INICIAR',
  COMPREHENDING: 'ESTUDIANDO',
  COMPREHENSION_VERIFIED: 'COMPRENSIÓN VERIFICADA',
  PRACTICING: 'EN PRÁCTICA',
  REVIEW_REQUIRED: 'REVISIÓN REQUERIDA',
  DEMONSTRATED_SIMULATED: 'DEMOSTRADA · SIMULACIÓN',
  VALIDATED_REAL: 'VALIDADA · ENTORNO REAL',
  UNKNOWN: 'UNKNOWN',
};

export function statusTone(status: CompetencyStatus): string {
  if (status === 'VALIDATED_REAL') return 'border-emerald-400/40 bg-emerald-400/10 text-emerald-300';
  if (status === 'DEMONSTRATED_SIMULATED') return 'border-cyan-400/40 bg-cyan-400/10 text-cyan-300';
  if (status === 'COMPREHENSION_VERIFIED') return 'border-sky-400/30 bg-sky-400/10 text-sky-300';
  if (status === 'REVIEW_REQUIRED') return 'border-violet-400/40 bg-violet-400/10 text-violet-300';
  if (status === 'PRACTICING' || status === 'COMPREHENDING') return 'border-amber-400/30 bg-amber-400/10 text-amber-300';
  return 'border-zinc-700 bg-zinc-900 text-zinc-400';
}

export function evidenceStatusLabel(evidence?: LearningEvidence): string {
  if (!evidence) return 'PENDIENTE';
  return ({ COMPLETED: 'ESTUDIADA', PASSED: 'APROBADA', FAILED: 'A REPASAR', INCONCLUSIVE: 'INCONCLUSA', SUBMITTED: 'ENTREGADA', VERIFIED: 'VERIFICADA' } as const)[evidence.status];
}

export function bestEvidence(evidence: LearningEvidence[]): LearningEvidence | undefined {
  const rank = (item: LearningEvidence) => ({ VERIFIED: 6, PASSED: 5, COMPLETED: 4, SUBMITTED: 3, FAILED: 2, INCONCLUSIVE: 1 } as const)[item.status];
  return [...evidence].sort((a, b) => rank(b) - rank(a) || (b.scorePct ?? -1) - (a.scorePct ?? -1))[0];
}

export function formatMetric(value: number | null | undefined, unit = '', digits = 1): string {
  return value === null || value === undefined || !Number.isFinite(value) ? 'UNKNOWN' : `${value.toFixed(digits)}${unit}`;
}
