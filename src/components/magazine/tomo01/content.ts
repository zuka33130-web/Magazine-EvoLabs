import { TOMO01_BASE_PAGES, type Tomo01LegacyPageDefinition } from './content/base-pages';
import { BLOCK_ACCENTS } from './content/helpers';
import {
  TOMO01_BLOCKS, TOMO01_BLOCK_BY_ID, TOMO01_CURRICULUM, TOMO01_LEGACY_PAGE_MAP,
  TOMO01_PAGE_BY_ID, TOMO01_PAGE_COUNT, type Tomo01CurriculumEntry,
} from './curriculum';
import { TOMO01_LABS } from './labs';
import { ROMAN_MODULES, TOMO01_MODULE_BY_ID, type Tomo01ModuleDefinition } from './learning/modules';
import { TOMO01_UNITS, TOMO01_UNIT_BY_ID } from './learning/units';
import { TOMO01_EVALUATIONS, TOMO01_EVALUATION_BY_ID } from './learning/evaluations';
import { TOMO01_SOURCE_GROUP_SHORT_TITLES, TOMO01_SOURCES } from './sources';
import type { Tomo01BlockId, Tomo01PageDefinition } from './types';

const legacyByNumber = new Map(TOMO01_BASE_PAGES.map((page) => [page.number, page]));
const sourceIds = new Set(TOMO01_SOURCES.map((source) => source.id));

function common(entry: Tomo01CurriculumEntry, number: number) {
  const block = TOMO01_BLOCK_BY_ID.get(entry.blockId)!;
  return {
    id: entry.id, number, blockId: entry.blockId,
    ...(entry.legacyPages?.length ? { legacyPage: entry.legacyPages[0], legacyPages: entry.legacyPages } : {}),
    section: block.shortTitle, accent: BLOCK_ACCENTS[entry.blockId], sourceIds: entry.sourceIds || [],
  };
}

function fromLegacy(entry: Tomo01CurriculumEntry, number: number, base: Tomo01LegacyPageDefinition): Tomo01PageDefinition {
  return {
    ...base, ...common(entry, number),
    sourceIds: [...new Set([...(base.sourceIds || []), ...(entry.sourceIds || [])])],
  };
}

function chapterPage(entry: Tomo01CurriculumEntry, number: number): Tomo01PageDefinition {
  const id = String(entry.moduleId).padStart(2, '0') as Tomo01ModuleDefinition['id'];
  const module = TOMO01_MODULE_BY_ID.get(id)!;
  const moduleEntries = TOMO01_CURRICULUM.filter((item) => item.blockId === id);
  const units = TOMO01_UNITS.filter((item) => item.moduleId === entry.moduleId);
  const labs = moduleEntries.filter((item) => item.labPart === 'A');
  const evaluations = moduleEntries.filter((item) => item.checkpointPart === 1);
  const first = number;
  const last = TOMO01_PAGE_BY_ID.get(moduleEntries.at(-1)!.id)!;
  const studyMinutes = units.reduce((sum, item) => sum + item.readMinutes, 0);
  return {
    ...common(entry, number), kind: 'chapter', theme: 'dark', accent: module.accent,
    eyebrow: `MÓDULO ${id} · ETAPA ${module.stage} · PÁGINAS ${String(first).padStart(3, '0')}–${String(last).padStart(3, '0')}`,
    navTitle: `M${id} · ${ROMAN_MODULES[entry.moduleId! - 1]} · ${module.shortTitle.replace(/^M\d+ · /, '')}`,
    title: module.title, subtitle: module.question,
    chapter: {
      number: id, question: module.question, visual: module.visual,
      stats: [
        { label: 'UNIDADES', value: `U${String(module.unitRange[0]).padStart(2, '0')}–U${String(module.unitRange[1]).padStart(2, '0')}`, note: `${units.length} unidades · práctica dentro de cada una` },
        { label: 'ESTUDIO BASE', value: `${studyMinutes} min`, note: 'Lectura; la práctica se estima aparte' },
        { label: 'LABORATORIO', value: labs.length ? String(labs.length).padStart(2, '0') : 'MICRO', note: labs.length ? labs.map((item) => item.labId!.replace('EVO-', '')).join(' · ') : 'Simulaciones y observación segura' },
        { label: 'HITO', value: evaluations.length ? evaluations[0].checkpointId! : `ETAPA ${module.stage}`, note: evaluations.length ? 'Escenario + práctica + rúbrica' : 'Competencias en construcción' },
      ],
      paragraphs: [
        module.outcome,
        `Recorrido: ${module.coverage.join(' → ')}. Ninguna página se bloquea; si falta una base, la cinta de prerrequisitos propone una ruta de preparación antes de una operación delicada.`,
      ],
    },
  };
}

