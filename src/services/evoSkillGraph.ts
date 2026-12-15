// EVO LABS // SKILL GRAPH — proyección del contrato V2, sin XP ni flags acreditativos.
import type { CompetencyEvaluation, CompetencyStatus } from '../education/contracts';
import { EVO_CURRICULUM } from '../education/curriculumBlueprint';
import type { Tomo01LearningProjection } from '../education/tomo01/learningProjection';
import { isTomo01EvidenceCurrentEligible } from '../education/tomo01/evidenceReplay';
import { TOMO01_JOURNEY, TOMO_01_MODULES, TOMO_01_MODULE_ID, tomo01LessonId } from '../education/tomo01/tomo01Pack';

export type SkillStatus = 'NO_OBSERVADA' | 'EN_DESARROLLO' | 'DEMOSTRADA' | 'VERIFICADA';
export type SkillActionKey = 'start_tomo01' | 'continue_academy' | 'continue_chapter' | 'start_lab' | 'take_exam' | 'open_cases' | 'view_dossier';

export interface TraceabilityCheckItem {
  id: string;
  label: string;
  isDone: boolean;
  requiredFor: 'EN_DESARROLLO' | 'DEMOSTRADA' | 'VERIFICADA';
}
export interface SkillGraphNode {
  id: string;
  name: string;
  description: string;
  status: SkillStatus;
  statusLabel: string;
  contractStatus: CompetencyStatus;
  scope: CompetencyEvaluation['scope'] | 'UNKNOWN';
  prerequisites: string[];
  supports: string[];
  demonstratedBy: string[];
  verifiedBy: string[];
  unlocks: string[];
  relations: { tomo?: string; chapters?: string[]; labs?: string[]; cases?: string[]; exam?: string; evidences?: string[]; tools?: string[] };
  traceability: { whyState: string; checklist: TraceabilityCheckItem[] };
  associatedEvidencesCount: number;
  whatIsMissing: string;
  nextAction: { label: string; actionKey: SkillActionKey; targetId?: string };
}

const STATUS_LABEL: Record<SkillStatus, string> = {
  NO_OBSERVADA: 'NO OBSERVADA', EN_DESARROLLO: 'EN DESARROLLO', DEMOSTRADA: 'DEMOSTRADA · SIMULATED', VERIFICADA: 'VALIDADA · REAL',
};

export function projectCompetencyStatus(status: CompetencyStatus | undefined): SkillStatus {
  if (status === 'VALIDATED_REAL') return 'VERIFICADA';
  if (status === 'DEMONSTRATED_SIMULATED') return 'DEMOSTRADA';
  if (status && ['COMPREHENDING', 'COMPREHENSION_VERIFIED', 'PRACTICING', 'REVIEW_REQUIRED'].includes(status)) return 'EN_DESARROLLO';
  return 'NO_OBSERVADA';
}

const EMPTY_EVALUATION = (competencyId: string): CompetencyEvaluation => ({
  competencyId, status: 'NOT_STARTED', recognizedAcrossSpecializationIds: [],
  counts: { comprehensionPassed: 0, practicesPassed: 0, diagnosticsPassed: 0, projectsVerified: 0, projectsSubmitted: 0 },
  bestComprehensionScorePct: null, scope: 'NOT_APPLICABLE', evidenceIds: [], gaps: [], prerequisites: [],
});

