import { ContentValidator } from '../authoring/validator';
import { ALL_EXAM_BANKS } from '../components/exam/data';
import { CANONICAL_TOMES, getPracticeLab } from '../data/evoCatalog';
import { EVO_SCHOOL_LEVELS, EVO_TOMES_PEDAGOGY } from '../data/evoLearningPaths';
import { TOME_DETAILED_CURRICULUM } from '../data/tomeDetailedCurriculum';
import { SURFACE_CAPABILITIES } from '../evoLab/capabilities';
import { EVO_CURRICULUM } from './curriculumBlueprint';
import { buildKnowledgeGraph, findPrerequisiteCycles } from './knowledgeGraph';
import type {
  CurriculumAssessment, CurriculumCompetency, CurriculumLesson, CurriculumModule,
  CurriculumPractice, CurriculumProject, CurriculumSpecialization, CurriculumStage,
  CurriculumUnit, EvoCurriculum, KnowledgeGraph,
} from './contracts';

export interface CurriculumAudit {
  valid: boolean;
  errors: string[];
  warnings: string[];
  counts: {
    specializations: number;
    stages: number;
    modules: number;
    availableModules: number;
    plannedModules: number;
    units: number;
    lessons: number;
    practices: number;
    embeddedPractices: number;
    assessments: number;
    projects: number;
    competencies: number;
    sharedCompetencies: number;
    graphNodes: number;
    graphEdges: number;
  };
}

type Entity = { id: string; availability?: string };
const unique = <T,>(values: T[]) => [...new Set(values)];

export class EvoCurriculumEngine {
  readonly graph: KnowledgeGraph;
  private readonly specializationMap: Map<string, CurriculumSpecialization>;
  private readonly stageMap: Map<string, CurriculumStage>;
  private readonly moduleMap: Map<string, CurriculumModule>;
  private readonly unitMap: Map<string, CurriculumUnit>;
  private readonly lessonMap: Map<string, CurriculumLesson>;
  private readonly practiceMap: Map<string, CurriculumPractice>;
  private readonly assessmentMap: Map<string, CurriculumAssessment>;
  private readonly projectMap: Map<string, CurriculumProject>;
  private readonly competencyMap: Map<string, CurriculumCompetency>;

  constructor(readonly curriculum: EvoCurriculum = EVO_CURRICULUM) {
    const index = <T extends { id: string }>(items: T[]) => new Map(items.map(item => [item.id, item]));
    this.specializationMap = index(curriculum.specializations);
    this.stageMap = index(curriculum.stages);
    this.moduleMap = index(curriculum.modules);
    this.unitMap = index(curriculum.units);
    this.lessonMap = index(curriculum.lessons);
    this.practiceMap = index(curriculum.practices);
    this.assessmentMap = index(curriculum.assessments);
    this.projectMap = index(curriculum.projects);
    this.competencyMap = index(curriculum.competencies);
    this.graph = buildKnowledgeGraph(curriculum);
  }

  getSpecialization(id: string) { return this.specializationMap.get(id) || null; }
  getStage(id: string) { return this.stageMap.get(id) || null; }
  getModule(id: string) { return this.moduleMap.get(id) || null; }
  getUnit(id: string) { return this.unitMap.get(id) || null; }
  getLesson(id: string) { return this.lessonMap.get(id) || null; }
  getPractice(id: string) { return this.practiceMap.get(id) || null; }
  getAssessment(id: string) { return this.assessmentMap.get(id) || null; }
  getProject(id: string) { return this.projectMap.get(id) || null; }
  getCompetency(id: string) { return this.competencyMap.get(id) || null; }

  getModuleUnits(moduleId: string): CurriculumUnit[] {
    const module = this.getModule(moduleId);
    return module ? module.unitIds.map(id => this.getUnit(id)).filter((item): item is CurriculumUnit => Boolean(item)) : [];
  }
  getUnitLessons(unitId: string): CurriculumLesson[] {
    const unit = this.getUnit(unitId);
    return unit ? unit.lessonIds.map(id => this.getLesson(id)).filter((item): item is CurriculumLesson => Boolean(item)).sort((a, b) => a.order - b.order) : [];
  }
  getUnitPractices(unitId: string): CurriculumPractice[] {
    const unit = this.getUnit(unitId);
    return unit ? unit.practiceIds.map(id => this.getPractice(id)).filter((item): item is CurriculumPractice => Boolean(item)) : [];
  }
  getSpecializationCompetencies(specializationId: string): CurriculumCompetency[] {
    const moduleIds = this.curriculum.stages.filter(stage => stage.specializationId === specializationId).flatMap(stage => stage.moduleIds);
    const ids = unique(this.curriculum.modules.filter(module => moduleIds.includes(module.id)).flatMap(module => module.competencyIds));
    return ids.map(id => this.getCompetency(id)).filter((item): item is CurriculumCompetency => Boolean(item));
  }
  getSpecializationsForCompetency(competencyId: string): CurriculumSpecialization[] {
    return this.curriculum.specializations.filter(spec => this.getSpecializationCompetencies(spec.id).some(item => item.id === competencyId));
  }

