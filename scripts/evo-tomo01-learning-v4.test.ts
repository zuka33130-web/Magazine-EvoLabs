import test from 'node:test';
import assert from 'node:assert/strict';
import { TOMO01_COMPETENCIES } from '../src/components/magazine/tomo01/learning/competencies.ts';
import { TOMO01_EVALUATIONS, TOMO01_EVALUATION_BY_ID } from '../src/components/magazine/tomo01/learning/evaluations.ts';
import { TOMO01_LAB_PEDAGOGY } from '../src/components/magazine/tomo01/learning/labPedagogy.ts';
import { TOMO01_UNITS } from '../src/components/magazine/tomo01/learning/units.ts';
import {
  createEmptyProfile, csvCellSafe, mergeLearningProfiles, profileToCsv, readProfileFile, Tomo01LearningRepository,
} from '../src/components/magazine/tomo01/learning/learningStore.ts';
import {
  deriveUnitStatus, evaluateCompetency, evaluateLabRubric, evaluateStage, gradeQuestion, gradeQuestionSet,
  labDemonstrated, nextReviewDate, parseLocalizedNumber, refreshCompetencies, requiredPracticeErrors,
  selectNumericVariant, validateLabPractice,
} from '../src/components/magazine/tomo01/learning/progression.ts';
import {
  announceLearningSessionReset, clearLearningDrafts, LEARNING_DRAFT_PREFIX, LEARNING_SESSION_RESET_EVENT,
  readSessionDraft, restoreLearningDrafts, snapshotLearningDrafts, writeSessionDraft,
} from '../src/components/magazine/tomo01/learning/draftSession.ts';
import type {
  AssessmentAttempt, EvidenceReference, LearningProfileV2, LearningQuestion, PracticeRecord,
  StageAssessmentDefinition,
} from '../src/components/magazine/tomo01/learning/types.ts';

const T0 = '2026-01-01T00:00:00.000Z';
const T_LAB = '2026-01-02T00:00:00.000Z';
const T_EVAL = '2026-01-03T00:00:00.000Z';
const clone = <T,>(value: T): T => structuredClone(value);
const allQuestions = [
  ...TOMO01_UNITS.flatMap((unit) => [unit.check.concept, unit.check.application, unit.check.transfer]),
  ...TOMO01_EVALUATIONS.flatMap((assessment) => assessment.questions),
];

function correctResponses(questions: LearningQuestion[], activityId: string, attempt = 0): Record<string, string | string[]> {
  return Object.fromEntries(questions.map((question) => {
    if (question.kind === 'choice') return [question.id, question.answer];
    if (question.kind === 'multi') return [question.id, [...question.answers].reverse()];
    const variant = selectNumericVariant(question, activityId, attempt);
    return [question.id, String(question.variants[variant].answer).replace('.', ',')];
  }));
}

