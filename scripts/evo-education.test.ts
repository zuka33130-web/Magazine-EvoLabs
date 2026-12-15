import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { EvoCurriculumEngine } from '../src/education/curriculumEngine.ts';
import { EVO_CURRICULUM, HARDWARE_CAUSAL_CYCLE } from '../src/education/curriculumBlueprint.ts';
import { findPrerequisiteCycles, traceCompetency } from '../src/education/knowledgeGraph.ts';
import { HARDWARE_CAUSAL_EXAM_BANK } from '../src/components/exam/data/hardwareCausalExamData.ts';
import { TOMO_01_EXAM_BANK } from '../src/components/exam/data/tomo01ExamData.ts';
import { ALL_EXAM_BANKS } from '../src/components/exam/data/index.ts';
import type { ExamAttemptRecord, ExamBank, ExamQuestion, UserExamAnswer } from '../src/components/exam/types.ts';
import { examAttemptEvidence, evaluateCausalProject, gradeExamQuestions, prepareExamAttempt } from '../src/education/assessmentEngine.ts';
import { EvoLearningEngine } from '../src/education/learningEngine.ts';
import { EvoLearningRepository, LearningValidationError, validateLearningEvidence } from '../src/education/learningRepository.ts';
import { projectLegacyTomo01Completions } from '../src/education/learningMigration.ts';
import { EVO_EDUCATION_SCHEMA_VERSION, type LearnerProfile, type LearningEvidence } from '../src/education/contracts.ts';
import {
  CAUSAL_PRACTICE_DURATION_SECONDS, captureSummaryFromEvidence, causalContextForExperiment,
  createCausalScenarioPair, evaluateCausalCapture, evaluateCausalDiagnosis,
  evaluateCausalRestoration, evaluateRamLatencyPractice, scenariosFromCaptureEvidence,
} from '../src/education/practiceEngine.ts';
import { MachineAdapter } from '../src/components/evoLabCore/services/machineAdapter.ts';
import { cloneMachineWorkspaceRecord, createVirtualWorkspaceRecord, updateWorkspaceDraft } from '../src/evoLab/machineWorkspace.ts';
import { EvoUnifiedSimulationEngine, createDefaultSimulationScenario } from '../src/evoLab/simulationEngine.ts';
import { inspectArchiveReserve } from '../src/server/archiveReserveHandler.ts';
import { CANONICAL_TOMES } from '../src/data/evoCatalog.ts';
import { EVO_SCHOOL_LEVELS, EVO_TOMES_PEDAGOGY } from '../src/data/evoLearningPaths.ts';
import { EvoContentFactory } from '../src/authoring/factory.ts';
import { createCanonicalAuthoringRegistry } from '../src/authoring/canonicalAdapter.ts';
import { AUTHORING_TEMPLATE_EXAMPLES } from '../src/authoring/templateExamples.ts';
import { ContentValidator } from '../src/authoring/validator.ts';
import { examModuleId, resolveExamCompetencyId, resolveExamContinueTarget, resolveExamReviewTarget } from '../src/education/educationNavigation.ts';
import { projectFrameworkLearningEvidence } from '../src/education/frameworkEvidenceBridge.ts';
import type { ExperimentEvidence } from '../src/components/labs/framework/types.ts';
import { resolveEditorialChapterIndex, resolveEditorialModulePage, type EditorialChapterIdentity } from '../src/education/editorialNavigation.ts';
import { TOMO_02_MODULES } from '../src/data/tomo02Data.ts';
import { TOMO_03_MODULES } from '../src/data/tomo03Data.ts';
import { TOMO_04_MODULES } from '../src/data/tomo04Data.ts';
import { createDefaultTomo01Journey } from '../src/education/tomo01/journeyEngine.ts';
import { TOMO01_COMPETENCIES, TOMO01_PRACTICES } from '../src/education/tomo01/tomo01Pack.ts';
import { TOMO_05_CHAPTERS } from '../src/data/tomo05Data.ts';
import { TOMO_06_CHAPTERS } from '../src/data/tomo06Data.ts';
import { TOMO_07_CHAPTERS } from '../src/data/tomo07Data.ts';
import { TOMO_08_MODULES } from '../src/data/tomo08Data.ts';
import { TOMO_09_CHAPTERS } from '../src/data/tomo09Data.ts';
import { TOMO_10_CHAPTERS } from '../src/data/tomo10Data.ts';
import { TOMO_11_CHAPTERS } from '../src/data/tomo11Data.ts';
import { TOMO_12_CHAPTERS } from '../src/data/tomo12Data.ts';
import { evaluateSchoolLevelProgress } from '../src/education/schoolLevelProgress.ts';
import { EVO_LEGACY_TOOL_ID_ALIASES, resolveCanonicalToolId, executeToolById } from '../src/utils/evoToolRouter.ts';
import { buildSyntheticMemoryFrametimeSeries, summarizeFrametimeSeries, summarizeThreeWindows } from '../src/components/labs/tomo07/frametimeStatistics.ts';

const NOW = '2026-12-12T18:00:00.000Z';
const NOW_MS = Date.parse(NOW);
const CTX = { nowUtc: NOW, workspaceSessionId: 'WS-TEST' };

function emptyProfile(learnerId = 'learner-test'): LearnerProfile {
  return { schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, learnerId, activeSpecializationIds: ['spec-hardware-engineering'], evidence: [], updatedAtUtc: NOW, journey: { tomo01: createDefaultTomo01Journey(NOW) } };
}
function lessonEvidence(id: string): LearningEvidence {
  const lesson = EVO_CURRICULUM.lessons.find(item => item.id === id)!;
  return { id: `lesson:${id}`, activityId: id, kind: 'LESSON_COMPLETION', status: 'COMPLETED', scorePct: null, competencyIds: lesson.competencyIds, provenance: 'USER_ENTERED', scope: 'NOT_APPLICABLE', observedAtUtc: NOW, source: 'test', verificationMethod: 'TEST_STUDY', machineId: null, workspaceSessionId: 'WS-TEST', experimentId: null, artifact: {}, error: null };
}
function perfectAnswers(questions: ExamQuestion[]): Record<string, UserExamAnswer> {
  return Object.fromEntries(questions.map(question => [question.id, question.type === 'SEQUENCE'
    ? { questionId: question.id, orderedStepIds: [...(question.sequenceSteps || [])].sort((a, b) => a.correctIndex - b.correctIndex).map(step => step.id) }
    : { questionId: question.id, selectedOptionIds: (question.options || []).filter(option => option.isCorrect).map(option => option.id) }]));
}
function examRecord(overrides: Partial<ExamAttemptRecord> = {}): ExamAttemptRecord {
  const bank = HARDWARE_CAUSAL_EXAM_BANK;
  const attemptSeed = 'seed-test';
  const prepared = prepareExamAttempt(bank, attemptSeed);
  const answers = perfectAnswers(prepared.questions);
  const grading = gradeExamQuestions(bank, prepared.questions, answers);
  return {
    id: 'attempt-test', tomoId: bank.tomoId, tomoNumber: bank.tomoNumber, timestamp: NOW, formattedDate: NOW,
    attemptNumber: 1, score: grading.correctCount, totalQuestions: grading.total, percentage: grading.percentage!, tier: grading.tier, passed: grading.passed,
    categoryBreakdown: grading.categoryBreakdown, incorrectQuestionIds: grading.incorrectQuestionIds, attemptSeed, bankVersion: bank.version || '1.0.0-legacy',
    questionIds: prepared.questions.map(question => question.id), userAnswers: Object.values(answers), assessmentScope: 'COMPREHENSION_ONLY', ...overrides,
  };
}
function causalFixture() {
  const virtual = createVirtualWorkspaceRecord('Origen AM5', () => NOW_MS, () => 'ORIGIN-AM5');
  const profile = { ...MachineAdapter.createReferenceBenchmarkMachine(), id: virtual.ref.machineId };
  const origin = updateWorkspaceDraft(virtual, profile, () => NOW_MS);
  const clone = cloneMachineWorkspaceRecord(origin.draft, () => NOW_MS, () => ({ machineId: 'CLONE-EDU-01', snapshotId: 'SNAP-EDU-01' }));
  const scenarios = createCausalScenarioPair(createDefaultSimulationScenario('EVO-EDU-TEST-SEED'));
  const engine = new EvoUnifiedSimulationEngine();
  const run = (scenario: typeof scenarios.baseline) => engine.runSequence({ machine: clone.draft, scenario, sessionId: 'SESSION-TEST', startAtUtc: NOW, seconds: CAUSAL_PRACTICE_DURATION_SECONDS }).at(-1)!;
  const baselineFrame = run(scenarios.baseline);
  const interventionFrame = run(scenarios.intervention);
  const capture = evaluateCausalCapture({ record: clone, originRecord: origin, baselineScenario: scenarios.baseline, interventionScenario: scenarios.intervention, baselineFrame, interventionFrame, experimentId: 'EXP-EDU-01', durationSeconds: CAUSAL_PRACTICE_DURATION_SECONDS }, CTX);
  const diagnosis = evaluateCausalDiagnosis({ captureEvidence: capture, diagnosis: 'COOLING_CAPACITY', rationale: 'La capacidad de disipación baja mientras carga, seed y ambiente se mantienen constantes; la temperatura aumenta dentro del modelo.', acceptsSimulationLimit: true }, CTX);
  const restoredFrame = run(scenarios.baseline);
  const restoration = evaluateCausalRestoration({ captureEvidence: capture, diagnosisEvidence: diagnosis, record: clone, originRecord: origin, restoredScenario: scenarios.baseline, restoredFrame }, CTX);
  return { origin, clone, scenarios, engine, run, baselineFrame, interventionFrame, capture, diagnosis, restoredFrame, restoration };
}

