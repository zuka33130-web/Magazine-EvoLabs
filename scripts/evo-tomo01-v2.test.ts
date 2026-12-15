import test from 'node:test';
import assert from 'node:assert/strict';
import { EVO_CURRICULUM } from '../src/education/curriculumBlueprint.ts';
import { EvoCurriculumEngine } from '../src/education/curriculumEngine.ts';
import { EvoLearningEngine } from '../src/education/learningEngine.ts';
import { EvoLearningRepository, validateLearningEvidence } from '../src/education/learningRepository.ts';
import { examAttemptEvidence, gradeExamQuestions, prepareExamAttempt } from '../src/education/assessmentEngine.ts';
import { TOMO_01_EXAM_BANK } from '../src/components/exam/data/tomo01ExamData.ts';
import type { ExamAttemptRecord, ExamQuestion, UserExamAnswer } from '../src/components/exam/types.ts';
import { EVO_EDUCATION_SCHEMA_VERSION, type LearnerProfile, type LearningEvidence } from '../src/education/contracts.ts';
import { TOMO01_JOURNEY, TOMO01_PRACTICES, TOMO_01_MODULES, TOMO_01_PROJECT_ID } from '../src/education/tomo01/tomo01Pack.ts';
import { TOMO01_LABS, createSimulatedLabScenario, getTomo01Lab, type Tomo01LabDefinition, type Tomo01LabResponse } from '../src/education/tomo01/labDefinitions.ts';
import { createTomo01LabEvidence, prepareTomo01LabAttempt, replayTomo01LabEvidence } from '../src/education/tomo01/labEngine.ts';
import { resolveRealLabScenario } from '../src/education/tomo01/realLabAdapter.ts';
import { replayTomo01LessonCheck, submitTomo01LessonCheck } from '../src/education/tomo01/lessonCheckEngine.ts';
import { createTomo01CapstoneEvidence, replayTomo01CapstoneEvidence, type Tomo01CapstoneSubmission } from '../src/education/tomo01/capstoneEngine.ts';
import { createDefaultTomo01Journey, evaluateTomo01Progress, sanitizeTomo01Journey } from '../src/education/tomo01/journeyEngine.ts';
import { isTomo01EvidenceValid } from '../src/education/tomo01/evidenceReplay.ts';
import { normalizeHardwarePayload } from '../src/evoDataCore/normalization/hardwareNormalizer.ts';
import type { SystemSnapshot } from '../src/evoDataCore/types/system.types.ts';
import {
  candidatesFromDataCore, createEmptyTechnicalPassportV2, evaluateTechnicalPassportReadiness,
  justifyUnknownPassportFields, loadTechnicalPassportV2, mergeTechnicalPassportV2,
  migrateLegacyPassportV2, passportContentHash, passportV2ToChapterSpecs,
  saveTechnicalPassportV2, sanitizeTechnicalPassportV2, TECHNICAL_PASSPORT_V2_KEY,
} from '../src/services/technicalPassportV2.ts';
import {
  CHAPTER_SPECS_STORAGE_KEY, IMPORTED_HARDWARE_STORAGE_KEY, PHYSICAL_PASSPORT_STORAGE_KEY,
  saveImportedHardwareRecord, savePhysicalHardwarePassport, type HardwareRecordStorage,
} from '../src/services/hardwareRecordStorage.ts';
import { hydrateSector00FromPassportV2, loadUnifiedChapterSpecs, passportV2ToLegacyEvidenceMap, saveSector00MissionToPassportV2, saveUnifiedChapterSpecs } from '../src/services/passportCompatibility.ts';
import { hashReportPayload } from '../src/services/reportIntegrity.ts';
import { isTomo01ExamPassed } from '../src/utils/tomo01Progress.ts';
import { buildTomo01TutorLocation } from '../src/education/tomo01/tutorGuidance.ts';
import type { Tomo01LearningProjection } from '../src/education/tomo01/learningProjection.ts';
import { EvoSkillGraphService } from '../src/services/evoSkillGraph.ts';
import { EvoEvidenceEngine } from '../src/services/evoEvidenceEngine.ts';
import { EvoAdaptivePathService } from '../src/services/evoAdaptivePath.ts';
import { parseFrametimeCsv } from '../src/components/tools/EvoFrametimeAnalyzer.tsx';
import { EvoTechnicalIdentityEngine } from '../src/services/evoTechnicalIdentityEngine.ts';
import { createTomo01LessonAppliedEvidence } from '../src/education/tomo01/lessonAppliedEngine.ts';
import { getTomo01LessonApplied } from '../src/education/tomo01/lessonAppliedDefinitions.ts';
import { TOMO01_LAB_EXPERIMENTS, defaultLabParameters, requiredLabRunConditions } from '../src/education/tomo01/labExperimentDefinitions.ts';
import { createTomo01LabExperimentEvidence, executeTomo01LabRun, expectedLabExperimentEffect, expectedLabExperimentObservation, replayTomo01LabExperimentEvidence, type LabExperimentResponses, type Tomo01RealInventoryBinding } from '../src/education/tomo01/labExperimentEngine.ts';
import { projectRealInventoryExperiment } from '../src/education/tomo01/realLabAdapter.ts';
import { createTomo01CapstoneV2Evidence, expectedTomo01CapstoneArm, projectTomo01CapstoneV2Chain, replayTomo01CapstoneV2Evidence, TOMO01_CAPSTONE_CAUSAL_SEQUENCE, TOMO01_CAPSTONE_HANDOFF_IDS, TOMO01_CAPSTONE_INVALIDATOR_IDS, type Tomo01CapstoneV2Submission } from '../src/education/tomo01/capstoneV2Engine.ts';
import { isTomo01EvidenceCurrentEligible } from '../src/education/tomo01/evidenceReplay.ts';


const NOW = '2026-12-14T12:00:00.000Z';
const NOW_MS = Date.parse(NOW);
const iso = (offset = 0) => new Date(NOW_MS + offset).toISOString();
const clone = <T,>(value: T): T => structuredClone(value);

class MemoryStorage implements HardwareRecordStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
}

const synthesis: Record<string, string> = {
  A: '500 GB equivalen a 465,66 GiB. Los 81 °C pertenecen al Twin simulado y la temperatura física permanece UNKNOWN hasta contar con sensor admisible.',
  B: 'El uso y la ocupación altos no garantizan GHz ni frecuencia de reloj sostenida: el límite térmico redujo throughput. En el retest con flujo restaurado se recuperó rendimiento.',
  C: 'El tCAS total parcial es teórico; 6400 MT/s implica mayor ancho de banda aunque CL y latencia varían. Committed alto exige revisar proceso, Available y pagefile sin confundirlos.',
  D: 'El promedio de la ventana es 46,95 FPS pero p95=40 ms en los percentiles. Hay compilación de shader y streaming con E/S de disco que explican pausas.',
  E: 'El patrón 4 KiB con IOPS da 102,4 MB/s. La copia sale de caché SLC sostenida; ante alerta SMART warning se prioriza backup, respaldo y copiar datos.',
  F: 'La bifurcación PCIe x8/x8 coincide con el manual y mediré con benchmark. Secure Boot capable con soporte no equivale a enabled: está deshabilitado off.',
  G: 'La captura suma 16 GiB. ConfiguredClockSpeed y clock del B1 quedan UNKNOWN. AdapterRAM no certifica VRAM y toda procedencia es SIMULATED del fixture.',
  H: 'La mediana baja de 111,5 s a 96 s, mejora 13,9%. El mecanismo térmico de temperatura y reloj se verifica con retest A5 control reproducido en clon SIMULATED; con driver confusor sería INCONCLUSO.',
  I: 'Comienzo con proxy y evalúo 32 GiB RAM como alternativa. Exijo p95≤2000 ms en 5 retests y réplicas. El alcance es SIMULATED y transfiere al Tomo 02 Windows kernel.',
};

