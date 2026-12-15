import type {
  CategoryBreakdown, ExamAttemptRecord, ExamBank, ExamQuestion, ExamResultTier, UserExamAnswer,
} from '../components/exam/types';
import { ALL_EXAM_BANKS, LEGACY_EXAM_BANKS } from '../components/exam/data';
import { getExamHistory } from '../components/exam/utils/examStorage';
import { createSeededRandom } from '../evoLab/seededRandom';
import type { CurriculumProject, EvoCurriculum, LearningEvidence } from './contracts';

let fallbackAttemptCounter = 0;

export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const random = createSeededRandom(seed);
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const target = Math.floor(random() * (index + 1));
    [copy[index], copy[target]] = [copy[target], copy[index]];
  }
  return copy;
}

export function createExamAttemptSeed(tomoId: string, now = Date.now()): string {
  fallbackAttemptCounter += 1;
  const cryptoApi = globalThis.crypto;
  const entropy = cryptoApi?.randomUUID?.() || (() => {
    if (cryptoApi?.getRandomValues) {
      const values = cryptoApi.getRandomValues(new Uint32Array(2));
      return `${values[0].toString(16)}${values[1].toString(16)}`;
    }
    return `${now.toString(36)}-${fallbackAttemptCounter.toString(36)}`;
  })();
  return `${tomoId}:${now.toString(36)}:${entropy}`;
}

export function prepareExamAttempt(bank: ExamBank, attemptSeed: string): {
  questions: ExamQuestion[];
  initialAnswers: Record<string, UserExamAnswer>;
} {
  const perModule = bank.tomoId === 'tomo-01' && bank.version?.startsWith('2.');
  let questions: ExamQuestion[];
  if (perModule) {
    const groups = new Map<string, ExamQuestion[]>();
    for (const question of bank.questions) {
      const key = question.relatedModuleId || question.category;
      groups.set(key, [...(groups.get(key) || []), question]);
    }
    const groupKeys = [...groups.keys()].sort();
    const perGroup = Math.max(1, Math.floor((bank.questionsPerAttempt || 18) / Math.max(1, groupKeys.length)));
    const selected = groupKeys.flatMap(key => seededShuffle(groups.get(key)!, `${attemptSeed}|module|${key}`).slice(0, perGroup));
    questions = seededShuffle(selected, `${attemptSeed}|questions`);
  } else {
    questions = seededShuffle(bank.questions, `${attemptSeed}|questions`)
      .slice(0, Math.min(bank.questionsPerAttempt || 15, bank.questions.length));
  }
  const initialAnswers: Record<string, UserExamAnswer> = {};
  questions.forEach((question, index) => {
    if (question.type === 'SEQUENCE' && question.sequenceSteps) {
      let ordered = seededShuffle(question.sequenceSteps, `${attemptSeed}|sequence|${question.id}`);
      // Avoid accidentally presenting the solved sequence while remaining deterministic.
      if (ordered.every((step, stepIndex) => step.correctIndex === stepIndex) && ordered.length > 1) {
        ordered = [...ordered.slice(1), ordered[0]];
      }
      initialAnswers[question.id] = { questionId: question.id, orderedStepIds: ordered.map(step => step.id) };
    }
    void index;
  });
  return { questions, initialAnswers };
}

export interface ExamGrading {
  correctCount: number;
  total: number;
  percentage: number | null;
  passed: boolean;
  tier: ExamResultTier;
  categoryBreakdown: CategoryBreakdown[];
  incorrectQuestionIds: string[];
}

