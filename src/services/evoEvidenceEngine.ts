// EVO LABS // EVIDENCE ENGINE — línea de tiempo V2 recomputada y replay-verificada.
import type { LearningEvidence, LearningEvidenceKind } from '../education/contracts';
import { EVO_CURRICULUM } from '../education/curriculumBlueprint';
import type { Tomo01LearningProjection } from '../education/tomo01/learningProjection';
import { isTomo01EvidenceCurrentEligible, isTomo01EvidenceValid } from '../education/tomo01/evidenceReplay';
import { TOMO01_JOURNEY, TOMO_01_MODULE_ID, tomo01CheckActivityId } from '../education/tomo01/tomo01Pack';
import { tomo01AppliedActivityId } from '../education/tomo01/lessonAppliedDefinitions';
import { tomo01EvidenceEligibilityLabel } from '../education/tomo01/evidenceReplay';

export type ProvenanceType =
  | 'SIMULATED' | 'AGENT_REPORTED' | 'IMPORTED_RECORD' | 'BROWSER_REPORTED' | 'USER_ENTERED' | 'DERIVED' | 'UNKNOWN'
  | 'SYSTEM_REPORTED' | 'MEASURED' | 'USER_REPORTED' | 'CALCULATED' | 'ESTIMATED' | 'VERIFIED';
export type CapabilityStatus = 'NO_OBSERVADA' | 'EN_DESARROLLO' | 'DEMOSTRADA' | 'VERIFIED';
export type EvidenceType = 'KNOWLEDGE_CHECK' | 'LAB_RESULT' | 'DIAGNOSIS' | 'COMPARISON' | 'EXAM_RESULT' | 'TECHNICAL_REPORT' | 'SYSTEM_OBSERVATION' | 'USER_DOCUMENTED';

export interface EvoEvidenceItem {
  id: string;
  source: string;
  type: EvidenceType;
  title: string;
  description: string;
  tomoId?: string;
  chapterNumber?: number;
  labId?: string;
  skillId: string;
  status: CapabilityStatus;
  timestamp: string;
  provenance: ProvenanceType;
  scope: LearningEvidence['scope'];
  result?: string;
  evidenceReference?: string;
  whyExplanation: string;
  currentEligible?: boolean;
}
export interface EvoCapability {
  id: string;
  name: string;
  description: string;
  status: CapabilityStatus;
  statusLabel: string;
  evidenceCount: number;
  evidences: EvoEvidenceItem[];
  whyExplanation: string;
  nextStepRequirement: string;
}
export interface NextBestAction {
  title: string;
  description: string;
  whyExplanation: string;
  ctaText: string;
  actionKey: 'start_tomo01' | 'continue_academy' | 'continue_tomo02' | 'continue_chapter' | 'take_exam' | 'start_lab' | 'view_dossier';
  chapterId?: string;
}
export interface EvoEvolutionTraceNode {
  id: 'APRENDER' | 'PRACTICAR' | 'COMPROBAR' | 'DEMOSTRAR';
  title: string;
  isUnlocked: boolean;
  activeCount: number;
  description: string;
}

const KIND_TYPE: Record<LearningEvidenceKind, EvidenceType> = {
  LESSON_COMPLETION: 'USER_DOCUMENTED', LESSON_CHECK: 'KNOWLEDGE_CHECK', EXAM_COMPREHENSION: 'EXAM_RESULT',
  PRACTICE_RESULT: 'LAB_RESULT', DIAGNOSTIC_RESULT: 'DIAGNOSIS', PROJECT_RESULT: 'TECHNICAL_REPORT',
};

function itemStatus(item: LearningEvidence): CapabilityStatus {
  if (item.status === 'VERIFIED' && item.scope === 'PHYSICAL') return 'VERIFIED';
  if (item.status === 'VERIFIED' || item.status === 'PASSED') return 'DEMOSTRADA';
  if (item.status === 'COMPLETED' || item.status === 'SUBMITTED') return 'EN_DESARROLLO';
  return 'NO_OBSERVADA';
}

