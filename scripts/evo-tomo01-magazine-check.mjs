/** Tomo 01 integral editorial gate v4: 196-page DOM, 73 units, 26 A/B protocols, 40 SVG (37 used),
 * canonical/legacy deep links, local evidence, offline HTML, responsive reflow,
 * Chromium print PDF and transactional PDF/cover/manifest publication.
 * Usage: npm run build && node scripts/evo-tomo01-magazine-check.mjs [--preflight] [--publish-pdf]
 * Env: EVO_TOMO01_SKIP_SCREENSHOTS=1 omite capturas repetidas; nunca relaja las auditorías.
 */
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publish = process.argv.includes('--publish-pdf');
const runPreflight = publish || process.argv.includes('--preflight') || process.env.EVO_TOMO01_PREFLIGHT === '1';
const skipScreenshots = process.env.EVO_TOMO01_SKIP_SCREENSHOTS === '1';
const out = resolve(process.env.EVO_TOMO01_QA_OUT || join(root, '.arena', 'tomo01-editorial-qa'));
for (const directory of ['screens', 'mobile', 'pdf-renders']) rmSync(join(out, directory), { recursive: true, force: true });
mkdirSync(join(out, 'screens'), { recursive: true });
mkdirSync(join(out, 'mobile'), { recursive: true });
const globalCss = readdirSync(join(root, 'dist', 'assets')).find((name) => /^index-.*\.css$/.test(name));
if (!globalCss) throw new Error('Run npm run build first: dist global CSS not found.');
if (existsSync('/tmp/al2023/lib/libnspr4.so') && !(process.env.LD_LIBRARY_PATH || '').includes('/tmp/al2023/lib')) {
  process.env.LD_LIBRARY_PATH = ['/tmp/al2023/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
}

const harness = `
import React from 'react';
import {createRoot} from 'react-dom/client';
import {EvoMagazineView} from './src/components/magazine/EvoMagazineView';
import {TOMO01_PAGES,TOMO01_PAGE_COUNT} from './src/components/magazine/tomo01/content';
import {TOMO01_BLOCKS,TOMO01_LEGACY_PAGE_MAP,TOMO01_LAB_PAGES,TOMO01_EDITORIAL_ALIASES} from './src/components/magazine/tomo01/curriculum';
import {TOMO01_UNITS} from './src/components/magazine/tomo01/learning/units';
import {TOMO01_EVALUATIONS} from './src/components/magazine/tomo01/learning/evaluations';
import {TOMO01_COMPETENCIES} from './src/components/magazine/tomo01/learning/competencies';
import {TOMO01_CONCEPTS} from './src/components/magazine/tomo01/learning/concepts';
import {TOMO01_LAB_PEDAGOGY} from './src/components/magazine/tomo01/learning/labPedagogy';
import {TOMO01_LABS,TOMO01_LAB_REQUIRED_FIELDS} from './src/components/magazine/tomo01/labs';
import {TOMO01_SOURCES,TOMO01_SOURCE_GROUPS} from './src/components/magazine/tomo01/sources';
import {TOMO01_DIAGRAM_META} from './src/components/magazine/tomo01/TechnicalDiagrams';
import {LEARNING_DIAGRAM_META} from './src/components/magazine/tomo01/LearningDiagrams';
const pedagogicalDiagramIds=Object.keys(LEARNING_DIAGRAM_META);
const catalogDiagramIds=Object.keys(TOMO01_DIAGRAM_META);
window.__TOMO01_QA__={
  pageCount:TOMO01_PAGE_COUNT,legacyMap:TOMO01_LEGACY_PAGE_MAP,labPages:TOMO01_LAB_PAGES,
  blocks:TOMO01_BLOCKS.filter(block=>Number(block.id)>=1&&Number(block.id)<=15),physicalBlockCount:TOMO01_BLOCKS.length,labs:TOMO01_LABS,requiredFields:TOMO01_LAB_REQUIRED_FIELDS,
  units:TOMO01_UNITS.map(unit=>({id:unit.id,pageId:unit.pageId,pageCount:unit.pageCount})),
  evaluations:TOMO01_EVALUATIONS.map(item=>item.id),competencies:TOMO01_COMPETENCIES.map(item=>item.id),conceptCount:TOMO01_CONCEPTS.length,
  canonicalIds:[...new Set([...TOMO01_PAGES.map(page=>page.id),...TOMO01_EDITORIAL_ALIASES.keys()])],editorialAliases:Object.fromEntries(TOMO01_EDITORIAL_ALIASES),
  labRunDesigns:Object.fromEntries(Object.values(TOMO01_LAB_PEDAGOGY).map(item=>[item.labId,item.runDesign])),
  sources:TOMO01_SOURCES,sourceGroups:TOMO01_SOURCE_GROUPS,
  diagramIds:catalogDiagramIds.filter(id=>!pedagogicalDiagramIds.includes(id)),pedagogicalDiagramIds,catalogDiagramIds,
  referenceOnlyDiagramIds:['method','ram-channels','topology'],
  pages:TOMO01_PAGES.map(p=>({number:p.number,id:p.id,navTitle:p.navTitle,title:p.title,kind:p.kind,blockId:p.blockId,unitId:p.unitId,checkpointId:p.checkpointId,labId:p.labId,labPart:p.labPart,sourcesPart:p.sourcesPart,legacyPage:p.legacyPage,legacyPages:p.legacyPages||(p.legacyPage?[p.legacyPage]:[]),chapterNumber:p.chapter?.number}))
};
createRoot(document.getElementById('root')).render(<EvoMagazineView/>);`;
await build({
  stdin: { resolveDir: root, loader: 'tsx', contents: harness },
  outdir: out, entryNames: 'harness', assetNames: 'assets/[name]-[hash]', bundle: true, format: 'esm', platform: 'browser', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"', 'import.meta.env.BASE_URL': '"/"', 'import.meta.env.MODE': '"production"', 'import.meta.env.PROD': 'true', 'import.meta.env.DEV': 'false' },
  loader: { '.png': 'file', '.jpg': 'file', '.jpeg': 'file', '.webp': 'file', '.svg': 'dataurl', '.woff2': 'file', '.woff': 'file', '.pdf': 'file' }, logLevel: 'error',
});

const mime = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.pdf': 'application/pdf' };
const html = `<!doctype html><html lang="es-AR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>EVO LABS — Tomo 01 — Conocé tu PC</title><link rel="stylesheet" href="/global.css"><link rel="stylesheet" href="/harness.css"></head><body><div id="root"></div><script type="module" src="/harness.js"></script></body></html>`;
const server = createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://local').pathname);
  let file = null;
  if (pathname === '/global.css') file = join(root, 'dist', 'assets', globalCss);
  else if (pathname === '/harness.js' || pathname === '/harness.css') file = join(out, pathname.slice(1));
  else if (pathname.startsWith('/covers/') || pathname.startsWith('/downloads/')) file = join(root, 'public', pathname);
  else if (pathname.startsWith('/assets/')) { const built = join(root, 'dist', pathname); file = existsSync(built) ? built : join(out, pathname); }
  if (file && existsSync(file)) { res.setHeader('Content-Type', mime[extname(file)] || 'application/octet-stream'); res.end(readFileSync(file)); return; }
  res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html);
});
await new Promise((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
const base = `http://127.0.0.1:${server.address().port}`;
const executablePath = process.env.CHROMIUM_PATH || (existsSync('/tmp/chromium') ? '/tmp/chromium' : undefined);
const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const report = { generatedAt: new Date().toISOString(), errors: [], failedRequests: [], desktop: {}, deepLinks: {}, interaction: {}, mobile: {}, print: {}, offline: {}, pdf: {} };
let failureCount = 0;
const fail = (area, message, detail) => { failureCount += 1; const safeDetail = detail === report[area] ? { ...detail } : detail; report[area][message] = safeDetail ?? true; console.error(`[GATE FAIL] ${area}.${message}`, stringify(safeDetail).slice(0, 2500)); };
function toJsonSafe(value, ancestors = new WeakSet(), path = '$') {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
  if (typeof value === 'bigint') return String(value);
  if (value instanceof Error) return { name: value.name, message: value.message, stack: value.stack };
  if (value instanceof Date) return value.toISOString();
  if (!value || typeof value !== 'object') return value === undefined ? null : String(value);
  if (ancestors.has(value)) return `[Circular at ${path}]`;
  ancestors.add(value);
  const output = Array.isArray(value)
    ? value.map((item, index) => toJsonSafe(item, ancestors, `${path}[${index}]`))
    : Object.fromEntries(Object.entries(value).filter(([, item]) => typeof item !== 'function').map(([key, item]) => [key, toJsonSafe(item, ancestors, `${path}.${key}`)]));
  ancestors.delete(value);
  return output;
}
const stringify = (value) => JSON.stringify(toJsonSafe(value), null, 2);
const pad = (number) => String(number).padStart(2, '0');
const sha256 = (buffer) => createHash('sha256').update(buffer).digest('hex');

async function waitForMagazine(page) {
  await page.waitForSelector('#magazine-continuous-stack .t01-page');
  await page.evaluate(() => { document.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; }); });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 60000 });
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => {}))));
}