function correctResponses(lab: Tomo01LabDefinition, scenario = createSimulatedLabScenario(lab)): Record<string, Tomo01LabResponse> {
  return Object.fromEntries(lab.tasks.map(task => [task.id, task.kind === 'NUMERIC'
    ? task.formulaKey === 'ramTotalGiB' ? Number(scenario.values.ramTotalBytes) / (1024 ** 3) : task.formulaKey === 'cpuThreads' ? Number(scenario.values.cpuThreads) : Number(task.expected)
    : task.kind === 'CHOICE' ? task.correctOptionId : task.kind === 'MULTI' ? [...task.correctOptionIds] : synthesis[lab.moduleCode]]));
}
function passingLab(lab: Tomo01LabDefinition, scenario = createSimulatedLabScenario(lab), seed = `test-seed:${lab.id}`): LearningEvidence {
  const prepared = prepareTomo01LabAttempt(lab, scenario, seed);
  return createTomo01LabEvidence({ lab, scenario, prepared, responses: correctResponses(lab, scenario), workspaceSessionId: 'WS-T01-TEST', nowUtc: NOW });
}
function perfectAnswers(questions: ExamQuestion[]): Record<string, UserExamAnswer> {
  return Object.fromEntries(questions.map(question => [question.id, question.type === 'SEQUENCE'
    ? { questionId: question.id, orderedStepIds: [...(question.sequenceSteps || [])].sort((a, b) => a.correctIndex - b.correctIndex).map(step => step.id) }
    : { questionId: question.id, selectedOptionIds: (question.options || []).filter(option => option.isCorrect).map(option => option.id) }]));
}
function passingExamRecord(attemptSeed = 'tomo-01:v2-journey-test'): ExamAttemptRecord {
  const prepared = prepareExamAttempt(TOMO_01_EXAM_BANK, attemptSeed);
  const answers = perfectAnswers(prepared.questions);
  const grading = gradeExamQuestions(TOMO_01_EXAM_BANK, prepared.questions, answers);
  return {
    id: 'attempt-t01-v2-test', tomoId: 'tomo-01', tomoNumber: '1', timestamp: NOW, formattedDate: NOW,
    attemptNumber: 1, score: grading.correctCount, totalQuestions: grading.total, percentage: grading.percentage!, tier: grading.tier,
    passed: grading.passed, categoryBreakdown: grading.categoryBreakdown, incorrectQuestionIds: grading.incorrectQuestionIds, attemptSeed,
    bankVersion: TOMO_01_EXAM_BANK.version, questionIds: prepared.questions.map(question => question.id),
    userAnswers: prepared.questions.map(question => answers[question.id]), assessmentScope: 'COMPREHENSION_ONLY',
  };
}
function passingExam(): LearningEvidence {
  const evidence = examAttemptEvidence(passingExamRecord(), EVO_CURRICULUM);
  assert.equal(evidence.status, 'PASSED'); assert.equal(evidence.scorePct, 100); assert.equal(evidence.artifact?.replayVerified, true);
  return evidence;
}
function readyPassport() { return justifyUnknownPassportFields(createEmptyTechnicalPassportV2(NOW), 'Preview sin agente Windows físico conectado; ningún campo fue observado.', NOW); }
function validCapstoneSubmission(passport = readyPassport()): Tomo01CapstoneSubmission {
  return {
    passport, systemModel: 'CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS', primaryLimit: 'RAM_COMMIT_PRESSURE', contributingResources: ['RAM', 'STORAGE'],
    optionA: 'PROXY_WORKFLOW', optionB: 'COMPATIBLE_RAM_UPGRADE', unknownPolicy: 'PRESERVE_AND_VERIFY', acceptanceP95Ms: 2000,
    retestSamples: 5, rollback: 'SNAPSHOT_AND_BASE_PROFILE', nextTomo02: 'BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS', acceptsScopeLimit: true,
    rationale: 'Para edición 4K en el timeline y streaming propongo proxy y RAM compatible. Conservo Pasaporte, evidencia, procedencia y UNKNOWN. Haré retest A/B con p95 y criterio de aceptación. El alcance es SIMULATED, no físico real, y continúa al Tomo 02 Windows kernel y drivers.',
  };
}
function studyEvidence(lessonId: string): LearningEvidence {
  const lesson = EVO_CURRICULUM.lessons.find(item => item.id === lessonId)!;
  return {
    id: `lesson:${lessonId}`, activityId: lessonId, kind: 'LESSON_COMPLETION', status: 'COMPLETED', scorePct: null,
    competencyIds: lesson.competencyIds, provenance: 'USER_ENTERED', scope: 'NOT_APPLICABLE', observedAtUtc: NOW,
    source: 'test:tomo01-study', verificationMethod: 'EXPLICIT_STUDY_COMPLETION', machineId: null,
    workspaceSessionId: 'WS-T01-TEST', experimentId: null,
    artifact: { delivery: lesson.delivery, note: 'Estudio registrado; no acredita dominio por sí solo.' }, error: null,
  };
}
function passingApplied(lessonId: string): LearningEvidence {
  const lesson = EVO_CURRICULUM.lessons.find(item => item.id === lessonId)!;
  const definition = getTomo01LessonApplied(lessonId)!;
  return createTomo01LessonAppliedEvidence({ lesson, mode: 'INTERMEDIATE', workspaceSessionId: 'WS-T01-TEST', attemptSeed: `applied:${lessonId}`, nowUtc: NOW, responses: {
    observationOptionId: definition.observation.correctOptionId,
    exerciseResponse: definition.exercise.kind === 'NUMERIC' ? definition.exercise.expected : [...definition.exercise.correctOptionIds],
    transferOptionId: definition.transfer.correctOptionId,
  } });
}
function passingExperiment(moduleCode: string, options: { parameters?: Record<string, any>; responses?: Partial<LabExperimentResponses>; realBinding?: Tomo01RealInventoryBinding | null; seed?: string } = {}): LearningEvidence {
  const definition = TOMO01_LAB_EXPERIMENTS.find(item => item.moduleCode === moduleCode)!;
  const protocolSeed = options.seed || `experiment:${moduleCode}:persistent-suite-seed`;
  const parameters = { ...(options.realBinding?.parameters || defaultLabParameters(definition, 'A')), ...options.parameters };
  const runs = requiredLabRunConditions(definition).map((condition, index) => executeTomo01LabRun(definition, condition, options.parameters || options.realBinding ? parameters : defaultLabParameters(definition, condition.startsWith('B') ? 'B' : condition === 'C' ? 'C' : 'A'), protocolSeed, index));
  const responses: LabExperimentResponses = {
    evidenceMetricIds: [...definition.requiredEvidenceMetricIds], effectValue: expectedLabExperimentEffect(definition, runs),
    observationId: expectedLabExperimentObservation(definition, runs), hypothesisId: definition.hypotheses.correctOptionId,
    decisionId: definition.decision.correctOptionId, recoveryId: definition.recovery.correctOptionId,
    nextEvidenceId: definition.nextEvidence.correctOptionId, scopeOptionId: options.realBinding ? 'REAL_INVENTORY_ONLY' : 'SIMULATION_BOUNDED', ...options.responses,
  };
  return createTomo01LabExperimentEvidence({ labId: definition.labId, protocolSeed, runs, responses, realBinding: options.realBinding, workspaceSessionId: 'WS-T01-TEST', nowUtc: NOW });
}
function currentLessonEvidence() {
  const lessons = EVO_CURRICULUM.lessons.filter(item => item.id.startsWith('lesson:tomo-01:'));
  return {
    studies: lessons.map(item => studyEvidence(item.id)),
    checks: lessons.map(lesson => submitTomo01LessonCheck(lesson, lesson.knowledgeCheck!.correctOptionId, { workspaceSessionId: 'WS-T01-TEST', attemptSeed: `journey:${lesson.id}`, nowUtc: NOW })),
    applied: lessons.map(item => passingApplied(item.id)),
  };
}
function validCapstoneV2Submission(passport: ReturnType<typeof readyPassport>, labs: LearningEvidence[], exam: LearningEvidence): Tomo01CapstoneV2Submission {
  const labEvidenceByModule = Object.fromEntries(TOMO01_LAB_EXPERIMENTS.map((definition, index) => [definition.moduleCode, labs[index].id])) as Tomo01CapstoneV2Submission['labEvidenceByModule'];
  const chain = projectTomo01CapstoneV2Chain({ labEvidenceByModule, examEvidenceId: exam.id }, [...labs, exam]);
  const readout = chain.labIReadout!; const arm = expectedTomo01CapstoneArm(readout);
  return {
    passport, labEvidenceByModule, examEvidenceId: exam.id, systemModel: 'CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS',
    causalSequence: [...TOMO01_CAPSTONE_CAUSAL_SEQUENCE], invalidatorIds: [...TOMO01_CAPSTONE_INVALIDATOR_IDS], falsificationId: 'CONTROLLED_CONTRADICTION',
    baselineP95Ms: readout.baselineP95Ms, proxyP95Ms: readout.proxyP95Ms, ramP95Ms: readout.ramP95Ms, returnP95Ms: readout.returnP95Ms,
    acceptanceP95Ms: readout.acceptanceP95Ms, retestSamples: readout.retestSamples, recommendedArm: arm.recommended, secondaryPlan: arm.secondary,
    unknownPolicy: 'PRESERVE_AND_VERIFY', rollback: 'SNAPSHOT_AND_BASE_PROFILE', nextTomo02: 'BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS',
    handoffChecklist: [...TOMO01_CAPSTONE_HANDOFF_IDS], acceptsScopeLimit: true,
    handoffNote: 'Entrego la cadena A–I, criterio p95, retorno A2 y UNKNOWN visibles; continúa diagnóstico Windows en Tomo 02.',
  };
}
function completeCurrentChain() {
  const passport = readyPassport(); const project = EVO_CURRICULUM.projects.find(item => item.id === TOMO_01_PROJECT_ID)!;
  const lessons = currentLessonEvidence(); const labs = TOMO01_LAB_EXPERIMENTS.map(item => passingExperiment(item.moduleCode)); const exam = passingExam();
  const priorEvidence = [...lessons.studies, ...lessons.checks, ...lessons.applied, ...labs, exam];
  const capstone = createTomo01CapstoneV2Evidence({ project, submission: validCapstoneV2Submission(passport, labs, exam), priorEvidence, workspaceSessionId: 'WS-T01-TEST', attemptSeed: 'capstone-v2-complete', nowUtc: NOW });
  return { passport, project, ...lessons, labs, exam, capstone, priorEvidence };
}

function makeRawMachine(overrides: Record<string, any> = {}) {
  return {
    protocol: 'EVO_LOCAL_AGENT_V1', source: 'WINDOWS_CIM_WMI_DIRECT', provenance: 'AGENT_REPORTED', overallProvenance: 'AGENT_REPORTED',
    timestamp: NOW, machineId: 'MCH-WIN-0123456789abcdef', machineIdentity: { kind: 'CIM_HASH', stable: true, provenance: 'AGENT_REPORTED' },
    cpu: { name: 'Synthetic 8C CPU', numberOfCores: 8, numberOfLogicalProcessors: 16, socketDesignation: 'AM5', architecture: 'x64', provenance: 'AGENT_REPORTED' },
    ram: {
      totalCapacityGB: 16, totalCapacityBytes: 16 * 1024 ** 3, modulesCount: 2, type: 'DDR5', channels: 0, provenance: 'AGENT_REPORTED',
      modules: [
        { capacityGB: 8, capacityBytes: 8 * 1024 ** 3, configuredClockSpeedMhz: 5600, speedMhz: 4800, deviceLocator: 'DIMM_A1', memoryTypeStr: 'DDR5', provenance: 'AGENT_REPORTED' },
        { capacityGB: 8, capacityBytes: 8 * 1024 ** 3, configuredClockSpeedMhz: 0, speedMhz: 4800, deviceLocator: 'DIMM_B1', memoryTypeStr: 'DDR5', provenance: 'AGENT_REPORTED' },
      ],
    },
    gpu: [{ name: 'Synthetic GPU', driverVersion: '1.2.3', isDedicated: true, adapterRAM_GB: 16, vramReliable: true, provenance: 'AGENT_REPORTED' }],
    primaryGpu: { name: 'Synthetic GPU', driverVersion: '1.2.3', isDedicated: true, adapterRAM_GB: 16, vramReliable: true, provenance: 'AGENT_REPORTED' },
    storage: [{ model: 'Synthetic NVMe', interfaceType: 'NVMe', mediaType: 'SSD', sizeGB: 1000, storageType: 'NVMe M.2', provenance: 'AGENT_REPORTED' }],
    motherboard: { manufacturer: 'Synthetic Board Co', product: 'B650 TEST', version: '1.0', provenance: 'AGENT_REPORTED' },
    bios: { vendor: 'UEFI TEST', version: '1.0', releaseDate: '2026-01-01', provenance: 'AGENT_REPORTED' },
    os: { caption: 'Windows 11 Pro', version: '10.0.26100', buildNumber: '26100', osArchitecture: '64-bit', lastBootUpTime: iso(-3600000), provenance: 'AGENT_REPORTED' },
    network: [], ...overrides,
  };
}
function makeRealSnapshot(raw = makeRawMachine()): SystemSnapshot {
  const hardware = normalizeHardwarePayload(raw, { sessionId: 'SESSION-T01', sequence: 7, nowMs: NOW_MS });
  return {
    snapshotId: 'SNAP-T01-REAL-TEST', sessionId: 'SESSION-T01', sequence: 7, capturedAtUtc: NOW,
    agentStatus: 'CONNECTED_PAIRED', agentHealth: { isWindows: true } as any, hardware,
    telemetry: { agentSessionId: 'AGENT-SESSION-T01' } as any, processes: null, network: null, services: null,
    errors: { hardware: null, telemetry: null, processes: null, network: null, services: null },
    stats: { totalFields: 0, validFields: 0, unknownFields: 0, errorFields: 0, totalSamplesCaptured: 0, provenanceBreakdown: {} as any, canonicalProvenanceBreakdown: {} as any },
  };
}