test('Curriculum V1: auditoría íntegra, DAG acíclico y trazabilidad cruzada', () => {
  const engine = new EvoCurriculumEngine();
  const audit = engine.audit();
  assert.equal(audit.valid, true, audit.errors.join('\n'));
  assert.deepEqual(audit.warnings, []);
  assert.equal(audit.counts.specializations, 16);
  assert.equal(audit.counts.availableModules, 12);
  assert.equal(audit.counts.plannedModules, 5);
  assert.equal(EVO_CURRICULUM.version, '2.0.0');
  assert.equal(audit.counts.competencies, 31);
  assert.equal(TOMO01_COMPETENCIES.length, 7);
  assert.ok(TOMO01_COMPETENCIES.every(item => item.id.startsWith('comp-t01-') && item.availability === 'AVAILABLE'));
  assert.ok(TOMO01_COMPETENCIES.every(item => EVO_CURRICULUM.competencies.some(candidate => candidate.id === item.id)));
  assert.deepEqual(findPrerequisiteCycles(engine.graph), []);
  for (const edge of engine.graph.edges) {
    assert.ok(engine.graph.adjacency[edge.from]);
    assert.ok(engine.graph.reverseAdjacency[edge.to]);
  }
  const trace = traceCompetency(engine.graph, 'comp-thermal-causal-diagnosis');
  assert.ok(trace.activities.includes('practice:twin-capture-causal'));
  assert.ok(trace.surfaces.includes('surface:digital-twin'));
  assert.ok(trace.specializations.length >= 3);
  const planned = EVO_CURRICULUM.competencies.filter(item => item.availability === 'PLANNED');
  assert.equal(planned.length, 5);
  assert.ok(planned.every(item => item.id.startsWith('comp-')));
  assert.equal(EVO_SCHOOL_LEVELS.length, 9);
  assert.deepEqual(EVO_SCHOOL_LEVELS.find(level => level.levelNumber === 6)?.tomos, ['09', '10']);
  assert.equal(EVO_TOMES_PEDAGOGY['11'].levelNumber, 7);
  assert.equal(EVO_TOMES_PEDAGOGY['12'].levelNumber, 8);
  for (const tomo of CANONICAL_TOMES) {
    const school = EVO_SCHOOL_LEVELS.find(level => level.levelNumber === tomo.levelNumber)!;
    assert.ok(school.tomos.includes(tomo.id), `Tomo ${tomo.id} debe pertenecer a su nivel canónico`);
    assert.equal(tomo.levelName, `NIVEL ${tomo.levelNumber}: ${school.title}`);
    assert.equal(EVO_TOMES_PEDAGOGY[tomo.id].levelName, tomo.levelName);
  }
});

test('Assessment Engine: misma seed reproduce preguntas/secuencias y el grading es compartido', () => {
  const bank: ExamBank = HARDWARE_CAUSAL_EXAM_BANK;
  const a = prepareExamAttempt(bank, 'REPLAY-SEED-42');
  const b = prepareExamAttempt(bank, 'REPLAY-SEED-42');
  assert.deepEqual(a, b);
  assert.equal(a.questions.length, bank.questionsPerAttempt);
  const perfect = gradeExamQuestions(bank, a.questions, perfectAnswers(a.questions));
  assert.equal(perfect.percentage, 100);
  assert.equal(perfect.passed, true);
  assert.equal(gradeExamQuestions(bank, a.questions, {}).percentage, 0);
  const projected = examAttemptEvidence(examRecord({ passed: false }), EVO_CURRICULUM);
  assert.equal(projected.status, 'PASSED', 'el score canónico manda sobre un flag persistido inconsistente');
  assert.equal(projected.scope, 'NOT_APPLICABLE');
  assert.match(String(projected.artifact.note), /COMPREHENSION_ONLY/);
  const spoofed = examAttemptEvidence(examRecord({ score: 0, percentage: 100, passed: true }), EVO_CURRICULUM);
  assert.equal(spoofed.status, 'INCONCLUSIVE');
  assert.equal(spoofed.scorePct, null);
  assert.equal(new EvoLearningEngine().evaluateCompetency('comp-method-evidence', [spoofed]).counts.comprehensionPassed, 0);
  const forgedTotal = examAttemptEvidence(examRecord({ score: 75, totalQuestions: 100, percentage: 75 }), EVO_CURRICULUM);
  assert.equal(forgedTotal.status, 'INCONCLUSIVE');
  assert.equal(forgedTotal.scorePct, null);
  assert.match(forgedTotal.error || '', /EXAM_REPLAY_SCORE_MISMATCH/);
  const changedSeed = examAttemptEvidence(examRecord({ attemptSeed: 'another-seed' }), EVO_CURRICULUM);
  assert.equal(changedSeed.status, 'INCONCLUSIVE');
  assert.match(changedSeed.error || '', /EXAM_QUESTION_REPLAY_MISMATCH/);

  // Tomos 02–12 usan 70%; Tomo 01 V2 exige 80% sobre 18 ítems y el banco causal 75%.
  assert.equal(ALL_EXAM_BANKS['tomo-02'].passingScorePercent, 70);
  const attemptWithCorrectCount = (correctCount: number, id: string): ExamAttemptRecord => {
    const seed = `THRESHOLD-80-${correctCount}`;
    const prepared = prepareExamAttempt(TOMO_01_EXAM_BANK, seed);
    const answers = perfectAnswers(prepared.questions);
    prepared.questions.slice(correctCount).forEach(question => { delete answers[question.id]; });
    const grade = gradeExamQuestions(TOMO_01_EXAM_BANK, prepared.questions, answers);
    return {
      id, tomoId: TOMO_01_EXAM_BANK.tomoId, tomoNumber: '01', timestamp: NOW, formattedDate: NOW,
      attemptNumber: 1, score: grade.correctCount, totalQuestions: grade.total, percentage: grade.percentage!, tier: grade.tier,
      passed: grade.passed, categoryBreakdown: grade.categoryBreakdown, incorrectQuestionIds: grade.incorrectQuestionIds,
      attemptSeed: seed, bankVersion: TOMO_01_EXAM_BANK.version,
      questionIds: prepared.questions.map(question => question.id), userAnswers: prepared.questions.map(question => answers[question.id] || { questionId: question.id }),
      assessmentScope: 'COMPREHENSION_ONLY',
    };
  };
  const belowAttempt = attemptWithCorrectCount(13, 'attempt-tomo01-72');
  assert.equal(belowAttempt.totalQuestions, 18); assert.equal(belowAttempt.percentage, 72); assert.equal(belowAttempt.passed, false);
  const belowEvidence = examAttemptEvidence(belowAttempt, EVO_CURRICULUM);
  assert.equal(belowEvidence.status, 'FAILED', belowEvidence.error || '');
  assert.equal(belowEvidence.artifact?.replayVerified, true);
  assert.equal(new EvoLearningEngine().evaluateCompetency('comp-t01-representation', [belowEvidence]).counts.comprehensionPassed, 0);

  const tomoAttempt = attemptWithCorrectCount(15, 'attempt-tomo01-83');
  assert.equal(tomoAttempt.percentage, 83); assert.equal(tomoAttempt.passed, true);
  const tomoEvidence = examAttemptEvidence(tomoAttempt, EVO_CURRICULUM);
  assert.equal(tomoEvidence.status, 'PASSED', tomoEvidence.error || '');
  assert.equal(tomoEvidence.verificationMethod, 'SEEDED_BANK_REPLAY_VERIFIED_V1');
  assert.equal(new EvoLearningEngine().evaluateCompetency('comp-t01-representation', [tomoEvidence]).counts.comprehensionPassed, 1);
  assert.equal(EVO_CURRICULUM.assessments.find(item => item.examBankId === 'tomo-01')?.passingScorePercent, 80);
  assert.equal(EVO_CURRICULUM.assessments.find(item => item.examBankId === 'vertical-hw-causal')?.passingScorePercent, 75);
});

