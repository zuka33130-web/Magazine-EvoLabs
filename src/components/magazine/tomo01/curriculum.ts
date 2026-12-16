import { TOMO01_MODULES, TOMO01_MODULE_BY_ID, type Tomo01ModuleDefinition } from './learning/modules';
import { TOMO01_UNITS, TOMO01_UNIT_BY_ID, getUnitSecondPageId } from './learning/units';
import { TOMO01_LEGACY_CURRICULUM } from './learning/legacyCurriculum';
import type { Tomo01BlockId } from './types';

export interface Tomo01BlockDefinition {
  id: Tomo01BlockId;
  title: string;
  shortTitle: string;
  chapter?: string;
  outcome: string;
  coverage: string[];
}

export const TOMO01_BLOCKS: Tomo01BlockDefinition[] = [
  { id: '00', title: 'Apertura · Orientación, método y soberanía', shortTitle: 'Apertura & orientación', outcome: 'Elegir una ruta segura y comprender cómo se aprende, practica y demuestra en el tomo.', coverage: ['manifiesto', 'chequeo de entrada', 'seguridad', 'pasaporte', 'bitácora', 'índices', 'plataformas'] },
  ...TOMO01_MODULES.map((module) => ({ id: module.id as Tomo01BlockId, title: `M${module.id} · ${module.title}`, shortTitle: module.shortTitle, chapter: module.id, outcome: module.outcome, coverage: module.coverage })),
  { id: '90', title: 'Aparato crítico · Pasaporte, índices, fuentes y licencias', shortTitle: 'Aparato crítico', outcome: 'Auditar competencias, conceptos, protocolos, comandos, fuentes y procedencia desde remisiones navegables.', coverage: ['pasaporte', 'protocolos', 'comandos', 'conceptos', 'glosario', 'fuentes', 'créditos'] },
];

export interface Tomo01CurriculumEntry {
  id: string;
  blockId: Tomo01BlockId;
  role: 'cover' | 'legacy' | 'orientation' | 'passport' | 'index' | 'chapter' | 'unit' | 'lab' | 'checkpoint' | 'lab-index' | 'command-index' | 'concept-index' | 'glossary' | 'sources' | 'photo-credits' | 'credits' | 'back';
  legacyPages?: number[];
  sourceIds?: string[];
  sourceId?: string;
  orientationId?: 'entry' | 'method' | 'safety' | 'platforms';
  passportPart?: 1 | 2;
  indexPart?: 1 | 2;
  moduleId?: number;
  unitId?: string;
  unitPage?: 1 | 2;
  labId?: string;
  labPart?: 'A' | 'B';
  checkpointId?: string;
  checkpointPart?: 1 | 2;
  conceptPart?: 1 | 2;
  glossaryPart?: 1 | 2;
  sourcesPart?: 1 | 2 | 3 | 4;
}

const entries: Tomo01CurriculumEntry[] = [];
const add = (entry: Tomo01CurriculumEntry) => { entries.push(entry); };
const fixed = (id: string, blockId: Tomo01BlockId, role: Tomo01CurriculumEntry['role'], extra: Partial<Tomo01CurriculumEntry> = {}) => add({ id, blockId, role, ...extra });
const chapter = (moduleId: number, legacyPages?: number[]) => {
  const id = String(moduleId).padStart(2, '0') as Tomo01BlockId;
  const oldId: Record<number, string> = { 2: 't01-b01-opening', 3: 't01-b02-opening', 4: 't01-b03-opening', 5: 't01-b04-opening', 6: 't01-b05-opening', 7: 't01-b06-opening', 8: 't01-b07-opening', 9: 't01-b08-opening', 10: 't01-b11-opening', 11: 't01-b09-opening', 13: 't01-b10-opening' };
  fixed(oldId[moduleId] || `t01-m${id}-opening`, id, 'chapter', { moduleId, ...(legacyPages ? { legacyPages } : {}) });
};
const unit = (unitId: string, legacyPages?: number[]) => {
  const item = TOMO01_UNIT_BY_ID.get(unitId);
  if (!item) throw new Error(`Unidad desconocida en matriz: ${unitId}`);
  const blockId = String(item.moduleId).padStart(2, '0') as Tomo01BlockId;
  fixed(item.pageId, blockId, 'unit', { unitId, unitPage: 1, sourceIds: item.sourceIds, ...(legacyPages ? { legacyPages } : {}) });
  if (item.pageCount === 2) fixed(getUnitSecondPageId(item), blockId, 'unit', { unitId, unitPage: 2, sourceIds: item.sourceIds });
};
const lab = (labId: string, blockId: Tomo01BlockId, legacyPage?: number) => {
  fixed(`${labId.toLowerCase()}-a`, blockId, 'lab', { labId, labPart: 'A', ...(legacyPage ? { legacyPages: [legacyPage] } : {}) });
  fixed(`${labId.toLowerCase()}-b`, blockId, 'lab', { labId, labPart: 'B' });
};
const evaluation = (id: string, blockId: Tomo01BlockId) => {
  const pageId = `t01-${id.toLowerCase()}`;
  fixed(pageId, blockId, 'checkpoint', { checkpointId: id, checkpointPart: 1 });
  fixed(`${pageId}-b`, blockId, 'checkpoint', { checkpointId: id, checkpointPart: 2 });
};