async function auditPages(page, selector = '#magazine-continuous-stack .t01-page') {
  return page.locator(selector).evaluateAll((articles) => articles.map((article, index) => {
    const rect = article.getBoundingClientRect();
    const footer = article.querySelector(':scope > .t01-master-footer')?.getBoundingClientRect();
    const bottomLimit = footer ? footer.top : rect.bottom;
    const selector = 'h1,h2,h3,h4,p,li,span,small,pre,table,img,svg,a,button,input,select,textarea';
    const visible = [...article.querySelectorAll(selector)].filter((el) => {
      const style = getComputedStyle(el); const box = el.getBoundingClientRect();
      return style.display !== 'none' && style.visibility !== 'hidden' && box.width > 0 && box.height > 0 && !el.closest('.no-print') && style.position !== 'absolute';
    });
    const masterFooter = article.querySelector(':scope > .t01-master-footer');
    const masterHeader = article.querySelector(':scope > .t01-master-header');
    const headerBox = masterHeader?.getBoundingClientRect();
    const headerIntrusion = headerBox ? visible.filter((el) => !masterHeader.contains(el) && el.getBoundingClientRect().top < headerBox.bottom - 2 && el.getBoundingClientRect().bottom > headerBox.top + 2).map((el) => ({ tag: el.tagName, text: (el.textContent || '').trim().slice(0, 70) })) : [];
    const outsideBottom = visible.filter((el) => !masterFooter?.contains(el) && el.getBoundingClientRect().bottom > bottomLimit + 2).map((el) => ({ tag: el.tagName, class: el.getAttribute('class'), text: (el.textContent || '').trim().slice(0, 90), overPx: Math.round(el.getBoundingClientRect().bottom - bottomLimit) }));
    const outsideX = visible.filter((el) => el.getBoundingClientRect().right > rect.right + 2 || el.getBoundingClientRect().left < rect.left - 2).map((el) => ({ tag: el.tagName, text: (el.textContent || '').trim().slice(0, 70) }));
    let minimumGlyphClearance = Number.POSITIVE_INFINITY;
    const tightFooterGlyphs = [];
    const textNodes = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue?.trim()) return NodeFilter.FILTER_REJECT;
        const element = node.parentElement;
        if (!element || element.closest('.no-print,.t01-master-footer,svg') || getComputedStyle(element).visibility === 'hidden') return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      },
    });
    let textNode;
    while ((textNode = textNodes.nextNode())) {
      const range = document.createRange(); range.selectNodeContents(textNode);
      for (const glyphBox of range.getClientRects()) {
        if (!glyphBox.width || !glyphBox.height) continue;
        const clearance = bottomLimit - glyphBox.bottom;
        if (clearance < minimumGlyphClearance) minimumGlyphClearance = clearance;
        if (clearance < 3) tightFooterGlyphs.push({ tag: textNode.parentElement.tagName, text: textNode.nodeValue.trim().slice(0, 90), clearancePx: Math.round(clearance * 1000) / 1000 });
      }
    }
    const clippedPre = [...article.querySelectorAll('pre')].filter((pre) => pre.scrollHeight > pre.clientHeight + 2 || pre.scrollWidth > pre.clientWidth + 2).map((pre) => ({ client: [pre.clientWidth, pre.clientHeight], scroll: [pre.scrollWidth, pre.scrollHeight], text: pre.textContent.slice(0, 70) }));
    const svgTextOverflow = [...article.querySelectorAll('svg text')].filter((text) => { const t = text.getBoundingClientRect(); const s = text.closest('svg').getBoundingClientRect(); return t.right > s.right + 1 || t.left < s.left - 1 || t.bottom > s.bottom + 1 || t.top < s.top - 1; }).map((text) => text.textContent);
    const svgNodeOverflow = [...article.querySelectorAll('svg [data-node="true"]')].flatMap((node) => {
      const box = node.querySelector(':scope > rect')?.getBoundingClientRect();
      if (!box) return [];
      return [...node.querySelectorAll(':scope > text')].filter((text) => { const t = text.getBoundingClientRect(); return t.right > box.right - 1 || t.left < box.left + 1 || t.bottom > box.bottom + 1 || t.top < box.top - 1; }).map((text) => text.textContent);
    });
    const svgCollisions = [];
    for (const svg of article.querySelectorAll('svg.t01-diagram-svg')) {
      const texts = [...svg.querySelectorAll('text')].filter((text) => text.getBoundingClientRect().width > 0);
      for (let i = 0; i < texts.length; i += 1) for (let j = i + 1; j < texts.length; j += 1) {
        const a = texts[i].getBoundingClientRect(); const b = texts[j].getBoundingClientRect();
        const width = Math.min(a.right, b.right) - Math.max(a.left, b.left); const height = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
        if (width > 2 && height > 2) svgCollisions.push([texts[i].textContent, texts[j].textContent]);
      }
    }
    const inaccessibleSvg = [...article.querySelectorAll('svg.t01-diagram-svg')].filter((svg) => svg.getAttribute('role') !== 'img' || !svg.getAttribute('aria-label') || !svg.querySelector('title') || !svg.querySelector('desc')).length;
    const lab = article.querySelector('[data-lab-contract]');
    return {
      page: index + 1, id: article.dataset.editorialId, legacyPage: article.dataset.legacyPage ? Number(article.dataset.legacyPage) : null,
      width: Math.round(rect.width), height: Math.round(rect.height), clientHeight: article.clientHeight, scrollHeight: article.scrollHeight, clientWidth: article.clientWidth, scrollWidth: article.scrollWidth,
      textLength: article.innerText.length, labId: lab?.getAttribute('data-lab-id') || null, labPart: lab?.getAttribute('data-lab-part') || null, labFields: lab?.querySelectorAll('[data-lab-field]').length || 0,
      labSpreadTarget: lab?.querySelector('.t01-lab__spread-nav a')?.getAttribute('data-page-target') || null,
      diagramIds: [...article.querySelectorAll('[data-diagram-id]')].map((el) => el.getAttribute('data-diagram-id')),
      brokenImages: [...article.querySelectorAll('img')].filter((img) => !img.complete || !img.naturalWidth).map((img) => img.src),
      missingAlt: [...article.querySelectorAll('img')].filter((img) => !img.hasAttribute('alt')).map((img) => img.src),
      outsideBottom, headerIntrusion, outsideX, minimumGlyphClearance: Number.isFinite(minimumGlyphClearance) ? Math.round(minimumGlyphClearance * 1000) / 1000 : null, tightFooterGlyphs, clippedPre, svgTextOverflow, svgNodeOverflow, svgCollisions, inaccessibleSvg,
    };
  }));
}