function practiceFor(labId: string, updatedAt = T_LAB, patch: Partial<PracticeRecord> = {}): PracticeRecord {
  const pedagogy = TOMO01_LAB_PEDAGOGY[labId];
  assert.ok(pedagogy, labId);
  const origin: PracticeRecord['origin'] = pedagogy.sourceScope === 'disposable-vm' ? 'disposable-vm' : pedagogy.sourceScope === 'own-pc' ? 'own-pc' : 'provided-case';
  const classification = patch.responses?.classification || (pedagogy.runDesign === 'abba' ? 'CASO_AISLADO' : 'DOCUMENTAL_COMPLETO');
  const responses: Record<string, string> = {
    threshold: pedagogy.runDesign === 'abba' ? 'Δ ≥ 5 % con rangos disjuntos y guardrails estables' : 'Tres referencias independientes y criterio documental previo',
    artifacts: `${labId.toLowerCase()}-raw.csv · SHA-256:${'a'.repeat(64)}`,
    anomalies: 'Sin anomalías; ninguna corrida excluida.',
    rationale: 'Caso didáctico acotado a esta escena y configuración; no se transfiere sin una nueva prueba discriminante.',
    guardrailState: 'CUMPLIDOS', classification,
    ...(pedagogy.runDesign === 'abba'
      ? { 'run.A1': '10', 'run.B1': '8', 'run.B2': '8', 'run.A2': '10', 'run.A3': '10', 'run.B3': '8' }
      : { 'capture.R1': 'captura-R1.txt · fuente original', 'capture.R2': 'captura-R2.txt · contraste', 'capture.R3': 'captura-R3.txt · retorno' }),
    ...(classification === 'MEJORA_REAL' ? { replica: '2026-02-01 · sesión S2 · replica.csv' } : {}),
    ...(pedagogy.sourceScope === 'provided-case-or-own-pc' ? { origin } : {}),
    ...patch.responses,
  };
  const replicaReference = responses.replica?.trim();
  return {
    activityId: labId, updatedAt, summary: `Registro didáctico ${labId}; alcance y retorno verificados.`,
    rubric: [2, 2, 2, 2, 2], evidenceIds: [`practice:${labId}`], guardrailsPassed: true,
    supportLevel: 'independent', origin,
    replica: replicaReference ? { reference: replicaReference, recordedAt: T_LAB } : undefined,
    ...patch, responses,
  };
}

function evidenceFor(record: PracticeRecord): EvidenceReference {
  return {
    id: `practice:${record.activityId}`, ownerId: record.activityId, kind: 'observation',
    sourceScope: record.origin === 'provided-case' ? 'provided-case' : record.origin === 'disposable-vm' ? 'disposable-vm' : record.origin === 'calculation' ? 'derived' : 'own-pc',
    capturedAt: record.updatedAt, notes: record.summary, redactions: [], hasLocalBlob: false,
  };
}

function stageAttempt(id: string, submittedAt = T_EVAL, patch: Partial<AssessmentAttempt> = {}): AssessmentAttempt {
  return {
    id, activityId: id.startsWith('E') ? id : 'U02', form: id.startsWith('E') ? 'stage' : 'A',
    startedAt: T0, submittedAt, score: 1, automaticScore: 1, passed: true,
    supportLevel: 'independent', hintsUsed: 0, responses: {}, feedback: {}, ...patch,
  };
}

function completeProfile(): LearningProfileV2 {
  const profile = createEmptyProfile(T0);
  for (const unit of TOMO01_UNITS) profile.units[unit.id] = { status: 'evaluated', firstReadAt: T0, evaluatedAt: T0, bestScore: 1 };
  for (const labId of Object.keys(TOMO01_LAB_PEDAGOGY)) {
    const practice = practiceFor(labId);
    profile.practices[labId] = practice; profile.evidence.push(evidenceFor(practice));
  }
  const capstonePractice: PracticeRecord = {
    activityId: 'U72', updatedAt: '2026-04-01T00:00:00.000Z', summary: 'S1 y S2 preservadas con cálculo y retorno.',
    responses: { artifact: 'capstone-S1-S2.zip' }, evidenceIds: ['practice:U72'], guardrailsPassed: true, supportLevel: 'independent', origin: 'own-pc',
  };
  profile.practices.U72 = capstonePractice; profile.evidence.push(evidenceFor(capstonePractice));
  profile.attempts = TOMO01_EVALUATIONS.map((assessment) => stageAttempt(`attempt-${assessment.id}`, T_EVAL, { activityId: assessment.id, form: 'stage' }));
  profile.competencies = refreshCompetencies(profile, new Date('2026-01-04T00:00:00.000Z'));
  return profile;
}