// Apertura · P001–P010
fixed('t01-cover', '00', 'cover', { legacyPages: [1] });
fixed('t01-manifesto', '00', 'legacy', { legacyPages: [2], sourceId: 't01-manifesto' });
fixed('t01-orientation-entry', '00', 'orientation', { orientationId: 'entry', legacyPages: [3] });
fixed('t01-orientation-method', '00', 'orientation', { orientationId: 'method', legacyPages: [4] });
fixed('t01-orientation-safety', '00', 'orientation', { orientationId: 'safety' });
fixed('t01-passport-overview', '00', 'passport', { passportPart: 1 });
fixed('t01-notebook-sovereignty', '00', 'legacy', { legacyPages: [6], sourceId: 't01-notebook-sovereignty' });
fixed('t01-index-1', '00', 'index', { indexPart: 1, legacyPages: [7] });
fixed('t01-index-2', '00', 'index', { indexPart: 2 });
fixed('t01-orientation-platforms', '00', 'orientation', { orientationId: 'platforms' });

chapter(1);
unit('U01'); unit('U02'); unit('U03'); unit('U04'); lab('EVO-L01', '01', 5);
chapter(2, [10]);
unit('U05'); unit('U06'); unit('U07', [8, 15]); unit('U08', [16]); unit('U09', [11, 14]); lab('EVO-L02', '02', 12); evaluation('E1', '02');
chapter(3);
unit('U10'); unit('U11'); unit('U12'); unit('U13');
chapter(4);
unit('U14'); unit('U15'); unit('U16'); lab('EVO-M01', '04', 9); unit('U17'); unit('U18');
chapter(5);
unit('U19'); unit('U20'); unit('U21'); unit('U22'); unit('U23'); unit('U24');
chapter(6);
unit('U25'); unit('U26'); unit('U27'); unit('U28'); lab('EVO-L13', '06');
chapter(7);
unit('U29'); unit('U30'); unit('U31'); unit('U32'); unit('U33');
chapter(8, [21]);
unit('U34'); unit('U35'); unit('U36', [22]); unit('U37'); unit('U38');
chapter(9, [24]);
unit('U39'); unit('U40', [30]); unit('U41'); unit('U42'); unit('U43', [28]); lab('EVO-L05', '09', 27); evaluation('E2', '09');
chapter(10, [42]);
unit('U44'); unit('U45'); unit('U46'); unit('U47'); lab('EVO-L09', '10', 43);
chapter(11, [18]);
unit('U48'); lab('EVO-L17', '11'); unit('U49'); lab('EVO-L03', '11', 19); unit('U50'); unit('U51'); lab('EVO-M04', '11', 20); evaluation('E3', '11');
chapter(12);
unit('U52'); lab('EVO-L10', '12'); unit('U53'); lab('EVO-L11', '12'); unit('U54'); lab('EVO-L12', '12'); lab('EVO-M03', '12', 17); unit('U55'); lab('EVO-L14', '12'); unit('U56'); lab('EVO-L15', '12'); lab('EVO-M05', '12', 23); evaluation('E4', '12');
chapter(13, [39]);
unit('U57', [40]); unit('U58'); unit('U59'); lab('EVO-L04', '13', 25); lab('EVO-M07', '13', 41); unit('U60'); lab('EVO-L16', '13'); unit('U61'); lab('EVO-L18', '13'); evaluation('E5', '13');
chapter(14);
unit('U62'); lab('EVO-M02', '14', 13); unit('U63', [31]); lab('EVO-L06', '14', 29); unit('U64', [32]); lab('EVO-L07', '14', 33); unit('U65', [34]); unit('U66', [35]); unit('U67', [36]); unit('U68'); lab('EVO-M08', '14', 44); unit('U69', [37]); lab('EVO-M06', '14', 26); unit('U70'); lab('EVO-L08', '14', 38); evaluation('E6', '14');
chapter(15);
unit('U71'); unit('U72'); unit('U73'); evaluation('E7', '15');