test('Tomo 01 V2: pack A–I completo, nueve labs enlazados y currículo auditable', () => {
  const engine = new EvoCurriculumEngine(EVO_CURRICULUM);
  const audit = engine.audit();
  assert.equal(audit.valid, true, audit.errors.join('\n'));
  assert.equal(TOMO_01_MODULES.length, 9);
  assert.equal(TOMO01_LABS.length, 9);
  assert.equal(TOMO01_PRACTICES.length, 9);
  const lessons = EVO_CURRICULUM.lessons.filter(item => item.id.startsWith('lesson:tomo-01:'));
  assert.equal(lessons.length, 18);
  for (const lesson of lessons) {
    assert.ok(lesson.knowledgeCheck && lesson.content?.sections?.length && lesson.content.diagram && lesson.content.workedExample && lesson.content.caseStudy && lesson.content.references?.length, lesson.id);
    assert.ok(lesson.content.references!.every(ref => ref.accessedAtUtc.startsWith('2026-12-14')), `${lesson.id}: access date`);
  }
  for (const lab of TOMO01_LABS) {
    const practice = TOMO01_PRACTICES.find(item => item.id === lab.id)!;
    assert.ok(practice, lab.id); assert.deepEqual(practice.competencyIds, lab.competencyIds);
    assert.equal(lab.tasks.reduce((sum, task) => sum + task.points, 0), 100);
    assert.equal(lab.passingScorePct, 80);
  }
  assert.equal(TOMO01_JOURNEY.filter(step => step.kind === 'LESSON').length, 18);
  assert.equal(TOMO01_JOURNEY.filter(step => step.kind === 'LAB').length, 9);
  assert.equal(TOMO_01_EXAM_BANK.questions.length, 45);
});

test('Proyección clásica de examen: flags legacy y ≥70% no aprueban; sólo banco V2 ≥80% con replay íntegro', () => {
  const storage = new MemoryStorage();
  const oldWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: globalThis });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    for (const flag of ['evo_labs_tomo_theory_verified_tomo-01', 'evo_theory_verified_01', 'evo_tomo01_completed']) storage.setItem(flag, 'true');
    assert.equal(isTomo01ExamPassed(), false, 'editable historical booleans are not proof');

    const seed = 'tomo-01:v2-seventy-percent-regression';
    const prepared = prepareExamAttempt(TOMO_01_EXAM_BANK, seed);
    const answers = perfectAnswers(prepared.questions);
    for (const question of prepared.questions.slice(0, 5)) {
      if (question.type === 'SEQUENCE') {
        const order = [...answers[question.id].orderedStepIds!]; [order[0], order[1]] = [order[1], order[0]];
        answers[question.id] = { questionId: question.id, orderedStepIds: order };
      } else {
        const wrong = question.options!.find(option => !option.isCorrect)!;
        answers[question.id] = { questionId: question.id, selectedOptionIds: [wrong.id] };
      }
    }
    const grading = gradeExamQuestions(TOMO_01_EXAM_BANK, prepared.questions, answers);
    assert.equal(grading.correctCount, 13); assert.equal(grading.percentage, 72);
    const seventy: ExamAttemptRecord = { ...passingExamRecord(seed), id: 'attempt-72', score: grading.correctCount, percentage: grading.percentage!, tier: grading.tier,
      passed: true, categoryBreakdown: grading.categoryBreakdown, incorrectQuestionIds: grading.incorrectQuestionIds, userAnswers: prepared.questions.map(question => answers[question.id]) };
    storage.setItem('evo_labs_exam_history_tomo-01', JSON.stringify([seventy]));
    assert.equal(examAttemptEvidence(seventy, EVO_CURRICULUM).artifact?.replayVerified, true);
    assert.equal(examAttemptEvidence(seventy, EVO_CURRICULUM).status, 'FAILED');
    assert.equal(isTomo01ExamPassed(), false, '72% must not inherit the retired 70% threshold');

    const valid = passingExamRecord('tomo-01:v2-projection-valid');
    const tampered = clone(valid);
    if (tampered.userAnswers![0].orderedStepIds) tampered.userAnswers![0].orderedStepIds.reverse();
    else tampered.userAnswers![0].selectedOptionIds = [];
    storage.setItem('evo_labs_exam_history_tomo-01', JSON.stringify([tampered]));
    assert.equal(isTomo01ExamPassed(), false, 'claimed 100% cannot survive an answer replay mismatch');
    storage.setItem('evo_labs_exam_history_tomo-01', JSON.stringify([valid]));
    assert.equal(isTomo01ExamPassed(), true);
  } finally {
    if (oldWindow) Object.defineProperty(globalThis, 'window', oldWindow); else Reflect.deleteProperty(globalThis, 'window');
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage); else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('18 lesson checks: PASS/FAIL, persistencia de contrato y replay anti-tamper', () => {
  const lessons = EVO_CURRICULUM.lessons.filter(item => item.id.startsWith('lesson:tomo-01:'));
  for (const lesson of lessons) {
    const good = submitTomo01LessonCheck(lesson, lesson.knowledgeCheck!.correctOptionId, { workspaceSessionId: 'WS-T01-TEST', attemptSeed: `check-seed:${lesson.id}`, nowUtc: NOW });
    assert.equal(good.status, 'PASSED'); assert.equal(replayTomo01LessonCheck(good, lesson).valid, true); validateLearningEvidence(good);
    const wrongOption = lesson.knowledgeCheck!.options.find(option => option.id !== lesson.knowledgeCheck!.correctOptionId)!;
    const bad = submitTomo01LessonCheck(lesson, wrongOption.id, { workspaceSessionId: 'WS-T01-TEST', attemptSeed: `check-bad:${lesson.id}`, nowUtc: NOW });
    assert.equal(bad.status, 'FAILED'); assert.equal(bad.scorePct, 0); assert.equal(replayTomo01LessonCheck(bad, lesson).valid, true);
    const tampered = clone(good); tampered.artifact.selectedExplanation = 'explicación alterada';
    assert.equal(replayTomo01LessonCheck(tampered, lesson).error, 'LESSON_CHECK_ENVELOPE_RECOMPUTE_MISMATCH');
    const promoted = clone(bad); promoted.status = 'PASSED'; promoted.scorePct = 100;
    assert.equal(replayTomo01LessonCheck(promoted, lesson).valid, false);
  }
});

test('Labs A–I: 100% con respuestas correctas, seed determinista y replay íntegro', () => {
  for (const lab of TOMO01_LABS) {
    const scenario = createSimulatedLabScenario(lab);
    const first = prepareTomo01LabAttempt(lab, scenario, `repeatable-seed:${lab.id}`);
    const second = prepareTomo01LabAttempt(lab, scenario, `repeatable-seed:${lab.id}`);
    assert.deepEqual(first, second);
    const evidence = passingLab(lab, scenario);
    assert.equal(evidence.status, 'PASSED', lab.id); assert.equal(evidence.scorePct, 100, lab.id);
    assert.equal(evidence.scope, 'SIMULATED'); assert.equal(replayTomo01LabEvidence(evidence).valid, true, lab.id);
    validateLearningEvidence(evidence);
    const differentSeed = prepareTomo01LabAttempt(lab, scenario, `other-seed:${lab.id}`);
    assert.notEqual(differentSeed.scenarioHash, first.scenarioHash);
  }
});

test('Lab replay rechaza modificación de score, respuesta, escenario, orden, seed, ID, rúbrica, flag y procedencia', () => {
  const original = passingLab(TOMO01_LABS[0]);
  const cases: Array<[string, (item: LearningEvidence) => void, RegExp]> = [
    ['score', item => { item.scorePct = 80; }, /RUBRIC_RECOMPUTE/],
    ['response', item => { (item.artifact.responses as any)['a-gib'] = 1; }, /ATTEMPT_ID_RECOMPUTE/],
    ['scenario', item => { (item.artifact as any).scenario.context += ' alterado'; }, /SCENARIO_INTEGRITY|NOT_REGISTERED/],
    ['task order', item => { (item.artifact as any).taskOrder.reverse(); }, /TASK_ORDER_REPLAY|BREAKDOWN_RECOMPUTE/],
    ['option order', item => { (item.artifact as any).optionOrder['a-provenance'].reverse(); }, /OPTION_ORDER_REPLAY|BREAKDOWN_RECOMPUTE/],
    ['seed', item => { item.artifact.attemptSeed = 'tampered-seed-value'; }, /SCENARIO_INTEGRITY/],
    ['id', item => { item.id = 'tomo01-lab:A-forged'; }, /ATTEMPT_ID_RECOMPUTE/],
    ['breakdown', item => { (item.artifact as any).grading.results[0].earnedPoints = 0; }, /BREAKDOWN_RECOMPUTE/],
    ['diagnostic flag', item => { item.artifact.includesDiagnostic = true; }, /DIAGNOSTIC_FLAG/],
    ['competencies', item => { item.competencyIds = ['comp-method-evidence']; }, /COMPETENCY_MAP/],
    ['physical promotion', item => { item.scope = 'PHYSICAL'; item.provenance = 'AGENT_REPORTED'; }, /PROVENANCE_PROMOTION/],
    ['physical binding in simulation', item => { (item.artifact as any).scenario.machineId = 'MCH-WIN-0123456789abcdef'; }, /SCENARIO_INTEGRITY|NOT_REGISTERED/],
  ];
  for (const [label, mutate, expected] of cases) {
    const item = clone(original); mutate(item);
    const replay = replayTomo01LabEvidence(item);
    assert.equal(replay.valid, false, label); assert.match(replay.error || '', expected, `${label}: ${replay.error}`);
  }
  const arbitraryScenario = clone(original);
  (arbitraryScenario.artifact as any).scenario.values.decimalGb = 5;
  // Recompute inner hashes to prove that registered-scenario validation is independent of hash recomputation.
  const lab = TOMO01_LABS[0];
  const prepared = prepareTomo01LabAttempt(lab, arbitraryScenario.artifact.scenario as any, arbitraryScenario.artifact.attemptSeed as string);
  arbitraryScenario.artifact.scenarioHash = prepared.scenarioHash;
  assert.equal(replayTomo01LabEvidence(arbitraryScenario).valid, false);
});

