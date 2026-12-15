// EVO LABS // NEXT BEST ACTION — reglas deterministas sobre Tomo01Progress V2.
import type { Tomo01LearningProjection } from '../education/tomo01/learningProjection';

export type ActionPriorityLevel = 'BLOQUEANTE' | 'CONTINUIDAD' | 'VERIFICACIÓN' | 'PRÁCTICA' | 'PROFUNDIZACIÓN' | 'EXPLORACIÓN';
export type AdaptiveActionKey =
  | 'start_tomo01' | 'continue_academy' | 'continue_tomo02' | 'continue_chapter' | 'take_exam'
  | 'audit_pc' | 'start_boot_lab' | 'start_repair_lab' | 'start_lab' | 'open_cases' | 'view_dossier';
export interface NextBestActionItem {
  id: string;
  actionTitle: string;
  categoryTag: string;
  priorityLevel: ActionPriorityLevel;
  whyExplanation: string;
  whatChanges: string;
  ctaText: string;
  actionKey: AdaptiveActionKey;
  targetChapterId?: string;
  targetLabId?: string;
  evidenceSourceRef?: string;
}

export class EvoAdaptivePathService {
  public static getNextBestAction(projection?: Tomo01LearningProjection): NextBestActionItem {
    const progress = projection?.tomo01Progress;
    if (!progress) {
      return {
        id: 'nba-academy-unavailable', actionTitle: 'ABRIR EVO ACADEMY · TOMO 01 V2', categoryTag: 'RUTA RECOMENDADA', priorityLevel: 'CONTINUIDAD',
        whyExplanation: 'El recorrido A–I calcula la próxima acción desde evidencias con replay, no desde flags históricos.',
        whatChanges: 'Abre el estado del learner activo sin fabricar progreso.', ctaText: 'ABRIR ACADEMY →', actionKey: 'start_tomo01',
      };
    }
    if (progress.tomo02Unlocked) {
      return {
        id: 'nba-tomo02-handoff', actionTitle: 'CONTINUAR AL TOMO 02 · LA BIBLIA NEGRA DE WINDOWS', categoryTag: 'HANDOFF V2 VERIFICADO', priorityLevel: 'PROFUNDIZACIÓN',
        whyExplanation: `Completaste 18/18 lecciones con estudio + check + aplicación, ${progress.counts.labsTotal}/${progress.counts.labsTotal} experimentos, examen ≥80%, Pasaporte, Capstone V2 y ${progress.counts.competenciesTotal}/${progress.counts.competenciesTotal} competencias. Alcance: ${progress.outcomeScope}.`,
        whatChanges: 'Transfiere Pasaporte, discrepancias, UNKNOWN y evidencias al diagnóstico Windows; no declara validación física si el alcance es SIMULATION_VALIDATED.',
        ctaText: 'ABRIR FRONTERA TOMO 02 →', actionKey: 'continue_tomo02', targetChapterId: 'transition:tomo-02', evidenceSourceRef: 'Tomo01Progress · tomo02Unlocked=true',
      };
    }
    const step = progress.recoveryStep || progress.nextStep;
    if (!step) {
      return {
        id: 'nba-blocking-competencies', actionTitle: 'RESOLVER BRECHAS DE CIERRE DEL TOMO 01', categoryTag: 'AUDITORÍA DE GATES', priorityLevel: 'BLOQUEANTE',
        whyExplanation: progress.blockingCompetencies.map(item => `${item.title}: ${item.gaps.join(', ')}`).join(' | ') || 'Revisá Pasaporte y replay de las evidencias existentes.',
        whatChanges: 'Recomputa el estado sin otorgar acreditación hasta que todas las dependencias sean íntegras.',
        ctaText: 'REVISAR CIERRE EN ACADEMY →', actionKey: 'continue_academy', targetChapterId: 'transition:tomo-02',
      };
    }
    const recovery = Boolean(progress.recoveryStep);
    const exam = step.kind === 'EXAM';
    return {
      id: `nba-v2-${step.id}`,
      actionTitle: `${recovery ? 'RETOMAR REFUERZO' : exam ? 'COMPROBAR COMPRENSIÓN INTEGRAL' : 'CONTINUAR ACADEMY'} · ${step.title}`,
      categoryTag: `MÓDULO ${step.moduleCode} · ${step.kind}`,
      priorityLevel: recovery ? 'BLOQUEANTE' : exam ? 'VERIFICACIÓN' : step.kind === 'LAB' || step.kind === 'PROJECT' ? 'PRÁCTICA' : 'CONTINUIDAD',
      whyExplanation: recovery
        ? 'El último intento quedó registrado y activó recuperación. Revisar el error antes de reintentar conserva la trazabilidad sin borrar historial.'
        : `Es la siguiente actividad habilitada del recorrido A–I. Estado actual: ${progress.counts.lessonsPassed}/${progress.counts.lessonsTotal} lecciones completas y ${progress.counts.labsPassed}/${progress.counts.labsTotal} labs.`,
      whatChanges: exam
        ? 'Un examen v2 ≥80% con replay acredita COMPREHENSION_ONLY; todavía se requieren Pasaporte y capstone VERIFIED.'
        : 'Registra o consolida evidencia V2 para este hito; ningún flag clásico ni porcentaje de pantalla sustituye su contrato.',
      ctaText: recovery ? 'ABRIR REFUERZO →' : exam ? 'IR AL EXAMEN V2 (≥80%) →' : `CONTINUAR ${step.kind} →`,
      actionKey: exam ? 'take_exam' : 'continue_academy', targetChapterId: step.activityId,
      evidenceSourceRef: recovery ? 'Tomo01Journey.recoveryActivityIds + evidencia replayada' : `Tomo01Progress.nextStep · ${step.activityId}`,
    };
  }
}