// Aparato crítico · P182–P196
fixed('t01-passport-print-1', '90', 'passport', { passportPart: 1 });
fixed('t01-passport-print-2', '90', 'passport', { passportPart: 2 });
fixed('t01-lab-index', '90', 'lab-index');
fixed('t01-command-index', '90', 'command-index');
fixed('t01-concepts-1', '90', 'concept-index', { conceptPart: 1 });
fixed('t01-concepts-2', '90', 'concept-index', { conceptPart: 2 });
fixed('t01-glossary-1', '90', 'glossary', { glossaryPart: 1 });
fixed('t01-glossary-2', '90', 'glossary', { glossaryPart: 2 });
fixed('t01-sources-1', '90', 'sources', { sourcesPart: 1, legacyPages: [45] });
fixed('t01-sources-2', '90', 'sources', { sourcesPart: 2 });
fixed('t01-sources-3', '90', 'sources', { sourcesPart: 3 });
fixed('t01-sources-4', '90', 'sources', { sourcesPart: 4 });
fixed('t01-photo-credits', '90', 'photo-credits');
fixed('t01-credits-licenses', '90', 'credits');
fixed('t01-back-cover', '90', 'back', { legacyPages: [46], sourceId: 't01-back-cover' });

export const TOMO01_CURRICULUM: Tomo01CurriculumEntry[] = entries;
export const TOMO01_PAGE_COUNT = TOMO01_CURRICULUM.length;
export const TOMO01_PAGE_BY_ID = new Map(TOMO01_CURRICULUM.map((entry, index) => [entry.id, index + 1]));
export const TOMO01_BLOCK_BY_ID = new Map(TOMO01_BLOCKS.map((block) => [block.id, block]));
export const TOMO01_LAB_PAGES = Object.fromEntries(
  TOMO01_CURRICULUM.filter((entry) => entry.labId).reduce((map, entry) => {
    const page = TOMO01_PAGE_BY_ID.get(entry.id)!;
    const record = map.get(entry.labId!) || {};
    record[entry.labPart!] = page;
    map.set(entry.labId!, record);
    return map;
  }, new Map<string, Partial<Record<'A' | 'B', number>>>()),
) as Record<string, Record<'A' | 'B', number>>;

export const TOMO01_LEGACY_PAGE_MAP: Record<number, number> = Object.fromEntries(
  TOMO01_CURRICULUM.flatMap((entry) => (entry.legacyPages || []).map((legacy) => [legacy, TOMO01_PAGE_BY_ID.get(entry.id)!])),
);

const aliases = new Map<string, string>();
const alias = (from: string, to: string) => { if (from !== to && !TOMO01_PAGE_BY_ID.has(from) && !aliases.has(from)) aliases.set(from, to); };
for (const item of TOMO01_UNITS) for (const oldId of item.sourceTrace) alias(oldId, item.pageId);
for (const old of TOMO01_LEGACY_CURRICULUM) {
  if (old.legacyPage) {
    const newPage = TOMO01_LEGACY_PAGE_MAP[old.legacyPage];
    if (newPage) alias(old.id, TOMO01_CURRICULUM[newPage - 1].id);
  }
}
alias('t01-learning-routes', 't01-orientation-platforms');
alias('t01-lab-command-index', 't01-command-index');
alias('t01-b11-glossary-1', 't01-glossary-1'); alias('t01-b11-glossary-2', 't01-glossary-2');
alias('t01-b11-capstone', 't01-u71');
alias('t01-credits-licenses', 't01-credits-licenses');
export const TOMO01_EDITORIAL_ALIASES: ReadonlyMap<string, string> = aliases;

