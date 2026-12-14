import { ALL_EXAM_BANKS } from '../components/exam/data';
import { CANONICAL_TOMES } from '../data/evoCatalog';
import { EVO_CURRICULUM } from '../education/curriculumBlueprint';
import type { CompetencyDomain, CurriculumAssessment, CurriculumAvailability, CurriculumLesson, CurriculumPractice } from '../education/contracts';
import { SURFACE_CAPABILITIES } from '../evoLab/capabilities';
import type {
  AuthoringRegistry,
  ChapterSchema,
  CheckSchema,
  ContentStatus,
  EpistemicProvenance,
  EvidenceSchema,
  LabSchema,
  SkillSchema,
  TomoSchema,
} from './schema';

export const EVO_AUTHORING_VERSION = '2.0.0';
/** Deterministic release stamp for this projection; runtime evidence carries its own capture time. */
export const EVO_AUTHORING_SNAPSHOT_AT = '2026-12-12T00:00:00.000Z';

const DOMAIN_MAP: Record<CompetencyDomain, SkillSchema['domain']> = {
  METHOD: 'METODO', HARDWARE: 'HARDWARE', REPAIR: 'DIAGNOSTICO', WINDOWS: 'WINDOWS',
  NETWORKS: 'REDES', SECURITY: 'SEGURIDAD', PERFORMANCE: 'RENDIMIENTO', PROGRAMMING: 'PROGRAMACION',
  AI: 'IA', ELECTRONICS: 'ELECTRONICA', VIRTUALIZATION: 'VIRTUALIZACION', RESEARCH: 'INVESTIGACION',
  GAME_ENGINE: 'GAME_ENGINE',
};

const COVER_BY_LEVEL: Record<number, string> = {
  1: 'amber', 2: 'purple', 3: 'orange', 4: 'cyan', 5: 'rose', 6: 'violet', 7: 'yellow', 8: 'sky',
};

function availabilityStatus(availability: CurriculumAvailability): ContentStatus {
  return availability === 'AVAILABLE' ? 'STABLE' : availability === 'PARTIAL' ? 'REVIEW' : 'DRAFT';
}

function assessmentCheck(assessment: CurriculumAssessment): CheckSchema {
  const examBankId = assessment.examBankId || '';
  const bank = ALL_EXAM_BANKS[examBankId];
  return {
    id: `check:${assessment.id}`,
    origin: 'CANONICAL_CURRICULUM',
    label: assessment.title,
    question: `${assessment.title}. Superar el ${assessment.passingScorePercent}% en el banco ${examBankId}.`,
    checkType: 'EXTERNAL_ASSESSMENT',
    options: [],
    explanation: `Referencia canónica a ${bank?.questions.length || 0} preguntas. La ejecución, seed y calificación pertenecen a AssessmentEngine; acredita únicamente comprensión.`,
    failureFeedback: 'Revisá las unidades vinculadas y repetí el intento en el motor de exámenes.',
    weight: 10,
    targetSkillId: assessment.competencyIds[0],
    externalAssessment: {
      assessmentId: assessment.id,
      examBankId,
      passingScorePercent: assessment.passingScorePercent,
      scope: assessment.scope,
    },
    version: EVO_CURRICULUM.version,
    updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
    status: availabilityStatus(assessment.availability),
  };
}

function lessonSections(lessons: CurriculumLesson[], sourceLabel: string) {
  return lessons.flatMap((lesson, index) => {
    const base = {
      id: `${lesson.id}:section`,
      title: `${index + 1}. ${lesson.title}`,
      layout: 'NARRATIVE' as const,
      contentText: lesson.content?.explanation
        || `${lesson.objective} Fuente editorial: ${sourceLabel}. La lección se abre en su lector canónico.`,
    };
    const sections = [base];
    if (lesson.content?.technicalDetail) {
      sections.push({ ...base, id: `${lesson.id}:technical`, title: `Detalle técnico · ${lesson.title}`, contentText: lesson.content.technicalDetail });
    }
    if (lesson.content?.application) {
      sections.push({ ...base, id: `${lesson.id}:application`, title: `Aplicación · ${lesson.title}`, contentText: lesson.content.application });
    }
    if (lesson.content?.decisionRule) {
      sections.push({ ...base, id: `${lesson.id}:decision`, title: `Regla de decisión · ${lesson.title}`, contentText: lesson.content.decisionRule });
    }
    if (!lesson.content && lesson.delivery === 'PLANNED') {
      base.contentText = `${lesson.objective} Contenido PLANIFICADO: todavía no emite evidencia ni dominio.`;
    }
    return sections;
  });
}