export function projectLearningEvidence(item: LearningEvidence, title: string, currentEligible = true): EvoEvidenceItem {
  const historicalLabel = tomo01EvidenceEligibilityLabel(item);
  const step = TOMO01_JOURNEY.find(candidate => candidate.activityId === item.activityId
    || (candidate.kind === 'LESSON' && [tomo01CheckActivityId(candidate.activityId), tomo01AppliedActivityId(candidate.activityId)].includes(item.activityId)));
  return {
    id: item.id, source: item.source, type: KIND_TYPE[item.kind], title,
    description: `${item.kind} · ${item.verificationMethod}. Alcance ${item.scope}; procedencia ${item.provenance}.`,
    tomoId: item.activityId.includes('tomo-01') || item.activityId === 'tomo-01' ? '01' : undefined,
    labId: item.activityId.startsWith('practice:') ? item.activityId : undefined,
    skillId: item.competencyIds[0] || 'SIN_COMPETENCIA',
    status: currentEligible ? itemStatus(item) : 'NO_OBSERVADA', currentEligible, timestamp: item.observedAtUtc, provenance: item.provenance, scope: item.scope,
    result: `${item.status}${item.scorePct === null ? '' : ` · ${item.scorePct}%`}${currentEligible ? '' : ' · HISTÓRICO NO ELEGIBLE'}`,
    evidenceReference: item.id,
    whyExplanation: !currentEligible ? (historicalLabel || 'Artefacto histórico íntegro; no alimenta la elegibilidad curricular actual.') : item.error
      ? `Resultado ${item.status}: ${item.error}. No se promueve a dominio.`
      : `Artefacto ${item.id} aceptado por replay del contrato ${item.verificationMethod}. ${item.scope === 'SIMULATED' ? 'No acredita hardware físico.' : ''}`,
  };
}