function validPractical(assessment: StageAssessmentDefinition): Record<string, string> {
  const practical = Object.fromEntries(assessment.practicalFields.map((field) => [field.id, `${field.label}: ${'evidencia local trazable '.repeat(Math.ceil((field.minLength || 20) / 26))}`]));
  if (assessment.id === 'E7') {
    practical.calculation = 'Protocolo v1 SHA-256 previo. S1: ABBA con 1.200 valores válidos, mediana A=10 ms y B=8 ms. S2: segunda sesión en otro día, mediana A=10 ms y B=9 ms; heterogeneidad declarada, originales raw/S1 y raw/S2 intactos, retorno comprobado.';
    practical.audit = 'Auditoría cruzada: verifiqué SHA-256 de manifest.json y recalculé derived/summary.csv fila B2; usa N=1.199 aunque raw/A2.csv conserva 1.200 válidos. Severidad alta, original intacto y corrección propuesta en derived/summary-v2.csv línea 14.';
  }
  return practical;
}

test('Banco v4: 254 ítems únicos, respuestas/variantes válidas y parseo localizado', () => {
  assert.equal(allQuestions.length, 254);
  assert.equal(new Set(allQuestions.map((question) => question.id)).size, 254);
  assert.deepEqual(
    Object.fromEntries(['choice', 'multi', 'numeric'].map((kind) => [kind, allQuestions.filter((question) => question.kind === kind).length])),
    { choice: 180, multi: 43, numeric: 31 },
  );
  for (const unit of TOMO01_UNITS) {
    const questions = [unit.check.concept, unit.check.application, unit.check.transfer];
    for (const attempt of [0, 1]) assert.equal(gradeQuestionSet(questions, correctResponses(questions, unit.id, attempt), Object.fromEntries(questions.filter((q) => q.kind === 'numeric').map((q) => [q.id, selectNumericVariant(q, unit.id, attempt)]))).score, 1, `${unit.id} intento ${attempt}`);
  }
  for (const question of allQuestions) {
    if (question.kind === 'choice') { assert.equal(gradeQuestion(question, question.answer), true); assert.equal(gradeQuestion(question, ''), false); }
    else if (question.kind === 'multi') { assert.equal(gradeQuestion(question, [...question.answers].reverse()), true); assert.equal(gradeQuestion(question, question.answers.slice(1)), false); }
    else question.variants.forEach((variant, index) => { assert.equal(gradeQuestion(question, String(variant.answer), index), true, `${question.id} variante ${index}`); assert.equal(gradeQuestion(question, String(variant.answer + (variant.tolerance || 1) + 100), index), false); });
  }
  assert.equal(parseLocalizedNumber('1.234,5'), 1234.5);
  assert.equal(parseLocalizedNumber('1,234.5'), 1234.5);
  assert.equal(parseLocalizedNumber('2,5'), 2.5);
  assert.equal(parseLocalizedNumber('1,2,3'), null);
});