test('RAM A/B: cálculo, empate, límite epistémico e UNKNOWN fail-closed', () => {
  const pass = evaluateRamLatencyPractice({ a: { mtS: 3600, cl: 18 }, b: { mtS: 4800, cl: 40 }, selectedLower: 'A', acceptsTheoreticalLimit: true }, { ...CTX, attemptId: 'ram-1' });
  assert.equal(pass.status, 'PASSED');
  assert.equal(pass.scorePct, 100);
  assert.equal(pass.artifact.expectedLower, 'A');
  const withoutLimit = evaluateRamLatencyPractice({ a: { mtS: 3600, cl: 18 }, b: { mtS: 4800, cl: 40 }, selectedLower: 'A', acceptsTheoreticalLimit: false }, { ...CTX, attemptId: 'ram-2' });
  assert.equal(withoutLimit.status, 'FAILED');
  assert.equal(withoutLimit.scorePct, 75);
  const tie = evaluateRamLatencyPractice({ a: { mtS: 6000, cl: 30 }, b: { mtS: 4000, cl: 20 }, selectedLower: 'EQUAL', acceptsTheoreticalLimit: true }, { ...CTX, attemptId: 'ram-3' });
  assert.equal(tie.status, 'PASSED');
  const unknown = evaluateRamLatencyPractice({ a: { mtS: 0, cl: 0 }, b: { mtS: 4800, cl: 40 }, selectedLower: 'B', acceptsTheoreticalLimit: true }, { ...CTX, attemptId: 'ram-4' });
  assert.equal(unknown.status, 'INCONCLUSIVE');
  assert.equal(unknown.scorePct, null);
  assert.equal(unknown.artifact.expectedLower, 'UNKNOWN');
});

test('Twin causal 120s: captura → diagnóstico → restauración → proyecto y replay idéntico', () => {
  const f = causalFixture();
  assert.equal(f.capture.status, 'PASSED', f.capture.error || '');
  assert.equal(f.diagnosis.status, 'PASSED');
  assert.equal(f.restoration.status, 'PASSED', f.restoration.error || '');
  const summary = captureSummaryFromEvidence(f.capture)!;
  assert.equal(summary.durationSeconds, 120);
  assert.ok((summary.deltaCpuTemperatureC ?? 0) >= 0.5);
  assert.equal(summary.deltaCpuClockMhz, 0, 'no afirmar throttling cuando el reloj permanece estable');
  assert.equal(summary.baseline.coolerCapacityW, 120);
  assert.ok((summary.intervention.coolerCapacityW ?? 120) < 120);
  assert.deepEqual(causalContextForExperiment(summary), {
    controlledVariable: 'COOLING_DEGRADED', controlledScenarioHash: summary.controlledScenarioHash,
    baselineScenarioHash: summary.baseline.scenarioHash, interventionScenarioHash: summary.intervention.scenarioHash,
    baselineSequence: 120, interventionSequence: 120, durationSeconds: 120,
  });
  assert.deepEqual(scenariosFromCaptureEvidence(f.capture), f.scenarios);
  const baselineAgain = f.run(f.scenarios.baseline);
  const interventionAgain = f.run(f.scenarios.intervention);
  const canonicalReplay = evaluateCausalCapture({ record: f.clone, originRecord: f.origin, baselineScenario: f.scenarios.baseline, interventionScenario: f.scenarios.intervention, baselineFrame: baselineAgain, interventionFrame: interventionAgain, experimentId: 'EXP-REPLAY-2', durationSeconds: 120 }, CTX);
  assert.deepEqual(captureSummaryFromEvidence(canonicalReplay)?.baseline, summary.baseline);
  assert.deepEqual(captureSummaryFromEvidence(canonicalReplay)?.intervention, summary.intervention);

  const ram = evaluateRamLatencyPractice({ a: { mtS: 6000, cl: 30 }, b: { mtS: 4800, cl: 40 }, selectedLower: 'A', acceptsTheoreticalLimit: true }, { ...CTX, attemptId: 'ram-project' });
  const project = EVO_CURRICULUM.projects.find(item => item.id === 'project:hardware-causal-design')!;
  // An older chain first must not shadow the active experiment.
  const oldChain = [f.capture, f.diagnosis, f.restoration].map(item => ({ ...item, id: `old:${item.id}`, experimentId: 'EXP-OLD', machineId: 'CLONE-OLD' }));
  const submission = { experimentId: 'EXP-EDU-01', diagnosis: 'COOLING_CAPACITY' as const, intervention: 'RESTORE_COOLING_AND_RETEST' as const, rationale: 'En el modelo simulado se controla una variable y se repite el control. En una PC física real este resultado sólo formula una hipótesis para instrumentar.', acceptsSimulationLimit: true };
  const verified = evaluateCausalProject(project, [...oldChain, ram, f.capture, f.diagnosis, f.restoration], submission, { machineId: f.clone.ref.machineId, workspaceSessionId: 'WS-TEST', nowUtc: NOW });
  assert.equal(verified.status, 'VERIFIED', verified.error || '');
  assert.equal(verified.scorePct, 100);
  const wrongClone = evaluateCausalProject(project, [ram, f.capture, f.diagnosis, f.restoration], submission, { machineId: 'CLONE-OTHER', workspaceSessionId: 'WS-TEST', nowUtc: NOW });
  assert.equal(wrongClone.status, 'SUBMITTED');
  assert.match(wrongClone.error || '', /MISSING_REQUIRED_PRACTICE_EVIDENCE/);
});

