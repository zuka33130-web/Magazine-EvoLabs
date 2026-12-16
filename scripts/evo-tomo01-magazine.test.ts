import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOMO01_LABS, TOMO01_LAB_REQUIRED_FIELDS } from '../src/components/magazine/tomo01/labs.ts';
import { TOMO01_LAB_PAGES, TOMO01_LEGACY_PAGE_MAP, resolveTomo01Location, validateTomo01Curriculum } from '../src/components/magazine/tomo01/curriculum.ts';
import { TOMO01_UNITS } from '../src/components/magazine/tomo01/learning/units.ts';
import { TOMO01_EVALUATIONS } from '../src/components/magazine/tomo01/learning/evaluations.ts';
import { TOMO01_COMPETENCIES } from '../src/components/magazine/tomo01/learning/competencies.ts';
import { TOMO01_CONCEPTS } from '../src/components/magazine/tomo01/learning/concepts.ts';
import { TOMO01_LAB_PEDAGOGY } from '../src/components/magazine/tomo01/learning/labPedagogy.ts';
import { TOMO01_PAGE_COUNT, TOMO01_PAGES, validateTomo01Matrix } from '../src/components/magazine/tomo01/content.ts';
import { TOMO01_EDITORIAL_CUTOFF, TOMO01_SOURCES } from '../src/components/magazine/tomo01/sources.ts';
import { TOMO01_REFERENCES } from '../src/education/tomo01/references.ts';
import {
  TOMO01_EDITORIAL_COVER, TOMO01_EDITORIAL_PAGE_COUNT, TOMO01_EDITORIAL_PDF,
  TOMO01_EDITORIAL_PDF_FILENAME, TOMO01_EDITORIAL_PDF_MANIFEST,
} from '../src/data/tomo01Editorial.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path: string) => readFileSync(join(root, path));
const sha256 = (buffer: Buffer) => createHash('sha256').update(buffer).digest('hex');
const publicFile = (publicPath: string) => read(join('public', publicPath.slice(1)));

function collectSourceIds(value: unknown, output = new Set<string>()) {
  if (!value || typeof value !== 'object') return output;
  if (Array.isArray(value)) { value.forEach(item => collectSourceIds(item, output)); return output; }
  for (const [key, child] of Object.entries(value)) {
    if (key === 'sourceIds' && Array.isArray(child)) child.forEach(id => output.add(String(id)));
    else collectSourceIds(child, output);
  }
  return output;
}

