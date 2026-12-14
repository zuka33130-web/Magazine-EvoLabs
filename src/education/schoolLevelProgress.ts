import type { EvoSchoolLevel } from '../data/evoLearningPaths';
import type { CompetencyEvaluation, EvoCurriculum, LearningEvidence } from './contracts';

export type SchoolLevelStatusLabel =
  | 'GUÍA VISTA'
  | 'GUÍA PENDIENTE'
  | 'DISPONIBLE'
  | 'EN CURSO'
  | 'TEORÍA REGISTRADA'
  | 'DEMOSTRADO · SIM'
  | 'VALIDADO REAL'
  | 'EDICIÓN PARCIAL'
  | 'EN DESARROLLO';

export interface SchoolLevelEditorialProgress {
  levelNumber: number;
  statusLabel: SchoolLevelStatusLabel;
  editorialLabel: string;
  totalUnits: number;
  availableUnits: number;
  studiedUnits: number;
  passedExamTomos: number;
  tomeCount: number;
  demonstratedCompetencies: number;
  physicalValidatedCompetencies: number;
  totalCompetencies: number;
}

export interface SchoolLevelProgressInput {
  level: EvoSchoolLevel;
  curriculum: EvoCurriculum;
  allEvidence: readonly LearningEvidence[];
  evaluations: Readonly<Record<string, CompetencyEvaluation>>;
  /** Unit IDs completed in legacy readers; projected as editorial study only, never mastery. */
  legacyStudiedUnitIds?: ReadonlySet<string>;
  /** Legacy activity (for example BootLab or a forensic case) without canonical lesson evidence. */
  hasLegacyActivity?: boolean;
  introSeen?: boolean;
}

const lessonStudied = (item: LearningEvidence) => item.kind === 'LESSON_COMPLETION'
  && (item.status === 'COMPLETED' || item.status === 'PASSED' || item.status === 'VERIFIED');
const examPassed = (item: LearningEvidence) => item.kind === 'EXAM_COMPREHENSION'
  && (item.status === 'PASSED' || item.status === 'VERIFIED');

/**
 * Separates editorial availability, study records, comprehension and demonstrated competency.
 * In particular, completing one lab/exam never marks a multi-tome level as mastered.
 */
export function evaluateSchoolLevelProgress(input: SchoolLevelProgressInput): SchoolLevelEditorialProgress {
  const { level, curriculum, allEvidence, evaluations } = input;
  if (level.levelNumber === 0) {
    return {
      levelNumber: 0,
      statusLabel: input.introSeen ? 'GUÍA VISTA' : 'GUÍA PENDIENTE',
      editorialLabel: 'Guía de método · no emite evidencia académica',
      totalUnits: 0, availableUnits: 0, studiedUnits: 0, passedExamTomos: 0, tomeCount: 0,
      demonstratedCompetencies: 0, physicalValidatedCompetencies: 0, totalCompetencies: 0,
    };
  }

  const modules = curriculum.modules.filter(module => module.tomeId !== null && level.tomos.includes(module.tomeId));
  const moduleIds = new Set(modules.map(module => module.id));
  const units = curriculum.units.filter(unit => moduleIds.has(unit.moduleId));
  const unitIds = new Set(units.map(unit => unit.id));
  const lessons = curriculum.lessons.filter(lesson => unitIds.has(lesson.unitId));
  const availableUnits = units.filter(unit => unit.availability === 'AVAILABLE'
    && lessons.some(lesson => lesson.unitId === unit.id && lesson.availability === 'AVAILABLE' && Boolean(lesson.content))).length;

  const studiedLessonIds = new Set(allEvidence.filter(lessonStudied).map(item => item.activityId));
  const studiedUnits = units.filter(unit => input.legacyStudiedUnitIds?.has(unit.id)
    || unit.lessonIds.some(lessonId => studiedLessonIds.has(lessonId))).length;
  const passedExamTomos = level.tomos.filter(tomeId => allEvidence.some(item => examPassed(item)
    && item.activityId === `tomo-${tomeId}`)).length;

  const competencyIds = [...new Set(modules.flatMap(module => module.competencyIds))];
  const moduleEvaluations = competencyIds.map(id => evaluations[id]).filter(Boolean);
  const demonstratedCompetencies = moduleEvaluations.filter(item => item.status === 'DEMONSTRATED_SIMULATED' || item.status === 'VALIDATED_REAL').length;
  const physicalValidatedCompetencies = moduleEvaluations.filter(item => item.status === 'VALIDATED_REAL').length;
  const totalUnits = units.length;
  const totalCompetencies = competencyIds.length;
  const fullyEdited = totalUnits > 0 && availableUnits === totalUnits;
  const theoryRegistered = fullyEdited && studiedUnits === totalUnits && passedExamTomos === level.tomos.length;
  const allDemonstrated = theoryRegistered && totalCompetencies > 0 && demonstratedCompetencies === totalCompetencies;

  let statusLabel: SchoolLevelStatusLabel;
  if (availableUnits === 0) statusLabel = 'EN DESARROLLO';
  else if (!fullyEdited) statusLabel = studiedUnits > 0 || input.hasLegacyActivity ? 'EN CURSO' : 'EDICIÓN PARCIAL';
  else if (allDemonstrated) statusLabel = physicalValidatedCompetencies === totalCompetencies ? 'VALIDADO REAL' : 'DEMOSTRADO · SIM';
  else if (theoryRegistered) statusLabel = 'TEORÍA REGISTRADA';
  else if (studiedUnits > 0 || passedExamTomos > 0 || demonstratedCompetencies > 0 || input.hasLegacyActivity) statusLabel = 'EN CURSO';
  else statusLabel = 'DISPONIBLE';

  const editorialLabel = availableUnits === 0
    ? 'Edición en desarrollo'
    : `Edición ${availableUnits}/${totalUnits} · Estudio ${studiedUnits}/${totalUnits} · Teoría ${passedExamTomos}/${level.tomos.length} · Competencias ${demonstratedCompetencies}/${totalCompetencies}`;

  return {
    levelNumber: level.levelNumber,
    statusLabel,
    editorialLabel,
    totalUnits,
    availableUnits,
    studiedUnits,
    passedExamTomos,
    tomeCount: level.tomos.length,
    demonstratedCompetencies,
    physicalValidatedCompetencies,
    totalCompetencies,
  };
}