const orientationCopy = {
  entry: { eyebrow: 'ORIENTACIÓN · PACTO DE LECTURA Y CHEQUEO DE ENTRADA', title: 'Empezá donde estás, no donde “deberías” estar.', subtitle: 'Un diagnóstico de entrada no punitivo y tres rutas: desde cero, repaso activo o rescate por síntoma.', navTitle: 'Pacto y chequeo de entrada' },
  method: { eyebrow: 'CÓMO SE APRENDE EN EVO · CICLO DE 7 ACCIONES', title: 'Leer es el comienzo. Demostrar cambia la ruta.', subtitle: 'Anatomía A–M de una unidad, sesiones de 20–30 minutos y repaso local a 2, 7 y 21 días.', navTitle: 'Cómo se aprende en EVO' },
  safety: { eyebrow: 'SEGURIDAD · PERSONAS, DATOS Y REVERSIÓN', title: 'La primera competencia es saber qué no tocar.', subtitle: 'Electricidad, batería, BitLocker, privacidad, VM, reglas de parada y retorno verificable.', navTitle: 'Seguridad y reversión' },
  platforms: { eyebrow: 'RUTAS POR PLATAFORMA Y ACCESIBILIDAD', title: 'El mismo método; distintas fronteras físicas.', subtitle: 'Windows 10/11 · desktop, notebook y Mini PC · iGPU/dGPU · modo documental cuando no corresponde intervenir.', navTitle: 'Rutas por plataforma' },
} as const;

function apparatusPage(entry: Tomo01CurriculumEntry, number: number): Tomo01PageDefinition {
  const base = { ...common(entry, number), theme: 'light' as const, layout: 'technical' as const };
  switch (entry.role) {
    case 'index': return { ...base, kind: 'index', indexPart: entry.indexPart, eyebrow: `SUMARIO GENERAL · ${entry.indexPart} / II`, title: entry.indexPart === 1 ? 'Del primer bit al método científico.' : 'De los frames a la defensa.', subtitle: 'Folios físicos P001–P196 · IDs estables para enlaces · cada pliego A/B figura en una sola fila.', navTitle: `Mapa del tomo · ${entry.indexPart === 1 ? 'I' : 'II'}` };
    case 'passport': return { ...base, kind: 'passport', passportPart: entry.passportPart, eyebrow: entry.id === 't01-passport-overview' ? 'PASAPORTE DE COMPETENCIAS · 4 NIVELES / 20 CAPACIDADES' : `PASAPORTE IMPRIMIBLE · ${entry.passportPart} / II`, title: entry.id === 't01-passport-overview' ? 'El progreso se demuestra; no se acumula por clics.' : entry.passportPart === 1 ? 'Pasaporte · Explorador y Analista.' : 'Pasaporte · Técnico, Especialista y repaso.', subtitle: 'Logro local fechado y auditable · no es certificación profesional externa ni validación física automática del PC.', navTitle: entry.id === 't01-passport-overview' ? 'Pasaporte de competencias' : `Pasaporte imprimible · ${entry.passportPart}/II` };
    case 'lab-index': return { ...base, kind: 'lab-index', eyebrow: 'APARATO CRÍTICO · 26 PROTOCOLOS', title: 'Laboratorios por modalidad, riesgo y plataforma.', subtitle: '10 guiados · 10 investigación · 6 desafíos · preparación, competencia y folio A/B.', navTitle: 'Índice de protocolos' };
    case 'command-index': return { ...base, kind: 'command-index', eyebrow: 'APARATO CRÍTICO · ÍNDICE OPERATIVO', title: 'Comandos, permisos, escritura y reversión.', subtitle: 'Copiar no sustituye comprender: cada remisión indica privilegio y alcance.', navTitle: 'Índice de comandos' };
    case 'concept-index': return { ...base, kind: 'concept-index', conceptPart: entry.conceptPart, eyebrow: `ÍNDICE DE CONCEPTOS Y SÍNTOMAS · ${entry.conceptPart} / II`, title: entry.conceptPart === 1 ? 'De una palabra a su primera aparición.' : 'De un síntoma a una prueba discriminante.', subtitle: '253 conceptos con prerrequisitos y remisiones · rutas por plataforma sin recetas ciegas.', navTitle: `Conceptos & síntomas · ${entry.conceptPart}/II` };
    case 'glossary': return { ...base, kind: 'glossary', glossaryPart: entry.glossaryPart, eyebrow: `GLOSARIO TÉCNICO · ${entry.glossaryPart === 1 ? 'A–M' : 'N–Z'} · ${entry.glossaryPart} / II`, title: entry.glossaryPart === 1 ? 'Vocabulario para pensar con precisión · A–M.' : 'Vocabulario para medir y decidir · N–Z.', subtitle: 'Definición esencial + unidad y página de introducción. En el lector, cada término se abre en contexto.', navTitle: `Glosario ${entry.glossaryPart === 1 ? 'A–M' : 'N–Z'}` };
    case 'sources': {
      const part = entry.sourcesPart || 1;
      const groupSources = TOMO01_SOURCES.filter((source) => source.group === part);
      const first = TOMO01_SOURCES.indexOf(groupSources[0]) + 1;
      const last = TOMO01_SOURCES.indexOf(groupSources.at(-1)!) + 1;
      return { ...base, kind: 'sources', sourcesPart: part, eyebrow: `FUENTES PRIMARIAS · ${part} / IV · CORTE 12 DIC 2026`, title: `Aparato de fuentes · ${TOMO01_SOURCE_GROUP_SHORT_TITLES[part]}.`, subtitle: `Referencias ${String(first).padStart(2, '0')}–${String(last).padStart(2, '0')} de ${TOMO01_SOURCES.length} · documentación oficial, metodología y alcance editorial.`, navTitle: `Fuentes primarias · ${part}/IV` };
    }
    case 'photo-credits': return { ...base, kind: 'photo-credits', eyebrow: 'CRÉDITOS · FOTOGRAFÍA DOCUMENTAL', title: 'Cada imagen tiene autor, licencia y resolución.', subtitle: 'Másteres, derivados WebP, obras BY-SA y ajuste de caja sin upscale artificial.', navTitle: 'Créditos fotográficos' };
    case 'credits': return { ...base, kind: 'credits', eyebrow: 'COLOFÓN · SVG, TIPOGRAFÍAS Y CAMBIOS', title: 'Procedencia vectorial y control editorial.', subtitle: 'Diagramas EVO, licencias de tipografías/herramientas y transformación pedagógica v4.0.', navTitle: 'Créditos SVG y colofón' };
    default: throw new Error(`Rol de aparato no resuelto: ${entry.role}`);
  }
}