test('Twin causal: fallas activas, diagnóstico desvinculado y origen alterado no obtienen PASS', () => {
  const f = causalFixture();
  const stillFaulted = f.run(f.scenarios.intervention);
  const badRestore = evaluateCausalRestoration({ captureEvidence: f.capture, diagnosisEvidence: f.diagnosis, record: f.clone, originRecord: f.origin, restoredScenario: f.scenarios.intervention, restoredFrame: stillFaulted }, CTX);
  assert.equal(badRestore.status, 'INCONCLUSIVE');
  assert.match(badRestore.error || '', /VIRTUAL_FAULT_STILL_ACTIVE/);
  const unlinked = { ...f.diagnosis, id: 'diag-other', experimentId: 'EXP-OTHER' };
  const badLink = evaluateCausalRestoration({ captureEvidence: f.capture, diagnosisEvidence: unlinked, record: f.clone, originRecord: f.origin, restoredScenario: f.scenarios.baseline, restoredFrame: f.restoredFrame }, CTX);
  assert.match(badLink.error || '', /LINKED_DIAGNOSIS_REQUIRED/);
  const tamperedOrigin = updateWorkspaceDraft(f.origin, { ...f.origin.draft, alias: 'Origen modificado' }, () => NOW_MS + 1000);
  const badOrigin = evaluateCausalRestoration({ captureEvidence: f.capture, diagnosisEvidence: f.diagnosis, record: f.clone, originRecord: tamperedOrigin, restoredScenario: f.scenarios.baseline, restoredFrame: f.restoredFrame }, CTX);
  assert.match(badOrigin.error || '', /ORIGINAL_MACHINE_WAS_MODIFIED/);
});

test('Learning Engine: lección ≠ examen ≠ dominio; reintentos no inflan prácticas; ciclo 8/8', () => {
  const engine = new EvoLearningEngine();
  const memory = 'comp-memory-latency';
  assert.equal(engine.evaluateCompetency(memory, []).status, 'NOT_STARTED');
  const lesson = lessonEvidence('lesson:hardware-memory-latency');
  assert.equal(engine.evaluateCompetency(memory, [lesson]).status, 'COMPREHENDING');
  const exam = examAttemptEvidence(examRecord(), EVO_CURRICULUM);
  assert.equal(engine.evaluateCompetency(memory, [lesson, exam]).status, 'COMPREHENSION_VERIFIED');
  const ram1 = evaluateRamLatencyPractice({ a: { mtS: 3600, cl: 18 }, b: { mtS: 4800, cl: 40 }, selectedLower: 'A', acceptsTheoreticalLimit: true }, { ...CTX, attemptId: 'r1' });
  const ram2 = { ...ram1, id: 'ram-retry-2', observedAtUtc: '2026-12-12T18:01:00.000Z' };
  assert.equal(engine.evaluateCompetency('comp-method-evidence', [ram1, ram2]).counts.practicesPassed, 1);
  assert.ok(engine.evaluateCompetency('comp-method-evidence', [ram1, ram2]).gaps.some(gap => gap.code === 'PRACTICE'));

  const f = causalFixture();
  const project = EVO_CURRICULUM.projects.find(item => item.id === 'project:hardware-causal-design')!;
  const verified = evaluateCausalProject(project, [ram1, f.capture, f.diagnosis, f.restoration], { experimentId: 'EXP-EDU-01', diagnosis: 'COOLING_CAPACITY', intervention: 'RESTORE_COOLING_AND_RETEST', rationale: 'En el modelo simulado se restaura y retesta. En una PC física real se requiere instrumentación independiente y ambiente conocido.', acceptsSimulationLimit: true }, { machineId: f.clone.ref.machineId, workspaceSessionId: 'WS-TEST', nowUtc: NOW });
  const all = [lesson, lessonEvidence('lesson:hardware-thermal-causality'), ram1, f.capture, f.diagnosis, f.restoration, verified, exam];
  assert.equal(engine.evaluateCompetency('comp-method-evidence', all).status, 'DEMONSTRATED_SIMULATED');
  assert.equal(engine.evaluateCompetency('comp-thermal-causal-diagnosis', all).status, 'DEMONSTRATED_SIMULATED');
  assert.equal(engine.evaluateCompetency(memory, all).status, 'DEMONSTRATED_SIMULATED');
  const cycle = engine.evaluateCycle(HARDWARE_CAUSAL_CYCLE, all);
  assert.equal(cycle.completedSteps, 8);
  assert.equal(cycle.allCompetenciesDemonstrated, true);
  assert.ok(cycle.mastery.every(item => item.scope === 'SIMULATED'));
});

test('Learning Engine: VALIDATED_REAL exige cadena demostrativa física nativa, nunca SIMULATED', () => {
  const curriculum = structuredClone(EVO_CURRICULUM);
  const method = curriculum.competencies.find(item => item.id === 'comp-method-evidence')!;
  method.criteria.requiredPracticeCount = 2;
  method.criteria.physicalValidationRequired = true;
  const engine = new EvoLearningEngine(curriculum);
  const exam = examAttemptEvidence(examRecord(), curriculum);
  const physical = (item: LearningEvidence): LearningEvidence => ({ ...item, competencyIds: ['comp-method-evidence'], provenance: 'AGENT_REPORTED', scope: 'PHYSICAL' });
  const f = causalFixture();
  const projectEvidence: LearningEvidence = { ...physical(f.restoration), id: 'physical-project', activityId: 'project:hardware-causal-design', kind: 'PROJECT_RESULT', status: 'VERIFIED' };
  const native = [exam, physical(f.capture), physical(f.restoration), physical(f.diagnosis), projectEvidence];
  assert.equal(engine.evaluateCompetency('comp-method-evidence', native).status, 'VALIDATED_REAL');
  const mixed = [...native.slice(0, 2), { ...native[2], provenance: 'SIMULATED' as const, scope: 'SIMULATED' as const }, ...native.slice(3)];
  assert.equal(engine.evaluateCompetency('comp-method-evidence', mixed).status, 'PRACTICING');
  assert.ok(engine.evaluateCompetency('comp-method-evidence', mixed).gaps.some(gap => gap.code === 'PHYSICAL_VALIDATION'));
});

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length() { return this.data.size; }
  clear() { this.data.clear(); }
  getItem(key: string) { return this.data.get(key) ?? null; }
  key(index: number) { return [...this.data.keys()][index] ?? null; }
  removeItem(key: string) { this.data.delete(key); }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
}