test('26 pliegos: contrato compartido, críticos=2 e INCONCLUSO/NO_APLICA nunca demuestran', () => {
  for (const [labId, pedagogy] of Object.entries(TOMO01_LAB_PEDAGOGY)) {
    assert.equal(pedagogy.approvalCriteria.length, 5, labId);
    assert.ok(pedagogy.criticalCriteria.length >= 2 && pedagogy.criticalCriteria.every((index) => index >= 0 && index < 5), labId);
    const valid = practiceFor(labId);
    const profile = createEmptyProfile(T0); profile.practices[labId] = valid; profile.evidence.push(evidenceFor(valid));
    assert.deepEqual(validateLabPractice(pedagogy, valid.responses!, valid.rubric), [], labId);
    assert.equal(labDemonstrated(profile, labId), true, labId);

    const critical = clone(valid); const criticalIndex = pedagogy.criticalCriteria[0]; critical.rubric![criticalIndex] = 1;
    assert.ok(evaluateLabRubric(pedagogy, critical.rubric).score >= 8, `${labId}: el caso debe conservar ≥8`);
    assert.equal(evaluateLabRubric(pedagogy, critical.rubric).passed, false, labId);
    profile.practices[labId] = critical; assert.equal(labDemonstrated(profile, labId), false, labId);

    const inconclusive = clone(valid); inconclusive.responses!.classification = 'INCONCLUSO'; inconclusive.supportLevel = 'review';
    profile.practices[labId] = inconclusive; assert.equal(labDemonstrated(profile, labId), false, `${labId} INCONCLUSO`);
    const notApplicable = clone(valid); notApplicable.responses!.classification = 'NO_APLICA';
    profile.practices[labId] = notApplicable; assert.equal(labDemonstrated(profile, labId), false, `${labId} NO_APLICA documenta alcance, no demostración`);
    const missingAnomalies = clone(valid); delete missingAnomalies.responses!.anomalies;
    profile.practices[labId] = missingAnomalies; assert.equal(labDemonstrated(profile, labId), false, `${labId} importado viejo`);
    const missingEvidence = clone(valid); profile.practices[labId] = missingEvidence; profile.evidence = [];
    assert.equal(labDemonstrated(profile, labId), false, `${labId} evidencia inexistente`);
  }
  const pedagogy = TOMO01_LAB_PEDAGOGY['EVO-M04'];
  assert.equal(evaluateLabRubric(pedagogy, [2, 2, 1, 1, 1]).score, 7);
  assert.equal(evaluateLabRubric(pedagogy, [2, 2, 1, 1, 1]).passed, false);
  assert.equal(evaluateLabRubric(pedagogy, [1, 2, 2, 1, 2]).passed, true, '8/10 con ambos críticos en 2');
  const improvement = practiceFor('EVO-L09', T_LAB, { responses: { classification: 'MEJORA_REAL', replica: '2026-02-01 · S2 · raw.csv' } });
  const withoutDatedReplica = { ...improvement, replica: undefined };
  const profile = createEmptyProfile(T0); profile.practices['EVO-L09'] = withoutDatedReplica; profile.evidence.push(evidenceFor(improvement));
  assert.equal(labDemonstrated(profile, 'EVO-L09'), false, 'MEJORA_REAL requiere metadato de réplica fechada');
});

test('E1–E7: umbrales automáticos/prácticos; E7 exige S1+S2, 15/18, cada criterio ≥2 y auditoría trazable', () => {
  for (const assessment of TOMO01_EVALUATIONS) {
    const practical = validPractical(assessment);
    const rubric = assessment.kind === 'capstone' ? [3, 3, 3, 2, 2, 2] : [2, 2, 1, 1];
    assert.equal(evaluateStage(assessment, 0.8, practical, rubric).passed, true, assessment.id);
    assert.equal(evaluateStage(assessment, 0.6, practical, rubric).passed, false, `${assessment.id} automático`);
    const weakRubric = assessment.kind === 'capstone' ? [3, 3, 3, 3, 3, 1] : [2, 1, 1, 1];
    assert.equal(evaluateStage(assessment, 1, practical, weakRubric).passed, false, `${assessment.id} rúbrica`);
    const short = { ...practical, [assessment.practicalFields[0].id]: 'corto' };
    assert.ok(evaluateStage(assessment, 1, short, rubric).practicalErrors.length > 0, `${assessment.id} práctica`);
  }
  const e7 = TOMO01_EVALUATION_BY_ID.get('E7')!;
  const practical = validPractical(e7); const rubric = [3, 3, 3, 2, 2, 2];
  assert.deepEqual(requiredPracticeErrors(e7, practical, rubric), []);
  for (const audit of [
    `SHA-256 verificado; fila ${'sin archivo ni localizador '.repeat(8)}`,
    `SHA-256 verificado; archivo fila B2 ${'sin nombre de archivo '.repeat(8)}`,
    `SHA-256 verificado; derived/summary.csv fila ${'sin número de fila '.repeat(8)}`,
  ]) assert.ok(requiredPracticeErrors(e7, { ...practical, audit }, rubric).some((error) => error.includes('localizador concreto')), audit.slice(0, 60));
  assert.ok(requiredPracticeErrors(e7, { ...practical, calculation: practical.calculation.replaceAll('S1', 'sesión inicial').replaceAll('S2', 'segunda corrida') }, rubric).some((error) => error.includes('S1 y S2')));
});

