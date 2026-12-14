import { ALL_EXAM_BANKS } from '../components/exam/data';
import type { EvoCurriculum } from './contracts';
import { EVO_CURRICULUM, HARDWARE_CAUSAL_CYCLE } from './curriculumBlueprint';

export interface ExamReviewTarget {
  tomeId: string;
  moduleId: string;
  unitId: string;
  lessonId: string | null;
  chapterId: string | null;
  openDirectReader: boolean;
}

export type ExamContinueTarget =
  | { kind: 'CYCLE_STEP'; nodeId: string }
  | { kind: 'PRACTICE'; practiceId: string }
  | { kind: 'NONE' };

function bankFor(bankId: string) {
  const clean = bankId.toLowerCase().replace(/^tomo-/, '');
  return ALL_EXAM_BANKS[bankId] || ALL_EXAM_BANKS[clean] || ALL_EXAM_BANKS[`tomo-${clean}`] || null;
}

export function examTomeId(bankId: string): string | null {
  if (bankId === 'vertical-hw-causal') return '01';
  const bank = bankFor(bankId);
  if (bank && /^\d{2}$/.test(bank.tomoNumber)) return bank.tomoNumber;
  const match = /^(?:tomo-)?(\d{2})$/.exec(bankId);
  return match?.[1] || null;
}

export function examModuleId(bankId: string, curriculum: EvoCurriculum = EVO_CURRICULUM): string | null {
  const tomeId = examTomeId(bankId);
  if (bankId === 'vertical-hw-causal' || !tomeId) return null;
  return curriculum.modules.find(module => module.tomeId === tomeId)?.id || null;
}

export function resolveExamReviewTarget(
  bankId: string,
  reference: { chapterNumber?: string; moduleIndex?: number },
  curriculum: EvoCurriculum = EVO_CURRICULUM,
): ExamReviewTarget | null {
  const tomeId = examTomeId(bankId);
  if (!tomeId) return null;
  const module = curriculum.modules.find(item => item.tomeId === tomeId);
  if (!module) return null;
  const units = module.unitIds.map(id => curriculum.units.find(unit => unit.id === id)).filter((unit): unit is EvoCurriculum['units'][number] => Boolean(unit));
  const chapterNumber = reference.chapterNumber ? Number.parseInt(reference.chapterNumber.replace(/\D/g, ''), 10) : null;
  const unit = reference.moduleIndex !== undefined && Number.isInteger(reference.moduleIndex)
    ? units[reference.moduleIndex] || null
    : units.find(item => item.order === chapterNumber || item.sourceChapterId === reference.chapterNumber) || null;
  if (!unit) return null;
  const firstLesson = unit.lessonIds.map(id => curriculum.lessons.find(lesson => lesson.id === id)).find(Boolean);
  return {
    tomeId,
    moduleId: module.id,
    unitId: unit.id,
    lessonId: firstLesson?.id || null,
    chapterId: unit.sourceChapterId || String(unit.order).padStart(2, '0'),
    openDirectReader: true, // App resuelve capítulo directo en los 12 tomos; las referencias desconocidas ya fallaron arriba.
  };
}

export function resolveExamContinueTarget(bankId: string, curriculum: EvoCurriculum = EVO_CURRICULUM): ExamContinueTarget {
  if (bankId === 'vertical-hw-causal') return { kind: 'CYCLE_STEP', nodeId: 'practice:twin-capture-causal' };
  const moduleId = examModuleId(bankId, curriculum);
  const module = curriculum.modules.find(item => item.id === moduleId);
  if (!module) return { kind: 'NONE' };
  const unitOrder = new Map(module.unitIds.map((id, index) => [id, index]));
  const bank = bankFor(bankId);
  const primaryCompetency = curriculum.assessments.find(item => item.examBankId === (bank?.tomoId || bankId))?.competencyIds[0]
    || module.competencyIds[0];
  const tomeId = examTomeId(bankId);
  const ownedFrameworkSurface = tomeId ? `framework-${tomeId}` : null;
  const hasOwnedFramework = Boolean(ownedFrameworkSurface && curriculum.practices.some(practice => practice.availability === 'AVAILABLE'
    && unitOrder.has(practice.unitId) && practice.surfaceId === ownedFrameworkSurface));
  const candidates = curriculum.practices
    .map((practice, index) => ({ practice, index }))
    .filter(({ practice }) => practice.availability === 'AVAILABLE' && unitOrder.has(practice.unitId))
    .sort((a, b) => (unitOrder.get(a.practice.unitId)! - unitOrder.get(b.practice.unitId)!)
      || (hasOwnedFramework ? Number(a.practice.surfaceId !== ownedFrameworkSurface) - Number(b.practice.surfaceId !== ownedFrameworkSurface) : 0)
      || (Number(!a.practice.competencyIds.includes(primaryCompetency)) - Number(!b.practice.competencyIds.includes(primaryCompetency)))
      || (Number(a.practice.adapter === 'EXTERNAL_SURFACE') - Number(b.practice.adapter === 'EXTERNAL_SURFACE'))
      || (a.index - b.index));
  const first = candidates[0]?.practice;
  if (!first) return { kind: 'NONE' };
  if (HARDWARE_CAUSAL_CYCLE.steps.some(step => step.nodeId === first.id)) return { kind: 'CYCLE_STEP', nodeId: first.id };
  return { kind: 'PRACTICE', practiceId: first.id };
}

export function resolveExamCompetencyId(bankId: string, curriculum: EvoCurriculum = EVO_CURRICULUM): string | null {
  const bank = bankFor(bankId);
  const canonicalBankId = bank?.tomoId || bankId;
  const assessment = curriculum.assessments.find(item => item.examBankId === canonicalBankId || item.examBankId === bankId);
  if (assessment?.competencyIds[0]) return assessment.competencyIds[0];
  const module = curriculum.modules.find(item => item.id === examModuleId(bankId, curriculum));
  return module?.competencyIds[0] || null;
}