test('Magazine Tomo 01 v4: 196 páginas, 15 módulos, 73 unidades, E1–E7 y 26 pliegos A/B', () => {
  assert.doesNotThrow(() => validateTomo01Matrix());
  assert.deepEqual(validateTomo01Curriculum(), []);
  assert.equal(TOMO01_PAGE_COUNT, 196);
  assert.equal(TOMO01_PAGE_COUNT, TOMO01_EDITORIAL_PAGE_COUNT);
  assert.equal(TOMO01_PAGES.length, 196);
  assert.deepEqual(TOMO01_PAGES.map(page => page.number), Array.from({ length: 196 }, (_, i) => i + 1));
  assert.equal(new Set(TOMO01_PAGES.map(page => page.id)).size, 196);
  assert.equal(new Set(TOMO01_PAGES.map(page => page.navTitle)).size, 196);
  assert.equal(TOMO01_PAGES[0].kind, 'cover');
  assert.deepEqual(TOMO01_PAGES.filter(page => page.kind === 'index').map(page => page.number), [8, 9]);
  assert.equal(TOMO01_PAGES[183].kind, 'lab-index');
  assert.equal(TOMO01_PAGES[184].kind, 'command-index');
  assert.deepEqual(TOMO01_PAGES.filter(page => page.kind === 'concept-index').map(page => page.number), [186, 187]);
  assert.deepEqual(TOMO01_PAGES.filter(page => page.kind === 'glossary').map(page => page.number), [188, 189]);
  assert.deepEqual(TOMO01_PAGES.filter(page => page.kind === 'sources').map(page => page.number), [190, 191, 192, 193]);
  assert.equal(TOMO01_PAGES[193].kind, 'photo-credits');
  assert.equal(TOMO01_PAGES[194].kind, 'credits');
  assert.equal(TOMO01_PAGES[195].kind, 'back');
  const chapters = TOMO01_PAGES.filter(page => page.kind === 'chapter');
  assert.deepEqual(chapters.map(page => page.chapter?.number), Array.from({ length: 15 }, (_, i) => String(i + 1).padStart(2, '0')));
  assert.equal(TOMO01_UNITS.length, 73);
  assert.equal(TOMO01_PAGES.filter(page => page.kind === 'unit').length, 90);
  assert.equal(TOMO01_UNITS.reduce((sum, unit) => sum + unit.pageCount, 0), 90);
  assert.deepEqual(TOMO01_EVALUATIONS.map(item => item.id), ['E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7']);
  assert.deepEqual(TOMO01_PAGES.filter(page => page.kind === 'checkpoint').map(page => page.number), [28, 29, 86, 87, 109, 110, 131, 132, 147, 148, 173, 174, 180, 181]);
  assert.equal(TOMO01_COMPETENCIES.length, 20);
  assert.equal(TOMO01_CONCEPTS.length, 253);
  assert.equal(Object.keys(TOMO01_LAB_PEDAGOGY).length, 26);
  assert.equal(Object.values(TOMO01_LAB_PEDAGOGY).filter(item => item.runDesign === 'abba').length, 18);
  assert.equal(Object.values(TOMO01_LAB_PEDAGOGY).filter(item => item.runDesign === 'none').length, 8);
  const labs = Object.values(TOMO01_LABS).sort((a, b) => a.page - b.page);
  assert.equal(labs.length, 26);
  assert.equal(labs.filter(lab => lab.kind === 'Laboratorio').length, 18);
  assert.equal(labs.filter(lab => lab.kind === 'Expediente Mito').length, 8);
  assert.equal(TOMO01_LAB_REQUIRED_FIELDS.length, 16);
  assert.equal(TOMO01_PAGES.filter(page => page.labId).length, 52);
  assert.equal(TOMO01_PAGES.filter(page => page.labPart === 'A').length, 26);
  assert.equal(TOMO01_PAGES.filter(page => page.labPart === 'B').length, 26);
  for (const lab of labs) {
    const faces = TOMO01_LAB_PAGES[lab.id];
    assert.equal(lab.page, faces.A, `${lab.id}: cara A desalineada`);
    assert.equal(faces.B, faces.A + 1, `${lab.id}: pliego no contiguo`);
    assert.equal(TOMO01_PAGES[faces.A - 1].labId, lab.id);
    assert.equal(TOMO01_PAGES[faces.A - 1].labPart, 'A');
    assert.equal(TOMO01_PAGES[faces.B - 1].labId, lab.id);
    assert.equal(TOMO01_PAGES[faces.B - 1].labPart, 'B');
    assert.match(lab.id, /^EVO-[LM]\d{2}$/);
    const record = lab as unknown as Record<string, unknown>;
    for (const field of TOMO01_LAB_REQUIRED_FIELDS) {
      const value = record[field];
      assert.ok(value && (!Array.isArray(value) || value.length > 0), `${lab.id}: campo 16/16 vacío ${field}`);
    }
    for (const text of [lab.title, lab.subtitle, lab.technicalReality, lab.objective, lab.hypothesis, lab.baseline, lab.expected, lab.interpretation, lab.reversal, lab.conclusionRule, lab.guardrail]) assert.ok(text.trim().length > 8, `${lab.id}: prosa editorial insuficiente`);
    for (const text of [lab.metric, lab.unit, lab.equipment]) assert.ok(text.trim().length > 0, `${lab.id}: campo metrológico vacío`);
    assert.ok(lab.concepts.length >= 3 && lab.tools.length >= 1 && lab.requirements.length >= 3 && lab.controls.length >= 3 && lab.steps.length >= 4 && lab.commonErrors.length >= 3 && lab.evidence.length >= 3, lab.id);
    assert.ok(lab.command.code.trim() && lab.command.explanation.trim() && lab.command.privilege.trim() && lab.command.mode.trim(), lab.id);
    assert.ok(lab.sourceIds.length > 0, lab.id);
  }
});