test('Learning Repository: contrato estricto, límite 240 y cuarentena sin borrar el original', () => {
  const storage = new MemoryStorage();
  const repo = new EvoLearningRepository(storage);
  let profile = emptyProfile();
  const lesson = lessonEvidence('lesson:hardware-memory-latency');
  profile = repo.upsertEvidence(profile, lesson, NOW);
  assert.equal(repo.load(profile.learnerId).evidence.length, 1);
  assert.throws(() => validateLearningEvidence({ ...lesson, kind: 'PROJECT_RESULT' }), LearningValidationError);
  assert.throws(() => validateLearningEvidence({ ...lesson, scope: 'PHYSICAL', provenance: 'SIMULATED' }), /PHYSICAL_SCOPE/);
  assert.throws(() => validateLearningEvidence({ ...lesson, status: 'PASSED', scorePct: null }), /PASS_REQUIRES/);
  assert.throws(() => validateLearningEvidence({ ...lesson, activityId: 'unregistered-activity' }), /NOT_REGISTERED/);
  for (let index = 0; index < 245; index += 1) {
    profile = repo.upsertEvidence(profile, evaluateRamLatencyPractice({ a: { mtS: 3600, cl: 18 }, b: { mtS: 4800, cl: 40 }, selectedLower: 'A', acceptsTheoreticalLimit: true }, { ...CTX, attemptId: `cap-${index}` }), NOW);
  }
  assert.equal(profile.evidence.length, 240);
  assert.equal(repo.load(profile.learnerId).evidence.length, 240);

  const key = repo.keyFor('corrupt');
  storage.setItem(key, '{not-json');
  let message = '';
  assert.equal(repo.load('corrupt', value => { message = value; }).evidence.length, 0);
  assert.equal(storage.getItem(`${key}:quarantine`), '{not-json');
  assert.ok(message);
  storage.setItem(key, JSON.stringify({ ...emptyProfile('corrupt'), evidence: [lesson, { ...lesson, id: 'bad', scorePct: 900 }] }));
  const recovered = repo.load('corrupt', value => { message = value; });
  assert.equal(recovered.evidence.length, 1);
  assert.match(message, /cuarentena/);
});

test('Migración Tomo 01: idempotente, conserva flags y nunca acredita dominio', () => {
  const initial = emptyProfile('legacy');
  const flags = [true, false, true, false, false, false, false];
  let reads = 0;
  const checks = flags.map(value => () => { reads += 1; return value; });
  const first = projectLegacyTomo01Completions(initial, NOW, checks);
  assert.equal(first.added.length, 2);
  const second = projectLegacyTomo01Completions(first.profile, '2026-12-12T19:00:00.000Z', checks);
  assert.equal(second.added.length, 0);
  assert.equal(second.profile, first.profile);
  assert.equal(first.profile.evidence.filter(item => item.id.startsWith('legacy-lesson:')).length, 2);
  assert.ok(first.profile.evidence.every(item => item.provenance === 'UNKNOWN' && item.kind === 'LESSON_COMPLETION'));
  assert.equal(new EvoLearningEngine().evaluateCompetency('comp-hardware-topology', first.profile.evidence).status, 'COMPREHENDING');
  assert.equal(flags.filter(Boolean).length, 2);
  assert.equal(reads, 14);
});

test('Reserva técnica: 69 SHA-256 en dos lotes, sin mutación web y paths confinados', () => {
  const report = inspectArchiveReserve(path.resolve(process.cwd()));
  assert.equal(report.status, 'VERIFIED');
  assert.equal(report.entryCount, 69);
  assert.equal(report.verifiedCount, 69);
  assert.deepEqual(report.batches.map(batch => [batch.batchId, batch.entryCount, batch.verifiedCount]), [
    ['2026-12-12-foundational-cleanup-v1', 42, 42],
    ['2026-12-14-tomo01-professional-baseline-v1', 27, 27],
  ]);
  assert.equal(report.browserMutationsEnabled, false);
  const temporary = mkdtempSync(path.join(os.tmpdir(), 'evo-archive-test-'));
  try {
    mkdirSync(path.join(temporary, 'archive'), { recursive: true });
    writeFileSync(path.join(temporary, 'archive', 'manifest.json'), JSON.stringify({ schemaVersion: 'EVO_ARCHIVE_RESERVE_V1', updatedAtUtc: NOW, policy: 'test', batches: [{ batchId: 'bad', title: 'bad', archivedAtUtc: NOW, sourceHead: 'x', note: '', entries: [{ originalPath: '../escape', archivedPath: 'archive/payload', sha256: 'x', activeDisposition: 'RETIRED_FROM_ACTIVE' }] }] }));
    assert.throws(() => inspectArchiveReserve(temporary), /OUTSIDE_REPOSITORY/);
  } finally { rmSync(temporary, { recursive: true, force: true }); }
});


test('Authoring v2: proyección canónica íntegra, Tomo 04/07 correctos y MEASURED fail-closed', () => {
  const registry = createCanonicalAuthoringRegistry();
  const report = ContentValidator.validateRegistry(registry);
  assert.equal(report.isValid, true, report.errors.map(item => `${item.entityId}:${item.field}:${item.message}`).join('\n'));
  assert.deepEqual(report.warnings, []);
  assert.deepEqual(report.stats, { tomosCount: 12, chaptersCount: 160, labsCount: 70, casesCount: 0, skillsCount: 31, checksCount: 13, evidencesCount: 70 });
  const tomo01 = registry.tomos.find(item => item.id === 'tomo-01')!;
  assert.equal(tomo01.chapters.length, 9, 'A–I reemplaza las 7 unidades genéricas; Tomos 02–12 conservan 151');
  assert.equal(registry.chapters.length - tomo01.chapters.length, 151);
  assert.deepEqual(tomo01.labs.filter(lab => lab.id.startsWith('practice:tomo-01:')).map(lab => lab.id), TOMO01_PRACTICES.map(practice => practice.id));
  assert.equal(tomo01.labs.filter(lab => lab.id.startsWith('practice:lab:')).length, 0, '12 adjuntos genéricos retirados del currículo activo Tomo 01');
  assert.equal(tomo01.labs.length, 13, '9 labs A–I + 4 prácticas del ciclo causal curado');
  assert.equal(registry.labs.length - tomo01.labs.length, 57, 'prácticas de Tomos 02–12 intactas');
  assert.equal(registry.evidences.length, registry.labs.length, 'una definición de evidencia por práctica, cero logros de estudiante');
  assert.equal(registry.skills.filter(skill => skill.id.startsWith('comp-t01-')).length, 7);
  const tomo04 = registry.tomos.find(item => item.id === 'tomo-04')!;
  const tomo07 = registry.tomos.find(item => item.id === 'tomo-07')!;
  assert.equal(tomo04.title, CANONICAL_TOMES.find(item => item.id === '04')!.title);
  assert.match(tomo04.title, /Notebooks/i);
  assert.ok(tomo04.targetSkills.includes('comp-notebook-repair'));
  assert.ok(!tomo04.targetSkills.includes('comp-frametime-metrology'));
  assert.ok(tomo07.targetSkills.includes('comp-frametime-metrology'));
  assert.ok(registry.evidences.every(item => item.provenance !== 'MEASURED' && item.provenance !== 'SYSTEM_REPORTED'));
  assert.ok(registry.checks.every(item => item.checkType === 'EXTERNAL_ASSESSMENT' && item.externalAssessment));
  const tomo01Minutes = EVO_CURRICULUM.units.filter(unit => unit.moduleId === 'module:tomo-01').map(unit => unit.estimatedMinutes);
  assert.ok(tomo01Minutes.length === 9 && tomo01Minutes.every((minutes): minutes is number => typeof minutes === 'number' && minutes > 0));
  assert.equal(tomo01.estimatedHours, Math.round(tomo01Minutes.reduce((sum, minutes) => sum + minutes, 0) / 6) / 10);
  assert.equal(tomo01.estimatedHours, 17.4);
  assert.ok(registry.tomos.every(item => item.estimatedHours !== null && Number.isFinite(item.estimatedHours) && item.estimatedHours > 0));
  const withUnknownHours = structuredClone(registry); withUnknownHours.tomos[0].estimatedHours = null;
  assert.equal(ContentValidator.validateRegistry(withUnknownHours).isValid, true, 'UNKNOWN sigue representado como null, nunca como cero');

  const examples = AUTHORING_TEMPLATE_EXAMPLES;
  const tomos = structuredClone(registry.tomos);
  tomos.find(item => item.id === 'tomo-01')!.chapters.push(examples.chapter);
  tomos.find(item => item.id === 'tomo-08')!.labs.push(examples.lab);
  tomos.find(item => item.id === 'tomo-02')!.cases.push(examples.caseStudy);
  const withExamples = {
    ...registry, tomos,
    chapters: [...registry.chapters, examples.chapter],
    labs: [...registry.labs, examples.lab],
    cases: [examples.caseStudy],
    checks: [...registry.checks, ...examples.chapter.checkpoints],
    evidences: [...registry.evidences, ...examples.chapter.evidenceGenerated!, ...examples.lab.evidenceGenerated, ...examples.caseStudy.evidenceGenerated],
  };
  const examplesReport = ContentValidator.validateRegistry(withExamples);
  assert.equal(examplesReport.isValid, true, examplesReport.errors.map(item => item.message).join('\n'));
  assert.ok(!EvoContentFactory.getRegistry().chapters.some(item => item.origin === 'TEMPLATE_EXAMPLE'));

  const forged = structuredClone(withExamples);
  forged.evidences[0].provenance = 'MEASURED';
  const rejected = ContentValidator.validateRegistry(forged);
  assert.equal(rejected.isValid, false);
  assert.ok(rejected.errors.some(item => item.severity === 'CRITICAL' && /provenanceSupport/.test(item.message)));
  const fakeExample = structuredClone(withExamples);
  fakeExample.cases[0].availableEvidence[0].provenance = 'MEASURED';
  assert.equal(ContentValidator.validateRegistry(fakeExample).isValid, false);
});

