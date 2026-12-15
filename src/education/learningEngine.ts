import { EvoCurriculumEngine } from './curriculumEngine';
import { HARDWARE_CAUSAL_CYCLE } from './curriculumBlueprint';
import type {
  CompetencyEvaluation, CompetencyStatus, EvoCurriculum, IntegratedLearningCycle,
  LearnerProfile, LearningEvidence,
} from './contracts';
import type { TechnicalPassportV2 } from '../services/technicalPassportV2';
import { isTomo01EvidenceCurrentEligible } from './tomo01/evidenceReplay';
import { evaluateTomo01Progress, type Tomo01Progress } from './tomo01/journeyEngine';

const passing = (item: LearningEvidence) => item.status === 'PASSED' || item.status === 'VERIFIED';

/** Keep the strongest attempt per activity so retakes preserve history without inflating requirements. */
function bestAttempts(evidence: LearningEvidence[], predicate: (item: LearningEvidence) => boolean): LearningEvidence[] {
  const byActivity = new Map<string, LearningEvidence>();
  for (const item of evidence.filter(predicate)) {
    const previous = byActivity.get(item.activityId);
    const rank = (candidate: LearningEvidence) => (candidate.status === 'VERIFIED' ? 3 : candidate.status === 'PASSED' ? 2 : candidate.status === 'SUBMITTED' ? 1 : 0) * 1000 + (candidate.scorePct ?? -1);
    if (!previous || rank(item) > rank(previous)) byActivity.set(item.activityId, item);
  }
  return [...byActivity.values()];
}

export class EvoLearningEngine {
  readonly curriculumEngine: EvoCurriculumEngine;
  constructor(readonly curriculum: EvoCurriculum = new EvoCurriculumEngine().curriculum) {
    this.curriculumEngine = new EvoCurriculumEngine(curriculum);
  }

  evaluateCompetency(competencyId: string, allEvidence: LearningEvidence[]): CompetencyEvaluation {
    const competency = this.curriculumEngine.getCompetency(competencyId);
    if (!competency) {
      return { competencyId, status: 'UNKNOWN', recognizedAcrossSpecializationIds: [], counts: { comprehensionPassed: 0, practicesPassed: 0, diagnosticsPassed: 0, projectsVerified: 0, projectsSubmitted: 0 }, bestComprehensionScorePct: null, scope: 'NOT_APPLICABLE', evidenceIds: [], gaps: [{ code: 'EVIDENCE_ERROR', label: 'Competencia no registrada.', activityId: null }], prerequisites: [] };
    }
    const relevant = allEvidence.filter(item => item.competencyIds.includes(competencyId));
    const assessmentMinimum = (activityId: string) => this.curriculum.assessments.find(item => item.examBankId === activityId)?.passingScorePercent
      ?? competency.criteria.minimumComprehensionScorePct;
    const exams = bestAttempts(relevant, item => item.kind === 'EXAM_COMPREHENSION' && passing(item) && item.scorePct !== null && item.scorePct >= assessmentMinimum(item.activityId));
    const practices = bestAttempts(relevant, item => item.kind === 'PRACTICE_RESULT' && passing(item));
    const diagnostics = bestAttempts(relevant, item => (item.kind === 'DIAGNOSTIC_RESULT' || (item.kind === 'PRACTICE_RESULT' && item.artifact?.includesDiagnostic === true)) && passing(item));
    const verifiedProjects = bestAttempts(relevant, item => item.kind === 'PROJECT_RESULT' && item.status === 'VERIFIED');
    const submittedProjects = bestAttempts(relevant, item => item.kind === 'PROJECT_RESULT' && item.status === 'SUBMITTED');
    const lessons = relevant.some(item => item.kind === 'LESSON_COMPLETION' && ['COMPLETED', 'PASSED', 'VERIFIED'].includes(item.status));
    const scores = exams.map(item => item.scorePct!);
    const gaps: CompetencyEvaluation['gaps'] = [];
    if (competency.availability === 'PLANNED') gaps.push({ code: 'CONTENT_PLANNED', label: 'Contenido y laboratorio específicos planificados; todavía no emiten dominio.', activityId: null });
    const registeredThresholds = [...new Set(this.curriculum.assessments.filter(item => item.competencyIds.includes(competencyId)).map(item => item.passingScorePercent))];
    const thresholdLabel = registeredThresholds.length ? `${registeredThresholds.join('% / ')}% según banco` : `≥ ${competency.criteria.minimumComprehensionScorePct}%`;
    if (!exams.length) gaps.push({ code: 'COMPREHENSION', label: `Falta evaluación de comprensión aprobada (${thresholdLabel}).`, activityId: null });
    if (practices.length < competency.criteria.requiredPracticeCount) gaps.push({ code: 'PRACTICE', label: `Faltan ${competency.criteria.requiredPracticeCount - practices.length} práctica(s) aprobada(s) distinta(s).`, activityId: null });
    if (competency.criteria.requiresDiagnosticEvidence && !diagnostics.length) gaps.push({ code: 'DIAGNOSTIC', label: 'Falta evidencia de diagnóstico aprobada.', activityId: null });
    if (competency.criteria.requiresVerifiedProject && !verifiedProjects.length) {
      gaps.push(submittedProjects.length
        ? { code: 'PROJECT_REVIEW', label: 'Proyecto entregado: falta verificación completa o revisión experta.', activityId: submittedProjects[0].activityId }
        : { code: 'PROJECT', label: 'Falta proyecto verificado.', activityId: null });
    }
    const demonstration = [...practices, ...diagnostics, ...verifiedProjects];
    const physical = demonstration.length > 0 && demonstration.every(item => item.scope === 'PHYSICAL' && (item.provenance === 'AGENT_REPORTED' || item.provenance === 'BROWSER_REPORTED'));
    if (competency.criteria.physicalValidationRequired && !physical) gaps.push({ code: 'PHYSICAL_VALIDATION', label: 'Esta competencia exige validación física nativa trazable.', activityId: null });
    const functionalGaps = gaps.filter(gap => gap.code !== 'CONTENT_PLANNED');
    let status: CompetencyStatus;
    if (!functionalGaps.length && competency.availability === 'AVAILABLE') status = physical ? 'VALIDATED_REAL' : 'DEMONSTRATED_SIMULATED';
    else if (submittedProjects.length && gaps.every(gap => ['PROJECT_REVIEW', 'CONTENT_PLANNED'].includes(gap.code))) status = 'REVIEW_REQUIRED';
    else if (practices.length || diagnostics.length || submittedProjects.length) status = 'PRACTICING';
    else if (exams.length) status = 'COMPREHENSION_VERIFIED';
    else if (lessons || relevant.length) status = 'COMPREHENDING';
    else status = 'NOT_STARTED';
    const prerequisites = competency.prerequisiteCompetencyIds.map(id => {
      const target = this.curriculumEngine.getCompetency(id);
      const evaluation = this.evaluateCompetency(id, allEvidence);
      return { competencyId: id, title: target?.title || id, status: evaluation.status };
    });
    return {
      competencyId, status,
      recognizedAcrossSpecializationIds: this.curriculumEngine.getSpecializationsForCompetency(competencyId).map(item => item.id),
      counts: {
        comprehensionPassed: exams.length, practicesPassed: practices.length,
        diagnosticsPassed: diagnostics.length, projectsVerified: verifiedProjects.length, projectsSubmitted: submittedProjects.length,
      },
      bestComprehensionScorePct: scores.length ? Math.max(...scores) : null,
      scope: status === 'VALIDATED_REAL' ? 'PHYSICAL' : status === 'DEMONSTRATED_SIMULATED' ? 'SIMULATED' : 'NOT_APPLICABLE',
      evidenceIds: relevant.map(item => item.id), gaps, prerequisites,
    };
  }