function layoutIssues(pages) {
  return pages.filter((p) => p.outsideBottom.length || p.headerIntrusion.length || p.outsideX.length || p.tightFooterGlyphs.length || p.clippedPre.length || p.svgTextOverflow.length || p.svgNodeOverflow.length || p.svgCollisions.length || p.inaccessibleSvg || p.brokenImages.length || p.missingAlt.length || p.scrollHeight > p.clientHeight + 2 || p.scrollWidth > p.clientWidth + 2 || (p.labId && p.labFields !== (p.labPart === 'A' ? 10 : 6)));
}
function summarizeIssues(issues) {
  return issues.map((p) => ({ page: p.page, id: p.id, bottom: p.outsideBottom.slice(0, 3), header: p.headerIntrusion, maxBottom: Math.max(0, ...p.outsideBottom.map((x) => x.overPx)), x: p.outsideX, glyphClearance: p.minimumGlyphClearance, tightGlyphs: p.tightFooterGlyphs.slice(0, 3), pre: p.clippedPre, svgLabels: p.svgTextOverflow, nodeLabels: p.svgNodeOverflow, svgCollisions: p.svgCollisions, inaccessibleSvg: p.inaccessibleSvg, brokenImages: p.brokenImages, missingAlt: p.missingAlt, scroll: [p.clientHeight, p.scrollHeight, p.clientWidth, p.scrollWidth], lab: [p.labId, p.labPart, p.labFields] }));
}

function publishArtifacts(files) {
  const backups = new Map(); const temporary = [];
  try {
    for (const file of files) {
      backups.set(file.destination, existsSync(file.destination) ? readFileSync(file.destination) : null);
      const temp = `${file.destination}.tmp-${process.pid}`; temporary.push(temp);
      writeFileSync(temp, readFileSync(file.source));
    }
    for (let i = 0; i < files.length; i += 1) renameSync(temporary[i], files[i].destination);
  } catch (error) {
    for (const [destination, bytes] of backups) {
      if (bytes) { const restore = `${destination}.rollback-${process.pid}`; writeFileSync(restore, bytes); renameSync(restore, destination); }
      else if (existsSync(destination)) rmSync(destination);
    }
    throw error;
  } finally {
    for (const temp of temporary) if (existsSync(temp)) rmSync(temp);
  }
}