export function practiceDefinitionProvenance(practice: CurriculumPractice): EpistemicProvenance {
  if (practice.adapter === 'RAM_LATENCY') return 'CALCULATED';
  if (practice.adapter === 'DIGITAL_TWIN_CAUSAL') return 'SIMULATED';
  const kind = SURFACE_CAPABILITIES[practice.surfaceId]?.kind;
  if (kind === 'SIMULATION_ONLY') return 'SIMULATED';
  // Mixed-mode or didactic surfaces only know their concrete provenance at runtime.
  return 'UNKNOWN';
}

function practiceLab(practice: CurriculumPractice, tomoId: string, levelNumber: number): LabSchema {
  const provenance = practiceDefinitionProvenance(practice);
  return {
    id: practice.id,
    origin: 'CANONICAL_CURRICULUM',
    tomoId: `tomo-${tomoId}`,
    chapterId: practice.unitId,
    title: practice.title,
    objective: practice.brief,
    labType: practice.methodStage === 'DIAGNOSTICAR' ? 'DIAGNOSTIC_FLOW'
      : practice.adapter === 'EXTERNAL_SURFACE' ? 'INTERACTIVE_SANDBOX' : 'STEP_BY_STEP',
    difficulty: levelNumber <= 2 ? 'PRINCIPIANTE' : levelNumber <= 5 ? 'INTERMEDIO' : 'AVANZADO',
    steps: practice.evidenceCriteria.map((criterion, index) => ({
      id: `${practice.id}:criterion:${index + 1}`,
      stepNumber: index + 1,
      title: `Criterio verificable ${index + 1}`,
      instruction: criterion,
      targetComponent: practice.surfaceId,
      expectedOutcome: provenance === 'UNKNOWN'
        ? 'Resultado y procedencia se determinan en tiempo de ejecución; no se presume medición física.'
        : `Artefacto ${provenance} validado por el adaptador canónico; no implica medición física.`,
      provenance,
    })),
    validationCriteria: practice.evidenceCriteria,
    toolsRequired: practice.toolIds.length ? practice.toolIds : [practice.surfaceId],
    initialSystemState: {
      surfaceId: practice.surfaceId,
      labId: practice.labId,
      adapter: practice.adapter,
      operation: practice.operation || null,
      provenanceAtDefinition: provenance,
    },
    // Definitions live in registry.evidences; a static preview never emits learner evidence.
    evidenceGenerated: [],
    version: EVO_CURRICULUM.version,
    updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
    status: availabilityStatus(practice.availability),
  };
}

/**
 * Projects Curriculum V1 into the legacy authoring view model.
 * It copies no exam questions and emits no learner achievement: every runtime result
 * remains owned by AssessmentEngine / EvoLearningRepository / EvoOperatingProvider.
 */