test('Magazine Tomo 01: 46 equivalencias legacy, alias editoriales y precedencia del ID canónico', () => {
  assert.deepEqual(Object.keys(TOMO01_LEGACY_PAGE_MAP).map(Number).sort((a, b) => a - b), Array.from({ length: 46 }, (_, i) => i + 1));
  for (const [legacy, physical] of Object.entries(TOMO01_LEGACY_PAGE_MAP)) {
    const target = TOMO01_PAGES[physical - 1];
    assert.ok(target.legacyPage === Number(legacy) || target.legacyPages?.includes(Number(legacy)), `folio ${legacy} → ${physical}`);
  }
  assert.equal(TOMO01_LEGACY_PAGE_MAP[20], 107);
  assert.equal(TOMO01_LEGACY_PAGE_MAP[43], 94);
  assert.equal(TOMO01_LEGACY_PAGE_MAP[45], 190);
  assert.equal(TOMO01_LEGACY_PAGE_MAP[46], 196);
  assert.deepEqual(resolveTomo01Location('?page=43', '', 1), { page: 94, editorialId: 'evo-l09-a', source: 'legacy-query', legacyPage: 43 });
  assert.deepEqual(resolveTomo01Location('', '#magazine-page-20', 1), { page: 107, editorialId: 'evo-m04-a', source: 'legacy-hash', legacyPage: 20 });
  assert.deepEqual(resolveTomo01Location('?p=evo-l09-b&page=43', '#magazine-page-20', 1), { page: 95, editorialId: 'evo-l09-b', source: 'canonical' });
  assert.deepEqual(resolveTomo01Location('?p=t01-b04-pipeline', '', 1), { page: 48, editorialId: 't01-u20', source: 'alias' });
  assert.deepEqual(resolveTomo01Location('?p=missing&page=43', '', 1), { page: 1, editorialId: 't01-cover', source: 'invalid-canonical', invalidId: 'missing' });
  assert.deepEqual(resolveTomo01Location('', '#magazine-page-140', 1), { page: 140, editorialId: 'evo-m07-b', source: 'physical-query' });
  assert.deepEqual(resolveTomo01Location('', '#magazine-page-196', 1), { page: 196, editorialId: 't01-back-cover', source: 'physical-query' });
});

test('Magazine Tomo 01: regresiones de cubiertas legacy, inline QA y retícula A4', () => {
  assert.equal(TOMO01_PAGES[0].legacyPage, 1);
  assert.equal(TOMO01_PAGES[195].legacyPage, 46);
  const renderer = read('src/components/magazine/tomo01/Tomo01Page.tsx').toString('utf8');
  assert.match(renderer, /pageId="magazine-page-001" editorialId=\{page\.id\} legacyPage=\{page\.legacyPage\}/);
  assert.match(renderer, /pageId=\{`magazine-page-\$\{TOMO01_BACK_COVER_PAGE\}`\} editorialId=\{page\.id\} legacyPage=\{page\.legacyPage\}/);
  const labsSource = read('src/components/magazine/tomo01/LabProtocol.tsx').toString('utf8');
  assert.ok(labsSource.includes("new Set(['EVO-L04', 'EVO-M06', 'EVO-M04'])"));
  const css = read('src/components/magazine/tomo01/tomo01.css').toString('utf8');
  assert.ok(css.includes('flex: 1 1 0%; min-height: 0; grid-template-rows: repeat(4, minmax(min-content, 1fr))'));
  assert.match(css, /border:\s*0;[\s\S]{0,120}outline:\s*1px solid rgba\(152,\s*175,\s*198,\s*\.24\);\s*outline-offset:\s*-1px;/);
  const gate = read('scripts/evo-tomo01-magazine-check.mjs').toString('utf8');
  assert.ok(gate.includes("'h1,h2,h3,h4,p,li,span,small,pre,table,img,svg,a,button,input,select,textarea'"), 'El gate debe detectar spans y ayudas small fuera del pie');
  assert.ok(gate.includes('tightFooterGlyphs') && gate.includes('clearance < 3'), 'El gate debe reservar 3 px entre glifos y folio');
  assert.ok(gate.includes('legacyPages.includes(legacy)'), 'El gate debe verificar cada alias en la cara destino');
});