  evaluateAll(profile: LearnerProfile, examEvidence: LearningEvidence[]): Record<string, CompetencyEvaluation> {
    const rawEvidence = [...profile.evidence, ...examEvidence];
    const allEvidence = rawEvidence.filter(item => isTomo01EvidenceCurrentEligible(item, this.curriculum, rawEvidence));
    return Object.fromEntries(this.curriculum.competencies.map(competency => [competency.id, this.evaluateCompetency(competency.id, allEvidence)]));
  }

  evaluateTomo01Journey(profile: LearnerProfile, passport: TechnicalPassportV2, examEvidence: LearningEvidence[] = [], nowMs?: number): Tomo01Progress {
    const rawEvidence = [...profile.evidence, ...examEvidence];
    const validEvidence = rawEvidence.filter(item => isTomo01EvidenceCurrentEligible(item, this.curriculum, rawEvidence));
    const evaluations = this.evaluateAll(profile, examEvidence);
    return evaluateTomo01Progress({ profile, curriculum: this.curriculum, allEvidence: validEvidence, evaluations, passport, nowMs });
  }

  evaluateSpecialization(specializationId: string, evaluations: Record<string, CompetencyEvaluation>) {
    const competencies = this.curriculumEngine.getSpecializationCompetencies(specializationId);
    const demonstrated = competencies.filter(item => ['DEMONSTRATED_SIMULATED', 'VALIDATED_REAL'].includes(evaluations[item.id]?.status));
    const planned = competencies.filter(item => item.availability === 'PLANNED');
    return {
      specializationId,
      competencyCount: competencies.length,
      demonstratedCount: demonstrated.length,
      physicalValidatedCount: competencies.filter(item => evaluations[item.id]?.status === 'VALIDATED_REAL').length,
      comprehensionOnlyCount: competencies.filter(item => evaluations[item.id]?.status === 'COMPREHENSION_VERIFIED').length,
      plannedCount: planned.length,
      // Counts are evidence facts, not a fabricated weighted completion percentage.
      competencies,
    };
  }

  evaluateCycle(cycle: IntegratedLearningCycle = HARDWARE_CAUSAL_CYCLE, allEvidence: LearningEvidence[] = []) {
    allEvidence = allEvidence.filter(item => isTomo01EvidenceCurrentEligible(item, this.curriculum, allEvidence));
    const steps = cycle.steps.map(step => {
      const matches = allEvidence.filter(item => item.activityId === step.completionEvidenceActivityId);
      const complete = matches.some(item => {
        if (step.nodeKind === 'LESSON') return ['COMPLETED', 'PASSED', 'VERIFIED'].includes(item.status);
        if (step.nodeKind === 'PROJECT') return item.status === 'VERIFIED';
        if (step.nodeKind !== 'ASSESSMENT') return passing(item);
        const assessmentMinimum = this.curriculum.assessments.find(assessment => assessment.examBankId === step.completionEvidenceActivityId)?.passingScorePercent;
        return passing(item) && assessmentMinimum !== undefined && item.scorePct !== null && item.scorePct >= assessmentMinimum;
      });
      const submitted = !complete && matches.some(item => item.status === 'SUBMITTED');
      return { ...step, complete, submitted, evidenceIds: matches.map(item => item.id) };
    });
    const mastery = cycle.competencyIds.map(id => this.evaluateCompetency(id, allEvidence));
    return {
      cycleId: cycle.id, steps,
      completedSteps: steps.filter(step => step.complete).length,
      nextStep: steps.find(step => !step.complete) || null,
      allCompetenciesDemonstrated: mastery.every(item => ['DEMONSTRATED_SIMULATED', 'VALIDATED_REAL'].includes(item.status)),
      mastery,
    };
  }
}