test('Competencias: fecha inicial fija, soporte por último intento y U72 sólo donde corresponde', () => {
  const profile = completeProfile();
  assert.equal(Object.values(profile.competencies).filter((record) => record.status === 'demonstrated-local').length, 20);
  assert.equal(profile.competencies.C03.demonstratedAt, T_EVAL, 'C03 integra E1 + L02 + L13');
  assert.equal(profile.competencies.C18.lastReplicaAt, '2026-04-01T00:00:00.000Z');
  assert.equal(profile.competencies.C19.lastReplicaAt, '2026-04-01T00:00:00.000Z');
  assert.equal(profile.competencies.C01.lastReplicaAt, undefined);
  assert.equal(profile.competencies.C20.lastReplicaAt, undefined);

  profile.practices.U72.updatedAt = '2026-05-01T00:00:00.000Z';
  profile.attempts.push(stageAttempt('u02-pass', '2026-02-01T00:00:00.000Z', { activityId: 'U02', form: 'A' }));
  profile.attempts.push(stageAttempt('u02-old-fail', '2026-01-15T00:00:00.000Z', { activityId: 'U02', form: 'B', passed: false, score: 0, supportLevel: 'review' }));
  // Un historial desordenado no convierte el fallo viejo en el último intento después de importar/fusionar.
  const imported = clone(profile); imported.competencies.C02.demonstratedAt = '2026-01-02T12:00:00.000Z';
  const merged = mergeLearningProfiles(completeProfile(), imported, '2026-06-01T00:00:00.000Z').profile;
  // El perfil local no tenía los dos intentos: añadimos primero el actual y fusionamos sólo el viejo.
  const current = completeProfile(); current.attempts.push(stageAttempt('u02-pass', '2026-02-01T00:00:00.000Z', { activityId: 'U02' }));
  const older = completeProfile(); older.attempts.push(stageAttempt('u02-old-fail', '2026-01-15T00:00:00.000Z', { activityId: 'U02', passed: false, score: 0, supportLevel: 'review' }));
  older.competencies.C02.demonstratedAt = '2026-01-02T12:00:00.000Z';
  const ordered = mergeLearningProfiles(current, older, '2026-06-01T00:00:00.000Z').profile;
  assert.equal(evaluateCompetency(ordered, 'C02').supportLevel, 'independent');
  assert.equal(ordered.competencies.C02.demonstratedAt, '2026-01-02T12:00:00.000Z');
  assert.ok(merged.attempts.length >= ordered.attempts.length);

  const failedLatest = clone(ordered); failedLatest.attempts.push(stageAttempt('u02-new-fail', '2026-07-01T00:00:00.000Z', { activityId: 'U02', passed: false, score: 0, supportLevel: 'review' }));
  const recalculated = evaluateCompetency(failedLatest, 'C02');
  assert.equal(recalculated.supportLevel, 'review');
  assert.equal(recalculated.demonstratedAt, '2026-01-02T12:00:00.000Z', 'un recálculo no reescribe la primera demostración');

  const c02 = completeProfile(); c02.practices.U72.updatedAt = '2026-08-01T00:00:00.000Z';
  assert.equal(evaluateCompetency(c02, 'C02').lastReplicaAt, undefined);
  assert.equal(deriveUnitStatus({ status: 'evaluated', evaluatedAt: T0, reviewDueAt: '2026-01-03T00:00:00.000Z', reviewStage: 0 }, new Date('2026-01-04T00:00:00.000Z')), 'needs-review');
  assert.equal(nextReviewDate(T0, [2, 7, 21], 0), '2026-01-03T00:00:00.000Z');
  assert.equal(nextReviewDate(T0, [2, 7, 21], 3), undefined);
});

