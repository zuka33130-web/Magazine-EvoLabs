/** Tomo 01 editorial gate: 46-page DOM, A4 overflow, SVG labels, navigation,
 * local evidence, self-contained offline HTML, mobile reflow and Chromium PDF.
 * Usage: npm run build && node scripts/evo-tomo01-magazine-check.mjs [--publish-pdf]
 */
import { createServer } from 'node:http';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, copyFileSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const publish = process.argv.includes('--publish-pdf');
const out = resolve(process.env.EVO_TOMO01_QA_OUT || join(root, '.arena', 'tomo01-editorial-qa'));
mkdirSync(join(out, 'screens'), { recursive: true });
mkdirSync(join(out, 'mobile'), { recursive: true });
const globalCss = readdirSync(join(root, 'dist', 'assets')).find((name) => /^index-.*\.css$/.test(name));
if (!globalCss) throw new Error('Run npm run build first: dist global CSS not found.');

await build({
  stdin: { resolveDir: root, loader: 'tsx', contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {EvoMagazineView} from './src/components/magazine/EvoMagazineView';createRoot(document.getElementById('root')).render(<EvoMagazineView/>);` },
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
const report = { generatedAt: new Date().toISOString(), errors: [], failedRequests: [], desktop: {}, interaction: {}, mobile: {}, offline: {}, pdf: {} };
let failureCount = 0;
const fail = (area, message, detail) => { failureCount += 1; report[area][message] = detail ?? true; };

try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await context.newPage();
  page.on('pageerror', (error) => report.errors.push(String(error)));
  page.on('requestfailed', (request) => { if (!request.url().startsWith('https://')) report.failedRequests.push({ url: request.url(), error: request.failure()?.errorText }); });
  await page.route('https://**/*', (route) => route.abort());
  await page.goto(base, { waitUntil: 'networkidle' });
  await page.waitForSelector('#magazine-continuous-stack .t01-page');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 20000 });
  await page.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => {}))));

  const pages = page.locator('#magazine-continuous-stack .t01-page');
  report.desktop.count = await pages.count();
  if (report.desktop.count !== 46) fail('desktop', 'pageCount', report.desktop.count);
  report.desktop.pages = await pages.evaluateAll((articles) => articles.map((article, index) => {
    const rect = article.getBoundingClientRect();
    const footer = article.querySelector(':scope > .t01-master-footer')?.getBoundingClientRect();
    const bottomLimit = footer ? footer.top : rect.bottom;
    const selector = 'h1,h2,h3,h4,p,li,span,pre,table,img,svg,a,button,input,select,textarea';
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
    const clippedPre = [...article.querySelectorAll('pre')].filter((pre) => pre.scrollHeight > pre.clientHeight + 2).map((pre) => ({ client: pre.clientHeight, scroll: pre.scrollHeight, text: pre.textContent.slice(0, 70) }));
    const svgTextOverflow = [...article.querySelectorAll('svg text')].filter((text) => { const t = text.getBoundingClientRect(); const s = text.closest('svg').getBoundingClientRect(); return t.right > s.right + 1 || t.left < s.left - 1 || t.bottom > s.bottom + 1 || t.top < s.top - 1; }).map((text) => ({ text: text.textContent, box: text.getBoundingClientRect().toJSON(), svg: text.closest('svg').getBoundingClientRect().toJSON() }));
    const svgNodeOverflow = [...article.querySelectorAll('svg [data-node="true"]')].flatMap((node) => {
      const box = node.querySelector(':scope > rect')?.getBoundingClientRect();
      if (!box) return [];
      return [...node.querySelectorAll(':scope > text')].filter((text) => { const t = text.getBoundingClientRect(); return t.right > box.right - 1 || t.left < box.left + 1 || t.bottom > box.bottom + 1 || t.top < box.top - 1; }).map((text) => text.textContent);
    });
    const lab = article.querySelector('[data-lab-contract]');
    return { page: index + 1, id: article.id, width: Math.round(rect.width), height: Math.round(rect.height), clientHeight: article.clientHeight, scrollHeight: article.scrollHeight, clientWidth: article.clientWidth, scrollWidth: article.scrollWidth, bodyScrollHeight: article.querySelector('.t01-page__body')?.scrollHeight || 0, bodyClientHeight: article.querySelector('.t01-page__body')?.clientHeight || 0, textLength: article.innerText.length, labId: lab?.getAttribute('data-lab-id') || null, labFields: lab?.querySelectorAll('[data-lab-field]').length || 0, brokenImages: [...article.querySelectorAll('img')].filter((img) => !img.naturalWidth || !img.alt).map((img) => img.src), outsideBottom, headerIntrusion, outsideX, clippedPre, svgTextOverflow, svgNodeOverflow };
  }));
  const domIssues = report.desktop.pages.filter((p) => p.outsideBottom.length || p.headerIntrusion.length || p.outsideX.length || p.clippedPre.length || p.svgTextOverflow.length || p.svgNodeOverflow.length || p.brokenImages.length || p.scrollHeight > p.clientHeight + 2 || p.scrollWidth > p.clientWidth + 2 || (p.labId && p.labFields !== 14));
  report.desktop.issueCount = domIssues.length;
  report.desktop.issuePages = domIssues.map((p) => ({ page: p.page, bottom: p.outsideBottom.length, header: p.headerIntrusion, maxBottom: Math.max(0, ...p.outsideBottom.map((x) => x.overPx)), x: p.outsideX.length, pre: p.clippedPre, svgLabels: p.svgTextOverflow.map((x) => x.text), nodeLabels: p.svgNodeOverflow, scroll: [p.clientHeight, p.scrollHeight], body: [p.bodyClientHeight, p.bodyScrollHeight], labFields: p.labFields }));
  if (domIssues.length) fail('desktop', 'layoutIssues', report.desktop.issuePages);
  const captureStyle = await page.addStyleTag({ content: '.t01-toolbar,.t01-bottom-nav{display:none!important}' });
  for (let i = 0; i < 46; i += 1) await pages.nth(i).screenshot({ path: join(out, 'screens', `p${String(i + 1).padStart(2, '0')}.png`) });
  await captureStyle.evaluate((el) => el.remove());

  await page.evaluate(() => { document.getElementById('magazine-page-20').scrollIntoView({ behavior: 'instant' }); });
  await page.waitForFunction(() => document.querySelector('.t01-toolbar__count')?.textContent?.includes('20'), null, { timeout: 5000 });
  report.interaction.counterAt20 = (await page.locator('.t01-toolbar__count').textContent()).trim();
  if (!report.interaction.counterAt20.includes('20')) fail('interaction', 'scrollCounter', report.interaction.counterAt20);
  await page.getByTitle('Página individual A4').click(); await page.waitForTimeout(150);
  report.interaction.visibleSingle = await page.locator('.t01-page-slot:visible').count();
  report.interaction.duplicateIds = await page.locator('[id]').evaluateAll((els) => { const counts = {}; els.forEach((el) => { counts[el.id] = (counts[el.id] || 0) + 1; }); return Object.entries(counts).filter(([, count]) => count > 1); });
  if (report.interaction.visibleSingle !== 1 || report.interaction.duplicateIds.length) fail('interaction', 'singleMode', { visible: report.interaction.visibleSingle, duplicates: report.interaction.duplicateIds });

  // Evidence calculation and persistence.
  await page.getByLabel('Ir a página', { exact: true }).selectOption('43'); await page.waitForTimeout(150);
  for (const [run, value] of [['A1', '10'], ['B1', '8'], ['B2', '8'], ['A2', '10'], ['A3', '12'], ['B3', '8']]) await page.locator(`[data-evidence-key="EVO-L09.run.${run}"]`).fill(value);
  await page.locator('[data-evidence-key="EVO-L09.replica"]').fill('Sesión 2, "OK" — Rosario');
  report.interaction.calculated = (await page.locator('#magazine-page-43 .t01-runs__derived').innerText()).replace(/\s+/g, ' ');
  if (!report.interaction.calculated.includes('−20') && !report.interaction.calculated.includes('-20')) fail('interaction', 'evidenceCalculation', report.interaction.calculated);
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByTitle('Página individual A4').click(); await page.getByLabel('Ir a página', { exact: true }).selectOption('43');
  report.interaction.persisted = await page.locator('[data-evidence-key="EVO-L09.run.B3"]').inputValue();
  if (report.interaction.persisted !== '8') fail('interaction', 'evidencePersistence', report.interaction.persisted);
  await page.getByTitle('Abrir bitácora y exportaciones').click();
  const jsonDownloadPromise = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar JSON' }).click();
  const jsonDownload = await jsonDownloadPromise; const jsonPath = join(out, 'evidence.json'); await jsonDownload.saveAs(jsonPath);
  report.interaction.exportedEntries = JSON.parse(readFileSync(jsonPath, 'utf8')).entries.length;
  const csvDownloadPromise = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar CSV' }).click();
  const csvDownload = await csvDownloadPromise; const csvPath = join(out, 'evidence.csv'); await csvDownload.saveAs(csvPath);
  const csv = readFileSync(csvPath, 'utf8');
  report.interaction.csv = { bytes: Buffer.byteLength(csv), rows: csv.trim().split('\r\n').length - 1, escapedUtf8: csv.includes('"EVO-L09.replica","Sesión 2, ""OK"" — Rosario"') };
  if (!csv.startsWith('campo,valor\r\n') || !report.interaction.csv.escapedUtf8) fail('interaction', 'csvExport', report.interaction.csv);
  const offlineDownloadPromise = page.waitForEvent('download', { timeout: 60000 }); await page.getByRole('button', { name: 'Archivo offline' }).click();
  const offlineDownload = await offlineDownloadPromise; const offlinePath = join(out, 'offline.html'); await offlineDownload.saveAs(offlinePath);
  const offlineHtml = readFileSync(offlinePath, 'utf8');
  report.offline = { bytes: Buffer.byteLength(offlineHtml), assetRefs: (offlineHtml.match(/(?:src|href)=["']\/(?:assets|src)\//g) || []).length, googleFonts: /fonts\.googleapis|fonts\.gstatic/i.test(offlineHtml), embeddedWebp: (offlineHtml.match(/data:image\/webp;base64/g) || []).length, embeddedFonts: (offlineHtml.match(/data:font\/woff2;base64/g) || []).length };
  if (report.offline.assetRefs || report.offline.googleFonts || !report.offline.embeddedWebp || !report.offline.embeddedFonts) fail('offline', 'selfContained', report.offline);
  await page.getByRole('button', { name: 'Cerrar bitácora' }).click();
  await page.getByTitle('Vista continua').click();

  // Spread at a genuinely wide viewport.
  await page.setViewportSize({ width: 1760, height: 1050 });
  await page.getByTitle('Doble página editorial').click(); await page.getByLabel('Ir a página', { exact: true }).selectOption('20'); await page.waitForTimeout(150);
  report.interaction.spreadPages = await page.locator('.t01-page-slot:visible').evaluateAll((els) => els.map((el) => el.getAttribute('data-slot-page')));
  if (report.interaction.spreadPages.join(',') !== '20,21') fail('interaction', 'spreadMode', report.interaction.spreadPages);
  await page.getByTitle('Vista continua').click();

  // Mobile: no global horizontal overflow, no cropped fixed-height pages.
  await page.setViewportSize({ width: 390, height: 844 }); await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(250);
  report.mobile = await page.evaluate(() => {
    const articles = [...document.querySelectorAll('#magazine-continuous-stack .t01-page')];
    const pages = articles.map((a) => ({ page: Number(a.dataset.pageNumber), width: a.clientWidth, scrollWidth: a.scrollWidth, height: Math.round(a.getBoundingClientRect().height), clipped: a.scrollHeight > a.clientHeight + 2 && getComputedStyle(a).overflow === 'hidden' }));
    return { viewport: innerWidth, bodyWidth: document.body.scrollWidth, documentWidth: document.documentElement.scrollWidth, minHeight: Math.min(...pages.map((p) => p.height)), maxHeight: Math.max(...pages.map((p) => p.height)), overflowingPages: pages.filter((p) => p.scrollWidth > p.width + 1 || p.clipped) };
  });
  if (report.mobile.documentWidth > 390 || report.mobile.overflowingPages.length) fail('mobile', 'overflow', report.mobile);
  const mobileCaptureStyle = await page.addStyleTag({ content: '.t01-toolbar,.t01-bottom-nav{display:none!important}' });
  for (const n of [1, 5, 14, 20, 45]) await page.locator(`#magazine-page-${String(n).padStart(2, '0')}`).screenshot({ path: join(out, 'mobile', `p${String(n).padStart(2, '0')}.png`) });
  await mobileCaptureStyle.evaluate((el) => el.remove());

  // Open the actual exported file without network: all assets must render.
  const offlinePage = await context.newPage();
  await offlinePage.setViewportSize({ width: 1440, height: 1000 });
  await offlinePage.route('http://**/*', (route) => route.abort()); await offlinePage.route('https://**/*', (route) => route.abort());
  await offlinePage.goto(`file://${offlinePath}`, { waitUntil: 'load' });
  await offlinePage.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0));
  report.offline.renderedPages = await offlinePage.locator('.t01-page').count();
  report.offline.readonlyValue = await offlinePage.locator('[data-evidence-key="EVO-L09.run.B3"]').inputValue();
  if (report.offline.renderedPages !== 46 || report.offline.readonlyValue !== '8') fail('offline', 'render', report.offline);
  await offlinePage.close();

  // Public editorial PDF: fresh browser context, never QA/local reader evidence.
  const pdfContext = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const pdfPage = await pdfContext.newPage();
  pdfPage.on('pageerror', (error) => report.errors.push(String(error)));
  pdfPage.on('requestfailed', (request) => { if (!request.url().startsWith('https://')) report.failedRequests.push({ url: request.url(), error: request.failure()?.errorText }); });
  await pdfPage.route('https://**/*', (route) => route.abort());
  await pdfPage.goto(base, { waitUntil: 'networkidle' });
  await pdfPage.waitForSelector('#magazine-continuous-stack .t01-page');
  await pdfPage.evaluate(() => document.fonts.ready);
  await pdfPage.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 20000 });
  await pdfPage.evaluate(() => Promise.all([...document.images].map((img) => img.decode().catch(() => {}))));
  const nonEmptyPrintFields = await pdfPage.locator('[data-evidence-key]').evaluateAll((els) => els.filter((el) => el.value).map((el) => el.getAttribute('data-evidence-key')));
  if (nonEmptyPrintFields.length) fail('pdf', 'nonBlankWorkbook', nonEmptyPrintFields);
  await pdfPage.emulateMedia({ media: 'print' });
  const pdfPath = join(out, 'EVO_TOMO_01_CONOCE_TU_PC_A4.pdf');
  await pdfPage.pdf({ path: pdfPath, printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false, tagged: true, outline: true });
  report.pdf = { path: pdfPath, bytes: readFileSync(pdfPath).length, blankWorkbook: nonEmptyPrintFields.length === 0, published: false };
  await pdfContext.close();

  if (publish && failureCount === 0 && report.errors.length === 0 && report.failedRequests.length === 0) {
    const candidate = join(out, 'EVO_TOMO_01_CONOCE_TU_PC_A4.candidate.pdf');
    const auditPath = join(out, 'pdf-preflight.json');
    const python = process.env.EVO_PDF_PYTHON || (existsSync('/tmp/evo-pdf-venv/bin/python') ? '/tmp/evo-pdf-venv/bin/python' : 'python3');
    const preflight = spawnSync(python, [join(root, 'scripts', 'evo-tomo01-pdf-preflight.py'), pdfPath, candidate, '--report', auditPath, '--render-dir', join(out, 'pdf-renders'), '--dpi', '144'], { cwd: root, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    report.pdf.preflightExit = preflight.status;
    if (preflight.error || preflight.status !== 0) {
      fail('pdf', 'preflight', String(preflight.error || preflight.stderr || preflight.stdout).slice(-5000));
    } else {
      const destination = join(root, 'public', 'downloads', 'EVO_TOMO_01_CONOCE_TU_PC_A4.pdf');
      const coverPath = join(root, 'public', 'covers', 'tomo-01-editorial.webp');
      const audit = JSON.parse(readFileSync(auditPath, 'utf8'));
      if (!existsSync(coverPath) || readFileSync(coverPath).length < 10000) {
        fail('pdf', 'coverMissing', coverPath);
      } else {
        mkdirSync(dirname(destination), { recursive: true });
        copyFileSync(candidate, destination);
        const pdfBuffer = readFileSync(destination);
        const coverBuffer = readFileSync(coverPath);
        const digest = createHash('sha256').update(pdfBuffer).digest('hex');
        report.pdf.published = true;
        report.pdf.publishedPath = destination;
        report.pdf.publishedBytes = pdfBuffer.length;
        report.pdf.reductionPercent = audit.reductionPercent;
        report.pdf.visualMaxMeanAbsDiff = audit.visualComparison96dpi.maxMeanAbsDiff;
        report.pdf.sha256 = digest;
        const manifest = {
          schema: 1,
          publication: 'EVO LABS · Tomo 01 · Conocé tu PC: de cero a laboratorio',
          editorialCutoff: '2026-12-12',
          pdf: { path: '/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.pdf', bytes: pdfBuffer.length, sha256: digest, pages: 46, pageSize: 'A4 210×297 mm', blankWorkbook: true },
          cover: { path: '/covers/tomo-01-editorial.webp', bytes: coverBuffer.length, sha256: createHash('sha256').update(coverBuffer).digest('hex'), pixels: [840, 1260] },
          preflight: { status: audit.status, tagged: audit.tagged, outlineEntries: audit.outlineEntries, links: audit.links, visualMaxMeanAbsDiff: audit.visualComparison96dpi.maxMeanAbsDiff, footerIntrusions: audit.text.footerIntrusion.length },
          physicalWindowsHardwareValidated: false,
        };
        writeFileSync(join(root, 'public', 'downloads', 'EVO_TOMO_01_CONOCE_TU_PC_A4.manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
        writeFileSync(join(root, 'public', 'downloads', 'EVO_TOMO_01_CONOCE_TU_PC_A4.sha256'), `${digest}  EVO_TOMO_01_CONOCE_TU_PC_A4.pdf\n`);
      }
    }
  } else if (publish) {
    report.pdf.publishSkipped = 'Gate failed; public download was not modified.';
  }
  await context.close();
} finally {
  writeFileSync(join(out, 'qa-report.json'), JSON.stringify(report, null, 2));
  await browser.close(); server.close();
}
console.log(JSON.stringify({ out, failureCount, errors: report.errors, failedRequests: report.failedRequests, desktopIssues: report.desktop.issuePages || [], interaction: report.interaction, mobile: report.mobile, offline: report.offline, pdf: report.pdf }, null, 2));
if (failureCount || report.errors.length || report.failedRequests.length) process.exitCode = 1;
