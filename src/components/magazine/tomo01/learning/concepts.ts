import { TOMO01_LABS } from '../labs';
import { resolveTomo01PageReference } from '../curriculum';
import { TOMO01_UNITS, TOMO01_UNIT_BY_ID } from './units';

export interface ConceptRecord {
  id: string;
  term: string;
  definition: string;
  aliases: string[];
  unitId: string;
  unitTitle: string;
  pageId: string;
  page: number;
  moduleId: number;
  competencyIds: string[];
  dependsOnConceptIds: string[];
  reusedInUnitIds: string[];
}

const records: ConceptRecord[] = [];
for (const item of TOMO01_UNITS) {
  const page = resolveTomo01PageReference(item.pageId);
  if (!page) throw new Error(`${item.id}: sin folio para conceptos`);
  for (const concept of item.introduces) {
    records.push({
      ...concept, aliases: concept.aliases || [], unitId: item.id, unitTitle: item.navTitle,
      pageId: item.pageId, page, moduleId: item.moduleId, competencyIds: item.competencyIds,
      dependsOnConceptIds: [...item.usesConceptIds],
      reusedInUnitIds: TOMO01_UNITS.filter((candidate) => candidate.usesConceptIds.includes(concept.id)).map((candidate) => candidate.id),
    });
  }
}

export const TOMO01_CONCEPTS: ConceptRecord[] = records;
export const TOMO01_CONCEPT_BY_ID = new Map(TOMO01_CONCEPTS.map((item) => [item.id, item]));
const fold = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es-AR');
export const TOMO01_GLOSSARY = [...TOMO01_CONCEPTS].sort((a, b) => a.term.localeCompare(b.term, 'es-AR', { sensitivity: 'base' }));
export const TOMO01_GLOSSARY_GROUPS = {
  AM: TOMO01_GLOSSARY.filter((item) => fold(item.term)[0] <= 'm'),
  NZ: TOMO01_GLOSSARY.filter((item) => fold(item.term)[0] > 'm'),
};

export function searchConcepts(query: string): ConceptRecord[] {
  const needle = fold(query.trim());
  if (!needle) return TOMO01_GLOSSARY;
  return TOMO01_GLOSSARY.filter((item) => fold([item.term, item.id, item.definition, ...item.aliases, item.unitTitle].join(' ')).includes(needle));
}

export function getConceptPreparationPath(conceptId: string): ConceptRecord[] {
  const target = TOMO01_CONCEPT_BY_ID.get(conceptId);
  if (!target) return [];
  const path: ConceptRecord[] = [];
  const visited = new Set<string>();
  const visit = (id: string) => {
    if (visited.has(id)) return;
    visited.add(id);
    const item = TOMO01_CONCEPT_BY_ID.get(id);
    if (!item) return;
    item.dependsOnConceptIds.forEach(visit);
    if (id !== conceptId) path.push(item);
  };
  target.dependsOnConceptIds.forEach(visit);
  return path.sort((a, b) => a.page - b.page);
}

export interface SymptomRoute {
  id: string;
  title: string;
  platform: string;
  observation: string;
  firstUnitId: string;
  conceptIds: string[];
  labId?: string;
  caution: string;
}