test('Education navigation: los 13 bancos y sus 246 preguntas resuelven unidad, práctica y competencia reales', () => {
  const banks = [...new Map(Object.values(ALL_EXAM_BANKS).map(bank => [bank.tomoId, bank])).values()];
  assert.equal(banks.length, 13);
  let reviewed = 0;
  for (const bank of banks) {
    assert.ok(resolveExamCompetencyId(bank.tomoId), bank.tomoId);
    const continuation = resolveExamContinueTarget(bank.tomoId);
    if (bank.tomoId === 'tomo-04') assert.equal(continuation.kind, 'NONE', 'Tomo 04 no tiene lab canónico disponible');
    else assert.notEqual(continuation.kind, 'NONE', bank.tomoId);
    if (bank.tomoId !== 'vertical-hw-causal') assert.equal(examModuleId(bank.tomoId), `module:${bank.tomoId}`);
    for (const question of bank.questions) {
      const target = resolveExamReviewTarget(bank.tomoId, { chapterNumber: question.relatedChapterNumber, moduleIndex: question.relatedModuleIndex });
      assert.ok(target, `${bank.tomoId}/${question.id}`);
      assert.ok(EVO_CURRICULUM.units.some(unit => unit.id === target.unitId));
      assert.ok(target.lessonId && EVO_CURRICULUM.lessons.some(lesson => lesson.id === target.lessonId));
      assert.equal(target.openDirectReader, true, `${bank.tomoId}/${question.id} debe abrir su capítulo canónico`);
      assert.ok(target.chapterId);
      if (bank.tomoId === 'tomo-05') assert.equal(target.tomeId, '05');
      reviewed += 1;
    }
  }
  assert.equal(reviewed, 246);
  assert.equal(TOMO_01_EXAM_BANK.questions.length, 45, '30 ítems legacy → 45 V2 (+15); 18 por intento');
  assert.equal(reviewed - TOMO_01_EXAM_BANK.questions.length, 201, 'otros 12 bancos únicos permanecen intactos');
  assert.deepEqual(resolveExamContinueTarget('tomo-01'), { kind: 'PRACTICE', practiceId: 'practice:tomo-01:system-units-evidence' });
  for (const id of ['practice:lab:07a-frametime', 'practice:lab:07b-pacing']) {
    const practice = EVO_CURRICULUM.practices.find(item => item.id === id)!;
    assert.ok(practice.competencyIds.includes('comp-frametime-metrology'));
    assert.ok(!practice.competencyIds.includes('comp-memory-latency'), 'frametime/frame no es memoria RAM');
  }
  assert.deepEqual(resolveExamContinueTarget('tomo-07'), { kind: 'PRACTICE', practiceId: 'practice:lab:07a-frametime' });
  assert.equal(resolveExamReviewTarget('tomo-02', { moduleIndex: 0 })?.unitId, 'unit:tomo-02:01');
  assert.equal(resolveExamReviewTarget('tomo-05', { chapterNumber: '03' })?.unitId, 'unit:tomo-05:03');
});

test('Framework → LearningEvidence: enlace idempotente al journal, cero preservado y nunca auto-PASS', () => {
  const record: ExperimentEvidence = {
    experimentId: 'EXP-07-TEST', workspaceExperimentId: 'EVO-EXP-TEST', labId: '07a-frametime', labTitle: 'Frametime',
    tomeId: 'tomo-07', tomeNumber: '07', timestamp: NOW, mission: 'Comparar pacing', systemVariables: ['Escena fija'],
    hypothesis: 'Menor dispersión mejora el pacing dentro del escenario', controlledVariable: 'Límite de FPS', baselineValue: 22,
    experimentValue: 16.7, deltaValue: -5.3, metricKey: 'frametime_median', metricUnit: 'ms', dataOrigin: 'SIMULATED',
    originDetail: 'Serie sintética; PresentMon no ejecutado', samples: [{ runIndex: 1, timestamp: NOW, value: 16.7 }],
    medianValue: 16.7, varianceValue: 0, coefficientOfVariationPct: 0, assessmentKind: 'MODEL_CONSISTENCY', confidence: 'MEDIUM',
    confidenceRationale: 'Consistencia de modelo', interpretation: 'La serie simulada presenta menor dispersión.',
    verdict: 'MEJORA', conclusion: 'Resultado SIMULATED; validar físicamente con captura A/B.', technicalStandard: 'Frame pacing A/B',
  };
  const context = { machineId: 'CLONE-EDU-01', workspaceSessionId: 'WS-TEST', workspaceExperimentId: 'EVO-EXP-TEST' };
  const projected = projectFrameworkLearningEvidence(record, context)!;
  assert.equal(projected.status, 'COMPLETED');
  assert.equal(projected.scorePct, null);
  assert.equal(projected.experimentId, 'EVO-EXP-TEST');
  assert.equal(projected.provenance, 'SIMULATED');
  assert.equal(projected.scope, 'SIMULATED');
  assert.doesNotThrow(() => validateLearningEvidence(projected));
  const mastery = new EvoLearningEngine().evaluateCompetency('comp-frametime-metrology', [projected]);
  assert.equal(mastery.counts.practicesPassed, 0);
  assert.notEqual(mastery.status, 'DEMONSTRATED_SIMULATED');

  const storage = new MemoryStorage();
  const repo = new EvoLearningRepository(storage);
  let profile = emptyProfile('framework');
  const beforeJournal = projectFrameworkLearningEvidence({ ...record, workspaceExperimentId: undefined }, { ...context, workspaceExperimentId: null })!;
  profile = repo.upsertEvidence(profile, beforeJournal, NOW);
  profile = repo.upsertEvidence(profile, projected, NOW);
  assert.equal(profile.evidence.length, 1, 'el ID externo estable actualiza el enlace sin duplicar evidencia');
  assert.equal(profile.evidence[0].experimentId, 'EVO-EXP-TEST');

  const tampered = projectFrameworkLearningEvidence({ ...record, deltaValue: 99 }, context)!;
  assert.equal(tampered.status, 'INCONCLUSIVE');
  assert.match(tampered.error || '', /DELTA_INCONSISTENT/);
  const claimedReal = projectFrameworkLearningEvidence({ ...record, dataOrigin: 'REAL' }, context)!;
  assert.equal(claimedReal.status, 'INCONCLUSIVE');
  assert.equal(claimedReal.scope, 'NOT_APPLICABLE');
  assert.equal(claimedReal.provenance, 'UNKNOWN');
  const zeros = projectFrameworkLearningEvidence({ ...record, baselineValue: 0, experimentValue: 0, deltaValue: 0, verdict: 'SIN CAMBIO' }, context)!;
  assert.equal(zeros.status, 'COMPLETED');
  assert.equal(projectFrameworkLearningEvidence({ ...record, labId: 'lab-digital-twin', tomeNumber: '01' }, context), null, 'el ciclo Twin conserva su único adaptador');
});