let structure;
let fatalError = null;
const stage = (name) => {
  console.error(`[GATE STAGE] ${new Date().toISOString()} ${name}`);
  try { writeFileSync(join(out, 'qa-report.json'), `${stringify(report)}\n`); } catch { /* el finally informa errores de escritura */ }
};
try {
  stage('build+harness listos');
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, acceptDownloads: true });
  await context.addInitScript(() => {
    window.__tomo01QaPrintCalls = 0;
    window.print = () => { window.__tomo01QaPrintCalls += 1; window.dispatchEvent(new Event('afterprint')); };
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => report.errors.push(String(error)));
  page.on('requestfailed', (request) => { if (!request.url().startsWith('https://')) report.failedRequests.push({ url: request.url(), error: request.failure()?.errorText }); });
  await page.route('https://**/*', (route) => route.abort());
  await page.goto(base, { waitUntil: 'networkidle' });
  await waitForMagazine(page);
  structure = await page.evaluate(() => window.__TOMO01_QA__);
  const structureErrors = {
    pages: structure.pageCount !== 196 || structure.pages.length !== 196,
    modules: structure.blocks.length !== 15 || structure.physicalBlockCount !== 17,
    chapters: structure.pages.filter((item) => item.chapterNumber).length !== 15,
    units: structure.units.length !== 73 || structure.pages.filter((item) => item.unitId).length !== 90 || structure.units.reduce((sum, item) => sum + item.pageCount, 0) !== 90,
    evaluations: structure.evaluations.join(',') !== 'E1,E2,E3,E4,E5,E6,E7' || structure.pages.filter((item) => item.checkpointId).length !== 14,
    competencies: structure.competencies.length !== 20,
    concepts: structure.conceptCount !== 253,
    sources: structure.sources.length !== 60,
    labs: Object.keys(structure.labs).length !== 26 || Object.keys(structure.labRunDesigns).length !== 26 || Object.values(structure.labRunDesigns).filter((design) => design === 'abba').length !== 18 || Object.values(structure.labRunDesigns).filter((design) => design === 'none').length !== 8,
    diagrams: structure.diagramIds.length !== 29 || structure.pedagogicalDiagramIds.length !== 11 || structure.catalogDiagramIds.length !== 40,
    fields: structure.requiredFields.length !== 16,
    legacy: Object.keys(structure.legacyMap).length !== 46,
    ids: new Set(structure.pages.map((item) => item.id)).size !== 196 || structure.pages.some((item) => !structure.canonicalIds.includes(item.id)),
  };
  if (Object.values(structureErrors).some(Boolean)) fail('desktop', 'structureContract', structureErrors);
  writeFileSync(join(out, 'editorial-structure.json'), `${JSON.stringify(structure, null, 2)}\n`);

  const pages = page.locator('#magazine-continuous-stack .t01-page');
  report.desktop.count = await pages.count();
  if (report.desktop.count !== structure.pageCount) fail('desktop', 'pageCount', report.desktop.count);
  report.desktop.indexEntries = await page.locator('.t01-index__item[data-editorial-target]').count();
  if (report.desktop.indexEntries !== 146) fail('desktop', 'indexEntries', report.desktop.indexEntries);
  stage('auditoría geométrica desktop');
  report.desktop.pages = await auditPages(page);
  const domIssues = layoutIssues(report.desktop.pages);
  report.desktop.issueCount = domIssues.length;
  report.desktop.issuePages = summarizeIssues(domIssues);
  if (domIssues.length) fail('desktop', 'layoutIssues', report.desktop.issuePages);
  const renderedDiagrams = new Set(report.desktop.pages.flatMap((item) => item.diagramIds));
  const expectedRenderedDiagrams = structure.catalogDiagramIds.filter((id) => !structure.referenceOnlyDiagramIds.includes(id));
  report.desktop.diagrams = { structural: structure.diagramIds.length, pedagogical: structure.pedagogicalDiagramIds.length, catalog: structure.catalogDiagramIds.length, expectedRendered: expectedRenderedDiagrams.length, renderedUnique: renderedDiagrams.size, missing: expectedRenderedDiagrams.filter((id) => !renderedDiagrams.has(id)), unexpected: [...renderedDiagrams].filter((id) => !expectedRenderedDiagrams.includes(id)), referenceOnly: structure.referenceOnlyDiagramIds };
  if (renderedDiagrams.size !== 37 || report.desktop.diagrams.missing.length || report.desktop.diagrams.unexpected.length) fail('desktop', 'diagramCoverage', report.desktop.diagrams);
  const labAudit = Object.values(structure.labs).map((lab) => {
    const a = report.desktop.pages[structure.labPages[lab.id].A - 1]; const b = report.desktop.pages[structure.labPages[lab.id].B - 1];
    return { id: lab.id, A: a?.page, B: b?.page, ok: a?.labId === lab.id && b?.labId === lab.id && a?.labFields === 10 && b?.labFields === 6 && Number(a?.labSpreadTarget) === b?.page && Number(b?.labSpreadTarget) === a?.page && b?.page === a?.page + 1 };
  });
  report.desktop.protocols = { count: labAudit.length, faces: report.desktop.pages.filter((item) => item.labId).length, invalid: labAudit.filter((item) => !item.ok) };
  if (report.desktop.protocols.invalid.length || report.desktop.protocols.faces !== 52) fail('desktop', 'protocols', report.desktop.protocols);
  const declaredLegacy = structure.pages.flatMap((item) => item.legacyPages);
  const legacyChecks = Array.from({ length: 46 }, (_, index) => {
    const legacy = index + 1; const destination = structure.legacyMap[legacy];
    const target = structure.pages[destination - 1]; const audited = report.desktop.pages[destination - 1];
    return { legacy, destination, id: target?.id, ok: Number.isInteger(destination) && Boolean(target?.legacyPages.includes(legacy)) && audited?.id === target?.id && audited?.page === destination };
  });
  report.desktop.legacy = { aliases: legacyChecks.length, declared: declaredLegacy.length, uniqueDeclared: new Set(declaredLegacy).size, sharedFaces: structure.pages.filter((item) => item.legacyPages.length > 1).map((item) => ({ page: item.number, id: item.id, aliases: item.legacyPages })), invalid: legacyChecks.filter((item) => !item.ok) };
  if (legacyChecks.some((item) => !item.ok) || declaredLegacy.length !== 46 || new Set(declaredLegacy).size !== 46 || declaredLegacy.some((value) => value < 1 || value > 46)) fail('desktop', 'legacyCoverage', report.desktop.legacy);

  if (!skipScreenshots) {
    stage('capturas A4 desktop (196)');
    const captureStyle = await page.addStyleTag({ content: '.t01-toolbar,.t01-bottom-nav{display:none!important}' });
    for (let i = 0; i < structure.pageCount; i += 1) await pages.nth(i).screenshot({ path: join(out, 'screens', `p${String(i + 1).padStart(3, '0')}.png`) });
    await captureStyle.evaluate((el) => el.remove());
  }

  // Canonical query and exclusive legacy fallback.
  const deepCases = [
    { name: 'canonicalB', url: `${base}/?p=evo-l09-b`, page: structure.labPages['EVO-L09'].B, id: 'evo-l09-b' },
    { name: 'legacyQuery', url: `${base}/?page=43`, page: structure.legacyMap[43], id: structure.pages[structure.legacyMap[43] - 1].id },
    { name: 'legacyHash', url: `${base}/#magazine-page-20`, page: structure.legacyMap[20], id: structure.pages[structure.legacyMap[20] - 1].id },
    { name: 'canonicalPrecedence', url: `${base}/?p=evo-l10-b&page=43#magazine-page-20`, page: structure.labPages['EVO-L10'].B, id: 'evo-l10-b' },
    { name: 'invalidCanonicalDoesNotFallBack', url: `${base}/?p=missing-id&page=43`, page: 1, id: 't01-cover' },
    { name: 'threeDigitEditorialId', url: `${base}/?p=t01-sources-4`, page: structure.pages.find((item) => item.id === 't01-sources-4').number, id: 't01-sources-4' },
    { name: 'editorialAlias', url: `${base}/?p=t01-b04-pipeline`, page: structure.pages.find((item) => item.id === structure.editorialAliases['t01-b04-pipeline']).number, id: structure.editorialAliases['t01-b04-pipeline'] },
    { name: 'threeDigitHash', url: `${base}/#magazine-page-196`, page: 196, id: 't01-back-cover' },
  ];
  stage('deep links canónicos y legacy');
  for (const testCase of deepCases) {
    await page.goto(testCase.url, { waitUntil: 'networkidle' }); await waitForMagazine(page);
    try {
      await page.waitForFunction(({ expectedPage, expectedId }) => {
        const current = document.querySelector('.t01-page-slot.is-current');
        const target = document.querySelector(`[data-editorial-id="${expectedId}"]`);
        const rect = target?.getBoundingClientRect();
        const physicallyVisible = rect && rect.bottom > 140 && rect.top < innerHeight * 0.65;
        return current?.getAttribute('data-slot-page') === String(expectedPage) && physicallyVisible && new URL(window.location.href).searchParams.get('p') === expectedId && !new URL(window.location.href).searchParams.has('page') && !window.location.hash;
      }, { expectedPage: testCase.page, expectedId: testCase.id }, { timeout: 7000 });
      report.deepLinks[testCase.name] = 'PASS';
    } catch { report.deepLinks[testCase.name] = { current: await page.locator('.t01-page-slot.is-current').getAttribute('data-slot-page'), url: page.url(), expected: testCase }; fail('deepLinks', testCase.name, report.deepLinks[testCase.name]); }
  }

  // Scroll spy and integral index destination.
  const scrollTarget = structure.pages.find((item) => item.id === 't01-u12');
  await page.goto(base, { waitUntil: 'networkidle' }); await waitForMagazine(page);
  await page.evaluate((id) => document.querySelector(`[data-editorial-id="${id}"]`).scrollIntoView({ behavior: 'instant' }), scrollTarget.id);
  await page.waitForFunction(({ expected, id }) => document.querySelector('.t01-toolbar__count')?.textContent?.includes(String(expected)) && new URL(window.location.href).searchParams.get('p') === id, { expected: scrollTarget.number, id: scrollTarget.id }, { timeout: 5000 });
  report.interaction.scrollCounter = (await page.locator('.t01-toolbar__count').textContent()).trim();
  await page.getByRole('button', { name: 'Índice', exact: true }).click();
  await page.locator('[data-editorial-target="evo-l10-a"]').click();
  await page.waitForFunction((expectedPage) => {
    const slot = document.querySelector(`.t01-page-slot[data-slot-page="${expectedPage}"]`);
    const rect = slot?.getBoundingClientRect();
    return new URL(window.location.href).searchParams.get('p') === 'evo-l10-a' && slot?.classList.contains('is-current') && rect && rect.top >= -2 && rect.top < 240;
  }, structure.labPages['EVO-L10'].A, { timeout: 7000 });
  report.interaction.integralIndex = { status: 'PASS', page: structure.labPages['EVO-L10'].A, top: Math.round(await page.locator(`[data-slot-page="${structure.labPages['EVO-L10'].A}"]`).evaluate((el) => el.getBoundingClientRect().top)) };

  await page.getByTitle('Página individual A4').click(); await page.waitForTimeout(100);
  report.interaction.visibleSingle = await page.locator('.t01-page-slot:visible').count();
  report.interaction.duplicateIds = await page.locator('[id]').evaluateAll((els) => { const counts = {}; els.forEach((el) => { counts[el.id] = (counts[el.id] || 0) + 1; }); return Object.entries(counts).filter(([, count]) => count > 1); });
  if (report.interaction.visibleSingle !== 1 || report.interaction.duplicateIds.length) fail('interaction', 'singleMode', { visible: report.interaction.visibleSingle, duplicates: report.interaction.duplicateIds });

  stage('interacción pedagógica, persistencia y exportaciones');
  // Evidence calculation, critical rubric, dated replica and v2 persistence on EVO-L09 face B.
  const l09B = structure.labPages['EVO-L09'].B;
  await page.getByLabel('Ir a página', { exact: true }).selectOption(String(l09B));
  const savePractice = page.getByRole('button', { name: 'Guardar práctica en Mi ruta' });
  await savePractice.waitFor({ state: 'visible' });
  await page.waitForFunction(() => ![...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Guardar práctica en Mi ruta'))?.disabled);
  for (const [run, value] of [['A1', '10'], ['B1', '8'], ['B2', '8'], ['A2', '10'], ['A3', '12'], ['B3', '8']]) await page.locator(`[data-evidence-key="EVO-L09.run.${run}"]`).fill(value);
  const replica = '2026-12-12 · sesión 2 · l09-replica.csv, "OK"';
  const manualEvidence = {
    'EVO-L09.threshold': '≥5 % y sin regresión de guardrails',
    'EVO-L09.artifacts': `l09-abba.csv · SHA-256:${'a'.repeat(64)}`,
    'EVO-L09.replica': replica,
    'EVO-L09.anomalies': 'Sin anomalías; retorno A2 verificado.',
    'EVO-L09.rationale': 'Rangos disjuntos y efecto repetido; alcance limitado a esta escena, build y ventana de medición.',
    'EVO-L09.transfer': 'Repetir con otra escena sostenida antes de transferir la conclusión.',
  };
  for (const [key, value] of Object.entries(manualEvidence)) await page.locator(`[data-evidence-key="${key}"]`).fill(value);
  await page.locator('[data-evidence-key="EVO-L09.classification"]').selectOption('MEJORA_REAL');
  await page.locator('[data-evidence-key="EVO-L09.guardrailState"]').selectOption('CUMPLIDOS');
  for (let index = 0; index < 5; index += 1) await page.locator(`[data-evidence-key="EVO-L09.rubric.${index}"]`).selectOption('2');
  report.interaction.calculated = (await page.locator('[data-editorial-id="evo-l09-b"] .t01-runs__derived').innerText()).replace(/\s+/g, ' ');
  if ((!report.interaction.calculated.includes('−20') && !report.interaction.calculated.includes('-20')) || !report.interaction.calculated.includes('rangos disjuntos')) fail('interaction', 'evidenceCalculation', report.interaction.calculated);
  await savePractice.click();
  await page.locator('[data-editorial-id="evo-l09-b"] .t01-lab-save-message.is-ok').waitFor({ state: 'visible' });
  report.interaction.practiceSaved = (await page.locator('[data-editorial-id="evo-l09-b"] .t01-lab-save-message').innerText()).trim();
  await page.reload({ waitUntil: 'networkidle' }); await waitForMagazine(page);
  await page.getByTitle('Página individual A4').click(); await page.getByLabel('Ir a página', { exact: true }).selectOption(String(l09B));
  report.interaction.persisted = await page.locator('[data-evidence-key="EVO-L09.run.B3"]').inputValue();
  await page.locator('[data-editorial-id="evo-l09-b"] .t01-lab-save .is-saved').waitFor({ state: 'visible' });
  if (report.interaction.persisted !== '8' || await page.locator('[data-evidence-key="EVO-L09.classification"]').inputValue() !== 'MEJORA_REAL') fail('interaction', 'evidencePersistence', report.interaction.persisted);

  stage('E7 integral por UI y handoff de borradores a pestaña limpia');
  const e7A = structure.pages.find((item) => item.id === 't01-e7').number;
  const e7B = structure.pages.find((item) => item.id === 't01-e7-b').number;
  await page.getByLabel('Ir a página', { exact: true }).selectOption(String(e7A));
  const e7Part1 = page.locator('[data-editorial-id="t01-e7"]');
  await e7Part1.locator('[data-question-id="e7-q1"] label').filter({ hasText: 'Crear v2 fechado' }).click();
  await e7Part1.locator('[data-question-id="e7-q2"] label').filter({ hasText: 'Reportar ambas' }).click();
  const e7NumericPrompt = await e7Part1.locator('[data-question-id="e7-q3"] legend').innerText();
  const e7NumericAnswer = e7NumericPrompt.includes('384 MiB') ? '128' : e7NumericPrompt.includes('250 MiB') ? '100' : '';
  if (!e7NumericAnswer) fail('interaction', 'e7NumericVariant', e7NumericPrompt);
  await e7Part1.locator('[data-question-id="e7-q3"] input[inputmode="decimal"]').fill(e7NumericAnswer);
  await e7Part1.locator('[data-question-id="e7-q4"] label').filter({ hasText: 'derived/summary.csv' }).click();
  await e7Part1.locator('[data-question-id="e7-q4"] label').filter({ hasText: 'manifest.json hash' }).click();
  await e7Part1.locator('[data-question-id="e7-q5"] label').filter({ hasText: 'Se conserva falsabilidad' }).click();
  await page.getByLabel('Ir a página', { exact: true }).selectOption(String(e7B));
  const e7Part2 = page.locator('[data-editorial-id="t01-e7-b"]');
  const practicalText = (label, minimum) => `${label}: ${'evidencia local trazable '.repeat(Math.ceil(minimum / 26))}`;
  const e7Practical = {
    claim: practicalText('Pregunta y conclusión defendida', 100),
    calculation: 'Protocolo v1 SHA-256 previo. S1: ABBA con 1.200 valores válidos, mediana A=10 ms y B=8 ms. S2: segunda sesión en otro día, mediana A=10 ms y B=9 ms; heterogeneidad declarada, originales raw/S1 y raw/S2 intactos, retorno comprobado.',
    defense: practicalText('Defensa de 7 respuestas y objeciones', 180),
    audit: 'Auditoría cruzada: verifiqué SHA-256 de manifest.json y recalculé derived/summary.csv fila B2; usa N=1.199 aunque raw/A2.csv conserva 1.200 válidos. Severidad alta, original intacto y corrección propuesta en derived/summary-v2.csv línea 14.',
    transfer: practicalText('Transferencia a dominio nuevo', 100),
    reversal: practicalText('Retorno y alcance final', 60),
  };
  for (const [field, value] of Object.entries(e7Practical)) await e7Part2.locator(`textarea[data-practical-field="${field}"]`).fill(value);
  const e7Rubric = [3, 3, 3, 2, 2, 2];
  for (let index = 0; index < e7Rubric.length; index += 1) await e7Part2.locator('.t01-rubric-row').nth(index).getByRole('button', { name: String(e7Rubric[index]), exact: true }).click();

  const handoffPromise = context.waitForEvent('page', { timeout: 15000 });
  await page.getByRole('button', { name: /Pestaña limpia de impresión/ }).click();
  const handoffPage = await handoffPromise;
  handoffPage.on('pageerror', (error) => report.errors.push(String(error)));
  handoffPage.on('requestfailed', (request) => { if (!request.url().startsWith('https://')) report.failedRequests.push({ url: request.url(), error: request.failure()?.errorText }); });
  await handoffPage.route('https://**/*', (route) => route.abort());
  await handoffPage.waitForFunction(() => !new URL(window.location.href).searchParams.has('printHandoff'), null, { timeout: 15000 });
  await waitForMagazine(handoffPage);
  await handoffPage.waitForFunction(() => window.__tomo01QaPrintCalls === 1, null, { timeout: 30000 });
  await handoffPage.waitForFunction((expected) => document.querySelector('[data-editorial-id="t01-e7-b"] textarea[data-practical-field="claim"]')?.value === expected, e7Practical.claim, { timeout: 10000 });
  report.interaction.printHandoff = {
    tokenConsumed: !new URL(handoffPage.url()).searchParams.has('printHandoff'),
    printMode: new URL(handoffPage.url()).searchParams.get('print') === 'true',
    printCalls: await handoffPage.evaluate(() => window.__tomo01QaPrintCalls || 0),
    draftRestored: (await handoffPage.locator('[data-editorial-id="t01-e7-b"] textarea[data-practical-field="claim"]').inputValue()) === e7Practical.claim,
    sessionDraft: await handoffPage.evaluate(() => Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index)).some((key) => key?.endsWith('E7.practical'))),
  };
  await handoffPage.close();
  if (!report.interaction.printHandoff.tokenConsumed || !report.interaction.printHandoff.printMode || report.interaction.printHandoff.printCalls !== 1 || !report.interaction.printHandoff.draftRestored || !report.interaction.printHandoff.sessionDraft) fail('interaction', 'printHandoff', report.interaction.printHandoff);

  await e7Part2.getByRole('button', { name: 'Enviar E7', exact: true }).click();
  await e7Part2.locator('.t01-learning-message').filter({ hasText: 'E7 aprobada' }).waitFor({ state: 'visible', timeout: 15000 });
  report.interaction.e7Numeric = { prompt: e7NumericPrompt.replace(/\s+/g, ' ').trim(), answer: e7NumericAnswer };
  report.interaction.e7Submitted = (await e7Part2.locator('.t01-learning-message').innerText()).trim();
  await page.reload({ waitUntil: 'networkidle' }); await waitForMagazine(page);
  await page.getByTitle('Página individual A4').click();
  await page.getByLabel('Ir a página', { exact: true }).selectOption(String(e7B));
  report.interaction.e7Persistence = {
    practical: (await page.locator('[data-editorial-id="t01-e7-b"] textarea[data-practical-field="calculation"]').inputValue()) === e7Practical.calculation,
    rubric: (await page.locator('[data-editorial-id="t01-e7-b"] .t01-eval-submit').innerText()).replace(/\s+/g, ' '),
  };
  if (!report.interaction.e7Submitted.includes('automático 100 %') || !report.interaction.e7Submitted.includes('rúbrica 15/18') || !report.interaction.e7Persistence.practical || !report.interaction.e7Persistence.rubric.includes('15/18')) fail('interaction', 'e7Persistence', report.interaction.e7Persistence);

  stage('seis pestañas, evidencia SHA/blob y nota revisionada');
  await page.getByTitle('Abrir Mi ruta y progreso').click();
  const dialog = page.getByRole('dialog');
  report.interaction.drawerTabs = { count: await dialog.getByRole('tab').count() };
  if (report.interaction.drawerTabs.count !== 6) fail('interaction', 'drawerTabCount', report.interaction.drawerTabs);
  const routeTab = dialog.getByRole('tab', { name: 'Mi ruta', exact: true }); await routeTab.click();
  report.interaction.drawerTabs.routeE7 = (await dialog.getByRole('tabpanel').textContent()).replace(/\s+/g, '').includes('1/7');
  await routeTab.focus(); await routeTab.press('ArrowRight');
  report.interaction.drawerTabs.keyboard = await dialog.getByRole('tab', { name: 'Competencias', exact: true }).getAttribute('aria-selected');
  report.interaction.drawerTabs.competencies = (await dialog.getByRole('tabpanel').innerText()).includes('C20');
  if (!report.interaction.drawerTabs.routeE7 || report.interaction.drawerTabs.keyboard !== 'true' || !report.interaction.drawerTabs.competencies) fail('interaction', 'drawerKeyboard', report.interaction.drawerTabs);

  await dialog.getByRole('tab', { name: 'Evidencias', exact: true }).click();
  const evidencePanel = dialog.getByRole('tabpanel');
  const originalBytes = Buffer.from('run,ms\nA1,10\nB1,8\n', 'utf8'); const originalSha = sha256(originalBytes);
  await evidencePanel.getByLabel('Unidad / pliego / evaluación').selectOption('EVO-L09');
  await evidencePanel.locator('input[type="file"]').setInputFiles({ name: 'qa-l09-original.csv', mimeType: 'text/csv', buffer: originalBytes });
  await evidencePanel.getByLabel('Contexto, escena y límites').fill('Fixture QA local; dos corridas ilustrativas, sin datos personales ni afirmación sobre hardware físico.');
  await evidencePanel.getByLabel(/Redacciones/).fill('sin PII');
  await evidencePanel.getByRole('button', { name: 'Calcular SHA-256 y guardar evidencia' }).click();
  await evidencePanel.locator('.t01-route-status').filter({ hasText: 'Archivo y metadatos guardados' }).waitFor({ state: 'visible', timeout: 15000 });
  const evidenceCard = evidencePanel.locator('.t01-evidence-list article').filter({ hasText: 'qa-l09-original.csv' });
  const blobDownloadPromise = page.waitForEvent('download'); await evidenceCard.getByRole('button', { name: 'Descargar copia' }).click();
  const blobDownload = await blobDownloadPromise; const blobPath = join(out, 'evidence-blob-roundtrip.csv'); await blobDownload.saveAs(blobPath);
  const roundtrip = readFileSync(blobPath);
  report.interaction.evidenceBlob = { sha256: originalSha, cardHash: (await evidenceCard.innerText()).includes(originalSha), bytes: roundtrip.length, identical: roundtrip.equals(originalBytes) };
  if (!report.interaction.evidenceBlob.cardHash || !report.interaction.evidenceBlob.identical) fail('interaction', 'evidenceBlobRoundtrip', report.interaction.evidenceBlob);

  await dialog.getByRole('tab', { name: 'Notas e historial', exact: true }).click();
  const journalPanel = dialog.getByRole('tabpanel'); const noteText = 'QA: distingo medición local de validación física externa.';
  report.interaction.drawerTabs.e7History = (await journalPanel.locator('.t01-attempt-list').innerText()).includes('E7 · stage');
  await journalPanel.getByLabel('Vincular a').selectOption('E7');
  await journalPanel.locator('.t01-journal textarea').fill(noteText);
  await journalPanel.getByLabel('Etiquetas (opcional)').fill('E7, auditoría');
  await journalPanel.getByRole('button', { name: 'Guardar nota', exact: true }).click();
  await journalPanel.locator('.t01-route-status').filter({ hasText: 'Nota guardada' }).waitFor({ state: 'visible' });
  report.interaction.drawerTabs.note = (await journalPanel.locator('.t01-note-list').innerText()).includes(noteText);
  if (!report.interaction.drawerTabs.e7History || !report.interaction.drawerTabs.note) fail('interaction', 'journalPanel', report.interaction.drawerTabs);

  await dialog.getByRole('tab', { name: 'Respaldo y datasets' }).click();
  await page.waitForFunction(() => ![...document.querySelectorAll('button')].find((button) => button.textContent?.includes('Exportar perfil JSON'))?.disabled);
  const profileDownloadPromise = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar perfil JSON' }).click();
  const profileDownload = await profileDownloadPromise; const profilePath = join(out, 'learning-profile-v2.json'); await profileDownload.saveAs(profilePath);
  const exportedProfile = JSON.parse(readFileSync(profilePath, 'utf8'));
  const savedPractice = exportedProfile.practices?.['EVO-L09'];
  const e7Attempt = exportedProfile.attempts?.find((item) => item.activityId === 'E7');
  const attachedEvidence = exportedProfile.evidence?.find((item) => item.fileName === 'qa-l09-original.csv');
  const exportedNote = exportedProfile.notes?.find((item) => item.text === noteText);
  report.interaction.profileV2 = { schema: exportedProfile.schema, evidence: exportedProfile.evidence?.length, revision: exportedProfile.revision, demonstratedRubric: savedPractice?.rubric, replica: savedPractice?.replica, e7: { passed: e7Attempt?.passed, score: e7Attempt?.score, rubric: e7Attempt?.rubric }, attached: { sha256: attachedEvidence?.sha256, hasLocalBlob: attachedEvidence?.hasLocalBlob }, note: exportedNote ? { ownerId: exportedNote.ownerId, tags: exportedNote.tags } : null };
  if (exportedProfile.schema !== 2 || exportedProfile.physicalWindowsHardwareValidated !== false || savedPractice?.rubric?.join('') !== '22222' || savedPractice?.replica?.reference !== replica || !exportedProfile.evidence?.some((item) => item.id === 'practice:EVO-L09') || e7Attempt?.passed !== true || e7Attempt?.score !== 1 || e7Attempt?.rubric?.join('') !== '333222' || attachedEvidence?.sha256 !== originalSha || attachedEvidence?.hasLocalBlob !== true || exportedNote?.ownerId !== 'E7' || JSON.stringify(exportedProfile).includes('data:')) fail('interaction', 'profileV2Export', report.interaction.profileV2);

  const progressCsvPromise = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar progreso CSV' }).click();
  const progressCsvDownload = await progressCsvPromise; const progressCsvPath = join(out, 'learning-progress-v2.csv'); await progressCsvDownload.saveAs(progressCsvPath);
  const progressCsv = readFileSync(progressCsvPath, 'utf8'); const progressLines = progressCsv.replace(/^\uFEFF/, '').trim().split('\r\n');
  const practiceEvidence = exportedProfile.evidence?.find((item) => item.id === 'practice:EVO-L09');
  const evidenceCsvMatches = Boolean(practiceEvidence && progressLines.some((line) => line.startsWith('"evidencia","practice:EVO-L09",') && line.includes(`sha256=${practiceEvidence.sha256 || '—'}`) && line.includes('Rangos disjuntos')));
  const hashedEvidenceRows = progressLines.filter((line) => line.startsWith('"evidencia","legacy-v1-') && /sha256=[0-9a-f]{64}/.test(line)).length;
  const e7Csv = progressLines.some((line) => line.startsWith('"intento","E7",') && line.includes('"aprobado","1.000"'));
  const attachmentCsv = progressLines.some((line) => line.startsWith('"evidencia","ev-') && line.includes('qa-l09-original.csv') && line.includes(originalSha));
  const noteCsv = progressLines.some((line) => line.startsWith('"nota",') && line.includes(noteText));
  report.interaction.progressCsvV2 = { bytes: Buffer.byteLength(progressCsv), rows: progressLines.length - 1, bom: progressCsv.startsWith('\uFEFF'), practice: progressLines.some((line) => line.startsWith('"practica","EVO-L09",')), evidence: evidenceCsvMatches, hashedEvidenceRows, e7Csv, attachmentCsv, noteCsv, competencies: progressLines.filter((line) => line.startsWith('"competencia-local",')).length, events: progressLines.filter((line) => line.startsWith('"evento",')).length };
  if (!report.interaction.progressCsvV2.bom || progressLines[0] !== '"tipo","id","fecha","estado","puntaje","detalle"' || !report.interaction.progressCsvV2.practice || !evidenceCsvMatches || hashedEvidenceRows !== 19 || !e7Csv || !attachmentCsv || !noteCsv || report.interaction.progressCsvV2.competencies !== 20 || !report.interaction.progressCsvV2.events) fail('interaction', 'progressCsvV2', report.interaction.progressCsvV2);

  stage('archivo offline autocontenido');
  const offlineDownloadPromise = page.waitForEvent('download', { timeout: 90000 }); await page.getByRole('button', { name: 'Archivo offline' }).click();
  const offlineDownload = await offlineDownloadPromise; const offlinePath = join(out, 'offline.html'); await offlineDownload.saveAs(offlinePath);
  const offlineHtml = readFileSync(offlinePath, 'utf8');
  report.offline = { bytes: Buffer.byteLength(offlineHtml), assetRefs: (offlineHtml.match(/(?:src|href)=["']\/(?:assets|src)\//g) || []).length, googleFonts: /fonts\.googleapis|fonts\.gstatic/i.test(offlineHtml), embeddedWebp: (offlineHtml.match(/data:image\/webp;base64/g) || []).length, embeddedFonts: (offlineHtml.match(/data:font\/woff2;base64/g) || []).length };
  if (report.offline.assetRefs || report.offline.googleFonts || report.offline.embeddedWebp < 13 || !report.offline.embeddedFonts) fail('offline', 'selfContained', report.offline);
  await page.waitForFunction(() => {
    const dialog = document.querySelector('[role="dialog"]');
    const exportButton = [...(dialog?.querySelectorAll('button') || [])].find((button) => button.textContent?.includes('Archivo offline'));
    return dialog && exportButton && !exportButton.disabled;
  });

  await page.getByRole('tab', { name: 'Campos v1' }).click();
  const jsonDownloadPromise = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar JSON', exact: true }).click();
  const jsonDownload = await jsonDownloadPromise; const jsonPath = join(out, 'evidence-v1.json'); await jsonDownload.saveAs(jsonPath);
  const exportedJson = JSON.parse(readFileSync(jsonPath, 'utf8'));
  report.interaction.exportedEntries = exportedJson.entries.length;
  if (exportedJson.physicalWindowsHardwareValidated !== false || exportedJson.entries.length !== 19) fail('interaction', 'jsonExportV1', { count: exportedJson.entries.length, flag: exportedJson.physicalWindowsHardwareValidated });
  const csvDownloadPromise = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar CSV', exact: true }).click();
  const csvDownload = await csvDownloadPromise; const csvPath = join(out, 'evidence-v1.csv'); await csvDownload.saveAs(csvPath);
  const csv = readFileSync(csvPath, 'utf8');
  report.interaction.csv = { bytes: Buffer.byteLength(csv), rows: csv.trim().split('\r\n').length - 1, escapedUtf8: csv.includes('"EVO-L09.replica","2026-12-12 · sesión 2 · l09-replica.csv, ""OK"""') };
  if (!csv.startsWith('campo,valor\r\n') || !report.interaction.csv.escapedUtf8 || report.interaction.csv.rows !== 19) fail('interaction', 'csvExportV1', report.interaction.csv);
  await page.getByRole('button', { name: 'Cerrar bitácora' }).click();
  await page.locator('.t01-drawer').waitFor({ state: 'detached' });
  await page.getByTitle('Vista continua').click();

  // Doble página física: deep link par → 094–095 sin deriva del scroll spy; impar → 112–113.
  await page.setViewportSize({ width: 1760, height: 1050 });
  await page.goto(`${base}/?p=evo-l09-a`, { waitUntil: 'networkidle' }); await waitForMagazine(page);
  await page.getByTitle('Doble página editorial').click(); await page.waitForTimeout(120);
  report.interaction.spreadPages = await page.locator('.t01-page-slot:visible').evaluateAll((els) => els.map((el) => el.getAttribute('data-slot-page')));
  report.interaction.spreadCanonical = new URL(page.url()).searchParams.get('p');
  if (report.interaction.spreadPages.join(',') !== `${structure.labPages['EVO-L09'].A},${structure.labPages['EVO-L09'].B}` || report.interaction.spreadCanonical !== 'evo-l09-a') fail('interaction', 'spreadMode', { pages: report.interaction.spreadPages, canonical: report.interaction.spreadCanonical });
  await page.getByLabel('Ir a página', { exact: true }).selectOption(String(structure.labPages['EVO-L10'].A)); await page.waitForTimeout(120);
  report.interaction.oddLabSpread = await page.locator('.t01-page-slot:visible').evaluateAll((els) => els.map((el) => Number(el.getAttribute('data-slot-page'))));
  if (report.interaction.oddLabSpread.join(',') !== `${structure.labPages['EVO-L10'].A - 1},${structure.labPages['EVO-L10'].A}`) fail('interaction', 'oddLabSpread', report.interaction.oddLabSpread);
  await page.getByTitle('Vista continua').click();

  stage('reflow móvil de 196 páginas');
  // Mobile: reflow all 196 pages, including long commands, units, rubrics and tool tables.
  await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(250);
  report.mobile = await page.evaluate(() => {
    const articles = [...document.querySelectorAll('#magazine-continuous-stack .t01-page')];
    const pages = articles.map((a) => ({ page: Number(a.dataset.pageNumber), id: a.dataset.editorialId, width: a.clientWidth, scrollWidth: a.scrollWidth, height: Math.round(a.getBoundingClientRect().height), clipped: a.scrollHeight > a.clientHeight + 2 && getComputedStyle(a).overflow === 'hidden' }));
    return { viewport: innerWidth, bodyWidth: document.body.scrollWidth, documentWidth: document.documentElement.scrollWidth, minHeight: Math.min(...pages.map((p) => p.height)), maxHeight: Math.max(...pages.map((p) => p.height)), overflowingPages: pages.filter((p) => p.scrollWidth > p.width + 1 || p.clipped) };
  });
  if (report.mobile.documentWidth > 390 || report.mobile.overflowingPages.length) fail('mobile', 'overflow', report.mobile);
  if (!skipScreenshots) {
    const mobileCaptureStyle = await page.addStyleTag({ content: '.t01-toolbar,.t01-bottom-nav{display:none!important}' });
    for (const id of ['t01-cover', 't01-index-1', 'evo-l01-a', 'evo-l09-b', 't01-u01', 't01-u72', 't01-command-index', 't01-passport-overview', 't01-sources-1', 't01-credits-licenses', 't01-back-cover']) {
      const target = structure.pages.find((item) => item.id === id);
      await page.locator(`[data-editorial-id="${id}"]`).screenshot({ path: join(out, 'mobile', `p${String(target.number).padStart(3, '0')}.png`) });
    }
    await mobileCaptureStyle.evaluate((el) => el.remove());
  }

  stage('render offline sin red');
  // Open exported HTML with every network request blocked.
  const offlinePage = await context.newPage();
  await offlinePage.setViewportSize({ width: 1440, height: 1000 });
  await offlinePage.route('http://**/*', (route) => route.abort()); await offlinePage.route('https://**/*', (route) => route.abort());
  await offlinePage.goto(`file://${offlinePath}`, { waitUntil: 'load' });
  await offlinePage.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0));
  report.offline.renderedPages = await offlinePage.locator('.t01-page').count();
  report.offline.readonlyValue = await offlinePage.locator('[data-evidence-key="EVO-L09.run.B3"]').inputValue();
  report.offline.readonlyInputs = await offlinePage.locator('input[data-evidence-key]:not([readonly]),textarea[data-evidence-key]:not([readonly]),select[data-evidence-key]:not([disabled])').count();
  report.offline.readonlySelect = await offlinePage.locator('[data-evidence-key="EVO-L09.classification"]').inputValue();
  report.offline.readonlyAnomalies = await offlinePage.locator('[data-evidence-key="EVO-L09.anomalies"]').inputValue();
  report.offline.indexAnchors = await offlinePage.locator('a.t01-index__item[href^="#magazine-page-"]').count();
  report.offline.missingInternalTargets = await offlinePage.locator('a[href^="#magazine-page-"]').evaluateAll((links) => links.filter((link) => !document.querySelector(link.getAttribute('href'))).length);
  if (report.offline.renderedPages !== structure.pageCount || report.offline.readonlyValue !== '8' || report.offline.readonlySelect !== 'MEJORA_REAL' || !report.offline.readonlyAnomalies.includes('Sin anomalías') || report.offline.readonlyInputs || report.offline.indexAnchors !== report.desktop.indexEntries || report.offline.missingInternalTargets) fail('offline', 'render', report.offline);
  await offlinePage.close();

  stage('contexto limpio, auditoría print y PDF Chromium');
  // Public editorial PDF: clean browser context, all workbook fields blank.
  const pdfContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const pdfPage = await pdfContext.newPage();
  pdfPage.on('pageerror', (error) => report.errors.push(String(error)));
  pdfPage.on('requestfailed', (request) => { if (!request.url().startsWith('https://')) report.failedRequests.push({ url: request.url(), error: request.failure()?.errorText }); });
  await pdfPage.route('https://**/*', (route) => route.abort());
  await pdfPage.goto(base, { waitUntil: 'networkidle' }); await waitForMagazine(pdfPage);
  const nonEmptyPrintFields = await pdfPage.locator('[data-evidence-key]').evaluateAll((els) => els.filter((el) => el.value).map((el) => el.getAttribute('data-evidence-key')));
  if (nonEmptyPrintFields.length) fail('pdf', 'nonBlankWorkbook', nonEmptyPrintFields);
  await pdfPage.emulateMedia({ media: 'print' });
  report.print.pages = await auditPages(pdfPage);
  const printIssues = layoutIssues(report.print.pages);
  report.print.issueCount = printIssues.length; report.print.issuePages = summarizeIssues(printIssues);
  if (printIssues.length) fail('print', 'layoutIssues', report.print.issuePages);
  const pdfPath = join(out, 'EVO_TOMO_01_CONOCE_TU_PC_A4.pdf');
  await pdfPage.pdf({ path: pdfPath, printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false, tagged: true, outline: true });
  report.pdf = { path: pdfPath, bytes: readFileSync(pdfPath).length, blankWorkbook: nonEmptyPrintFields.length === 0, published: false };
  await pdfContext.close();

  if (runPreflight && failureCount === 0 && report.errors.length === 0 && report.failedRequests.length === 0) {
    stage('preflight PDF, optimización, portada y comparación visual');
    const candidate = join(out, 'EVO_TOMO_01_CONOCE_TU_PC_A4.candidate.pdf');
    const coverCandidate = join(out, 'tomo-01-editorial.candidate.webp');
    const auditPath = join(out, 'pdf-preflight.json');
    const python = process.env.EVO_PDF_PYTHON || (existsSync('/tmp/evo-pdf-venv/bin/python') ? '/tmp/evo-pdf-venv/bin/python' : 'python3');
    const preflight = spawnSync(python, [join(root, 'scripts', 'evo-tomo01-pdf-preflight.py'), pdfPath, candidate, '--report', auditPath, '--structure', join(out, 'editorial-structure.json'), '--cover', coverCandidate, '--render-dir', join(out, 'pdf-renders'), '--dpi', '144'], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    report.pdf.preflightExit = preflight.status;
    if (preflight.error || preflight.status !== 0) {
      fail('pdf', 'preflight', String(preflight.error || preflight.stderr || preflight.stdout).slice(-7000));
    } else {
      const audit = JSON.parse(readFileSync(auditPath, 'utf8'));
      const pdfBuffer = readFileSync(candidate); const coverBuffer = readFileSync(coverCandidate); const digest = sha256(pdfBuffer);
      const manifest = {
        schema: 2,
        publication: 'EVO LABS · Tomo 01 · Conocé tu PC: de cero a laboratorio',
        edition: 'integral-v4.0', editorialCutoff: '2026-12-12', canonicalPageParameter: 'p', legacyFoliosMapped: 46,
        totals: { pages: structure.pageCount, stages: 7, blocks: structure.blocks.length, chapterOpeners: structure.pages.filter((item) => item.chapterNumber).length, units: structure.units.length, unitFaces: structure.pages.filter((item) => item.unitId).length, evaluations: structure.evaluations.length, evaluationFaces: structure.pages.filter((item) => item.checkpointId).length, competencies: structure.competencies.length, concepts: structure.conceptCount, sources: structure.sources.length, diagrams: structure.diagramIds.length, photographs: 13, protocols: Object.keys(structure.labs).length, laboratories: 18, mythFiles: 8, protocolFaces: 52 },
        pdf: { path: '/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.pdf', bytes: pdfBuffer.length, sha256: digest, pages: structure.pageCount, pageSize: 'A4 210×297 mm', blankWorkbook: true },
        cover: { path: '/covers/tomo-01-editorial.webp', bytes: coverBuffer.length, sha256: sha256(coverBuffer), pixels: [840, 1260] },
        preflight: { status: audit.status, tagged: audit.tagged, outlineEntries: audit.outlineEntries, links: audit.links, visualMaxMeanAbsDiff: audit.visualComparison96dpi.maxMeanAbsDiff, footerIntrusions: audit.text.footerIntrusion.length, svgCollisions: 0 },
        physicalWindowsHardwareValidated: false,
      };
      const manifestCandidate = join(out, 'EVO_TOMO_01_CONOCE_TU_PC_A4.candidate.manifest.json');
      const checksumCandidate = join(out, 'EVO_TOMO_01_CONOCE_TU_PC_A4.candidate.sha256');
      writeFileSync(manifestCandidate, `${JSON.stringify(manifest, null, 2)}\n`);
      writeFileSync(checksumCandidate, `${digest}  EVO_TOMO_01_CONOCE_TU_PC_A4.pdf\n`);
      const destination = join(root, 'public', 'downloads', 'EVO_TOMO_01_CONOCE_TU_PC_A4.pdf');
      mkdirSync(dirname(destination), { recursive: true }); mkdirSync(join(root, 'public', 'covers'), { recursive: true });
      if (publish) {
        stage('publicación transaccional de artefactos aprobados');
        publishArtifacts([
          { source: candidate, destination },
          { source: coverCandidate, destination: join(root, 'public', 'covers', 'tomo-01-editorial.webp') },
          { source: manifestCandidate, destination: join(root, 'public', 'downloads', 'EVO_TOMO_01_CONOCE_TU_PC_A4.manifest.json') },
          { source: checksumCandidate, destination: join(root, 'public', 'downloads', 'EVO_TOMO_01_CONOCE_TU_PC_A4.sha256') },
        ]);
      }
      Object.assign(report.pdf, { published: publish, preflightOnly: !publish, candidatePath: candidate, publishedPath: publish ? destination : null, publishedBytes: pdfBuffer.length, reductionPercent: audit.reductionPercent, visualMaxMeanAbsDiff: audit.visualComparison96dpi.maxMeanAbsDiff, sha256: digest, coverBytes: coverBuffer.length, coverSha256: sha256(coverBuffer) });
    }
  } else if (runPreflight) {
    report.pdf.publishSkipped = 'Gate failed; preflight/publication skipped and public artifacts were not modified.';
  }
  await context.close();
} catch (error) {
  fatalError = error;
  failureCount += 1;
  report.fatal = toJsonSafe(error);
  console.error('[GATE FATAL]', error?.stack || error);
} finally {
  try { writeFileSync(join(out, 'qa-report.json'), `${stringify(report)}\n`); }
  catch (error) { failureCount += 1; fatalError ||= error; console.error('[GATE REPORT ERROR]', error); }
  try { await browser.close(); } catch (error) { failureCount += 1; fatalError ||= error; console.error('[GATE BROWSER CLOSE ERROR]', error); }
  try { server.close(); } catch (error) { failureCount += 1; fatalError ||= error; console.error('[GATE SERVER CLOSE ERROR]', error); }
}
console.log(stringify({ out, failureCount, fatal: fatalError ? toJsonSafe(fatalError) : null, errors: report.errors, failedRequests: report.failedRequests, desktop: { count: report.desktop.count, issues: report.desktop.issueCount, issuePages: report.desktop.issuePages || [], diagrams: report.desktop.diagrams, protocols: report.desktop.protocols }, deepLinks: report.deepLinks, interaction: report.interaction, print: { issues: report.print.issueCount, issuePages: report.print.issuePages || [] }, mobile: report.mobile, offline: report.offline, pdf: report.pdf }));
if (failureCount || fatalError || report.errors.length || report.failedRequests.length) process.exitCode = 1;