export const TOMO01_SYMPTOM_ROUTES: SymptomRoute[] = [
  { id: 'slow-boot', title: 'Arranque o escritorio lento', platform: 'Windows 10/11 · HDD/SSD/NVMe', observation: 'Definir Restart→logon→acción responsiva; separar POST, Winlogon y autoinicio.', firstUnitId: 'U43', conceptIds: ['boot-phases', 'startup-entry', 'logon-to-responsive', 'io-pattern'], labId: 'EVO-L06', caution: '“Tiempo de BIOS” no mide escritorio responsivo; no desactivar seguridad/backup.' },
  { id: 'fps-stutter', title: 'FPS altos pero tirones', platform: 'Desktop/notebook · iGPU/dGPU', observation: 'Conservar frametimes crudos, marcar escena y separar primera vuelta de shaders calientes.', firstUnitId: 'U48', conceptIds: ['frametime', 'pacing', 'shader-cache', 'critical-thread'], labId: 'EVO-L17', caution: 'Un promedio de FPS no describe pacing ni atribuye la causa.' },
  { id: 'memory-pressure', title: 'Poca RAM disponible / disco al 100 %', platform: '8–32 GB · pagefile administrado', observation: 'Alinear Available, Commit/límite, Private Bytes, Page Reads y latencia de disco.', firstUnitId: 'U41', conceptIds: ['commit-charge-limit', 'hard-fault', 'working-set', 'temporal-alignment'], labId: 'EVO-L16', caution: 'No desactivar pagefile ni borrar standby como “prueba”.' },
  { id: 'cpu-slow-sustained', title: 'La CPU baja GHz tras unos minutos', platform: 'Desktop/notebook/Mini PC', observation: 'Separar 0–15 s, rampa y régimen; ordenar W/A/flags/RPM/ΔT/effective clock.', firstUnitId: 'U36', conceptIds: ['effective-clock', 'power-limit', 'first-wall', 'cold-transient-sustained'], labId: 'EVO-L15', caution: 'No elevar PL/PPT/voltaje para “confirmar” una pared.' },
  { id: 'gpu-stutter-textures', title: 'Tirones al girar o cargar zona', platform: 'dGPU/iGPU · VRAM dedicada/compartida', observation: 'Comparar texturas y resolución por separado, con shaders calientes y residencia/enlace.', firstUnitId: 'U54', conceptIds: ['vram-residency', 'texture-vs-resolution', 'pcie-link', 'separable-hypotheses'], labId: 'EVO-L12', caution: 'Capacidad PCIe x16 no demuestra saturación del bus.' },
  { id: 'audio-crackle', title: 'Microcortes de audio o input', platform: 'Windows · red/USB/audio', observation: 'Marcar el instante del glitch y alinear ISR/DPC/stack y eventos.', firstUnitId: 'U59', conceptIds: ['isr', 'dpc', 'etw-wpr-wpa', 'discriminating-test'], labId: 'EVO-L04', caution: 'Un máximo histórico de µs sin timestamp no atribuye un driver.' },
  { id: 'ssd-slow-copy', title: 'Copia rápida al inicio y luego cae', platform: 'SATA/NVMe · archivos grandes', observation: 'Distinguir pSLC, steady state, patrón, QD/bloque y temperatura.', firstUnitId: 'U30', conceptIds: ['pslc-cache', 'ftl', 'steady-io-window', 'queue-depth'], labId: 'EVO-L14', caution: 'DiskSpd sólo contra archivo temporal verificado; jamás raw disk.' },
  { id: 'ram-training', title: 'Demora al encender tras activar XMP/EXPO', platform: 'DDR4/DDR5 · perfil OC', observation: 'Distinguir training normal documentado de bucle/POST fallido; registrar BIOS/kit/slots.', firstUnitId: 'U17', conceptIds: ['memory-training', 'memory-oc-profile', 'jedec-profile', 'memory-correctness'], labId: 'EVO-L11', caution: 'Cero voltaje manual; retorno JEDEC y Clear CMOS según manual.' },
  { id: 'whea-events', title: 'WHEA en Visor de eventos', platform: 'Windows 10/11 · PCIe/RAM/CPU', observation: 'Leer proveedor, payload, BDF, conteo y coincidencia con carga/síntoma.', firstUnitId: 'U42', conceptIds: ['whea-cper', 'event-record', 'forensic-preservation', 'technical-abstention'], labId: 'EVO-L18', caution: 'Event ID no equivale a pieza rota; corregido tampoco se borra.' },
  { id: 'upgrade-choice', title: 'No sé qué componente actualizar', platform: 'Desktop/notebook/Mini PC', observation: 'Definir objetivo, régimen medido, compatibilidad completa, energía/calor y costo total.', firstUnitId: 'U70', conceptIds: ['bottleneck-relative', 'upgrade-budget', 'mechanical-clearance', 'tradeoff'], labId: 'EVO-L13', caution: 'Mantener o abstenerse son decisiones válidas si el objetivo ya se cumple.' },
];

export function validateConcepts(): string[] {
  const errors: string[] = [];
  const state = new Map<string, 1 | 2>();
  const visit = (id: string) => {
    if (state.get(id) === 1) { errors.push(`Ciclo de conceptos en ${id}`); return; }
    if (state.get(id) === 2) return;
    const item = TOMO01_CONCEPT_BY_ID.get(id);
    if (!item) { errors.push(`Concepto dependiente inexistente ${id}`); return; }
    state.set(id, 1);
    item.dependsOnConceptIds.forEach(visit);
    state.set(id, 2);
  };
  TOMO01_CONCEPTS.forEach((item) => visit(item.id));
  for (const route of TOMO01_SYMPTOM_ROUTES) {
    if (!TOMO01_UNIT_BY_ID.has(route.firstUnitId)) errors.push(`${route.id}: unidad inexistente`);
    route.conceptIds.forEach((id) => { if (!TOMO01_CONCEPT_BY_ID.has(id)) errors.push(`${route.id}: concepto inexistente ${id}`); });
    if (route.labId && !TOMO01_LABS[route.labId]) errors.push(`${route.id}: laboratorio inexistente`);
  }
  return errors;
}

export const CONCEPT_VALIDATION_ERRORS = validateConcepts();
if (CONCEPT_VALIDATION_ERRORS.length) throw new Error(CONCEPT_VALIDATION_ERRORS.join('\n'));