test('Tomo 07A: estadística real sobre serie sintética; mediana ≠ FPS medio ≠ 1% Low ≠ P99', () => {
  const toy = summarizeFrametimeSeries([10, 10, 10, 40])!;
  assert.equal(toy.medianFrametimeMs, 10);
  assert.equal(toy.meanFrametimeMs, 17.5);
  assert.equal(toy.meanFps, 57.14);
  assert.equal(toy.onePercentLowFps, 25);
  assert.equal(toy.p99FrametimeMs, 40);
  assert.equal(toy.p99Fps, 25);
  assert.notEqual(toy.meanFps, 100); // 1000 / mediana no es el FPS medio de una serie con cola lenta.

  // N=200: el peor 1% son dos cuadros (30 y 50 ms) → 25 FPS.
  // Nearest-rank P99 es el orden 198 (20 ms) → 50 FPS: no son la misma métrica.
  const explicitTail = summarizeFrametimeSeries([...Array(197).fill(10), 20, 30, 50])!;
  assert.equal(explicitTail.frameCount, 200);
  assert.equal(explicitTail.onePercentLowFps, 25);
  assert.equal(explicitTail.p99FrametimeMs, 20);
  assert.equal(explicitTail.p99Fps, 50);
  assert.notEqual(explicitTail.onePercentLowFps, explicitTail.p99Fps);

  const singleSeries = buildSyntheticMemoryFrametimeSeries('single_module_cl30');
  const dualSeries = buildSyntheticMemoryFrametimeSeries('dual_module_cl30');
  assert.equal(singleSeries.length, 240);
  assert.deepEqual(singleSeries, buildSyntheticMemoryFrametimeSeries('single_module_cl30'));
  const single = summarizeFrametimeSeries(singleSeries)!;
  const dual = summarizeFrametimeSeries(dualSeries)!;
  assert.ok(dual.meanFps > single.meanFps);
  assert.ok(dual.onePercentLowFps > single.onePercentLowFps);
  assert.ok(dual.sampleVarianceMs2! < single.sampleVarianceMs2!);
  assert.equal(summarizeThreeWindows(dualSeries).length, 3);
  assert.ok(summarizeThreeWindows(dualSeries).every(window => window.frameCount === 80));
  assert.equal(summarizeFrametimeSeries([]), null);
  assert.equal(summarizeFrametimeSeries([10, Number.NaN]), null);
  assert.equal(summarizeFrametimeSeries([10, 0]), null);
  assert.throws(() => buildSyntheticMemoryFrametimeSeries('dual_module_cl30', 4), /FRAME_COUNT/);
});


test('Assessment thresholds: frontera exacta 70/74/75 y tier coherente con el banco', () => {
  const source = TOMO_01_EXAM_BANK.questions.find(question => question.type === 'SINGLE_CHOICE')!;
  const bankForThreshold = (passingScorePercent: number): ExamBank => ({
    ...TOMO_01_EXAM_BANK, passingScorePercent, questionsPerAttempt: 100,
    questions: Array.from({ length: 100 }, (_, index) => ({ ...source, id: `boundary-${index}`, questionNumber: index + 1 })),
  });
  const gradeAt = (threshold: number, correct: number) => {
    const bank = bankForThreshold(threshold);
    const answers = perfectAnswers(bank.questions.slice(0, correct));
    return gradeExamQuestions(bank, bank.questions, answers);
  };
  assert.equal(gradeAt(70, 69).passed, false);
  assert.equal(gradeAt(70, 70).passed, true);
  const at74 = gradeAt(75, 74);
  assert.equal(at74.passed, false);
  assert.equal(at74.tier, 'NEAR_PASS');
  const at75 = gradeAt(75, 75);
  assert.equal(at75.passed, true);
  assert.equal(at75.tier, 'THEORY_VERIFIED');
  assert.equal(gradeAt(Number.NaN, 100).passed, false, 'umbral inválido nunca aprueba por fallback');
});

test('Canonical tool router: calculadora directa/evento global sin paywall y Twin sin navegación forzada', () => {
  const calls: string[] = [];
  assert.equal(executeToolById('med-latency-calc', {
    setCurrentView: view => calls.push(`view:${view}`),
    openLatencyCalculator: () => calls.push('latency-modal'),
  }), true);
  assert.deepEqual(calls, ['latency-modal']);

  calls.length = 0;
  const previousWindow = (globalThis as { window?: unknown }).window;
  const events: string[] = [];
  (globalThis as any).window = { dispatchEvent: (event: Event) => { events.push(event.type); return true; } };
  try {
    assert.equal(executeToolById('med-latency-calc', {
      setCurrentView: view => calls.push(`unexpected-view:${view}`),
      setActiveLabPanel: panel => calls.push(`unexpected-panel:${panel}`),
    }), true);
    assert.deepEqual(calls, []);
    assert.deepEqual(events, ['evo_open_latency_calc']);
  } finally {
    if (previousWindow === undefined) delete (globalThis as any).window;
    else (globalThis as any).window = previousWindow;
  }
  assert.equal(executeToolById('med-latency-calc', { setCurrentView: () => calls.push('unexpected-ssr-view') }), false);

  calls.length = 0;
  assert.equal(executeToolById('inv-digital-twin', {
    setCurrentView: view => calls.push(`unexpected-view:${view}`),
    openDigitalTwin: () => calls.push('twin'),
  }), true);
  assert.deepEqual(calls, ['twin']);
  assert.equal(executeToolById('not-a-tool', { setCurrentView: () => undefined }), false);
});


test('Aliases históricos hw-01…06 y frametime resuelven un único destino canónico', () => {
  const expectations: Array<[string, string[]]> = [
    ['hw-01', ['discovery']],
    ['hw-02', ['panel:sandbox', 'view:hotswap-lab']],
    ['hw-03', ['panel:hardware', 'view:hotswap-lab']],
    ['hw-04', ['latency']],
    ['hw-05', ['panel:telemetry', 'view:hotswap-lab']],
    ['hw-06', ['panel:hardware', 'view:hotswap-lab']],
    ['med-frametime-analyzer', ['frametime']],
  ];
  for (const [alias, expected] of expectations) {
    const calls: string[] = [];
    assert.equal(executeToolById(alias, {
      setCurrentView: view => calls.push(`view:${view}`), setActiveLabPanel: panel => calls.push(`panel:${panel}`),
      setShowDiscoveryModal: open => { if (open) calls.push('discovery'); }, openLatencyCalculator: () => calls.push('latency'),
      openFrametimeAnalyzer: () => calls.push('frametime'),
    }), true, alias);
    assert.deepEqual(calls, expected, alias);
    assert.equal(resolveCanonicalToolId(alias), alias.startsWith('hw-') ? expected[0] === 'latency' ? 'med-latency-calc' : EVO_LEGACY_TOOL_ID_ALIASES[alias] : alias);
  }
  const fallback: string[] = [];
  assert.equal(executeToolById('trans-hw-01', { setCurrentView: view => fallback.push(view), setCampusSection: section => fallback.push(section) }), false);
  assert.deepEqual(fallback, ['world-map', 'herramientas']);
});