export function gradeExamQuestions(
  bank: ExamBank,
  questions: ExamQuestion[],
  answers: Record<string, UserExamAnswer>,
): ExamGrading {
  let correctCount = 0;
  const categoryStats: Record<string, { correct: number; total: number }> = {};
  const incorrectQuestionIds: string[] = [];
  for (const question of questions) {
    const stats = categoryStats[question.category] ||= { correct: 0, total: 0 };
    stats.total += 1;
    const answer = answers[question.id];
    let isCorrect = false;
    if (question.type === 'SEQUENCE' && question.sequenceSteps) {
      const expected = [...question.sequenceSteps].sort((a, b) => a.correctIndex - b.correctIndex).map(step => step.id);
      const actual = answer?.orderedStepIds || [];
      isCorrect = actual.length === expected.length && actual.every((id, index) => id === expected[index]);
    } else if (question.type === 'MULTIPLE_CHOICE' && question.options) {
      const selected = answer?.selectedOptionIds || [];
      const expected = question.options.filter(option => option.isCorrect).map(option => option.id);
      isCorrect = selected.length === expected.length && expected.every(id => selected.includes(id));
    } else if (question.options) {
      const selected = answer?.selectedOptionIds || [];
      isCorrect = selected.length === 1 && question.options.find(option => option.id === selected[0])?.isCorrect === true;
    }
    if (isCorrect) { correctCount += 1; stats.correct += 1; }
    else incorrectQuestionIds.push(question.id);
  }
  const total = questions.length;
  const percentage = total > 0 ? Math.round((correctCount / total) * 100) : null;
  const threshold = Number.isFinite(bank.passingScorePercent) && bank.passingScorePercent > 0 && bank.passingScorePercent <= 100
    ? bank.passingScorePercent : null;
  const passed = percentage !== null && threshold !== null && percentage >= threshold;
  const tier: ExamResultTier = percentage === null || percentage < 50 ? 'CRITICAL_REVIEW'
    : threshold === null || percentage < threshold ? 'NEAR_PASS'
      : percentage < 85 ? 'THEORY_VERIFIED' : 'SOLID_MASTERY';
  return {
    correctCount, total, percentage, passed, tier, incorrectQuestionIds,
    categoryBreakdown: Object.entries(categoryStats).map(([category, stats]) => ({
      category, correct: stats.correct, total: stats.total,
      percentage: stats.total > 0 ? Math.round((stats.correct / stats.total) * 100) : 0,
    })),
  };
}

/** Read-only projection of the canonical exam history; attempts are not duplicated into learning storage. */
export function collectExamEvidence(curriculum: EvoCurriculum): LearningEvidence[] {
  const uniqueBanks = [...new Map(Object.values(ALL_EXAM_BANKS).map(bank => [bank.tomoId, bank])).values()];
  return uniqueBanks.flatMap(bank => getExamHistory(bank.tomoId)
    .filter(attempt => attempt.tomoId === bank.tomoId)
    .map(attempt => examAttemptEvidence(attempt, curriculum)));
}