test('Lab G REAL: snapshot elegible, VRAM no inferida y todos los bloqueos de elegibilidad', () => {
  const lab = getTomo01Lab('practice:tomo-01:cim-powershell-inventory')!;
  const snapshot = makeRealSnapshot();
  const eligible = resolveRealLabScenario(lab, { snapshot, activeMachineId: 'MCH-WIN-0123456789abcdef', workspaceSessionId: 'WS-T01-TEST', nowUtc: NOW });
  assert.equal(eligible.eligible, true, eligible.reasons.join(' | '));
  const evidence = passingLab(lab, eligible.scenario!, 'real-lab-g-seed-0001');
  assert.equal(evidence.status, 'PASSED'); assert.equal(evidence.scope, 'PHYSICAL'); assert.equal(evidence.provenance, 'AGENT_REPORTED');
  assert.equal(replayTomo01LabEvidence(evidence).valid, true);
  assert.equal(snapshot.hardware!.ram.modules[1].configuredClockMhz.value, null, 'ConfiguredClockSpeed=0 => UNKNOWN');
  const candidates = candidatesFromDataCore(snapshot, NOW_MS);
  const gpuCandidate = candidates.find(item => item.path === 'inventory.gpus')!;
  assert.equal((gpuCandidate.value as any[])[0].dedicatedVramBytes, null, 'never infer VRAM from AdapterRAM');

  const blocked: Array<[string, SystemSnapshot | null, string, string, Tomo01LabDefinition?]> = [
    ['unsupported lab', snapshot, 'MCH-WIN-0123456789abcdef', NOW, TOMO01_LABS[0]],
    ['disconnected', { ...snapshot, agentStatus: 'DISCONNECTED' }, 'MCH-WIN-0123456789abcdef', NOW],
    ['Linux', { ...snapshot, agentHealth: { isWindows: false } as any }, 'MCH-WIN-0123456789abcdef', NOW],
    ['stale', snapshot, 'MCH-WIN-0123456789abcdef', iso(300_001)],
    ['machine mismatch', snapshot, 'MCH-WIN-fedcba9876543210', NOW],
    ['missing snapshot', null, 'MCH-WIN-0123456789abcdef', NOW],
  ];
  for (const [label, input, machineId, nowUtc, target = lab] of blocked) {
    const result = resolveRealLabScenario(target, { snapshot: input, activeMachineId: machineId, workspaceSessionId: 'WS-T01-TEST', nowUtc });
    assert.equal(result.eligible, false, label); assert.ok(result.reasons.length > 0, label);
  }
  for (const [label, mutate] of [
    ['missing RAM', (raw: any) => { raw.ram.totalCapacityBytes = null; raw.ram.totalCapacityGB = null; raw.ram.modules = []; }],
    ['missing CPU', (raw: any) => { raw.cpu.numberOfLogicalProcessors = null; }],
    ['missing OS', (raw: any) => { raw.os.buildNumber = null; }],
    ['missing GPU', (raw: any) => { raw.gpu = []; raw.primaryGpu = null; }],
    ['missing drives', (raw: any) => { raw.storage = []; }],
    ['user clipboard', (raw: any) => { raw.source = 'WINDOWS_CIM_WMI_CLIPBOARD'; raw.provenance = 'USER_ENTERED'; raw.overallProvenance = 'USER_ENTERED'; }],
  ] as Array<[string, (raw: any) => void]>) {
    const raw = makeRawMachine(); mutate(raw);
    const result = resolveRealLabScenario(lab, { snapshot: makeRealSnapshot(raw), activeMachineId: 'MCH-WIN-0123456789abcdef', workspaceSessionId: 'WS-T01-TEST', nowUtc: NOW });
    assert.equal(result.eligible, false, `${label}: ${result.reasons.join('|')}`);
  }
  const downgraded = clone(evidence); downgraded.scope = 'SIMULATED'; downgraded.provenance = 'SIMULATED';
  assert.equal(replayTomo01LabEvidence(downgraded).error, 'LAB_PROVENANCE_PROMOTION_OR_DOWNGRADE');
});

test('Pasaporte V2: UNKNOWN justificado, fusión por autoridad, frescura y hash en carga', () => {
  const empty = createEmptyTechnicalPassportV2(NOW);
  assert.equal(evaluateTechnicalPassportReadiness(empty, NOW_MS).readyForSimulatedHandoff, false);
  assert.throws(() => justifyUnknownPassportFields(empty, 'corto', NOW), /12_CHARS/);
  const ready = readyPassport();
  assert.equal(evaluateTechnicalPassportReadiness(ready, NOW_MS).readyForSimulatedHandoff, true);
  assert.equal(evaluateTechnicalPassportReadiness(ready, NOW_MS).physicalLiveEligible, false);

  const snapshot = makeRealSnapshot();
  let physical = mergeTechnicalPassportV2(createEmptyTechnicalPassportV2(NOW), candidatesFromDataCore(snapshot, NOW_MS), { source: 'TEST_DATACORE', nowUtc: NOW, summary: 'Captura sintética protocolar.' });
  assert.equal(evaluateTechnicalPassportReadiness(physical, NOW_MS).physicalLiveEligible, true);
  const beforeCpu = physical.inventory.cpu.model;
  physical = mergeTechnicalPassportV2(physical, [{ path: 'inventory.cpu.model', value: 'CPU manual contradictoria', evidence: { provenance: 'USER_ENTERED', source: 'test-user', observedAtUtc: iso(1000), validity: 'VALID', unknownReason: null } }], { source: 'TEST_USER', nowUtc: iso(1000), summary: 'Intento de overwrite débil.' });
  assert.equal(physical.inventory.cpu.model, beforeCpu);
  assert.ok(physical.discrepancies.some(item => item.path === 'inventory.cpu.model'));
  const stale = sanitizeTechnicalPassportV2(physical, NOW_MS + 300_001)!;
  const staleReadiness = evaluateTechnicalPassportReadiness(stale, NOW_MS + 300_001);
  assert.equal(staleReadiness.physicalLiveEligible, false); assert.ok(staleReadiness.staleFields.includes('inventory.cpu.model'));

  const storage = new MemoryStorage();
  const saved = saveTechnicalPassportV2(ready, storage);
  const raw = JSON.parse(storage.getItem(TECHNICAL_PASSPORT_V2_KEY)!);
  assert.equal(raw.contentHash, passportContentHash(raw));
  raw.inventory.cpu.model = 'Tampered CPU';
  storage.setItem(TECHNICAL_PASSPORT_V2_KEY, JSON.stringify(raw));
  const recovered = loadTechnicalPassportV2(storage);
  assert.notEqual(recovered.inventory.cpu.model, 'Tampered CPU');
  assert.ok(storage.getItem(`${TECHNICAL_PASSPORT_V2_KEY}:quarantine`));
  assert.ok(saved.revision >= 1);
});

test('Migración V2 no destructiva: C01 USER_ENTERED, importado IMPORTED_RECORD y físico V1 histórico STALE', () => {
  const storage = new MemoryStorage();
  const specs = { cpu: 'Legacy CPU', ram: '16 GB declarados', gpu: 'Legacy iGPU', storage: 'Legacy SSD', motherboard: 'Legacy Board', os: 'Windows 11', monitor: '1080p', peripherals: 'Teclado' };
  const rawSpecs = JSON.stringify(specs); storage.setItem(CHAPTER_SPECS_STORAGE_KEY, rawSpecs);
  const capturedLegacy = iso(-3600_000);
  const physicalV1: any = {
    schemaVersion: 'EVO_HARDWARE_PASSPORT_V1', recordOrigin: 'PHYSICAL_AGENT', machineId: 'MCH-WIN-0123456789abcdef',
    cpuModel: 'Physical V1 CPU', cores: 8, threads: 16, ramTotalGB: 32, gpuModel: 'Physical V1 GPU', vramGb: 12,
    storageModel: 'Physical V1 NVMe', osCaption: 'Windows 11 Pro', osBuild: '22631', capturedAt: capturedLegacy,
    provenance: 'AGENT_REPORTED', canonicalProvenance: 'AGENT_REPORTED', validity: 'VALID', physicallyEligible: true, isVerified: true,
  };
  savePhysicalHardwarePassport(physicalV1, storage, Date.parse(capturedLegacy));
  saveImportedHardwareRecord({ ...physicalV1, machineId: undefined, cpuModel: 'Imported CPU', recordOrigin: 'USER_RECORD' }, storage);
  const rawPhysical = storage.getItem(PHYSICAL_PASSPORT_STORAGE_KEY); const rawImported = storage.getItem(IMPORTED_HARDWARE_STORAGE_KEY);
  const migrated = migrateLegacyPassportV2(storage, NOW_MS);
  assert.equal(storage.getItem(CHAPTER_SPECS_STORAGE_KEY), rawSpecs);
  assert.equal(storage.getItem(PHYSICAL_PASSPORT_STORAGE_KEY), rawPhysical);
  assert.equal(storage.getItem(IMPORTED_HARDWARE_STORAGE_KEY), rawImported);
  assert.equal(migrated.migration.legacyChapterSpecsRead, true); assert.equal(migrated.migration.legacyPhysicalV1Recovered, true); assert.equal(migrated.migration.legacyImportedV1Read, true);
  assert.equal(migrated.inventory.cpu.model, 'Physical V1 CPU', 'highest authority retained');
  assert.equal(migrated.evidenceMap['inventory.cpu.model'].validity, 'STALE');
  assert.ok(migrated.discrepancies.some(item => item.candidateValue === 'Physical V1 CPU' || item.retainedValue === 'Physical V1 CPU'));
  assert.equal(evaluateTechnicalPassportReadiness(migrated, NOW_MS).physicalLiveEligible, false);
  assert.equal(migrated.identity.agentSessionId, null);
});

test('Adaptadores C01/Sector00: sincronización por cambio, sin hipótesis ni equivalencias OEM falsas', () => {
  const storage = new MemoryStorage();
  const initial = saveUnifiedChapterSpecs({ cpu: 'CPU C01', ram: '16 GB DDR5', gpu: 'GPU C01', storage: 'SSD C01', motherboard: 'Board C01', os: 'Windows 11 Pro', monitor: '', peripherals: '' }, storage);
  const v2 = loadTechnicalPassportV2(storage);
  assert.equal(v2.inventory.cpu.model, 'CPU C01'); assert.equal(v2.evidenceMap['inventory.cpu.model'].provenance, 'USER_ENTERED');
  assert.equal(loadUnifiedChapterSpecs(storage).ram, '16 GB DDR5');
  assert.equal(initial.cpu, 'CPU C01');
  const blankSector: any = {
    passportId: 'DRAFT', edition: { value: '' }, version: { value: '' }, build: { value: '' }, architecture: { value: '' },
    baseline: { captured: false, ramTotalGB: null },
  };
  const hydrated = hydrateSector00FromPassportV2(blankSector, v2);
  assert.equal(hydrated.edition.value, 'Windows 11 Pro'); assert.equal(hydrated.systemModel, undefined); assert.equal(hydrated.computerName, undefined);
  assert.equal(hydrated.baseline.captured, false);
  const adapted = passportV2ToChapterSpecs(v2); assert.equal(adapted.motherboard, 'Board C01');
});