test('Merge/replace sanitizado: conserva primera demostración, última réplica y no desplaza una práctica válida', async () => {
  const current = completeProfile();
  const original = practiceFor('EVO-L05', '2026-03-01T00:00:00.000Z', { responses: { replica: '2026-03-01 · retorno-S2.json' }, replica: { reference: '2026-03-01 · retorno-S2.json', recordedAt: '2026-03-01T00:00:00.000Z' } });
  current.practices['EVO-L05'] = original; current.competencies = refreshCompetencies(current);
  const incoming = clone(current);
  incoming.practices['EVO-L05'] = practiceFor('EVO-L05', '2026-04-01T00:00:00.000Z', { responses: { replica: '2026-04-01 · retorno-S3.json' }, replica: { reference: '2026-04-01 · retorno-S3.json', recordedAt: '2026-04-01T00:00:00.000Z' } });
  incoming.competencies.C01.demonstratedAt = '2025-12-20T00:00:00.000Z';
  const merged = mergeLearningProfiles(current, incoming, '2026-06-01T00:00:00.000Z').profile;
  assert.equal(merged.practices['EVO-L05'].replica?.recordedAt, '2026-04-01T00:00:00.000Z');
  assert.equal(merged.competencies.C01.lastReplicaAt, '2026-04-01T00:00:00.000Z');
  assert.equal(merged.competencies.C01.demonstratedAt, '2025-12-20T00:00:00.000Z');

  const invalidNewer = clone(current);
  invalidNewer.practices['EVO-L05'] = { ...practiceFor('EVO-L05', '2026-07-01T00:00:00.000Z'), responses: { ...practiceFor('EVO-L05').responses, anomalies: '' } };
  const protectedMerge = mergeLearningProfiles(current, invalidNewer, '2026-07-02T00:00:00.000Z').profile;
  assert.equal(protectedMerge.practices['EVO-L05'].updatedAt, original.updatedAt);
  assert.equal(labDemonstrated(protectedMerge, 'EVO-L05'), true);
  assert.ok(protectedMerge.notes.some((note) => note.tags.includes('versión-conservada')));
  const noteCount = protectedMerge.notes.length;
  const again = mergeLearningProfiles(protectedMerge, invalidNewer, '2026-07-03T00:00:00.000Z').profile;
  assert.equal(again.notes.length, noteCount, 'archivar la misma variante es idempotente');

  const file = new File([JSON.stringify(current)], 'perfil.json', { type: 'application/json' });
  assert.equal(((await readProfileFile(file)) as LearningProfileV2).schema, 2);
  await assert.rejects(() => readProfileFile(new File([JSON.stringify({ ...current, physicalWindowsHardwareValidated: true })], 'invalido.json')), /validación física/);
});

test('Repositorio v2: réplica conserva fecha si no cambia; rúbrica/INCONCLUSO y E7 se persisten con resultado real', async () => {
  const repository = new Tomo01LearningRepository(); await repository.init();
  assert.equal(repository.getState().mode, 'memory');
  const first = practiceFor('EVO-L09', T_LAB, { responses: { classification: 'MEJORA_REAL', replica: '2026-02-01 · S2 · raw.csv' } });
  const { updatedAt: _ignored, ...input } = first;
  await repository.savePractice(input);
  const firstReplica = repository.getState().profile.practices['EVO-L09'].replica!;
  assert.equal(labDemonstrated(repository.getState().profile, 'EVO-L09'), true);
  await new Promise((resolve) => setTimeout(resolve, 5));
  await repository.savePractice({ ...input, summary: 'Misma réplica, nota editorial actualizada con límites explícitos.' });
  assert.equal(repository.getState().profile.practices['EVO-L09'].replica?.recordedAt, firstReplica.recordedAt);
  await repository.savePractice({ ...input, responses: { ...input.responses!, classification: 'INCONCLUSO' } });
  assert.equal(labDemonstrated(repository.getState().profile, 'EVO-L09'), false);
  await repository.savePractice({ ...input, rubric: [2, 1, 2, 2, 2] });
  assert.equal(labDemonstrated(repository.getState().profile, 'EVO-L09'), false, '9/10 con crítico en 1 no demuestra');

  const e7 = TOMO01_EVALUATION_BY_ID.get('E7')!;
  const passed = await repository.submitStageAttempt('E7', correctResponses(e7.questions, 'E7', 0), validPractical(e7), [3, 3, 3, 2, 2, 2], 0);
  assert.equal(passed.evaluation.passed, true);
  const failed = await repository.submitStageAttempt('E7', correctResponses(e7.questions, 'E7', 1), { ...validPractical(e7), audit: `hash fila ${'sin trazabilidad '.repeat(12)}` }, [3, 3, 3, 2, 2, 2], 0);
  assert.equal(failed.evaluation.passed, false);
  assert.equal(repository.getState().profile.attempts.filter((attempt) => attempt.activityId === 'E7').length, 2);
});

