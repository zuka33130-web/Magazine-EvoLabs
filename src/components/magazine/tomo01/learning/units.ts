import type { LearningUnitDefinition } from './types';
import { TOMO01_LEGACY_CURRICULUM } from './legacyCurriculum';
import { FOUNDATION_UNITS } from './units01';
import { CPU_RAM_UNITS } from './units02';
import { GPU_PLATFORM_UNITS } from './units03';
import { STORAGE_UNITS } from './units04';
import { POWER_THERMAL_UNITS } from './units05';
import { WINDOWS_UNITS } from './units06';
import { MEASUREMENT_UNITS } from './units07';
import { SUBSYSTEM_ANALYSIS_UNITS } from './units08';
import { DIAGNOSIS_UNITS } from './units09';
import { OPTIMIZATION_UNITS } from './units10';
import { MASTERY_UNITS } from './units11';

const legacySources = new Map(TOMO01_LEGACY_CURRICULUM.map((entry) => [entry.id, entry.sourceIds || []]));

const rawUnits: LearningUnitDefinition[] = [
  ...FOUNDATION_UNITS,
  ...CPU_RAM_UNITS,
  ...GPU_PLATFORM_UNITS,
  ...STORAGE_UNITS,
  ...POWER_THERMAL_UNITS,
  ...WINDOWS_UNITS,
  ...MEASUREMENT_UNITS,
  ...SUBSYSTEM_ANALYSIS_UNITS,
  ...DIAGNOSIS_UNITS,
  ...OPTIMIZATION_UNITS,
  ...MASTERY_UNITS,
];

export const TOMO01_UNITS: LearningUnitDefinition[] = rawUnits.map((item, index) => {
  const tracedSources = item.sourceTrace.flatMap((id) => {
    if (!legacySources.has(id)) throw new Error(`${item.id}: traza editorial inexistente ${id}`);
    return legacySources.get(id)!;
  });
  const expectedNext = rawUnits[index + 1]?.id;
  if (item.nextUnitId !== expectedNext) throw new Error(`${item.id}: conexión siguiente inválida (${item.nextUnitId} → ${expectedNext})`);
  return { ...item, sourceIds: [...new Set([...item.sourceIds, ...tracedSources])] };
});

export const TOMO01_UNIT_BY_ID = new Map(TOMO01_UNITS.map((item) => [item.id, item]));
export const TOMO01_UNIT_BY_PAGE_ID = new Map(TOMO01_UNITS.map((item) => [item.pageId, item]));

export function getUnitSecondPageId(item: LearningUnitDefinition): string {
  if (item.pageCount !== 2) throw new Error(`${item.id} no tiene segunda página`);
  return `${item.pageId}-b`;
}

export function validateLearningUnits(): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const concepts = new Set<string>();
  const twoPageExpected = new Set(['U03', 'U07', 'U10', 'U13', 'U16', 'U20', 'U27', 'U31', 'U34', 'U39', 'U41', 'U45', 'U48', 'U49', 'U69', 'U70', 'U72']);
  if (TOMO01_UNITS.length !== 73) errors.push(`Se esperaban 73 unidades, hay ${TOMO01_UNITS.length}`);
  TOMO01_UNITS.forEach((item, index) => {
    const expectedId = `U${String(index + 1).padStart(2, '0')}`;
    if (item.id !== expectedId) errors.push(`Orden de unidad ${item.id}: esperado ${expectedId}`);
    if (seen.has(item.pageId)) errors.push(`pageId duplicado ${item.pageId}`);
    seen.add(item.pageId);
    if (item.prerequisites.some((id) => !TOMO01_UNIT_BY_ID.has(id) || Number(id.slice(1)) >= index + 1)) errors.push(`${item.id}: prerrequisito ausente o posterior`);
    if ((item.pageCount === 2) !== twoPageExpected.has(item.id)) errors.push(`${item.id}: pageCount no coincide con diseño`);
    if (item.hints.length !== 3 || item.check.passRatio < 0.8) errors.push(`${item.id}: contrato de ayuda/aprobación incompleto`);
    if (!item.sourceTrace.length || !item.sourceIds.length) errors.push(`${item.id}: sin fuentes o traza`);
    for (const itemConcept of item.introduces) {
      if (concepts.has(itemConcept.id)) errors.push(`Concepto introducido dos veces: ${itemConcept.id}`);
      concepts.add(itemConcept.id);
    }
    for (const used of item.usesConceptIds) if (!concepts.has(used)) errors.push(`${item.id}: usa concepto aún no introducido ${used}`);
  });
  return errors;
}

export const LEARNING_UNIT_VALIDATION_ERRORS = validateLearningUnits();
if (LEARNING_UNIT_VALIDATION_ERRORS.length) throw new Error(LEARNING_UNIT_VALIDATION_ERRORS.join('\n'));