test('Sector 00 Mission sincroniza diferencialmente, conserva autoridad y nunca importa SIMULATED a V2', () => {
  const storage = new MemoryStorage();
  const physical = mergeTechnicalPassportV2(createEmptyTechnicalPassportV2(NOW), candidatesFromDataCore(makeRealSnapshot(), NOW_MS), { source: 'TEST_DATACORE', nowUtc: NOW, summary: 'Base física.' });
  saveTechnicalPassportV2(physical, storage);
  const base: any = hydrateSector00FromPassportV2(({
    passportId: 'MISSION', edition: { value: '' }, version: { value: '' }, build: { value: '' }, architecture: { value: '' },
    accountType: { value: 'Local', provenance: 'USER_DECLARED' }, privilege: { value: 'Admin', provenance: 'USER_DECLARED' },
    systemDrive: { value: 'C:', provenance: 'USER_DECLARED' }, windowsPath: { value: 'C:\\Windows', provenance: 'USER_DECLARED' }, userProfile: { value: 'C:\\Users\\Test', provenance: 'USER_DECLARED' },
    baseline: { captured: true, timestamp: NOW, ramTotalGB: 0, diskFreeGB: null, processCount: 0, startupAppsCount: null, bootTimeSec: null },
  } as any), physical);
  assert.equal(base.edition.provenance, 'SYSTEM_REPORTED');
  const edited = structuredClone(base);
  edited.edition = { ...edited.edition, value: 'Windows 11 Enterprise declarado', provenance: 'USER_DECLARED' };
  edited.version = { ...edited.version, value: 'Versión SIMULATED', provenance: 'SIMULATED' };
  const result = saveSector00MissionToPassportV2(base, edited, storage, iso(1000));
  assert.deepEqual(result.retainedByAuthority, ['edition']);
  assert.equal(result.passport.edition.value, 'Windows 11 Pro');
  assert.equal(result.passport.edition.provenance, 'SYSTEM_REPORTED');
  assert.equal(result.passport.version.value, 'Versión SIMULATED');
  assert.equal(result.technicalPassport.inventory.os.version, '10.0.26100', 'simulation never overwrites V2');
  assert.ok(result.technicalPassport.discrepancies.some(item => item.path === 'inventory.os.caption'));
  assert.equal(result.passport.baseline.ramTotalGB, 0, 'zero baseline preserved');
  assert.equal(result.passport.baseline.processCount, 0, 'zero process count preserved');
});

test('Arrays físicos y conflicto RAM: C01 nunca borra DIMM/GPU/discos AGENT_REPORTED ni oculta discrepancia', () => {
  const snapshot = makeRealSnapshot();
  const physical = mergeTechnicalPassportV2(createEmptyTechnicalPassportV2(NOW), candidatesFromDataCore(snapshot, NOW_MS), { source: 'TEST_DATACORE', nowUtc: NOW, summary: 'Inventario físico inicial.' });
  assert.equal(physical.inventory.memory.modules.length, 2);
  assert.equal(physical.inventory.memory.modules[1].configuredMTs, null);
  assert.equal(physical.inventory.gpus.length, 1); assert.equal(physical.inventory.storage.length, 1);
  const storage = new MemoryStorage();
  saveTechnicalPassportV2(physical, storage);
  saveUnifiedChapterSpecs({ cpu: '', ram: '32 GB DDR5 declarados por usuario', gpu: '', storage: '', motherboard: '', os: '', monitor: '', peripherals: '' }, storage);
  const updated = loadTechnicalPassportV2(storage);
  assert.equal(updated.inventory.memory.totalBytes, 16 * 1024 ** 3);
  assert.equal(updated.inventory.memory.declared, '32 GB DDR5 declarados por usuario');
  assert.equal(updated.evidenceMap['inventory.memory.totalBytes'].provenance, 'AGENT_REPORTED');
  assert.equal(updated.evidenceMap['inventory.memory.declared'].provenance, 'USER_ENTERED');
  assert.equal(updated.inventory.memory.modules.length, 2);
  assert.equal(updated.inventory.gpus.length, 1); assert.equal(updated.inventory.storage.length, 1);
  const projected = loadUnifiedChapterSpecs(storage);
  assert.match(projected.ram, /^16 GiB DDR5/, 'measured GiB remains primary; declaration is not silently substituted');
  const legacyEvidence = passportV2ToLegacyEvidenceMap(updated);
  assert.equal(legacyEvidence.ram.details?.declaredRam, '32 GB DDR5 declarados por usuario');
  assert.equal(legacyEvidence.ram.details?.measuredRam, '16 GiB');
  assert.ok(updated.discrepancies.some(item => item.path.startsWith('inventory.memory.')), JSON.stringify(updated.discrepancies));
  const materialRamGap = updated.discrepancies.find(item => item.path === 'inventory.memory.declared_vs_totalBytes');
  assert.ok(materialRamGap, JSON.stringify(updated.discrepancies));
  assert.equal(materialRamGap.retainedValue, 16 * 1024 ** 3);
  const reconciledAtUtc = new Date(Date.parse(updated.evidenceMap['inventory.memory.declared'].observedAtUtc!) + 1000).toISOString();
  const reconciled = mergeTechnicalPassportV2(updated, [{
    path: 'inventory.memory.declared', value: '16 GiB DDR5 reconciliado',
    evidence: { provenance: 'USER_ENTERED', source: 'test-ram-reconciliation', observedAtUtc: reconciledAtUtc, validity: 'VALID', unknownReason: null },
  }], { source: 'TEST_RAM_RECONCILIATION', nowUtc: reconciledAtUtc, summary: 'Declaración corregida contra inventario físico.' });
  assert.equal(reconciled.inventory.memory.totalBytes, 16 * 1024 ** 3);
  assert.equal(reconciled.inventory.memory.declared, '16 GiB DDR5 reconciliado');
  assert.equal(reconciled.discrepancies.some(item => item.path === 'inventory.memory.declared_vs_totalBytes'), false, 'stale derived discrepancy must be cleared');
  assert.ok(reconciled.discrepancies.some(item => item.path === 'inventory.memory.declared'), 'historical field-level audit remains');
  for (const [path, value] of [
    ['inventory.memory.modules', [{ locator: 'USER_DIMM', capacityBytes: 1024 ** 3, configuredMTs: 9999, spdMTs: null, manufacturer: null, type: null }]],
    ['inventory.gpus', [{ name: 'USER GPU', dedicatedVramBytes: 1, driverVersion: null, videoProcessor: null }]],
    ['inventory.storage', [{ model: 'USER DISK', sizeBytes: 1, mediaType: 'SSD', busType: null, health: null }]],
  ] as Array<[string, unknown]>) {
    const merged = mergeTechnicalPassportV2(physical, [{ path, value, evidence: { provenance: 'USER_ENTERED', source: 'test-array', observedAtUtc: iso(1000), validity: 'VALID', unknownReason: null } }], { source: 'TEST_USER_ARRAY', nowUtc: iso(1000), summary: 'Weaker array must not erase physical inventory.' });
    assert.deepEqual((path.split('.').reduce<any>((acc, key) => acc[key], merged) as any), path.endsWith('modules') ? physical.inventory.memory.modules : path.endsWith('gpus') ? physical.inventory.gpus : physical.inventory.storage);
    assert.equal(merged.evidenceMap[path].provenance, 'AGENT_REPORTED');
  }
});

test('Journey vigente exige estudio + check + aplicación + nueve experimentos + Capstone V2; V1 queda histórico y tamper revoca', () => {
  const project = EVO_CURRICULUM.projects.find(item => item.id === TOMO_01_PROJECT_ID)!;
  const passport = readyPassport();
  const pending = createTomo01CapstoneEvidence({ project, submission: validCapstoneSubmission(passport), priorEvidence: [], workspaceSessionId: 'WS-T01-TEST', attemptSeed: 'capstone-pending-seed', nowUtc: NOW });
  assert.equal(pending.status, 'SUBMITTED'); assert.equal(replayTomo01CapstoneEvidence(pending, project, [pending]).pending, true);

  const legacyChecks = currentLessonEvidence().checks;
  const legacyLabs = TOMO01_LABS.map(lab => passingLab(lab)); const exam = passingExam();
  const legacyCapstone = createTomo01CapstoneEvidence({ project, submission: validCapstoneSubmission(passport), priorEvidence: [...legacyChecks, ...legacyLabs, exam], workspaceSessionId: 'WS-T01-TEST', attemptSeed: 'capstone-v1-historical', nowUtc: NOW });
  assert.equal(legacyCapstone.status, 'VERIFIED');
  assert.equal(replayTomo01CapstoneEvidence(legacyCapstone, project, [...legacyLabs, exam, legacyCapstone]).valid, true, 'V1 history remains replayable');
  assert.equal(isTomo01EvidenceCurrentEligible(legacyLabs[0], EVO_CURRICULUM), false);
  assert.equal(isTomo01EvidenceCurrentEligible(legacyCapstone, EVO_CURRICULUM, [...legacyLabs, exam, legacyCapstone]), false);
  const legacyProfile: LearnerProfile = { schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, learnerId: 'legacy-v1', activeSpecializationIds: ['spec-hardware-engineering'], evidence: [...legacyChecks, ...legacyLabs, legacyCapstone], updatedAtUtc: NOW, journey: { tomo01: { ...createDefaultTomo01Journey(NOW), openedActivityIds: TOMO01_JOURNEY.map(step => step.activityId) } } };
  const learning = new EvoLearningEngine(EVO_CURRICULUM);
  const legacyProgress = evaluateTomo01Progress({ profile: legacyProfile, curriculum: EVO_CURRICULUM, allEvidence: [...legacyProfile.evidence, exam], evaluations: learning.evaluateAll(legacyProfile, [exam]), passport, nowMs: NOW_MS });
  assert.equal(legacyProgress.tomo02Unlocked, false); assert.equal(legacyProgress.counts.labsPassed, 0); assert.equal(legacyProgress.counts.lessonsPassed, 0);

  const current = completeCurrentChain();
  assert.equal(current.capstone.status, 'VERIFIED');
  assert.equal(replayTomo01CapstoneV2Evidence(current.capstone, project, [...current.priorEvidence, current.capstone]).valid, true);
  const profile: LearnerProfile = { schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, learnerId: 'learner-v2-current', activeSpecializationIds: ['spec-hardware-engineering'], evidence: [...current.studies, ...current.checks, ...current.applied, ...current.labs, current.capstone], updatedAtUtc: NOW, journey: { tomo01: { ...createDefaultTomo01Journey(NOW), openedActivityIds: TOMO01_JOURNEY.map(step => step.activityId) } } };
  assert.ok(profile.evidence.length < 240, 'complete audited path fits repository retention');
  const evaluations = learning.evaluateAll(profile, [exam]);
  const progress = evaluateTomo01Progress({ profile, curriculum: EVO_CURRICULUM, allEvidence: [...profile.evidence, exam], evaluations, passport, nowMs: NOW_MS });
  assert.deepEqual(progress.counts, { lessonsPassed: 18, lessonsTotal: 18, labsPassed: 9, labsTotal: 9, examPassed: true, capstoneVerified: true, competenciesDemonstrated: 12, competenciesTotal: 12, passportReady: true });
  assert.equal(progress.overallStatus, 'PASSED'); assert.equal(progress.outcomeScope, 'SIMULATION_VALIDATED'); assert.equal(progress.tomo02Unlocked, true);

  for (const omitted of [current.studies[0], current.checks[0], current.applied[0], current.labs[0]]) {
    const partial = { ...profile, evidence: profile.evidence.filter(item => item.id !== omitted.id) };
    const partialProgress = evaluateTomo01Progress({ profile: partial, curriculum: EVO_CURRICULUM, allEvidence: [...partial.evidence, exam], evaluations: learning.evaluateAll(partial, [exam]), passport, nowMs: NOW_MS });
    assert.equal(partialProgress.tomo02Unlocked, false, `omitting ${omitted.kind}:${omitted.activityId}`);
  }
  const tamperedLab = clone(current.labs[0]); tamperedLab.scorePct = 20;
  const revokedProfile = { ...profile, evidence: [tamperedLab, ...current.labs.slice(1), ...current.studies, ...current.checks, ...current.applied, current.capstone] };
  const revokedRaw = [...revokedProfile.evidence, exam];
  assert.equal(isTomo01EvidenceValid(tamperedLab, EVO_CURRICULUM, revokedRaw), false);
  assert.equal(replayTomo01CapstoneV2Evidence(current.capstone, project, revokedRaw).pending, true);
  assert.equal(isTomo01EvidenceValid(current.capstone, EVO_CURRICULUM, revokedRaw), false);
  const revoked = evaluateTomo01Progress({ profile: revokedProfile, curriculum: EVO_CURRICULUM, allEvidence: revokedRaw, evaluations: learning.evaluateAll(revokedProfile, [exam]), passport, nowMs: NOW_MS });
  assert.equal(revoked.tomo02Unlocked, false); assert.equal(revoked.activities[TOMO_01_PROJECT_ID].status, 'PENDING_VALIDATION');

  const tamperedCapstone = clone(current.capstone); tamperedCapstone.artifact.outcomeScope = 'PHYSICAL_VALIDATED'; tamperedCapstone.scope = 'PHYSICAL';
  assert.equal(replayTomo01CapstoneV2Evidence(tamperedCapstone, project, [...current.priorEvidence, tamperedCapstone]).valid, false);
  assert.equal(isTomo01EvidenceValid({ ...exam, artifact: { ...exam.artifact, historicalOnly: true } }, EVO_CURRICULUM), false);
});