export class EvoEvidenceEngine {
  public static getEvidenceGraph(projection?: Tomo01LearningProjection): {
    evidences: EvoEvidenceItem[];
    capabilities: EvoCapability[];
    nextAction: NextBestAction;
    traceNodes: EvoEvolutionTraceNode[];
  } {
    const curriculum = projection?.curriculumEngine.curriculum || EVO_CURRICULUM;
    const progress = projection?.tomo01Progress;
    const allEvidence = projection?.allEvidence || [];
    const validEvidence = allEvidence.filter(item => isTomo01EvidenceValid(item, curriculum, allEvidence));
    const currentIds = new Set(allEvidence.filter(item => isTomo01EvidenceCurrentEligible(item, curriculum, allEvidence)).map(item => item.id));
    const titleFor = (item: LearningEvidence) => {
      const step = TOMO01_JOURNEY.find(candidate => candidate.activityId === item.activityId
        || (candidate.kind === 'LESSON' && [tomo01CheckActivityId(candidate.activityId), tomo01AppliedActivityId(candidate.activityId)].includes(item.activityId)));
      if (step) return step.title;
      return curriculum.lessons.find(lesson => lesson.id === item.activityId)?.title
        || curriculum.practices.find(practice => practice.id === item.activityId)?.title
        || curriculum.projects.find(project => project.id === item.activityId)?.title || item.activityId;
    };
    const evidences = validEvidence.map(item => projectLearningEvidence(item, titleFor(item), currentIds.has(item.id)))
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    const module = curriculum.modules.find(item => item.id === TOMO_01_MODULE_ID)!;
    const capabilities = module.competencyIds.map((id): EvoCapability => {
      const competency = curriculum.competencies.find(item => item.id === id)!;
      const evaluation = projection?.evaluations[id];
      const linked = evidences.filter(item => item.currentEligible !== false && (() => {
        const raw = validEvidence.find(evidence => evidence.id === item.id);
        return raw?.competencyIds.includes(id);
      })());
      const status: CapabilityStatus = evaluation?.status === 'VALIDATED_REAL' ? 'VERIFIED'
        : evaluation?.status === 'DEMONSTRATED_SIMULATED' ? 'DEMOSTRADA'
          : evaluation && !['NOT_STARTED', 'UNKNOWN'].includes(evaluation.status) ? 'EN_DESARROLLO' : 'NO_OBSERVADA';
      return {
        id, name: competency.title, description: competency.description, status,
        statusLabel: status === 'VERIFIED' ? 'VALIDADA · REAL' : status === 'DEMOSTRADA' ? 'DEMOSTRADA · SIMULATED' : status === 'EN_DESARROLLO' ? 'EN DESARROLLO' : 'NO OBSERVADA',
        evidenceCount: linked.length, evidences: linked,
        whyExplanation: `Contrato V2: ${evaluation?.status || 'NOT_STARTED'}. Sólo evidencias con replay válido alimentan este estado.`,
        nextStepRequirement: evaluation?.gaps.filter(gap => gap.code !== 'CONTENT_PLANNED').map(gap => gap.label).join(' · ')
          || (status === 'DEMOSTRADA' ? 'Dominio SIMULATED demostrado; validación física no acreditada.' : 'Sin brechas pendientes para el alcance observado.'),
      };
    });
    const nextStep = progress?.nextStep || TOMO01_JOURNEY[0];
    const nextAction: NextBestAction = progress?.tomo02Unlocked ? {
      title: 'CONTINUAR AL TOMO 02 · WINDOWS', description: `Tomo 01 PASSED · ${progress.outcomeScope}.`,
      whyExplanation: 'Los seis ejes V2 tienen evidencia válida; el handoff conserva Pasaporte, discrepancias y UNKNOWN.',
      ctaText: 'ABRIR TOMO 02 →', actionKey: 'continue_tomo02',
    } : {
      title: nextStep.title, description: `${nextStep.kind} · Módulo ${nextStep.moduleCode} del recorrido A–I.`,
      whyExplanation: progress?.recoveryStep ? 'Hay una ruta de refuerzo activa derivada del último resultado.' : 'Es la siguiente actividad habilitada según gates y replay V2.',
      ctaText: nextStep.kind === 'EXAM' ? 'IR AL EXAMEN V2 →' : 'CONTINUAR EN ACADEMY →',
      actionKey: nextStep.kind === 'EXAM' ? 'take_exam' : 'continue_academy', chapterId: nextStep.activityId,
    };
    const counts = progress?.counts;
    const traceNodes: EvoEvolutionTraceNode[] = [
      { id: 'APRENDER', title: '1. APRENDER', isUnlocked: (counts?.lessonsPassed || 0) > 0, activeCount: counts?.lessonsPassed || 0, description: `${counts?.lessonsTotal || 18} lecciones con estudio + check + aplicación` },
      { id: 'PRACTICAR', title: '2. PRACTICAR', isUnlocked: (counts?.labsPassed || 0) > 0, activeCount: counts?.labsPassed || 0, description: `${counts?.labsTotal || 9} laboratorios A–I con replay y alcance` },
      { id: 'COMPROBAR', title: '3. COMPROBAR', isUnlocked: Boolean(counts?.examPassed || counts?.capstoneVerified), activeCount: Number(Boolean(counts?.examPassed)) + Number(Boolean(counts?.capstoneVerified)), description: 'Examen ≥80% COMPREHENSION_ONLY + capstone VERIFIED' },
      { id: 'DEMOSTRAR', title: '4. DEMOSTRAR', isUnlocked: Boolean(progress?.tomo02Unlocked), activeCount: progress?.tomo02Unlocked ? 1 : 0, description: progress?.outcomeScope || 'Cierre pendiente · no equivale a validación física' },
    ];
    return { evidences, capabilities, nextAction, traceNodes };
  }
}
