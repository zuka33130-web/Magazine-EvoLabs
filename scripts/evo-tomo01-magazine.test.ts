import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOMO01_LABS } from '../src/components/magazine/tomo01/labs.ts';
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

test('Magazine Tomo 01: matriz A4 única de 46 páginas y 17 protocolos ubicados', () => {
  assert.doesNotThrow(() => validateTomo01Matrix());
  assert.equal(TOMO01_PAGE_COUNT, TOMO01_EDITORIAL_PAGE_COUNT);
  assert.equal(TOMO01_PAGES.length, 46);
  assert.deepEqual(TOMO01_PAGES.map(page => page.number), Array.from({ length: 46 }, (_, i) => i + 1));
  assert.equal(new Set(TOMO01_PAGES.map(page => page.navTitle)).size, 46);
  assert.equal(TOMO01_PAGES[0].kind, 'cover');
  assert.equal(TOMO01_PAGES[6].kind, 'index');
  assert.equal(TOMO01_PAGES[44].kind, 'sources');
  assert.equal(TOMO01_PAGES[45].kind, 'back');
  const labs = Object.values(TOMO01_LABS).sort((a, b) => a.page - b.page);
  assert.equal(labs.filter(lab => lab.kind === 'Laboratorio').length, 9);
  assert.equal(labs.filter(lab => lab.kind === 'Expediente Mito').length, 8);
  assert.equal(TOMO01_PAGES.filter(page => page.labId).length, 17);
  for (const lab of labs) {
    assert.equal(TOMO01_PAGES[lab.page - 1].labId, lab.id, `${lab.id} debe coincidir con su página`);
    assert.match(lab.id, /^EVO-[LM]\d{2}$/);
    for (const text of [lab.title, lab.subtitle, lab.technicalReality, lab.objective, lab.hypothesis, lab.baseline, lab.expected, lab.interpretation, lab.reversal, lab.conclusionRule, lab.guardrail]) assert.ok(text.trim().length > 8, `${lab.id}: prosa editorial insuficiente`);
    for (const text of [lab.metric, lab.unit, lab.equipment]) assert.ok(text.trim().length > 0, `${lab.id}: campo metrológico vacío`);
    assert.ok(lab.requirements.length >= 3 && lab.controls.length >= 3 && lab.steps.length >= 4 && lab.commonErrors.length >= 3 && lab.evidence.length >= 3, lab.id);
    assert.ok(lab.command.code.trim() && lab.command.explanation.trim() && lab.command.privilege.trim() && lab.command.mode.trim(), lab.id);
    assert.ok(lab.sourceIds.length > 0, lab.id);
  }
});

test('Magazine Tomo 01: las 32 fuentes impresas y todas las citas cruzan con Academy sin alterar IDs', () => {
  assert.equal(TOMO01_EDITORIAL_CUTOFF, '2026-12-12');
  assert.equal(TOMO01_SOURCES.length, 32);
  assert.equal(new Set(TOMO01_SOURCES.map(source => source.id)).size, 32);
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

test('Magazine Tomo 01: siete WebP y miniaturas coinciden con bytes y SHA-256 del manifiesto', () => {
  const manifest = JSON.parse(read('src/assets/images/tomo01/image-manifest.json').toString('utf8')) as Array<{ id: string; bytes: number; thumbBytes: number; sha256: string }>;
  assert.equal(manifest.length, 7);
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
  assert.equal(manifest.pdf.pages, 46);
  assert.equal(manifest.pdf.blankWorkbook, true);
  assert.equal(manifest.physicalWindowsHardwareValidated, false);
  assert.equal(manifest.preflight.status, 'PASS');
  assert.equal(manifest.preflight.tagged, true);
  assert.equal(manifest.preflight.outlineEntries, 46);
  assert.equal(manifest.preflight.footerIntrusions, 0);
  assert.ok(manifest.preflight.links.total >= 80);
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