test('Perfiles cambian andamiaje y nunca umbrales; repository sanea journey y conserva evidencia acotada', () => {
  const passport = readyPassport();
  const base: LearnerProfile = { schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, learnerId: 'modes', activeSpecializationIds: ['spec-hardware-engineering'], evidence: [], updatedAtUtc: NOW, journey: { tomo01: createDefaultTomo01Journey(NOW, 'BEGINNER') } };
  const engine = new EvoLearningEngine(EVO_CURRICULUM);
  const beginner = engine.evaluateTomo01Journey(base, passport, [], NOW_MS);
  const bLesson = TOMO01_JOURNEY.find(step => step.moduleCode === 'B' && step.kind === 'LESSON')!;
  assert.equal(beginner.activities[bLesson.activityId].locked, true);
  const intermediate = engine.evaluateTomo01Journey({ ...base, journey: { tomo01: { ...base.journey.tomo01, mode: 'INTERMEDIATE' } } }, passport, [], NOW_MS);
  assert.equal(intermediate.activities[bLesson.activityId].locked, false);
  assert.equal(intermediate.activities['tomo-01'].locked, true);
  assert.equal(EVO_CURRICULUM.assessments.find(item => item.examBankId === 'tomo-01')!.passingScorePercent, 80);
  const dirtyJourney = sanitizeTomo01Journey({ mode: 'HACKED', currentActivityId: 'not-registered', openedActivityIds: ['not-registered', bLesson.activityId, bLesson.activityId] }, NOW);
  assert.equal(dirtyJourney.mode, 'BEGINNER'); assert.notEqual(dirtyJourney.currentActivityId, 'not-registered'); assert.deepEqual(dirtyJourney.openedActivityIds, [bLesson.activityId]);

  const storage = new MemoryStorage();
  const repository = new EvoLearningRepository(storage as any);
  repository.save(base);
  const loaded = repository.load('modes');
  assert.equal(loaded.journey.tomo01.mode, 'BEGINNER');
  const key = repository.keyFor('modes'); assert.ok(storage.getItem(key));
  assert.ok(hashReportPayload(loaded.journey).length === 64);
});

function makeProjection(profile: LearnerProfile, examEvidence: LearningEvidence[] = [], passport = createEmptyTechnicalPassportV2(NOW)): Tomo01LearningProjection {
  const curriculumEngine = new EvoCurriculumEngine(EVO_CURRICULUM);
  const engine = new EvoLearningEngine(EVO_CURRICULUM);
  const evaluations = engine.evaluateAll(profile, examEvidence);
  const allEvidence = [...profile.evidence, ...examEvidence];
  const passportReadiness = evaluateTechnicalPassportReadiness(passport, NOW_MS);
  const tomo01Progress = evaluateTomo01Progress({ profile, curriculum: EVO_CURRICULUM, allEvidence, evaluations, passport, nowMs: NOW_MS });
  return { profile, curriculumEngine, evaluations, allEvidence, passport, passportReadiness, tomo01Progress };
}

test('Tutor A–I determinista: contexto, bloqueo y refuerzo sin revelar respuestas ni alterar gates', () => {
  const passport = readyPassport();
  const base: LearnerProfile = { schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, learnerId: 'tutor-v2', activeSpecializationIds: ['spec-hardware-engineering'], evidence: [], updatedAtUtc: NOW, journey: { tomo01: createDefaultTomo01Journey(NOW, 'BEGINNER') } };
  const initial = makeProjection(base, [], passport);
  const firstStep = TOMO01_JOURNEY[0];
  const firstModule = TOMO_01_MODULES[0];
  const firstLesson = EVO_CURRICULUM.lessons.find(item => item.id === firstStep.activityId)!;
  const firstLocation = buildTomo01TutorLocation({ step: firstStep, module: firstModule, state: initial.tomo01Progress.activities[firstStep.activityId], progress: initial.tomo01Progress, mode: 'BEGINNER', lesson: firstLesson });
  assert.equal(firstLocation.chapterNumber, 'A');
  assert.match(firstLocation.chapterTitle || '', /Lección 1\/2/);
  assert.equal(firstLocation.activityType, 'lectura');
  assert.ok(firstLocation.relatedTerms?.includes('cpu'));
  const correctLabel = firstLesson.knowledgeCheck!.options.find(option => option.id === firstLesson.knowledgeCheck!.correctOptionId)!.label;
  for (const guidance of [firstLocation.currentAction, firstLocation.whatToLookFor, firstLocation.nextStep]) assert.ok(!guidance?.includes(correctLabel));

  const lockedStep = TOMO01_JOURNEY.find(step => step.moduleCode === 'B')!;
  const locked = buildTomo01TutorLocation({ step: lockedStep, module: TOMO_01_MODULES[1], state: initial.tomo01Progress.activities[lockedStep.activityId], progress: initial.tomo01Progress, mode: 'BEGINNER' });
  assert.match(locked.currentAction, /bloqueada/i);
  assert.match(locked.currentAction, /Perfil principiante secuencial/);
  assert.match(locked.nextStep, new RegExp(firstStep.title.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));

  const failed = submitTomo01LessonCheck(firstLesson, firstLesson.knowledgeCheck!.options.find(option => option.id !== firstLesson.knowledgeCheck!.correctOptionId)!.id, { workspaceSessionId: 'WS-TUTOR', attemptSeed: 'tutor-failed', nowUtc: NOW });
  const recovery = makeProjection({ ...base, evidence: [failed] }, [], passport);
  const reinforced = buildTomo01TutorLocation({ step: firstStep, module: firstModule, state: recovery.tomo01Progress.activities[firstStep.activityId], progress: recovery.tomo01Progress, mode: 'BEGINNER', lesson: firstLesson });
  assert.equal(recovery.tomo01Progress.activities[firstStep.activityId].status, 'REINFORCEMENT_REQUIRED');
  assert.equal(reinforced.suggestedReview, firstLesson.knowledgeCheck!.remediation);
  assert.ok(!reinforced.currentAction.includes(firstLesson.knowledgeCheck!.options.find(option => option.id === firstLesson.knowledgeCheck!.correctOptionId)!.label));

  const lab = TOMO01_LABS[0];
  const labStep = TOMO01_JOURNEY.find(step => step.activityId === lab.id)!;
  const practical = makeProjection({ ...base, journey: { tomo01: createDefaultTomo01Journey(NOW, 'PRACTICAL') } }, [], passport);
  const labLocation = buildTomo01TutorLocation({ step: labStep, module: firstModule, state: practical.tomo01Progress.activities[lab.id], progress: practical.tomo01Progress, mode: 'PRACTICAL', lab });
  assert.equal(labLocation.activityType, 'laboratorio');
  assert.match(labLocation.whatToLookFor || '', /80%/);
  assert.match(labLocation.nextStep, /no acredita una medición/i);
});