export function examAttemptEvidence(attempt: ExamAttemptRecord, curriculum: EvoCurriculum): LearningEvidence {
  const assessments = curriculum.assessments.filter(item => item.examBankId === attempt.tomoId);
  const activeBank = ALL_EXAM_BANKS[attempt.tomoId];
  const isTomo01 = attempt.tomoId === 'tomo-01' || attempt.tomoId === '01';
  const historicalOnly = isTomo01 && attempt.bankVersion !== activeBank?.version;
  const bank = historicalOnly ? LEGACY_EXAM_BANKS['tomo-01:1.0.0-legacy'] : activeBank;
  const bankThreshold = activeBank && Number.isFinite(activeBank.passingScorePercent) && activeBank.passingScorePercent > 0 && activeBank.passingScorePercent <= 100
    ? activeBank.passingScorePercent : null;
  const computedPct = Number.isInteger(attempt.score) && Number.isInteger(attempt.totalQuestions) && attempt.totalQuestions > 0
    && attempt.score >= 0 && attempt.score <= attempt.totalQuestions
    ? Math.round((attempt.score / attempt.totalQuestions) * 100) : null;
  const basicValid = Number.isFinite(attempt.percentage) && attempt.percentage >= 0 && attempt.percentage <= 100
    && computedPct !== null && attempt.percentage === computedPct
    && Number.isFinite(Date.parse(attempt.timestamp)) && assessments.length > 0 && bankThreshold !== null
    && (!attempt.assessmentScope || attempt.assessmentScope === 'COMPREHENSION_ONLY');
  const hasReplayMetadata = Boolean(attempt.attemptSeed || attempt.bankVersion || attempt.questionIds || attempt.userAnswers);
  let replayError: string | null = null;
  if (hasReplayMetadata) {
    const expectedVersion = bank?.version || '1.0.0-legacy';
    const acceptedVersions = new Set([expectedVersion, ...(!bank?.version ? ['1.0.0'] : [])]);
    if (!bank || !attempt.attemptSeed || !Array.isArray(attempt.questionIds) || !Array.isArray(attempt.userAnswers)) {
      replayError = 'EXAM_REPLAY_METADATA_INCOMPLETE';
    } else if (!attempt.bankVersion || !acceptedVersions.has(attempt.bankVersion)) {
      replayError = 'EXAM_BANK_VERSION_MISMATCH';
    } else {
      const expectedQuestions = prepareExamAttempt(bank, attempt.attemptSeed).questions;
      const expectedIds = expectedQuestions.map(question => question.id);
      const actualIds = attempt.questionIds;
      const answers = attempt.userAnswers;
      const answerIds = answers.map(answer => answer?.questionId);
      if (actualIds.length !== expectedIds.length || actualIds.some((id, index) => id !== expectedIds[index])) {
        replayError = 'EXAM_QUESTION_REPLAY_MISMATCH';
      } else if (answers.length !== expectedIds.length || new Set(answerIds).size !== expectedIds.length || expectedIds.some(id => !answerIds.includes(id))) {
        replayError = 'EXAM_ANSWER_SET_MISMATCH';
      } else {
        const answerMap = Object.fromEntries(answers.map(answer => [answer.questionId, answer]));
        const replay = gradeExamQuestions(bank, expectedQuestions, answerMap);
        if (attempt.score !== replay.correctCount || attempt.totalQuestions !== replay.total || attempt.percentage !== replay.percentage) {
          replayError = 'EXAM_REPLAY_SCORE_MISMATCH';
        }
      }
    }
  }
  const replayValid = basicValid && !replayError;
  const validScore = replayValid && !historicalOnly;
  const passed = validScore && bankThreshold !== null && attempt.percentage >= bankThreshold;
  return {
    id: `exam:${attempt.tomoId}:${attempt.id}`,
    activityId: attempt.tomoId,
    kind: 'EXAM_COMPREHENSION',
    status: !validScore ? 'INCONCLUSIVE' : passed ? 'PASSED' : 'FAILED',
    scorePct: validScore ? attempt.percentage : null,
    competencyIds: [...new Set(assessments.flatMap(item => item.competencyIds))],
    provenance: 'DERIVED', scope: 'NOT_APPLICABLE', observedAtUtc: attempt.timestamp,
    source: `EvoTomeExamEngine:${attempt.tomoId}`,
    verificationMethod: hasReplayMetadata
      ? (validScore ? 'SEEDED_BANK_REPLAY_VERIFIED_V1' : 'SEEDED_BANK_REPLAY_REJECTED_V1')
      : 'LEGACY_SCORE_RECORD',
    machineId: null, workspaceSessionId: null, experimentId: null,
    artifact: {
      attemptId: attempt.id, bankVersion: attempt.bankVersion || 'LEGACY_UNKNOWN',
      attemptSeed: attempt.attemptSeed || null, questionIds: attempt.questionIds || null,
      answerCount: attempt.userAnswers?.length ?? null,
      replayVerified: hasReplayMetadata ? replayValid : null,
      replayError,
      historicalOnly,
      note: 'COMPREHENSION_ONLY: este intento no acredita por sí solo dominio ni validación física.',
    },
    error: validScore ? null : historicalOnly ? 'LEGACY_TOMO01_BANK_HISTORICAL_ONLY' : replayError || (bankThreshold === null ? 'EXAM_BANK_OR_THRESHOLD_INVALID' : 'INVALID_OR_EMPTY_EXAM_ATTEMPT'),
  };
}