export const TOMO01_PAGES: Tomo01PageDefinition[] = TOMO01_CURRICULUM.map((entry, index) => {
  const number = index + 1;
  if (entry.role === 'cover') return { ...common(entry, number), kind: 'cover', theme: 'dark', navTitle: 'Portada', eyebrow: 'TOMO 01', title: 'Conocé tu PC' };
  if (entry.role === 'back') return { ...common(entry, number), kind: 'back', theme: 'dark', navTitle: 'Contraportada', eyebrow: 'CIERRE', title: 'No lo creas. Compruébalo.' };
  if (entry.role === 'legacy') {
    const base = legacyByNumber.get(entry.legacyPages![0]);
    if (!base) throw new Error(`Falta base legacy ${entry.legacyPages![0]}`);
    return fromLegacy(entry, number, base);
  }
  if (entry.role === 'orientation') {
    const copy = orientationCopy[entry.orientationId!];
    return { ...common(entry, number), ...copy, kind: 'orientation', theme: entry.orientationId === 'safety' ? 'dark' : 'light', layout: 'editorial', sourceIds: ['NIST-EDA', 'MS-WIN11-REQ'] };
  }
  if (entry.role === 'chapter') return chapterPage(entry, number);
  if (entry.role === 'unit') {
    const item = TOMO01_UNIT_BY_ID.get(entry.unitId!)!;
    const part = entry.unitPage || 1;
    return {
      ...common(entry, number), kind: 'unit', unitId: item.id, unitPage: part, theme: 'light', layout: 'technical',
      eyebrow: `${item.id} · M${String(item.moduleId).padStart(2, '0')} · ETAPA ${item.stage}${item.pageCount === 2 ? ` · CARA ${part}/2` : ''}`,
      navTitle: part === 1 ? `${item.id} · ${item.navTitle}` : `${item.id} · Práctica y comprobación`,
      title: part === 1 ? item.title : `${item.navTitle}: practicar, comprobar y transferir`,
      subtitle: part === 1 ? item.subtitle : 'Actividad guiada → recuperación → pistas → solución razonada → transferencia → siguiente mejor paso.',
      sourceIds: item.sourceIds,
    };
  }
  if (entry.role === 'lab') {
    const item = TOMO01_LABS[entry.labId!];
    if (!item) throw new Error(`Falta protocolo ${entry.labId}`);
    const part = entry.labPart!;
    return {
      ...common(entry, number), kind: 'lab', labId: item.id, labPart: part, theme: 'light', layout: 'technical',
      navTitle: `${item.id} · ${item.title.replace(/^Mito \d+ · /, '')}${part === 'B' ? ' · análisis' : ''}`,
      eyebrow: `${item.kind.toUpperCase()} · ${item.id} · CARA ${part} / 2`, title: item.title,
      accent: item.kind === 'Expediente Mito' ? '#E3B500' : BLOCK_ACCENTS[entry.blockId], sourceIds: item.sourceIds,
    };
  }
  if (entry.role === 'checkpoint') {
    const item = TOMO01_EVALUATION_BY_ID.get(entry.checkpointId!)!;
    const part = entry.checkpointPart || 1;
    return {
      ...common(entry, number), kind: 'checkpoint', checkpointId: item.id, checkpointPart: part, theme: part === 1 ? 'dark' : 'light', layout: 'technical',
      eyebrow: `${item.kind === 'capstone' ? 'CAPSTONE' : 'EVALUACIÓN INTEGRADORA'} · ${item.id} · CARA ${part}/2`,
      navTitle: `${item.id} · ${item.title.replace(/^Gate E\d · /, '').replace(/^E7 · /, '')}${part === 2 ? ' · tarea y rúbrica' : ''}`,
      title: part === 1 ? item.title : `${item.id} · Aplicación, rúbrica y clave razonada`, subtitle: item.subtitle, sourceIds: ['NIST-EDA', 'NIST-HANDBOOK'],
    };
  }
  return apparatusPage(entry, number);
});