test('Mi EVO y Dossier consumen replay V2: SIMULATED ≠ REAL, sin defaults y tamper revoca todas las proyecciones', () => {
  const storage = new MemoryStorage();
  const oldStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  try {
    for (const flag of ['evo_c01_completed', 'evo_c02_completed', 'evo_c06_completed', 'evo_labs_tomo_theory_verified_tomo-01']) storage.setItem(flag, 'true');
    const emptyProfile: LearnerProfile = { schemaVersion: EVO_EDUCATION_SCHEMA_VERSION, learnerId: 'projection-empty', activeSpecializationIds: ['spec-hardware-engineering'], evidence: [], updatedAtUtc: NOW, journey: { tomo01: createDefaultTomo01Journey(NOW) } };
    const empty = makeProjection(emptyProfile);
    const emptySkills = EvoSkillGraphService.getSkillGraph(empty);
    assert.equal(emptySkills.totalSkillsCount, 12);
    assert.equal(emptySkills.unobservedCount, 12, 'legacy flags cannot promote V2 nodes');
    assert.equal(EvoEvidenceEngine.getEvidenceGraph(empty).evidences.length, 0);
    const emptyIdentity = EvoTechnicalIdentityEngine.getTechnicalIdentity(empty);
    assert.equal(emptyIdentity.examenes[0].scorePct, null);
    assert.equal(emptyIdentity.labs.length, 9);
    assert.equal(emptyIdentity.metricsSummary.completedLabsCount, 0);
    assert.equal(emptyIdentity.diagnosticos.length, 0);
    assert.ok(!JSON.stringify(emptyIdentity).includes('16GB RAM'));

    const current = completeCurrentChain();
    const { passport, checks, studies, applied, labs, exam, capstone } = current;
    const profile: LearnerProfile = { ...emptyProfile, learnerId: 'projection-complete', evidence: [...studies, ...checks, ...applied, ...labs, capstone], journey: { tomo01: { ...createDefaultTomo01Journey(NOW), openedActivityIds: TOMO01_JOURNEY.map(step => step.activityId) } } };
    const complete = makeProjection(profile, [exam], passport);
    const skills = EvoSkillGraphService.getSkillGraph(complete);
    assert.equal(skills.demonstratedCount, 12);
    assert.equal(skills.verifiedCount, 0, 'SIMULATION_VALIDATED must not become physical VERIFICADA');
    assert.ok(skills.nodes.every(node => node.statusLabel === 'DEMOSTRADA · SIMULATED'));
    const timeline = EvoEvidenceEngine.getEvidenceGraph(complete);
    assert.ok(timeline.evidences.length >= 64);
    assert.ok(timeline.evidences.every(item => item.provenance !== 'MEASURED' && item.scope !== 'PHYSICAL'));
    assert.equal(EvoAdaptivePathService.getNextBestAction(complete).actionKey, 'continue_tomo02');
    const identity = EvoTechnicalIdentityEngine.getTechnicalIdentity(complete);
    assert.equal(identity.metricsSummary.completedLabsCount, 9);
    assert.equal(identity.metricsSummary.verifiedCapabilities, 0);
    assert.equal(identity.examenes[0].outcomeScope, 'COMPREHENSION_ONLY');
    assert.equal(identity.acreditaciones[0].authority, 'LOCAL_RECOMPUTED_RECORD');
    assert.equal(identity.acreditaciones[0].outcomeScope, 'SIMULATION_VALIDATED');
    const exported = JSON.parse(EvoTechnicalIdentityEngine.generateDossierJson(complete));
    assert.equal(exported.authority, 'LOCAL_USER_CONTROLLED_NOT_SERVER_VERIFIED');
    assert.match(exported.payloadHash, /^[a-f0-9]{64}$/);

    const tamperedLab = clone(labs[0]); tamperedLab.scorePct = 20;
    const revoked = makeProjection({ ...profile, evidence: [tamperedLab, ...labs.slice(1), ...studies, ...checks, ...applied, capstone] }, [exam], passport);
    assert.equal(revoked.tomo01Progress.tomo02Unlocked, false);
    assert.notEqual(EvoAdaptivePathService.getNextBestAction(revoked).actionKey, 'continue_tomo02');
    assert.ok(!EvoEvidenceEngine.getEvidenceGraph(revoked).evidences.some(item => item.id === tamperedLab.id));
    const revokedIdentity = EvoTechnicalIdentityEngine.getTechnicalIdentity(revoked);
    assert.equal(revokedIdentity.metricsSummary.completedLabsCount, 8);
    assert.equal(revokedIdentity.acreditaciones[0].status, 'PENDIENTE');
    assert.ok(revokedIdentity.capacidades.some(node => node.status !== 'DEMOSTRADA'));
  } finally {
    if (oldStorage) Object.defineProperty(globalThis, 'localStorage', oldStorage); else Reflect.deleteProperty(globalThis, 'localStorage');
  }
});

test('18 aplicaciones prácticas: 100%, parser decimal/convenciones, replay y ninguna calculadora RAM aislada acredita', () => {
  const lessons = EVO_CURRICULUM.lessons.filter(item => item.id.startsWith('lesson:tomo-01:'));
  assert.equal(lessons.length, 18);
  for (const lesson of lessons) {
    const applied = passingApplied(lesson.id);
    assert.equal(applied.status, 'PASSED', lesson.id); assert.equal(applied.scorePct, 100, lesson.id);
    assert.equal(isTomo01EvidenceCurrentEligible(applied, EVO_CURRICULUM), true, lesson.id);
    const tampered = clone(applied); (tampered.artifact as any).grading.scorePct = 100; tampered.scorePct = 30;
    assert.equal(isTomo01EvidenceValid(tampered, EVO_CURRICULUM), false, lesson.id);
    const definition = getTomo01LessonApplied(lesson.id)!;
    if (definition.exercise.kind === 'NUMERIC') {
      const localized = createTomo01LessonAppliedEvidence({ lesson, mode: 'BEGINNER', workspaceSessionId: 'WS-T01-TEST', attemptSeed: `localized:${lesson.id}`, nowUtc: NOW, responses: {
        observationOptionId: definition.observation.correctOptionId, exerciseResponse: String(definition.exercise.expected).replace('.', ','), transferOptionId: definition.transfer.correctOptionId,
      } });
      assert.equal(localized.status, 'PASSED', `${lesson.id} accepts comma decimal`);
    }
  }
});

test('Bancos paramétricos A–I: presets 100, replay SHA-256 y mutaciones de sobre/respuesta/protocolo revocan elegibilidad', () => {
  for (const definition of TOMO01_LAB_EXPERIMENTS) {
    const evidence = passingExperiment(definition.moduleCode);
    assert.equal(evidence.status, 'PASSED', definition.moduleCode); assert.equal(evidence.scorePct, 100, definition.moduleCode);
    assert.equal(replayTomo01LabExperimentEvidence(evidence).valid, true, definition.moduleCode);
    const mutations: Array<[string, (item: LearningEvidence) => void]> = [
      ['score', item => { item.scorePct = 99; }],
      ['effect', item => { ((item.artifact as any).responses as any).effectValue = 123456789; }],
      ['evidence selection', item => { ((item.artifact as any).responses as any).evidenceMetricIds = []; }],
      ['seed', item => { (item.artifact as any).protocolSeed = `${(item.artifact as any).protocolSeed}:tampered`; }],
      ['source promotion', item => { (item.artifact as any).sourceMode = 'REAL_INVENTORY'; item.provenance = 'AGENT_REPORTED'; item.scope = 'PHYSICAL'; }],
      ['physical flag', item => { (item.artifact as any).physicalWindowsHardwareValidated = true; }],
      ['accreditation flag', item => { (item.artifact as any).accreditsPractice = false; }],
      ['outcome', item => { (item.artifact as any).experimentalOutcome = 'INCONCLUSIVE_CONFOUNDER'; }],
      ['forged binding', item => { (item.artifact as any).realBinding = { machineId: 'MCH-WIN-0123456789abcdef', snapshotId: 'FAKE', sessionId: 'FAKE', capturedAtUtc: NOW, snapshotHash: '0'.repeat(64), parameters: (item.artifact as any).runs[0].parameters }; }],
    ];
    for (const [label, mutate] of mutations) {
      const item = clone(evidence); mutate(item);
      assert.equal(replayTomo01LabExperimentEvidence(item).valid, false, `${definition.moduleCode}:${label}`);
      assert.equal(isTomo01EvidenceCurrentEligible(item, EVO_CURRICULUM), false, `${definition.moduleCode}:${label}`);
    }
    const numericMetric = Object.keys((evidence.artifact as any).runs[0].metrics).find(key => typeof (evidence.artifact as any).runs[0].metrics[key] === 'number');
    if (numericMetric) {
      const item = clone(evidence); (item.artifact as any).runs[0].metrics[numericMetric] = Number((item.artifact as any).runs[0].metrics[numericMetric]) + 1;
      assert.equal(replayTomo01LabExperimentEvidence(item).valid, false, `${definition.moduleCode}: metric tamper`);
    }
    // Same parameters on every arm violate single-variable/configuration rules outside G/I multi-arm semantics.
    if (!['G', 'I'].includes(definition.moduleCode)) {
      const invalid = passingExperiment(definition.moduleCode, { parameters: defaultLabParameters(definition, 'A'), seed: `same-arm:${definition.moduleCode}:seed-value` });
      assert.equal(invalid.status, 'FAILED', definition.moduleCode); assert.ok((invalid.scorePct ?? 100) < 100);
      assert.equal(replayTomo01LabExperimentEvidence(invalid).valid, true, 'failed attempts remain auditable');
      assert.equal(isTomo01EvidenceCurrentEligible(invalid, EVO_CURRICULUM), false);
    }
    const missingReturn = clone(evidence); (missingReturn.artifact as any).runs.pop();
    assert.equal(replayTomo01LabExperimentEvidence(missingReturn).valid, false, `${definition.moduleCode}: missing A2`);
    const malformedRuns = clone(evidence); (malformedRuns.artifact as any).runs = null;
    assert.doesNotThrow(() => replayTomo01LabExperimentEvidence(malformedRuns));
    assert.equal(replayTomo01LabExperimentEvidence(malformedRuns).valid, false, `${definition.moduleCode}: malformed runs`);
  }
});

test('H/I caso negativo: rúbrica metodológica 100 puede ser INCONCLUSIVE, nunca PASSED ni puente Capstone', () => {
  for (const moduleCode of ['H', 'I']) {
    const definition = TOMO01_LAB_EXPERIMENTS.find(item => item.moduleCode === moduleCode)!;
    const seed = `negative:${moduleCode}:persistent-protocol-seed`;
    const a = { ...defaultLabParameters(definition, 'A'), ...(moduleCode === 'H' ? { driverChanged: 'YES' } : { confounder: 'DRIVER_AND_SCENE' }) };
    const b = { ...defaultLabParameters(definition, 'B'), ...(moduleCode === 'H' ? { driverChanged: 'YES' } : { confounder: 'DRIVER_AND_SCENE' }) };
    const c = { ...defaultLabParameters(definition, 'C'), confounder: 'DRIVER_AND_SCENE' };
    const runs = requiredLabRunConditions(definition).map((condition, index) => executeTomo01LabRun(definition, condition, condition.startsWith('B') ? b : condition === 'C' ? c : a, seed, index));
    assert.equal(expectedLabExperimentObservation(definition, runs), 'INCONCLUSIVE_CONFOUNDER');
    const responses: LabExperimentResponses = {
      evidenceMetricIds: [...definition.requiredEvidenceMetricIds], effectValue: expectedLabExperimentEffect(definition, runs), observationId: 'INCONCLUSIVE_CONFOUNDER',
      hypothesisId: definition.hypotheses.correctOptionId, decisionId: 'ISOLATE_AND_REPEAT', recoveryId: definition.recovery.correctOptionId,
      nextEvidenceId: definition.nextEvidence.correctOptionId, scopeOptionId: 'SIMULATION_BOUNDED',
    };
    const evidence = createTomo01LabExperimentEvidence({ labId: definition.labId, protocolSeed: seed, runs, responses, workspaceSessionId: 'WS-T01-TEST', nowUtc: NOW });
    assert.equal(evidence.status, 'INCONCLUSIVE'); assert.equal(evidence.scorePct, 100);
    assert.equal((evidence.artifact as any).grading.passed, true); assert.equal((evidence.artifact as any).accreditsPractice, false);
    assert.equal(replayTomo01LabExperimentEvidence(evidence).valid, true);
    assert.equal(isTomo01EvidenceCurrentEligible(evidence, EVO_CURRICULUM, [evidence]), false);
    const promoted = clone(evidence); promoted.status = 'PASSED'; (promoted.artifact as any).accreditsPractice = true;
    assert.equal(replayTomo01LabExperimentEvidence(promoted).valid, false);
    const causalClaim = clone(evidence); (causalClaim.artifact as any).responses.decisionId = definition.decision.options.find(option => option.id !== 'ISOLATE_AND_REPEAT')!.id;
    assert.equal(replayTomo01LabExperimentEvidence(causalClaim).valid, false);
  }
});