export interface CausalProjectSubmission {
  experimentId: string;
  diagnosis: 'COOLING_CAPACITY' | 'RAM_SPEED' | 'PSU_FAILURE' | 'UNKNOWN' | '';
  intervention: 'RESTORE_COOLING_AND_RETEST' | 'INCREASE_RAM_SPEED' | 'REPLACE_PSU_WITHOUT_TEST' | '';
  rationale: string;
  acceptsSimulationLimit: boolean;
}

export function evaluateCausalProject(
  project: CurriculumProject,
  priorEvidence: LearningEvidence[],
  submission: CausalProjectSubmission,
  context: { machineId: string; workspaceSessionId: string; nowUtc: string },
): LearningEvidence {
  if (project.id !== 'project:hardware-causal-design' || project.verification !== 'DETERMINISTIC_RUBRIC') {
    throw new Error('PROJECT_REQUIRES_EXPERT_REVIEW_OR_UNKNOWN_ADAPTER');
  }
  const passing = priorEvidence.filter(item => ['PASSED', 'VERIFIED'].includes(item.status));
  const twinIds = project.requiredEvidenceIds.filter(id => id.startsWith('practice:twin-'));
  // Select one coherent evidence chain; an older passing attempt must not shadow a newer valid clone.
  const twin = twinIds.map(id => passing.find(item => item.activityId === id && item.experimentId === submission.experimentId && item.machineId === context.machineId));
  const sameExperiment = twinIds.length === 3 && twin.every(Boolean);
  const otherRequired = project.requiredEvidenceIds.filter(id => !id.startsWith('practice:twin-')).map(id => passing.find(item => item.activityId === id));
  const required = [...otherRequired, ...twin];
  const allRequired = required.every(Boolean);
  const rationale = submission.rationale.trim();
  const discussesLimits = submission.acceptsSimulationLimit && /simulad|modelo/i.test(rationale) && /f[ií]sic|real/i.test(rationale);
  const scores: Record<string, number> = {
    evidence: allRequired && sameExperiment ? 25 : 0,
    diagnosis: submission.diagnosis === 'COOLING_CAPACITY' ? 25 : 0,
    design: submission.intervention === 'RESTORE_COOLING_AND_RETEST' ? 25 : 0,
    limits: rationale.length >= 80 && discussesLimits ? 25 : 0,
  };
  const scorePct = Object.values(scores).reduce((sum, value) => sum + value, 0);
  const errors = [
    !allRequired ? 'MISSING_REQUIRED_PRACTICE_EVIDENCE' : null,
    allRequired && !sameExperiment ? 'EXPERIMENT_OR_CLONE_IDENTITY_MISMATCH' : null,
    scores.diagnosis === 0 ? 'CAUSAL_DIAGNOSIS_NOT_SUPPORTED' : null,
    scores.design === 0 ? 'INTERVENTION_NOT_CONTROLLED_OR_REVERSIBLE' : null,
    scores.limits === 0 ? 'RATIONALE_OR_SIMULATION_LIMIT_INSUFFICIENT' : null,
  ].filter((item): item is string => Boolean(item));
  return {
    id: `project:${project.id}:${submission.experimentId}`,
    activityId: project.id, kind: 'PROJECT_RESULT', status: scorePct === 100 ? 'VERIFIED' : 'SUBMITTED',
    scorePct, competencyIds: project.competencyIds, provenance: 'DERIVED', scope: 'SIMULATED', observedAtUtc: context.nowUtc,
    source: 'EvoAssessmentEngine', verificationMethod: 'EVO_DETERMINISTIC_CAUSAL_RUBRIC_V1',
    machineId: context.machineId, workspaceSessionId: context.workspaceSessionId, experimentId: submission.experimentId,
    artifact: { rubricScores: scores, diagnosis: submission.diagnosis, intervention: submission.intervention, rationale, acceptsSimulationLimit: submission.acceptsSimulationLimit },
    error: errors.length ? errors.join('|') : null,
  };
}
