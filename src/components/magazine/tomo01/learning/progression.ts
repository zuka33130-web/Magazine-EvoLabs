import { TOMO01_COMPETENCIES, TOMO01_LEVEL_RULES } from './competencies';
import { TOMO01_EVALUATION_BY_ID } from './evaluations';
import { TOMO01_LAB_PEDAGOGY } from './labPedagogy';
import { TOMO01_UNITS, TOMO01_UNIT_BY_ID } from './units';
import { TOMO01_CURRICULUM } from '../curriculum';
import type {
  AssessmentAttempt, CompetencyLevel, CompetencyRecord, LearningProfileV2, LearningQuestion,
  LabPedagogy, LearningStatus, NumericQuestion, PracticeRecord, StageAssessmentDefinition, SupportLevel, UnitProgress,
} from './types';

export function stableHash(text: string): number {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return hash >>> 0;
}

export function selectNumericVariant(question: NumericQuestion, activityId: string, attemptNumber: number): number {
  return (stableHash(activityId) + Math.max(0, attemptNumber)) % question.variants.length;
}

export function parseLocalizedNumber(raw: string): number | null {
  const trimmed = raw.trim().replace(/\s/g, '');
  if (!trimmed) return null;
  let normalized = trimmed;
  if (trimmed.includes(',') && trimmed.includes('.')) normalized = trimmed.lastIndexOf(',') > trimmed.lastIndexOf('.') ? trimmed.replace(/\./g, '').replace(',', '.') : trimmed.replace(/,/g, '');
  else if (trimmed.includes(',')) normalized = trimmed.replace(',', '.');
  if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

export function gradeQuestion(question: LearningQuestion, response: string | string[] | undefined, variantIndex = 0): boolean {
  if (question.kind === 'choice') return typeof response === 'string' && response === question.answer;
  if (question.kind === 'multi') {
    if (!Array.isArray(response)) return false;
    const selected = [...new Set(response)].sort();
    const expected = [...question.answers].sort();
    return selected.length === expected.length && selected.every((value, index) => value === expected[index]);
  }
  const variant = question.variants[variantIndex] || question.variants[0];
  const value = parseLocalizedNumber(typeof response === 'string' ? response : '');
  return value !== null && Math.abs(value - variant.answer) <= (variant.tolerance ?? Math.max(1e-9, Math.abs(variant.answer) * 1e-6));
}

export function gradeQuestionSet(questions: LearningQuestion[], responses: Record<string, string | string[]>, variants: Record<string, number> = {}) {
  const feedback: Record<string, boolean> = {};
  questions.forEach((question) => { feedback[question.id] = gradeQuestion(question, responses[question.id], variants[question.id] || 0); });
  const correct = Object.values(feedback).filter(Boolean).length;
  return { feedback, correct, total: questions.length, score: questions.length ? correct / questions.length : 0 };
}

export function requiredPracticeErrors(assessment: StageAssessmentDefinition, responses: Record<string, string>, rubric: number[]): string[] {
  const errors: string[] = [];
  for (const field of assessment.practicalFields) {
    const value = (responses[field.id] || '').trim();
    if (field.required !== false && value.length < (field.minLength || 1)) errors.push(`${field.label}: completá al menos ${field.minLength || 1} caracteres.`);
  }
  if (rubric.length !== assessment.rubric.length || rubric.some((value) => !Number.isInteger(value) || value < 0 || value > assessment.rubricScale)) errors.push('Evaluá todos los criterios de la rúbrica con evidencia.');
  if (assessment.requiresReplica) {
    const calculation = (responses.calculation || '').toLowerCase();
    const hasS1 = /\bs1\b|sesi[óo]n\s*1\b/.test(calculation);
    const hasS2 = /\bs2\b|sesi[óo]n\s*2\b/.test(calculation);
    if (!hasS1 || !hasS2) errors.push('El capstone debe identificar por separado S1 y S2 (o sesión 1 y sesión 2), con concordancia o heterogeneidad encontrada.');
  }
  if (assessment.requiresCrossAudit) {
    const audit = (responses.audit || '').trim();
    if (audit.length < 100) errors.push('El capstone requiere auditoría cruzada con referencias archivo/línea.');
    const hasHash = /(?:sha-?256|hash)/i.test(audit);
    const hasFile = /[\w./-]+\.(?:csv|json|txt|log|xml|etl|ps1|py|js|ts)\b/i.test(audit);
    const hasLocator = /\b(?:l[ií]nea|fila|registro|offset)\s*[:#]?\s*(?:0x[0-9a-f]+|[a-z]{0,4}\d+(?::[a-z]{0,4}\d+)?)\b/i.test(audit);
    if (!hasHash || !hasFile || !hasLocator) errors.push('La auditoría cruzada debe citar hash/SHA-256, archivo o ruta con extensión y un localizador concreto (p. ej., fila B2, línea 14 u offset 0x20).');
  }
  return errors;
}

export function evaluateStage(assessment: StageAssessmentDefinition, automaticScore: number, responses: Record<string, string>, rubric: number[]) {
  const practicalErrors = requiredPracticeErrors(assessment, responses, rubric);
  const rubricScore = rubric.reduce((sum, value) => sum + value, 0);
  const criticalRubricPassed = assessment.kind === 'capstone' ? rubric.length === assessment.rubric.length && rubric.every((value) => value >= 2) : true;
  const passed = practicalErrors.length === 0 && automaticScore >= assessment.passRatio && rubricScore >= assessment.minimumScore && criticalRubricPassed;
  return { passed, practicalErrors, rubricScore, automaticScore, criticalRubricPassed };
}

export function deriveUnitStatus(progress: UnitProgress | undefined, now = new Date()): LearningStatus {
  if (!progress) return 'not-started';
  if (progress.reviewDueAt && new Date(progress.reviewDueAt).getTime() <= now.getTime() && (progress.reviewStage || 0) < 3) return 'needs-review';
  return progress.status;
}

export function nextReviewDate(isoDate: string, days: [number, number, number], stage: 0 | 1 | 2 | 3): string | undefined {
  if (stage === 3) return undefined;
  const date = new Date(isoDate);
  date.setUTCDate(date.getUTCDate() + days[stage]);
  return date.toISOString();
}

function passedEvaluation(profile: LearningProfileV2, id: string): AssessmentAttempt | undefined {
  return [...profile.attempts].reverse().find((attempt) => attempt.activityId === id && attempt.passed);
}

export function evaluateLabRubric(pedagogy: LabPedagogy, rubric: number[] | undefined) {
  const complete = Boolean(rubric && rubric.length === pedagogy.approvalCriteria.length && rubric.every((value) => Number.isInteger(value) && value >= 0 && value <= 2));
  const score = complete ? rubric!.reduce((sum, value) => sum + value, 0) : 0;
  const missingCritical = complete ? pedagogy.criticalCriteria.filter((index) => rubric![index] !== 2) : [...pedagogy.criticalCriteria];
  return { complete, score, maximum: pedagogy.approvalCriteria.length * 2, minimum: 8, missingCritical, passed: complete && score >= 8 && missingCritical.length === 0 };
}

const ABBA_RUNS = ['A1', 'B1', 'B2', 'A2', 'A3', 'B3'] as const;
const DOCUMENTARY_RUNS = ['R1', 'R2', 'R3'] as const;
const ABBA_CLASSES = new Set(['MEJORA_REAL', 'VARIACION', 'CASO_AISLADO', 'IRREPRODUCIBLE', 'REGRESION', 'INCONCLUSO', 'NO_APLICA']);
const DOCUMENTARY_CLASSES = new Set(['DOCUMENTAL_COMPLETO', 'INCONCLUSO', 'NO_APLICA']);
const metricValue = (raw: string | undefined) => {
  const normalized = (raw || '').trim().replace(',', '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
};

/** Contrato único para guardar un pliego y para aceptar una demostración importada. */
export function validateLabPractice(pedagogy: LabPedagogy, responses: Record<string, string>, rubric: number[] | undefined): string[] {
  const errors: string[] = [];
  const classification = responses.classification || '';
  if (pedagogy.runDesign === 'abba') {
    const invalid = ABBA_RUNS.filter((run) => metricValue(responses[`run.${run}`]) === null);
    if (invalid.length) errors.push(`Completá con números válidos: ${invalid.join(', ')}.`);
    if (!ABBA_CLASSES.has(classification)) errors.push('Elegí una clase de evidencia válida o INCONCLUSO.');
    const replica = (responses.replica || '').trim();
    if (classification === 'MEJORA_REAL' && (replica.length < 8 || /^(pendiente|no|n\/?a|—|-+)\.?$/i.test(replica))) errors.push('MEJORA REAL exige fecha + referencia de una segunda sesión efectivamente realizada; “pendiente” no vale como réplica.');
  } else {
    const missing = DOCUMENTARY_RUNS.filter((run) => !(responses[`capture.${run}`] || '').trim());
    if (missing.length) errors.push(`Registrá las tres capturas/referencias (${missing.join(', ')}); usá UNKNOWN si falta un dato.`);
    if (!DOCUMENTARY_CLASSES.has(classification)) errors.push('Declará si el registro documental está completo, inconcluso o no aplica.');
  }
  if (!(responses.threshold || '').trim()) errors.push(pedagogy.runDesign === 'abba' ? 'Definí el umbral práctico antes de interpretar las corridas.' : 'Definí el criterio previo de aceptación o UNKNOWN justificado.');
  if ((responses.artifacts || '').trim().length < 8) errors.push('Identificá archivo/caso original y su hash o referencia verificable.');
  if ((responses.anomalies || '').trim().length < 3) errors.push('Registrá anomalías/exclusiones o escribí “Sin anomalías”.');
  if ((responses.rationale || '').trim().length < 30) errors.push('Justificá alcance y límites con al menos 30 caracteres.');
  if (!['CUMPLIDOS', 'NO_APLICA'].includes(responses.guardrailState || '')) errors.push('Guardrails: marcá CUMPLIDOS o NO APLICA justificado; si están ROTOS, revertí antes de guardar como válido.');
  if (responses.guardrailState === 'NO_APLICA' && !(responses.rationale || '').toLowerCase().includes('no aplica')) errors.push('Explicá en la justificación por qué el guardrail NO APLICA.');
  if (!rubric || rubric.length !== pedagogy.approvalCriteria.length || rubric.some((value) => !Number.isInteger(value) || value < 0 || value > 2)) errors.push('Evaluá los cinco criterios con 0, 1 o 2.');
  if (pedagogy.sourceScope === 'provided-case-or-own-pc' && !['own-pc', 'provided-case', 'disposable-vm'].includes(responses.origin || '')) errors.push('Declará si la evidencia proviene del caso suministrado, tu PC o una VM descartable.');
  return errors;
}

export function labPracticeDemonstrated(pedagogy: LabPedagogy, practice: PracticeRecord, knownEvidence: ReadonlySet<string>): boolean {
  if (!practice.responses) return false;
  const originValid = pedagogy.sourceScope === 'own-pc' ? practice.origin === 'own-pc'
    : pedagogy.sourceScope === 'disposable-vm' ? practice.origin === 'disposable-vm'
      : ['own-pc', 'provided-case', 'disposable-vm'].includes(practice.origin);
  const replicaValid = practice.responses.classification !== 'MEJORA_REAL' || Boolean(
    practice.replica && practice.replica.reference === practice.responses.replica?.trim() && Number.isFinite(Date.parse(practice.replica.recordedAt)),
  );
  return Boolean(practice.guardrailsPassed && originValid && replicaValid
    && !['INCONCLUSO', 'NO_APLICA'].includes(practice.responses.classification)
    && validateLabPractice(pedagogy, practice.responses, practice.rubric).length === 0
    && practice.evidenceIds.some((evidenceId) => knownEvidence.has(evidenceId))
    && evaluateLabRubric(pedagogy, practice.rubric).passed);
}

export function labDemonstrated(profile: LearningProfileV2, id: string): boolean {
  const practice = profile.practices[id];
  const pedagogy = TOMO01_LAB_PEDAGOGY[id];
  if (!practice || !pedagogy) return false;
  return labPracticeDemonstrated(pedagogy, practice, new Set(profile.evidence.map((item) => item.id)));
}

function evaluateCompetencyCached(profile: LearningProfileV2, competencyId: string, now: Date, cache: Map<string, CompetencyRecord>): CompetencyRecord {
  const cached = cache.get(competencyId);
  if (cached) return cached;
  const definition = TOMO01_COMPETENCIES.find((item) => item.id === competencyId);
  if (!definition) return { status: 'not-started', evidenceIds: [], supportLevel: 'review' };
  const unitRecords = definition.requiredUnits.map((id) => profile.units[id]);
  const labRecords = definition.requiredLabs.map((id) => profile.practices[id]);
  const evaluationRecords = definition.requiredEvaluations.map((id) => passedEvaluation(profile, id));
  const prerequisitesPassed = definition.prerequisiteCompetencies.every((id) => {
    const status = evaluateCompetencyCached(profile, id, now, cache).status;
    return status !== 'not-started' && status !== 'in-progress';
  });
  const anyProgress = unitRecords.some(Boolean) || labRecords.some(Boolean) || evaluationRecords.some(Boolean);
  const complete = prerequisitesPassed
    && unitRecords.every((record) => record?.status === 'evaluated' || (record?.status === 'needs-review' && record.evaluatedAt))
    && definition.requiredLabs.every((id) => labDemonstrated(profile, id))
    && evaluationRecords.every(Boolean);
  const evidenceIds = [...new Set([
    ...labRecords.flatMap((record) => record?.evidenceIds || []),
    ...definition.requiredUnits.flatMap((id) => profile.practices[id]?.evidenceIds || []),
    ...evaluationRecords.flatMap((attempt) => attempt ? [`attempt:${attempt.id}`] : []),
  ])];
  const latestByActivity = new Map<string, AssessmentAttempt>();
  for (const attempt of profile.attempts) if (definition.requiredUnits.includes(attempt.activityId) || definition.requiredEvaluations.includes(attempt.activityId)) latestByActivity.set(attempt.activityId, attempt);
  const relevantAttempts = [...latestByActivity.values()];
  const supportLevel: SupportLevel = relevantAttempts.some((attempt) => attempt.supportLevel === 'review') || labRecords.some((record) => record?.supportLevel === 'review')
    ? 'review' : relevantAttempts.some((attempt) => attempt.supportLevel === 'with-hints') || labRecords.some((record) => record?.supportLevel === 'with-hints') ? 'with-hints' : 'independent';
  if (!complete) {
    const record: CompetencyRecord = { status: anyProgress ? 'in-progress' : 'not-started', evidenceIds, supportLevel };
    cache.set(competencyId, record);
    return record;
  }
  const needsReview = definition.requiredUnits.some((id) => deriveUnitStatus(profile.units[id], now) === 'needs-review');
  const dates = [
    ...unitRecords.map((record) => record?.evaluatedAt), ...labRecords.map((record) => record?.updatedAt), ...evaluationRecords.map((record) => record?.submittedAt),
  ].filter((value): value is string => Boolean(value)).sort();
  const previousRecord = profile.competencies[competencyId];
  const replicaDates = [
    ...definition.requiredLabs.map((id) => profile.practices[id]?.replica?.recordedAt),
    ...(definition.requiredUnits.includes('U72') ? [profile.practices.U72?.updatedAt] : []),
    previousRecord?.lastReplicaAt,
  ].filter((value): value is string => Boolean(value)).sort();
  const record: CompetencyRecord = {
    status: needsReview ? 'review-recommended' : 'demonstrated-local',
    demonstratedAt: previousRecord?.demonstratedAt || dates.at(-1), lastReplicaAt: replicaDates.at(-1),
    evidenceIds, supportLevel,
  };
  cache.set(competencyId, record);
  return record;
}

export function evaluateCompetency(profile: LearningProfileV2, competencyId: string, now = new Date()): CompetencyRecord {
  return evaluateCompetencyCached(profile, competencyId, now, new Map());
}

export function refreshCompetencies(profile: LearningProfileV2, now = new Date()): Record<string, CompetencyRecord> {
  const cache = new Map<string, CompetencyRecord>();
  return Object.fromEntries(TOMO01_COMPETENCIES.map((item) => [item.id, evaluateCompetencyCached(profile, item.id, now, cache)]));
}

export interface LevelProgress {
  level: CompetencyLevel | 'EN INICIO';
  nextLevel?: CompetencyLevel;
  demonstrated: number;
  total: number;
  evaluationsPassed: string[];
  missingForNext: string[];
}

export function getLevelProgress(profile: LearningProfileV2, now = new Date()): LevelProgress {
  const competencies = profile.competencies;
  const demonstrated = Object.values(competencies).filter((record) => record.status === 'demonstrated-local' || record.status === 'review-recommended').length;
  const evaluationsPassed = [...TOMO01_EVALUATION_BY_ID.keys()].filter((id) => passedEvaluation(profile, id));
  let achieved: LevelProgress['level'] = 'EN INICIO';
  let nextRule = TOMO01_LEVEL_RULES[0];
  for (const rule of TOMO01_LEVEL_RULES) {
    const complete = rule.evaluations.every((id) => evaluationsPassed.includes(id)) && rule.competencies.every((id) => ['demonstrated-local', 'review-recommended'].includes(competencies[id]?.status));
    if (complete) { achieved = rule.level; nextRule = TOMO01_LEVEL_RULES[TOMO01_LEVEL_RULES.indexOf(rule) + 1]; }
    else { nextRule = rule; break; }
  }
  const missingForNext = nextRule ? [
    ...nextRule.evaluations.filter((id) => !evaluationsPassed.includes(id)),
    ...nextRule.competencies.filter((id) => !['demonstrated-local', 'review-recommended'].includes(competencies[id]?.status)),
  ] : [];
  return { level: achieved, nextLevel: nextRule?.level === achieved ? undefined : nextRule?.level, demonstrated, total: 20, evaluationsPassed, missingForNext: [...new Set(missingForNext)] };
}

export type NextLearningAction =
  | { kind: 'review'; unitId: string; pageId: string; title: string; reason: string }
  | { kind: 'unit'; unitId: string; pageId: string; title: string; reason: string }
  | { kind: 'lab'; labId: string; pageId: string; title: string; reason: string }
  | { kind: 'evaluation'; evaluationId: string; pageId: string; title: string; reason: string }
  | { kind: 'complete'; title: string; reason: string };

export function getNextLearningAction(profile: LearningProfileV2, now = new Date()): NextLearningAction {
  const due = TOMO01_UNITS.find((item) => deriveUnitStatus(profile.units[item.id], now) === 'needs-review');
  if (due) return { kind: 'review', unitId: due.id, pageId: due.pageId, title: `Repasar ${due.id} · ${due.navTitle}`, reason: 'Repaso espaciado sugerido por tu bitácora; no es una penalización.' };
  // La recomendación respeta la secuencia editorial: unidades, pliegos y gates se intercalan.
  // Nunca bloquea el acceso libre, pero no declara completo un recorrido con prácticas pendientes.
  for (const entry of TOMO01_CURRICULUM) {
    if (entry.role === 'unit' && entry.unitId && entry.unitPage === 1) {
      const unit = TOMO01_UNIT_BY_ID.get(entry.unitId);
      if (!unit || profile.units[unit.id]?.evaluatedAt) continue;
      const missing = unit.prerequisites.filter((id) => !profile.units[id]?.evaluatedAt);
      return { kind: 'unit', unitId: unit.id, pageId: unit.pageId, title: `${unit.id} · ${unit.navTitle}`, reason: missing.length ? `Podés avanzar; preparación sugerida: ${missing.join(', ')}.` : 'Prerrequisitos de unidad registrados. Guardá la práctica y superá la comprobación.' };
    }
    if (entry.role === 'lab' && entry.labId && entry.labPart === 'A' && !labDemonstrated(profile, entry.labId)) {
      const pedagogy = TOMO01_LAB_PEDAGOGY[entry.labId];
      const started = Boolean(profile.practices[entry.labId]);
      const pageId = started ? `${entry.labId.toLowerCase()}-b` : entry.id;
      return { kind: 'lab', labId: entry.labId, pageId, title: `${entry.labId} · ${pedagogy.modality}`, reason: started ? 'La práctica está iniciada: completá evidencia, guardrails, réplica si aplica y rúbrica en la cara B.' : 'Diseñá la prueba en la cara A; después registrá evidencia y decisión en la cara B.' };
    }
    if (entry.role === 'checkpoint' && entry.checkpointId && entry.checkpointPart === 1 && !passedEvaluation(profile, entry.checkpointId)) {
      const assessment = TOMO01_EVALUATION_BY_ID.get(entry.checkpointId)!;
      return { kind: 'evaluation', evaluationId: assessment.id, pageId: assessment.pageId, title: assessment.title, reason: 'Unidades y pliegos previos registrados; demostrá integración con escenario, práctica y rúbrica.' };
    }
  }
  return { kind: 'complete', title: 'Recorrido completo · mantené viva la evidencia', reason: '73 unidades, 26 pliegos y 7 evaluaciones registrados. Revisá cambios de hardware, drivers, build o réplicas pendientes.' };
}

export function unitReadiness(profile: LearningProfileV2, unitId: string) {
  const item = TOMO01_UNIT_BY_ID.get(unitId);
  if (!item) return { missingUnits: [], missingPractices: [] };
  return {
    missingUnits: item.prerequisites.filter((id) => !profile.units[id]?.evaluatedAt),
    missingPractices: item.prerequisites.filter((id) => !profile.practices[id]),
  };
}