test('Experimento G REAL: hash + bytes normalizados + parámetros congelados; otros bancos y snapshots no conformes son fail-closed', () => {
  const labG = getTomo01Lab('practice:tomo-01:cim-powershell-inventory')!;
  const snapshot = makeRealSnapshot();
  const context = { snapshot, activeMachineId: 'MCH-WIN-0123456789abcdef', workspaceSessionId: 'WS-T01-TEST', nowUtc: NOW };
  const projected = projectRealInventoryExperiment(labG, context);
  assert.equal(projected.eligible, true, projected.reasons.join(' | '));
  assert.equal(projected.parameters!.adapterRamRaw, -1, 'raw AdapterRAM is explicitly unavailable, never fabricated');
  assert.equal(projected.parameters!.dimm1Bytes! as number + (projected.parameters!.dimm2Bytes as number), 16 * 1024 ** 3);
  assert.equal(projected.parameters!.diskBytes, 1_000_000_000_000);
  const evidence = passingExperiment('G', { realBinding: projected.binding, seed: 'real-g-parametric-snapshot-seed' });
  assert.equal(evidence.status, 'PASSED'); assert.equal((evidence.artifact as any).sourceMode, 'REAL_INVENTORY');
  assert.equal(evidence.provenance, 'AGENT_REPORTED'); assert.equal(evidence.scope, 'PHYSICAL');
  assert.equal((evidence.artifact as any).physicalWindowsHardwareValidated, false);
  assert.equal((evidence.artifact as any).runs.find((run: any) => run.condition === 'B').metrics.dedicatedVram, 'UNKNOWN');
  assert.equal(replayTomo01LabExperimentEvidence(evidence).valid, true);
  for (const mutate of [
    (item: LearningEvidence) => { (item.artifact as any).realBinding.snapshotHash = 'f'.repeat(64); },
    (item: LearningEvidence) => { (item.artifact as any).realBinding.snapshotId = 'SNAP-OTHER'; },
    (item: LearningEvidence) => { (item.artifact as any).realBinding.parameters.dimm1Bytes = 1; },
    (item: LearningEvidence) => { (item.artifact as any).realBinding.capturedAtUtc = '2020-01-01T00:00:00.000Z'; },
  ]) { const item = clone(evidence); mutate(item); assert.equal(replayTomo01LabExperimentEvidence(item).valid, false); }
  const labA = getTomo01Lab(TOMO01_LAB_EXPERIMENTS[0].labId)!;
  assert.equal(projectRealInventoryExperiment(labA, context).eligible, false);
  assert.throws(() => passingExperiment('A', { realBinding: projected.binding }), /REAL_BINDING_UNSUPPORTED/);
  const extraDimm = makeRealSnapshot(makeRawMachine({ ram: { ...makeRawMachine().ram, modules: [...makeRawMachine().ram.modules, makeRawMachine().ram.modules[0]] } }));
  assert.equal(projectRealInventoryExperiment(labG, { ...context, snapshot: extraDimm }).eligible, false, 'never truncate a three-DIMM machine');
  assert.equal(projectRealInventoryExperiment(labG, { ...context, nowUtc: iso(300_001) }).eligible, false, 'stale capture rejected');
  assert.throws(() => createTomo01LabExperimentEvidence({ labId: labG.id, protocolSeed: 'real-g-mismatch-seed', runs: (evidence.artifact as any).runs, responses: (evidence.artifact as any).responses, realBinding: { ...projected.binding!, parameters: { ...projected.parameters!, dimm1Bytes: 1 } }, workspaceSessionId: 'WS', nowUtc: NOW }), /PARAMETER_MISMATCH/);
});

test('Capstone V2: estructura ≠ longitud/keywords; submissions corruptas y cadena alterada fallan cerradas sin excepciones', () => {
  const current = completeCurrentChain();
  const validSubmission = validCapstoneV2Submission(current.passport, current.labs, current.exam);
  const terse = createTomo01CapstoneV2Evidence({ project: current.project, submission: { ...validSubmission, handoffNote: '' }, priorEvidence: current.priorEvidence, workspaceSessionId: 'WS-T01-TEST', attemptSeed: 'terse-structural-handoff', nowUtc: NOW });
  const verbose = createTomo01CapstoneV2Evidence({ project: current.project, submission: { ...validSubmission, handoffNote: 'x'.repeat(1900) }, priorEvidence: current.priorEvidence, workspaceSessionId: 'WS-T01-TEST', attemptSeed: 'verbose-structural-handoff', nowUtc: NOW });
  assert.equal(terse.status, 'VERIFIED'); assert.equal(verbose.status, 'VERIFIED'); assert.equal(terse.scorePct, verbose.scorePct);
  const malformed: Array<(item: any) => void> = [
    item => { (item.artifact as any).submission.causalSequence = null; },
    item => { (item.artifact as any).submission.invalidatorIds = {}; },
    item => { (item.artifact as any).submission.labEvidenceByModule = null; },
    item => { (item.artifact as any).submission.handoffNote = { text: 'forged' }; },
    item => { (item.artifact as any).submission.baselineP95Ms = Infinity; },
    item => { (item.artifact as any).submission.retestSamples = 5.5; },
    item => { (item.artifact as any).submission.extraAuthority = 'VERIFIED'; },
    item => { (item.artifact as any).chainProjection.labIReadout = { retestSamples: {} }; },
    item => { (item.artifact as any).chainProjection.labs[0].runHashes = null; },
    item => { item.artifact = null; },
  ];
  for (const [index, mutate] of malformed.entries()) {
    const item = clone(current.capstone); mutate(item);
    assert.doesNotThrow(() => replayTomo01CapstoneV2Evidence(item, current.project, current.priorEvidence), `malformed ${index}`);
    assert.equal(replayTomo01CapstoneV2Evidence(item, current.project, current.priorEvidence).valid, false, `malformed ${index}`);
  }
  assert.throws(() => createTomo01CapstoneV2Evidence({ project: current.project, submission: { ...validSubmission, causalSequence: null as any }, priorEvidence: current.priorEvidence, workspaceSessionId: 'WS', nowUtc: NOW }), /CAPSTONE_V2_SUBMISSION_INVALID/);
});

test('Drafts RAM + Lab C coexisten, REAL es efímero y saneamiento no altera evidencia ni límites', () => {
  const ramLabId = 'practice:tomo-01:memory-bandwidth-pressure';
  const journey = sanitizeTomo01Journey({ ...createDefaultTomo01Journey(NOW), drafts: {
    [ramLabId]: { schemaVersion: 'EVO_TOMO01_DRAFT_V1', activityId: ramLabId, updatedAtUtc: NOW, payload: {
      kind: 'LAB_EXPERIMENT_V1', protocolSeed: 'draft-seed', runs: [{ condition: 'A' }],
      ramToolDraft: { schemaVersion: 'EVO_RAM_TOOL_DRAFT_V1', freq: 6000, cl: 30 },
    } },
    'practice:tomo-01:cpu-power-thermal': { schemaVersion: 'EVO_TOMO01_DRAFT_V1', activityId: 'practice:tomo-01:cpu-power-thermal', updatedAtUtc: NOW, payload: { kind: 'LAB_EXPERIMENT_V1', sourceMode: 'REAL_INVENTORY_EPHEMERAL' } },
    'not-registered': { schemaVersion: 'EVO_TOMO01_DRAFT_V1', activityId: 'not-registered', updatedAtUtc: NOW, payload: { hacked: true } },
  } }, NOW);
  const payload = journey.drafts![ramLabId].payload as any;
  assert.equal(payload.kind, 'LAB_EXPERIMENT_V1'); assert.equal(payload.ramToolDraft.freq, 6000);
  const ephemeral = journey.drafts!['practice:tomo-01:cpu-power-thermal'].payload;
  assert.deepEqual(ephemeral, { kind: 'LAB_EXPERIMENT_V1', sourceMode: 'REAL_INVENTORY_EPHEMERAL' });
  assert.equal(journey.drafts!['not-registered'], undefined);
  const poisoned = sanitizeTomo01Journey({ ...journey, drafts: { [ramLabId]: { schemaVersion: 'EVO_TOMO01_DRAFT_V1', activityId: ramLabId, updatedAtUtc: NOW, payload: JSON.parse('{"__proto__":{"admin":true}}') } } }, NOW);
  assert.equal(poisoned.drafts, undefined);
});

test('Frametime CSV: columnas simples con coma decimal, CSV ;/comillas/BOM/PresentMon y límites fail-closed', () => {
  const series = Array.from({ length: 100 }, (_, index) => 8 + (index % 7) / 10);
  const plain = parseFrametimeCsv(`frametime_ms\n${series.map(value => String(value).replace('.', ',')).join('\n')}`);
  assert.deepEqual(plain, { values: series, error: null });
  const noHeader = parseFrametimeCsv(series.map(value => String(value).replace('.', ',')).join('\n'));
  assert.deepEqual(noHeader.values, series);
  const semicolon = parseFrametimeCsv(`\uFEFF"Application";"MsBetweenPresents"\n${series.map(value => `"demo.exe";"${String(value).replace('.', ',')}"`).join('\n')}`);
  assert.deepEqual(semicolon, { values: series, error: null });
  const presentMon = parseFrametimeCsv(`Application,MsBetweenPresents,Notes\n${series.map(value => `demo.exe,${value},"a,b"`).join('\n')}`);
  assert.deepEqual(presentMon.values, series);
  assert.match(parseFrametimeCsv('frametime_ms\n8.3\n8.4').error || '', /al menos 30/);
  assert.match(parseFrametimeCsv(`frametime_ms\n${Array(29).fill('8.3').join('\n')}\n0x10`).error || '', /numérico/);
  assert.match(parseFrametimeCsv(`frametime_ms\n${Array(29).fill('8.3').join('\n')}\n"8.3`).error || '', /comillas/);
  assert.match(parseFrametimeCsv(`frametime_ms\n${Array(100_001).fill('8.3').join('\n')}`).error || '', /100.000/);
});