  audit(): CurriculumAudit {
    const errors: string[] = [];
    const warnings: string[] = [];
    if (!ContentValidator.isValidSemver(this.curriculum.version)) errors.push(`INVALID_CURRICULUM_SEMVER:${this.curriculum.version}`);
    const groups: Entity[][] = [
      this.curriculum.specializations, this.curriculum.stages, this.curriculum.modules,
      this.curriculum.units, this.curriculum.lessons, this.curriculum.practices,
      this.curriculum.assessments, this.curriculum.projects, this.curriculum.competencies,
    ];
    const allIds = new Set<string>();
    for (const item of groups.flat()) {
      if (!item.id.trim()) errors.push('EMPTY_ENTITY_ID');
      if (allIds.has(item.id)) errors.push(`DUPLICATE_ENTITY_ID:${item.id}`);
      allIds.add(item.id);
    }
    const requireRef = (exists: boolean, message: string) => { if (!exists) errors.push(message); };
    const requireCompetencies = (owner: string, ids: string[]) => ids.forEach(id => requireRef(this.competencyMap.has(id), `MISSING_COMPETENCY:${owner}->${id}`));

    for (const spec of this.curriculum.specializations) {
      requireRef(Boolean(this.projectMap.get(spec.capstoneProjectId)), `MISSING_CAPSTONE:${spec.id}`);
      spec.stageIds.forEach(id => requireRef(this.stageMap.get(id)?.specializationId === spec.id, `INVALID_STAGE_PARENT:${spec.id}->${id}`));
    }
    for (const stage of this.curriculum.stages) {
      stage.prerequisiteStageIds.forEach(id => requireRef(this.stageMap.has(id), `MISSING_STAGE_PREREQUISITE:${stage.id}->${id}`));
      stage.moduleIds.forEach(id => requireRef(this.moduleMap.has(id), `MISSING_STAGE_MODULE:${stage.id}->${id}`));
      if (!stage.moduleIds.length) warnings.push(`EMPTY_STAGE:${stage.id}`);
    }
    for (const module of this.curriculum.modules) {
      requireCompetencies(module.id, module.competencyIds);
      module.prerequisiteModuleIds.forEach(id => requireRef(this.moduleMap.has(id), `MISSING_MODULE_PREREQUISITE:${module.id}->${id}`));
      module.unitIds.forEach(id => requireRef(this.unitMap.get(id)?.moduleId === module.id, `INVALID_UNIT_PARENT:${module.id}->${id}`));
      if (module.availability === 'AVAILABLE' && !module.unitIds.length) errors.push(`AVAILABLE_MODULE_WITHOUT_UNITS:${module.id}`);
    }
    for (const unit of this.curriculum.units) {
      requireCompetencies(unit.id, unit.competencyIds);
      if (!unit.lessonIds.length) errors.push(`UNIT_WITHOUT_LESSONS:${unit.id}`);
    }
    for (const lesson of this.curriculum.lessons) {
      requireRef(this.unitMap.get(lesson.unitId)?.lessonIds.includes(lesson.id) === true, `LESSON_NOT_INDEXED:${lesson.id}`);
      requireCompetencies(lesson.id, lesson.competencyIds);
      if (lesson.delivery === 'PLANNED' && lesson.availability !== 'PLANNED') errors.push(`PLANNED_DELIVERY_AVAILABLE:${lesson.id}`);
      if (lesson.delivery === 'EMBEDDED' && !lesson.content?.explanation.trim()) errors.push(`EMBEDDED_LESSON_EMPTY:${lesson.id}`);
    }
    for (const practice of this.curriculum.practices) {
      requireRef(this.unitMap.get(practice.unitId)?.practiceIds.includes(practice.id) === true, `PRACTICE_NOT_INDEXED:${practice.id}`);
      requireCompetencies(practice.id, practice.competencyIds);
      requireRef(Boolean(SURFACE_CAPABILITIES[practice.surfaceId]), `UNREGISTERED_PRACTICE_SURFACE:${practice.id}->${practice.surfaceId}`);
      if (practice.adapter === 'EXTERNAL_SURFACE') {
        const lab = practice.labId ? getPracticeLab(practice.labId) : null;
        requireRef(Boolean(lab && lab.status === 'DISPONIBLE' && lab.target), `UNAVAILABLE_EXTERNAL_PRACTICE:${practice.id}`);
      }
    }
    for (const assessment of this.curriculum.assessments) {
      requireCompetencies(assessment.id, assessment.competencyIds);
      const bank = assessment.examBankId ? ALL_EXAM_BANKS[assessment.examBankId] : null;
      requireRef(Boolean(bank && !bank.isUnderDevelopment && bank.questions.length > 0), `INVALID_ASSESSMENT_BANK:${assessment.id}`);
      if (bank && assessment.passingScorePercent !== bank.passingScorePercent) errors.push(`ASSESSMENT_PASS_SCORE_MISMATCH:${assessment.id}:${assessment.passingScorePercent}!=${bank.passingScorePercent}`);
      if (assessment.scope !== 'COMPREHENSION_ONLY') errors.push(`ASSESSMENT_OVERCLAIM:${assessment.id}`);
    }
    for (const project of this.curriculum.projects) {
      requireCompetencies(project.id, project.competencyIds);
      project.specializationIds.forEach(id => requireRef(this.specializationMap.has(id), `UNKNOWN_PROJECT_SPECIALIZATION:${project.id}->${id}`));
      if (project.verification === 'DETERMINISTIC_RUBRIC') {
        const points = project.rubric.reduce((sum, item) => sum + item.points, 0);
        if (points !== 100) errors.push(`DETERMINISTIC_RUBRIC_NOT_100:${project.id}:${points}`);
        project.requiredEvidenceIds.forEach(id => requireRef(this.practiceMap.has(id), `MISSING_PROJECT_EVIDENCE_REQUIREMENT:${project.id}->${id}`));
      }
    }
    for (const competency of this.curriculum.competencies) {
      competency.prerequisiteCompetencyIds.forEach(id => requireRef(this.competencyMap.has(id), `MISSING_COMPETENCY_PREREQUISITE:${competency.id}->${id}`));
      if (competency.criteria.physicalValidationRequired) warnings.push(`PHYSICAL_VALIDATION_REQUIRES_NATIVE_REVIEW:${competency.id}`);
    }
    findPrerequisiteCycles(this.graph).forEach(cycle => errors.push(`PREREQUISITE_CYCLE:${cycle}`));
    for (const edge of this.graph.edges) {
      requireRef(this.graph.adjacency[edge.from] !== undefined && this.graph.adjacency[edge.to] !== undefined, `DANGLING_GRAPH_EDGE:${edge.from}->${edge.to}`);
    }
    const canonicalLevelByTome = new Map(CANONICAL_TOMES.map(tomo => [tomo.id, tomo.levelNumber]));
    const schoolTomes = new Set<string>();
    for (const level of EVO_SCHOOL_LEVELS) {
      for (const tomoId of level.tomos) {
        if (schoolTomes.has(tomoId)) errors.push(`SCHOOL_TOME_DUPLICATED:${level.levelNumber}->${tomoId}`);
        schoolTomes.add(tomoId);
        const canonicalLevel = canonicalLevelByTome.get(tomoId);
        if (canonicalLevel !== undefined && canonicalLevel !== level.levelNumber) {
          errors.push(`SCHOOL_LEVEL_MISMATCH:${tomoId}:${level.levelNumber}!=${canonicalLevel}`);
        }
      }
    }
    for (const [tomoId, pedagogy] of Object.entries(EVO_TOMES_PEDAGOGY)) {
      if (!schoolTomes.has(tomoId)) errors.push(`SCHOOL_TOME_MISSING:${tomoId}`);
      const canonicalLevel = canonicalLevelByTome.get(tomoId);
      const expectedLabel = canonicalLevel === undefined ? null : `NIVEL ${canonicalLevel}: ${EVO_SCHOOL_LEVELS.find(level => level.levelNumber === canonicalLevel)?.title}`;
      if (pedagogy.levelNumber !== canonicalLevel) errors.push(`PEDAGOGY_LEVEL_MISMATCH:${tomoId}`);
      if (expectedLabel && pedagogy.levelName !== expectedLabel) errors.push(`PEDAGOGY_LEVEL_LABEL_MISMATCH:${tomoId}`);
      const canonicalTomo = CANONICAL_TOMES.find(tomo => tomo.id === tomoId);
      if (expectedLabel && canonicalTomo?.levelName !== expectedLabel) errors.push(`CATALOG_LEVEL_LABEL_MISMATCH:${tomoId}`);
      if (expectedLabel && TOME_DETAILED_CURRICULUM[tomoId]?.level !== expectedLabel) errors.push(`DETAILED_LEVEL_LABEL_MISMATCH:${tomoId}`);
    }

    const sharedCompetencies = this.curriculum.competencies.filter(comp => this.getSpecializationsForCompetency(comp.id).length > 1).length;
    return {
      valid: errors.length === 0, errors, warnings,
      counts: {
        specializations: this.curriculum.specializations.length,
        stages: this.curriculum.stages.length,
        modules: this.curriculum.modules.length,
        availableModules: this.curriculum.modules.filter(item => item.availability === 'AVAILABLE').length,
        plannedModules: this.curriculum.modules.filter(item => item.availability === 'PLANNED').length,
        units: this.curriculum.units.length,
        lessons: this.curriculum.lessons.length,
        practices: this.curriculum.practices.length,
        embeddedPractices: this.curriculum.practices.filter(item => item.adapter !== 'EXTERNAL_SURFACE').length,
        assessments: this.curriculum.assessments.length,
        projects: this.curriculum.projects.length,
        competencies: this.curriculum.competencies.length,
        sharedCompetencies,
        graphNodes: this.graph.nodes.length,
        graphEdges: this.graph.edges.length,
      },
    };
  }
}