test('Editorial deep links: las 151 unidades de Tomos 02–12 coinciden con capítulos reales y fail-closed ante IDs ajenos', () => {
  const datasets: Record<string, readonly EditorialChapterIdentity[]> = {
    '02': TOMO_02_MODULES, '03': TOMO_03_MODULES, '04': TOMO_04_MODULES,
    '05': TOMO_05_CHAPTERS, '06': TOMO_06_CHAPTERS, '07': TOMO_07_CHAPTERS,
    '08': TOMO_08_MODULES, '09': TOMO_09_CHAPTERS, '10': TOMO_10_CHAPTERS,
    '11': TOMO_11_CHAPTERS, '12': TOMO_12_CHAPTERS,
  };
  const firstPages: Record<string, number> = { '02': 7, '03': 4, '04': 4, '08': 4 };
  let checked = 0;
  for (const [tomeId, chapters] of Object.entries(datasets)) {
    const module = EVO_CURRICULUM.modules.find(item => item.tomeId === tomeId)!;
    for (const unitId of module.unitIds) {
      const unit = EVO_CURRICULUM.units.find(item => item.id === unitId)!;
      const index = resolveEditorialChapterIndex(chapters, unit.sourceChapterId);
      assert.ok(index >= 0, `${unit.id} → ${unit.sourceChapterId}`);
      assert.equal(chapters[index].id, unit.sourceChapterId);
      if (firstPages[tomeId]) assert.equal(resolveEditorialModulePage(chapters, unit.sourceChapterId, firstPages[tomeId]), firstPages[tomeId] + index);
      checked += 1;
    }
  }
  assert.equal(checked, 151);
  assert.equal(resolveEditorialChapterIndex(TOMO_05_CHAPTERS, '03'), 2);
  assert.equal(resolveEditorialChapterIndex(TOMO_05_CHAPTERS, 't07-c01'), -1, 'un ID de otro tomo no cae en capítulo 01');
  assert.equal(resolveEditorialChapterIndex(TOMO_05_CHAPTERS, 'missing'), -1);
  assert.equal(resolveEditorialModulePage(TOMO_08_MODULES, 'missing', 4), null);
});


test('School levels 0–8: disponibilidad editorial, estudio, teoría y dominio permanecen separados', () => {
  const emptyEvaluations = new EvoLearningEngine().evaluateAll(emptyProfile(), []);
  const evaluate = (levelNumber: number, extra: Partial<Parameters<typeof evaluateSchoolLevelProgress>[0]> = {}) => evaluateSchoolLevelProgress({
    level: EVO_SCHOOL_LEVELS.find(item => item.levelNumber === levelNumber)!,
    curriculum: EVO_CURRICULUM, allEvidence: [], evaluations: emptyEvaluations, ...extra,
  });
  assert.equal(evaluate(0).statusLabel, 'GUÍA PENDIENTE');
  assert.equal(evaluate(0, { introSeen: true }).statusLabel, 'GUÍA VISTA');
  let totalUnits = 0;
  for (let levelNumber = 1; levelNumber <= 8; levelNumber += 1) {
    const state = evaluate(levelNumber);
    assert.equal(state.statusLabel, 'DISPONIBLE', `N${levelNumber}`);
    assert.ok(state.totalUnits > 0);
    assert.equal(state.availableUnits, state.totalUnits);
    totalUnits += state.totalUnits;
  }
  assert.equal(evaluate(1).totalUnits, 9, 'Nivel 1 adopta las nueve unidades A–I');
  assert.equal(totalUnits, 160);
  assert.equal(totalUnits - evaluate(1).totalUnits, 151, 'unidades de niveles 2–8 sin drift');

  const bootOnly = evaluate(2, { hasLegacyActivity: true });
  assert.equal(bootOnly.statusLabel, 'EN CURSO');
  assert.equal(bootOnly.studiedUnits, 0);
  assert.equal(bootOnly.passedExamTomos, 0);
  assert.equal(bootOnly.tomeCount, 2, 'BootLab no completa Tomo 02 + Tomo 08');

  const level4 = EVO_SCHOOL_LEVELS.find(item => item.levelNumber === 4)!;
  const modules = EVO_CURRICULUM.modules.filter(module => module.tomeId && level4.tomos.includes(module.tomeId));
  const units = EVO_CURRICULUM.units.filter(unit => modules.some(module => module.id === unit.moduleId));
  const lessons = units.map(unit => lessonEvidence(unit.lessonIds[0]));
  const exams = level4.tomos.map(tomeId => {
    const bank = ALL_EXAM_BANKS[`tomo-${tomeId}`];
    const seed = `LEVEL-4-${tomeId}`;
    const prepared = prepareExamAttempt(bank, seed);
    const answers = perfectAnswers(prepared.questions);
    const grading = gradeExamQuestions(bank, prepared.questions, answers);
    return examAttemptEvidence({
      id: `level4-${tomeId}`, tomoId: bank.tomoId, tomoNumber: tomeId, timestamp: NOW, formattedDate: NOW,
      attemptNumber: 1, score: grading.correctCount, totalQuestions: grading.total, percentage: grading.percentage!, tier: grading.tier,
      passed: grading.passed, categoryBreakdown: grading.categoryBreakdown, incorrectQuestionIds: [], attemptSeed: seed,
      bankVersion: bank.version || '1.0.0-legacy', questionIds: prepared.questions.map(question => question.id),
      userAnswers: Object.values(answers), assessmentScope: 'COMPREHENSION_ONLY',
    }, EVO_CURRICULUM);
  });
  assert.ok(exams.every(item => item.status === 'PASSED'));
  const theory = evaluate(4, { allEvidence: [...lessons, ...exams] });
  assert.equal(theory.statusLabel, 'TEORÍA REGISTRADA');
  assert.equal(theory.studiedUnits, theory.totalUnits);
  assert.equal(theory.passedExamTomos, 2);
  assert.equal(theory.demonstratedCompetencies, 0);

  const competencyIds = [...new Set(modules.flatMap(module => module.competencyIds))];
  const simulatedEvaluations = { ...emptyEvaluations };
  competencyIds.forEach(id => { simulatedEvaluations[id] = { ...emptyEvaluations[id], status: 'DEMONSTRATED_SIMULATED', scope: 'SIMULATED' }; });
  assert.equal(evaluate(4, { allEvidence: [...lessons, ...exams], evaluations: simulatedEvaluations }).statusLabel, 'DEMOSTRADO · SIM');
  const realEvaluations = { ...emptyEvaluations };
  competencyIds.forEach(id => { realEvaluations[id] = { ...emptyEvaluations[id], status: 'VALIDATED_REAL', scope: 'PHYSICAL' }; });
  assert.equal(evaluate(4, { allEvidence: [...lessons, ...exams], evaluations: realEvaluations }).statusLabel, 'VALIDADO REAL');

  const partialCurriculum = structuredClone(EVO_CURRICULUM);
  partialCurriculum.units.find(unit => unit.id === units[0].id)!.availability = 'PLANNED';
  assert.equal(evaluateSchoolLevelProgress({ level: level4, curriculum: partialCurriculum, allEvidence: [], evaluations: emptyEvaluations }).statusLabel, 'EDICIÓN PARCIAL');
});