export const TOMO01_INDEX_PAGE = TOMO01_PAGE_BY_ID.get('t01-index-1')!;
export const TOMO01_SOURCES_PAGE = TOMO01_PAGE_BY_ID.get('t01-sources-1')!;
export const TOMO01_BACK_COVER_PAGE = TOMO01_PAGE_COUNT;
export const TOMO01_PASSPORT_PAGE = TOMO01_PAGE_BY_ID.get('t01-passport-overview')!;

export function resolveTomo01PageReference(reference: string | number): number | null {
  if (typeof reference === 'number') return reference >= 1 && reference <= TOMO01_PAGE_COUNT ? reference : null;
  if (TOMO01_LAB_PAGES[reference]?.A) return TOMO01_LAB_PAGES[reference].A;
  if (/^E[1-7]$/.test(reference)) return TOMO01_PAGE_BY_ID.get(`t01-${reference.toLowerCase()}`) ?? null;
  const unit = TOMO01_UNIT_BY_ID.get(reference);
  const editorial = unit?.pageId || reference;
  const canonical = aliases.get(editorial) || editorial;
  return TOMO01_PAGE_BY_ID.get(canonical) ?? null;
}

export function validateTomo01Curriculum(): string[] {
  const errors: string[] = [];
  if (TOMO01_PAGE_COUNT !== 196) errors.push(`Se esperaban 196 páginas, hay ${TOMO01_PAGE_COUNT}`);
  if (TOMO01_PAGE_BY_ID.size !== TOMO01_PAGE_COUNT) errors.push('IDs curriculares duplicados');
  const moduleOpeners = TOMO01_CURRICULUM.filter((entry) => entry.role === 'chapter');
  if (moduleOpeners.length !== 15 || moduleOpeners.some((entry, index) => entry.moduleId !== index + 1 || !TOMO01_MODULE_BY_ID.has(String(entry.moduleId).padStart(2, '0') as Tomo01ModuleDefinition['id']))) errors.push('Aperturas M01–M15 inválidas');
  const unitFaces = TOMO01_CURRICULUM.filter((entry) => entry.role === 'unit');
  if (unitFaces.length !== 90) errors.push(`Caras de unidad: ${unitFaces.length}/90`);
  for (const item of TOMO01_UNITS) {
    const faces = unitFaces.filter((entry) => entry.unitId === item.id);
    if (faces.length !== item.pageCount) errors.push(`${item.id}: caras físicas inválidas`);
  }
  for (let index = 1; index <= 7; index += 1) {
    const id = `E${index}`;
    const faces = TOMO01_CURRICULUM.filter((entry) => entry.checkpointId === id);
    if (faces.length !== 2) errors.push(`${id}: evaluación sin dos caras`);
  }
  if (TOMO01_CURRICULUM.filter((entry) => entry.role === 'lab').length !== 52) errors.push('Pliegos ≠ 52 caras');
  const legacy = TOMO01_CURRICULUM.flatMap((entry) => entry.legacyPages || []);
  if (legacy.length !== 46 || new Set(legacy).size !== 46 || Array.from({ length: 46 }, (_, i) => i + 1).some((n) => !legacy.includes(n))) errors.push('Mapa de 46 folios legacy incompleto o duplicado');
  for (const old of TOMO01_LEGACY_CURRICULUM) if (!TOMO01_PAGE_BY_ID.has(old.id) && !aliases.has(old.id)) errors.push(`ID v3 sin alias: ${old.id}`);
  const expectedAnchors: Record<string, number> = { U01: 12, U03: 14, U09: 25, U10: 31, U39: 77, U46: 92, U48: 97, U50: 105, U52: 112, U57: 134, U62: 150, U70: 169, U71: 176, U73: 179 };
  for (const [id, page] of Object.entries(expectedAnchors)) if (TOMO01_PAGE_BY_ID.get(TOMO01_UNIT_BY_ID.get(id)!.pageId) !== page) errors.push(`${id}: folio físico desalineado (esperado ${page})`);
  const expectedLabs: Record<string, number> = { 'EVO-L01': 17, 'EVO-L02': 26, 'EVO-M01': 42, 'EVO-L13': 60, 'EVO-L05': 84, 'EVO-L09': 94, 'EVO-L17': 99, 'EVO-L03': 103, 'EVO-M04': 107, 'EVO-L10': 113, 'EVO-L11': 116, 'EVO-L12': 119, 'EVO-M03': 121, 'EVO-L14': 124, 'EVO-L15': 127, 'EVO-M05': 129, 'EVO-L04': 137, 'EVO-M07': 139, 'EVO-L16': 142, 'EVO-L18': 145, 'EVO-M02': 151, 'EVO-L06': 154, 'EVO-L07': 157, 'EVO-M08': 163, 'EVO-M06': 167, 'EVO-L08': 171 };
  for (const [id, page] of Object.entries(expectedLabs)) if (TOMO01_LAB_PAGES[id]?.A !== page || TOMO01_LAB_PAGES[id]?.B !== page + 1) errors.push(`${id}: pliego desalineado (esperado ${page}–${page + 1})`);
  return errors;
}