export class EvoSkillGraphService {
  public static getSkillGraph(projection?: Tomo01LearningProjection): {
    nodes: SkillGraphNode[];
    totalSkillsCount: number;
    demonstratedCount: number;
    verifiedCount: number;
    inDevelopmentCount: number;
    unobservedCount: number;
  } {
    const curriculum = projection?.curriculumEngine.curriculum || EVO_CURRICULUM;
    const module = curriculum.modules.find(item => item.id === TOMO_01_MODULE_ID)!;
    const allEvidence = projection?.allEvidence || [];
    const validEvidence = allEvidence.filter(item => isTomo01EvidenceCurrentEligible(item, curriculum, allEvidence));
    const validIds = new Set(validEvidence.map(item => item.id));
    const supports = new Map<string, string[]>();
    for (const id of module.competencyIds) supports.set(id, []);
    for (const id of module.competencyIds) {
      const competency = curriculum.competencies.find(item => item.id === id)!;
      competency.prerequisiteCompetencyIds.forEach(prerequisite => supports.get(prerequisite)?.push(id));
    }

    const nodes = module.competencyIds.map((id): SkillGraphNode => {
      const competency = curriculum.competencies.find(item => item.id === id)!;
      const evaluation = projection?.evaluations[id] || EMPTY_EVALUATION(id);
      const status = projectCompetencyStatus(evaluation.status);
      const moduleSpec = TOMO_01_MODULES.find(item => item.competencyIds.includes(id));
      const lessons = curriculum.lessons.filter(item => item.id.startsWith('lesson:tomo-01:') && item.competencyIds.includes(id));
      const practices = curriculum.practices.filter(item => item.id.startsWith('practice:tomo-01:') && item.competencyIds.includes(id));
      const evidenceIds = evaluation.evidenceIds.filter(evidenceId => validIds.has(evidenceId));
      const criteria = competency.criteria;
      const checklist: TraceabilityCheckItem[] = [
        { id: `${id}:comprehension`, label: `Comprensión ≥${criteria.minimumComprehensionScorePct}% (${evaluation.bestComprehensionScorePct ?? '—'}%)`, isDone: evaluation.counts.comprehensionPassed > 0 && (evaluation.bestComprehensionScorePct ?? 0) >= criteria.minimumComprehensionScorePct, requiredFor: 'EN_DESARROLLO' },
        ...(criteria.requiredPracticeCount > 0 ? [{ id: `${id}:practice`, label: `Prácticas con replay ${evaluation.counts.practicesPassed}/${criteria.requiredPracticeCount}`, isDone: evaluation.counts.practicesPassed >= criteria.requiredPracticeCount, requiredFor: 'DEMOSTRADA' as const }] : []),
        ...(criteria.requiresDiagnosticEvidence ? [{ id: `${id}:diagnostic`, label: 'Evidencia diagnóstica con alcance y retest/límite', isDone: evaluation.counts.diagnosticsPassed > 0, requiredFor: 'DEMOSTRADA' as const }] : []),
        ...(criteria.requiresVerifiedProject ? [{ id: `${id}:project`, label: 'Capstone integral VERIFIED', isDone: evaluation.counts.projectsVerified > 0, requiredFor: 'DEMOSTRADA' as const }] : []),
        { id: `${id}:physical`, label: 'Validación física REAL independiente (no exigida para cerrar Tomo 01 SIMULATED)', isDone: evaluation.status === 'VALIDATED_REAL', requiredFor: 'VERIFICADA' },
      ];
      const gaps = evaluation.gaps.filter(gap => gap.code !== 'CONTENT_PLANNED');
      const firstGapActivity = gaps.find(gap => gap.activityId)?.activityId;
      const fallbackActivity = lessons[0]?.id || practices[0]?.id || (moduleSpec ? tomo01LessonId(moduleSpec.lessons[0].slug) : TOMO01_JOURNEY[0].activityId);
      const nextCurriculumActivity = gaps.some(gap => gap.code === 'PROJECT' || gap.code === 'PROJECT_REVIEW') && evaluation.counts.practicesPassed >= criteria.requiredPracticeCount
        ? 'project:tomo-01-integral'
        : gaps.some(gap => gap.code === 'PRACTICE' || gap.code === 'DIAGNOSTIC')
          ? practices[0]?.id || fallbackActivity
          : gaps.some(gap => gap.code === 'COMPREHENSION') && projection?.tomo01Progress.counts.lessonsPassed === projection.tomo01Progress.counts.lessonsTotal
            ? 'tomo-01' : fallbackActivity;
      const targetId = firstGapActivity || nextCurriculumActivity;
      const isExam = targetId === 'tomo-01';
      return {
        id, name: competency.title, description: competency.description,
        status, statusLabel: STATUS_LABEL[status], contractStatus: evaluation.status, scope: evaluation.scope,
        prerequisites: competency.prerequisiteCompetencyIds,
        supports: supports.get(id) || [],
        demonstratedBy: [...lessons.map(item => item.title), ...practices.map(item => item.title)],
        verifiedBy: evaluation.status === 'VALIDATED_REAL' ? ['Cadena V2 con evidencia PHYSICAL y replay válido'] : ['Pendiente: evidencia física REAL admisible; el examen solo acredita COMPREHENSION_ONLY'],
        unlocks: status === 'DEMOSTRADA' || status === 'VERIFICADA' ? ['Progresión curricular según gates del recorrido'] : [],
        relations: {
          tomo: '01', chapters: moduleSpec ? [moduleSpec.code] : [], labs: practices.map(item => item.id), evidences: evidenceIds,
          exam: 'Examen Tomo 01 v2 · 18 ítems · ≥80% · COMPREHENSION_ONLY',
        },
        traceability: {
          whyState: `Estado recomputado por EvoLearningEngine: ${evaluation.status}. ${evidenceIds.length} evidencia(s) V2 íntegra(s) enlazada(s). Los flags clásicos C01–C07 no participan en esta evaluación.`,
          checklist,
        },
        associatedEvidencesCount: evidenceIds.length,
        whatIsMissing: gaps.length ? gaps.map(gap => gap.label).join(' · ') : status === 'DEMOSTRADA'
          ? 'Dominio SIMULATED demostrado. La validación física requiere otra cadena de evidencia REAL.'
          : status === 'VERIFICADA' ? 'Sin brechas del contrato V2 para el alcance observado.' : 'Iniciá la actividad indicada para observar esta competencia.',
        nextAction: { label: isExam ? 'ABRIR GATE DE EXAMEN →' : 'CONTINUAR EN ACADEMY →', actionKey: isExam ? 'take_exam' : 'continue_academy', targetId },
      };
    });
    return {
      nodes, totalSkillsCount: nodes.length,
      demonstratedCount: nodes.filter(node => node.status === 'DEMOSTRADA').length,
      verifiedCount: nodes.filter(node => node.status === 'VERIFICADA').length,
      inDevelopmentCount: nodes.filter(node => node.status === 'EN_DESARROLLO').length,
      unobservedCount: nodes.filter(node => node.status === 'NO_OBSERVADA').length,
    };
  }
}