export { TOMO01_PAGE_COUNT };
export const TOMO01_BLOCKS_WITH_PAGES = TOMO01_BLOCKS.map((block) => ({ ...block, pages: TOMO01_PAGES.filter((page) => page.blockId === block.id) }));

export function validateTomo01Matrix(): boolean {
  const ids = TOMO01_PAGES.map((page) => page.id);
  if (TOMO01_PAGES.length !== 196 || TOMO01_PAGE_COUNT !== 196 || TOMO01_PAGES.some((page, index) => page.number !== index + 1)) throw new Error('La matriz educativa debe contener exactamente 196 páginas A4 consecutivas.');
  if (new Set(ids).size !== ids.length) throw new Error('IDs editoriales duplicados en Tomo 01.');
  const chapters = TOMO01_PAGES.filter((page) => page.kind === 'chapter');
  if (chapters.length !== 15 || chapters.some((page, index) => page.chapter?.number !== String(index + 1).padStart(2, '0') || page.blockId !== page.chapter?.number)) throw new Error('Las aperturas deben conservar M01–M15 y su módulo curricular.');
  const legacyEntries = TOMO01_PAGES.flatMap((page) => page.legacyPages || []);
  if (legacyEntries.length !== 46 || new Set(legacyEntries).size !== 46 || Array.from({ length: 46 }, (_, i) => i + 1).some((n) => !TOMO01_LEGACY_PAGE_MAP[n])) throw new Error('La compatibilidad debe cubrir los 46 folios legacy una vez.');
  for (const item of TOMO01_UNITS) {
    const faces = TOMO01_PAGES.filter((page) => page.unitId === item.id);
    if (faces.length !== item.pageCount || faces.some((page, i) => page.unitPage !== i + 1)) throw new Error(`Caras inválidas para ${item.id}`);
  }
  for (const item of TOMO01_EVALUATIONS) {
    const faces = TOMO01_PAGES.filter((page) => page.checkpointId === item.id);
    if (faces.length !== 2 || faces[1].number !== faces[0].number + 1) throw new Error(`Evaluación A/B inválida ${item.id}`);
  }
  for (const group of [1, 2, 3, 4] as const) {
    const sources = TOMO01_SOURCES.filter((source) => source.group === group);
    const page = TOMO01_PAGES.find((item) => item.sourcesPart === group);
    if (sources.length !== 15 || !page || !page.title.includes(TOMO01_SOURCE_GROUP_SHORT_TITLES[group])) throw new Error(`Grupo de fuentes ${group} desalineado.`);
  }
  for (const lab of Object.values(TOMO01_LABS)) {
    const a = TOMO01_PAGES.find((page) => page.labId === lab.id && page.labPart === 'A');
    const b = TOMO01_PAGES.find((page) => page.labId === lab.id && page.labPart === 'B');
    if (!a || !b || b.number !== a.number + 1 || lab.page !== a.number) throw new Error(`Pliego A/B inválido: ${lab.id}`);
  }
  for (const page of TOMO01_PAGES) for (const id of page.sourceIds || []) if (!sourceIds.has(id)) throw new Error(`${page.id}: fuente desconocida ${id}`);
  return true;
}