test('Magazine Tomo 01: las 60 fuentes impresas y todas las citas cruzan con Academy sin alterar IDs', () => {
  assert.equal(TOMO01_EDITORIAL_CUTOFF, '2026-12-12');
  assert.equal(TOMO01_SOURCES.length, 60);
  assert.equal(new Set(TOMO01_SOURCES.map(source => source.id)).size, 60);
  for (const group of [1, 2, 3, 4]) assert.equal(TOMO01_SOURCES.filter(source => source.group === group).length, 15);
  const registryEntries = Object.entries(TOMO01_REFERENCES);
  const registryById = new Map(registryEntries.map(([, reference]) => [reference.id, reference]));
  assert.equal(registryById.size, registryEntries.length, 'IDs duplicados en el registro ampliado');
  const documentation = read('docs/education/TOMO01_REFERENCES.md').toString('utf8');
  for (const source of TOMO01_SOURCES) {
    assert.match(source.url, /^https:\/\//, source.id);
    const reference = registryById.get(source.id);
    assert.ok(reference, `${source.id} falta en src/education/tomo01/references.ts`);
    assert.equal(reference.url, source.url, `${source.id}: URL divergente`);
    assert.ok(reference.scopeNote.length > 20 && /^2026-12-(12|14)$/.test(reference.accessedAtUtc), source.id);
    assert.ok(documentation.includes(`| ${source.id} |`), `${source.id} falta en el índice cruzado documental`);
  }
  const used = collectSourceIds({ pages: TOMO01_PAGES, labs: TOMO01_LABS });
  for (const id of used) assert.ok(TOMO01_SOURCES.some(source => source.id === id), `Fuente citada no resuelta: ${id}`);
  for (const key of ['dpc', 'wpt', 'services', 'tasks', 'startup', 'autoruns', 'restore', 'dism', 'drivers', 'power', 'pcieSpecifications', 'nvidiaReflex', 'presentMon', 'nistEdaMagazine']) {
    assert.equal(TOMO01_REFERENCES[key as keyof typeof TOMO01_REFERENCES].accessedAtUtc, '2026-12-12', key);
  }
});

test('EVO-L09: mediana PowerShell con Floor para N impar y guarda N=0', () => {
  const code = TOMO01_LABS['EVO-L09'].command.code;
  assert.ok(code.includes('$i=[math]::Floor($n/2)'));
  assert.ok(code.includes("if(!$n){throw 'N=0'}"));
  assert.ok(code.includes('if(!$v.Count){return}'));
  assert.ok(!code.includes('$s[[int]($n/2)]'));
});

test('Magazine Tomo 01: trece WebP y miniaturas coinciden con bytes, dimensiones y SHA-256', () => {
  const manifest = JSON.parse(read('src/assets/images/tomo01/image-manifest.json').toString('utf8')) as Array<{ id: string; pixels: number[]; bytes: number; thumbBytes: number; sha256: string }>;
  assert.equal(manifest.length, 13);
  assert.equal(new Set(manifest.map(asset => asset.id)).size, 13);
  const gpu = manifest.find(asset => asset.id === 'gpu-gtx780-pcb');
  assert.deepEqual(gpu?.pixels, [2400, 1131], 'La apertura GPU debe usar el derivado del original 4828×2275, no la vista 960 px');
  const attribution = read('src/assets/images/tomo01/ATTRIBUTION.md').toString('utf8');
  for (const asset of manifest) {
    const original = read(`src/assets/images/tomo01/${asset.id}.webp`);
    const thumb = read(`src/assets/images/tomo01/thumbs/${asset.id}.webp`);
    assert.equal(original.length, asset.bytes, asset.id);
    assert.equal(thumb.length, asset.thumbBytes, `${asset.id} thumb`);
    assert.equal(sha256(original), asset.sha256, asset.id);
    assert.equal(original.subarray(0, 4).toString('ascii'), 'RIFF');
    assert.equal(original.subarray(8, 12).toString('ascii'), 'WEBP');
    assert.ok(attribution.includes(`\`${asset.id}.webp\``), asset.id);
  }
  assert.ok(attribution.includes('public/covers/tomo-01-editorial.webp'));
  assert.ok(attribution.includes('public/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.pdf'));
});

test('Release pública: portada y PDF A4 limpio coinciden con el manifiesto firmado por preflight', () => {
  const manifest = JSON.parse(publicFile(TOMO01_EDITORIAL_PDF_MANIFEST).toString('utf8'));
  assert.equal(manifest.editorialCutoff, '2026-12-12');
  assert.equal(manifest.pdf.path, TOMO01_EDITORIAL_PDF);
  assert.equal(manifest.schema, 2);
  assert.equal(manifest.edition, 'integral-v4.0');
  assert.equal(manifest.pdf.pages, 196);
  assert.deepEqual(manifest.totals, { pages: 196, stages: 7, blocks: 15, chapterOpeners: 15, units: 73, unitFaces: 90, evaluations: 7, evaluationFaces: 14, competencies: 20, concepts: 253, sources: 60, diagrams: 29, photographs: 13, protocols: 26, laboratories: 18, mythFiles: 8, protocolFaces: 52 });
  assert.equal(manifest.pdf.blankWorkbook, true);
  assert.equal(manifest.physicalWindowsHardwareValidated, false);
  assert.equal(manifest.preflight.status, 'PASS');
  assert.equal(manifest.preflight.tagged, true);
  assert.equal(manifest.preflight.outlineEntries, 196);
  assert.equal(manifest.preflight.footerIntrusions, 0);
  assert.ok(manifest.preflight.links.total >= 250);
  assert.ok(manifest.preflight.visualMaxMeanAbsDiff <= 1.5);
  const pdf = publicFile(TOMO01_EDITORIAL_PDF);
  assert.equal(pdf.length, manifest.pdf.bytes);
  assert.equal(sha256(pdf), manifest.pdf.sha256);
  assert.equal(pdf.subarray(0, 5).toString('ascii'), '%PDF-');
  assert.ok(pdf.subarray(-1024).includes(Buffer.from('%%EOF')));
  assert.ok(pdf.length > 1_000_000 && pdf.length < 10_000_000, 'PDF editorial optimizado dentro de presupuesto');
  const checksum = publicFile('/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.sha256').toString('utf8').trim();
  assert.equal(checksum, `${manifest.pdf.sha256}  ${TOMO01_EDITORIAL_PDF_FILENAME}`);
  const cover = publicFile(TOMO01_EDITORIAL_COVER);
  assert.equal(manifest.cover.path, TOMO01_EDITORIAL_COVER);
  assert.equal(cover.length, manifest.cover.bytes);
  assert.equal(sha256(cover), manifest.cover.sha256);
  assert.equal(cover.subarray(0, 4).toString('ascii'), 'RIFF');
  assert.equal(cover.subarray(8, 12).toString('ascii'), 'WEBP');
  assert.ok(existsSync(join(root, 'scripts/evo-tomo01-pdf-preflight.py')));
});


test('Magazine Tomo 01: prosa editorial sin caracteres cirílicos homoglíficos', () => {
  const directory = join(root, 'src/components/magazine/tomo01');
  const files = [
    ...readdirSync(join(directory, 'content')).filter(name => name.endsWith('.ts')).map(name => `content/${name}`),
    'labs.ts', 'lab-enrichment.ts', 'new-labs.ts', 'sources.ts',
  ];
  for (const file of files) assert.doesNotMatch(readFileSync(join(directory, file), 'utf8'), /[\u0400-\u04FF]/, `${file}: posible homoglifo cirílico`);
});

test('Integración pública activa: portada editorial y PDF canónico sólo en Tomo 01', () => {
  const legacyCoverMap = read('src/data/tomoCoversData.ts').toString('utf8');
  assert.match(legacyCoverMap, /TOMO_01_COVER\s*=\s*TOMO01_EDITORIAL_COVER/);
  const coverMap = read('src/data/evoTomeCovers.ts').toString('utf8');
  assert.ok(legacyCoverMap.includes('TOMO01_EDITORIAL_COVER'));
  assert.match(coverMap, /'01':\s*TOMO_01_COVER/);
  assert.match(coverMap, /'02':\s*TOMO_02_COVER/);
  assert.doesNotMatch(coverMap, /'0[2-9]':\s*TOMO_01_COVER|'1[0-2]':\s*TOMO_01_COVER/);
  const surfaces = [
    'src/components/world/EvoTomeCardExpanded.tsx',
    'src/components/MagazineCover.tsx',
    'src/components/EditorialIndex.tsx',
  ];
  for (const surface of surfaces) {
    const source = read(surface).toString('utf8');
    assert.ok(source.includes("'../data/tomo01Editorial'") || source.includes("'../../data/tomo01Editorial'"), `${surface}: no consume el contrato editorial único`);
    assert.ok(source.includes('TOMO01_EDITORIAL_PDF') && source.includes('TOMO01_EDITORIAL_PDF_FILENAME'), `${surface}: falta descarga canónica`);
    assert.ok(source.includes('download={TOMO01_EDITORIAL_PDF_FILENAME}'), `${surface}: falta nombre nativo de descarga`);
  }
  const reader = read('src/components/magazine/EvoMagazineView.tsx').toString('utf8');
  assert.ok(!reader.includes('import.meta.env'), 'El lector debe seguir siendo compatible con los harness esbuild de CI');
  assert.ok(reader.includes('href={TOMO01_EDITORIAL_PDF}'));
  const publicShell = read('src/components/public/PublicShell.tsx').toString('utf8');
  assert.ok(publicShell.includes("onOpenMagazineTomo01") && publicShell.includes("{ type: 'APP_SECTION', section: 'magazine' }"));
  const appRouter = read('src/App.tsx').toString('utf8');
  assert.ok(appRouter.includes("initialPendingTarget.section === 'magazine'"));
  const publicCard = read(surfaces[0]).toString('utf8');
  assert.ok(publicCard.includes("tome.number === '01'"));
  assert.ok(publicCard.includes("tome.number === '01' ? 'ABRIR MAGAZINE A4 →' : 'VER PORTADA & ARTE →'"));
});