test('Borradores de sesión y CSV: aislamiento de entradas corruptas, reset selectivo y neutralización de fórmulas', () => {
  class MemoryStorage {
    private values = new Map<string, string>();
    get length() { return this.values.size; }
    key(index: number) { return [...this.values.keys()][index] ?? null; }
    getItem(key: string) { return this.values.get(key) ?? null; }
    setItem(key: string, value: string) { this.values.set(key, String(value)); }
    removeItem(key: string) { this.values.delete(key); }
  }
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const sessionStorage = new MemoryStorage(); let resets = 0;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { sessionStorage, dispatchEvent: () => { resets += 1; return true; } } });
  try {
    writeSessionDraft('E7.practical', { claim: 'borrador' });
    sessionStorage.setItem(`${LEARNING_DRAFT_PREFIX}broken`, '{');
    sessionStorage.setItem('other-origin-key', 'keep');
    assert.deepEqual(readSessionDraft('E7.practical', {}), { claim: 'borrador' });
    assert.deepEqual(readSessionDraft('broken', { safe: true }), { safe: true });
    const snapshot = snapshotLearningDrafts();
    restoreLearningDrafts({ [`${LEARNING_DRAFT_PREFIX}bad`]: '{', 'unrelated': '1', [`${LEARNING_DRAFT_PREFIX}good`]: '{"ok":true}' });
    assert.equal(readSessionDraft('bad', null), null);
    assert.deepEqual(readSessionDraft('good', {}), { ok: true });
    assert.equal(sessionStorage.getItem('unrelated'), null);
    assert.equal(Object.keys(snapshot).length, 2);
    announceLearningSessionReset(); assert.equal(resets, 1);
    clearLearningDrafts();
    assert.equal(snapshotLearningDrafts() && Object.keys(snapshotLearningDrafts()).length, 0);
    assert.equal(sessionStorage.getItem('other-origin-key'), 'keep');
  } finally { if (descriptor) Object.defineProperty(globalThis, 'window', descriptor); else Reflect.deleteProperty(globalThis, 'window'); }

  for (const value of ['=1+1', '+CMD', '-2', '@sum', '\t=1', '  =1', '\n=1']) {
    const cell = csvCellSafe(value);
    assert.ok(cell.startsWith('"\''), `${JSON.stringify(value)} → ${cell}`);
    assert.ok(!cell.includes('\n'));
  }
  assert.equal(csvCellSafe('texto\n=1'), '"texto =1"');
  const profile = createEmptyProfile(T0); profile.notes.push({ id: 'n1', ownerId: 'tomo01', kind: 'free', text: '=HYPERLINK("https://invalid.example")', createdAt: T0, updatedAt: T0, tags: [] });
  profile.evidence.push({ id: '=2+2', ownerId: 'tomo01', kind: 'note', sourceScope: 'derived', capturedAt: T0, notes: 'fixture', redactions: [] });
  const csv = profileToCsv(profile);
  assert.ok(csv.includes('"tomo01 · =HYPERLINK'));
  assert.ok(csv.includes('"\'=2+2"'));
  assert.equal(TOMO01_COMPETENCIES.length, 20);
});