export function createCanonicalAuthoringRegistry(): AuthoringRegistry {
  const checks = EVO_CURRICULUM.assessments.map(assessmentCheck);
  const checkByAssessmentId = new Map(EVO_CURRICULUM.assessments.map((assessment, index) => [assessment.id, checks[index]]));
  const unitById = new Map(EVO_CURRICULUM.units.map(unit => [unit.id, unit]));

  // Five planned post-Tomo extensions live in the specialization map; they are not fake Tomos.
  const tomoUnits = EVO_CURRICULUM.units.filter(unit => /^module:tomo-\d{2}$/.test(unit.moduleId));
  const chapters: ChapterSchema[] = tomoUnits.map(unit => {
    const tomoId = unit.moduleId.replace(/^module:tomo-/, '');
    const lessons = unit.lessonIds.map(id => EVO_CURRICULUM.lessons.find(lesson => lesson.id === id)).filter((lesson): lesson is CurriculumLesson => Boolean(lesson));
    return {
      id: unit.id,
      origin: 'CANONICAL_CURRICULUM',
      tomoId: `tomo-${tomoId}`,
      chapterNumber: unit.order,
      title: unit.title,
      subtitle: unit.subtitle,
      type: 'EDITORIAL',
      sections: lessonSections(lessons, unit.sourceRefs.map(ref => ref.label).join(' · ') || `Tomo ${tomoId}`),
      readingTimeMin: unit.estimatedMinutes,
      checkpoints: unit.assessmentIds.map(id => checkByAssessmentId.get(id)).filter((check): check is CheckSchema => Boolean(check)),
      targetSkills: unit.competencyIds,
      evidenceGenerated: [],
      version: EVO_CURRICULUM.version,
      updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
      status: availabilityStatus(unit.availability),
    };
  });

  const labs: LabSchema[] = EVO_CURRICULUM.practices.map(practice => {
    const unit = unitById.get(practice.unitId);
    const tomoId = unit?.moduleId.replace(/^module:tomo-/, '') || '';
    const levelNumber = CANONICAL_TOMES.find(tomo => tomo.id === tomoId)?.levelNumber || 1;
    return practiceLab(practice, tomoId, levelNumber);
  });

  const skills: SkillSchema[] = EVO_CURRICULUM.competencies.map(competency => ({
    id: competency.id,
    name: competency.title,
    domain: DOMAIN_MAP[competency.domain],
    description: competency.description,
    prerequisites: competency.prerequisiteCompetencyIds,
    supports: EVO_CURRICULUM.competencies.filter(candidate => candidate.prerequisiteCompetencyIds.includes(competency.id)).map(candidate => candidate.id),
    unlocks: [...new Set(EVO_CURRICULUM.practices.filter(practice => practice.competencyIds.includes(competency.id)).map(practice => practice.surfaceId))],
    demonstratedBy: EVO_CURRICULUM.practices.filter(practice => practice.competencyIds.includes(competency.id)).map(practice => practice.id),
    verifiedBy: checks.filter(check => check.externalAssessment && EVO_CURRICULUM.assessments.find(assessment => assessment.id === check.externalAssessment?.assessmentId)?.competencyIds.includes(competency.id)).map(check => check.id),
    version: EVO_CURRICULUM.version,
    updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
    status: availabilityStatus(competency.availability),
  }));

  const evidences: EvidenceSchema[] = EVO_CURRICULUM.practices.map(practice => ({
    id: `evidence-definition:${practice.id}`,
    origin: 'CANONICAL_CURRICULUM',
    sourceId: practice.id,
    sourceType: 'LAB',
    skillId: practice.competencyIds[0],
    title: `Definición de artefacto · ${practice.title}`,
    description: 'Contrato de evidencia esperada. La instancia del estudiante sólo existe tras ejecutar el adaptador y persistir LearningEvidence validada.',
    provenance: practiceDefinitionProvenance(practice),
    expectedArtifacts: practice.evidenceCriteria,
    whyExplanation: `Competencias vinculadas: ${practice.competencyIds.join(', ')}. Una visita o esta definición estática no acreditan dominio.`,
    version: EVO_CURRICULUM.version,
    updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
    status: availabilityStatus(practice.availability),
  }));

  const tomos: TomoSchema[] = CANONICAL_TOMES.map(tomo => {
    const module = EVO_CURRICULUM.modules.find(item => item.id === `module:tomo-${tomo.id}`);
    const units = tomoUnits.filter(unit => unit.moduleId === module?.id);
    const estimatedHours = units.length > 0 && units.every(unit => unit.estimatedMinutes !== null)
      ? Math.round(units.reduce((sum, unit) => sum + unit.estimatedMinutes!, 0) / 6) / 10
      : null;
    return {
      id: `tomo-${tomo.id}`,
      origin: 'CANONICAL_CURRICULUM',
      tomoNumber: tomo.tomoNumber,
      title: tomo.title,
      subtitle: tomo.subtitle,
      description: tomo.description,
      coverTheme: COVER_BY_LEVEL[tomo.levelNumber] || 'zinc',
      estimatedHours,
      prerequisiteTomoIds: (module?.prerequisiteModuleIds || []).map(id => id.replace(/^module:/, '')),
      targetSkills: module?.competencyIds || [],
      chapters: chapters.filter(chapter => chapter.tomoId === `tomo-${tomo.id}`),
      labs: labs.filter(lab => lab.tomoId === `tomo-${tomo.id}`),
      cases: [],
      version: EVO_AUTHORING_VERSION,
      updatedAt: EVO_AUTHORING_SNAPSHOT_AT,
      status: tomo.editorialStatus === 'PUBLISHED' ? 'STABLE' : tomo.editorialStatus === 'IN_DEVELOPMENT' ? 'REVIEW' : 'DRAFT',
    };
  });

  return { tomos, chapters, labs, cases: [], skills, checks, evidences };
}