export const CURRICULUM_VALIDATION_ERRORS = validateTomo01Curriculum();
if (CURRICULUM_VALIDATION_ERRORS.length) throw new Error(CURRICULUM_VALIDATION_ERRORS.join('\n'));

export interface Tomo01LocationResolution {
  page: number;
  editorialId: string;
  source: 'canonical' | 'alias' | 'legacy-query' | 'physical-query' | 'legacy-hash' | 'fallback' | 'invalid-canonical';
  legacyPage?: number;
  invalidId?: string;
}

/** `?p=` is canonical; 3-digit hashes are physical, 1–2 digit hashes remain edition-1.0 folios. */
export function resolveTomo01Location(search: string, hash: string, fallback = 1): Tomo01LocationResolution {
  const safeFallback = Math.max(1, Math.min(TOMO01_PAGE_COUNT, Math.trunc(fallback) || 1));
  const idFor = (page: number) => TOMO01_CURRICULUM[page - 1].id;
  const params = new URLSearchParams(search);
  if (params.has('p')) {
    const requested = (params.get('p') || '').trim();
    const canonicalId = aliases.get(requested) || requested;
    const canonical = TOMO01_PAGE_BY_ID.get(canonicalId);
    if (canonical) return { page: canonical, editorialId: canonicalId, source: canonicalId === requested ? 'canonical' : 'alias' };
    return { page: safeFallback, editorialId: idFor(safeFallback), source: 'invalid-canonical', invalidId: requested };
  }
  const rawQuery = params.get('page');
  if (rawQuery !== null && /^\d{1,3}$/.test(rawQuery)) {
    const requested = Number(rawQuery);
    if (requested >= 1 && requested <= 46) {
      const page = TOMO01_LEGACY_PAGE_MAP[requested];
      return { page, editorialId: idFor(page), source: 'legacy-query', legacyPage: requested };
    }
    if (requested >= 47 && requested <= TOMO01_PAGE_COUNT) return { page: requested, editorialId: idFor(requested), source: 'physical-query' };
  }
  const match = hash.match(/magazine-page-(\d{1,3})(?:\b|$)/);
  if (match) {
    const requested = Number(match[1]);
    if (match[1].length === 3 && requested >= 1 && requested <= TOMO01_PAGE_COUNT) return { page: requested, editorialId: idFor(requested), source: 'physical-query' };
    if (match[1].length <= 2 && requested >= 1 && requested <= 46) {
      const page = TOMO01_LEGACY_PAGE_MAP[requested];
      return { page, editorialId: idFor(page), source: 'legacy-hash', legacyPage: requested };
    }
  }
  return { page: safeFallback, editorialId: idFor(safeFallback), source: 'fallback' };
}
