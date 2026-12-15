/** Full App + Chromium E2E for Education ↔ 12-tome navigation. Auth/entitlements are an OWNER TEST fixture. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = process.env.EVO_EDUCATION_BROWSER_OUTPUT || fs.mkdtempSync(path.join(os.tmpdir(), 'evo-education-browser-'));
fs.mkdirSync(output, { recursive: true });

await build({
  stdin: {
    resolveDir: root,
    loader: 'tsx',
    contents: `import React from 'react';import {createRoot} from 'react-dom/client';import App from './src/App';createRoot(document.getElementById('root')).render(<App/>);`,
  },
  outfile: path.join(output, 'app.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' },
  alias: { components: path.join(root, 'src/components') },
  loader: { '.png': 'file', '.jpg': 'file', '.jpeg': 'file', '.webp': 'file', '.gif': 'file', '.svg': 'dataurl' },
  logLevel: 'error',
  plugins: [{
    name: 'education-e2e-offline-owner-fixture',
    setup(b) {
      b.onResolve({ filter: /EvoAuthProvider$/ }, () => ({ path: 'auth-fixture', namespace: 'evo-education-e2e' }));
      b.onResolve({ filter: /^firebase\/firestore$/ }, () => ({ path: 'firestore-fixture', namespace: 'evo-education-e2e' }));
      b.onResolve({ filter: /services\/firebase$/ }, () => ({ path: 'firebase-service-fixture', namespace: 'evo-education-e2e' }));
      b.onLoad({ filter: /.*/, namespace: 'evo-education-e2e' }, args => {
        if (args.path === 'auth-fixture') return { loader: 'js', contents: `
          export const useEvoAuth=()=>({user:{uid:'E2E_OWNER',email:'owner@test.invalid',displayName:'E2E Owner',emailVerified:true},emailVerified:true,isOwner:new URLSearchParams(location.search).get('e2ePlan')!=='free',loading:false,displayName:'E2E Owner',email:'owner@test.invalid',photoURL:null,logout:async()=>{},signOut:async()=>{}});
          export const EvoAuthProvider=({children})=>children;
        ` };
        if (args.path === 'firestore-fixture') return { loader: 'js', contents: `
          export const collection=(...args)=>({args}); export const query=(...args)=>({args}); export const where=(...args)=>({args});
          export const onSnapshot=(_query,next)=>{queueMicrotask(()=>next({docs:[]}));return()=>{};};
          export const doc=(...args)=>({args}); export const getDocFromServer=async()=>({exists:()=>false});
        ` };
        return { loader: 'js', contents: `
          export const OperationType={CREATE:'create',UPDATE:'update',DELETE:'delete',LIST:'list',GET:'get',WRITE:'write'};
          export const firebaseApp=null; export const auth={currentUser:null}; export const db=null;
          export const buildFirestoreErrorInfo=(error,operationType,path)=>({error:String(error),operationType,path,authInfo:{userId:'E2E_OWNER'}});
          export const handleFirestoreError=(error)=>{throw error instanceof Error?error:new Error(String(error));};
        ` };
      });
    },
  }],
});

const cssName = fs.readdirSync(path.join(root, 'dist/assets')).find(file => file.startsWith('index-') && file.endsWith('.css'));
assert.ok(cssName, 'Run npm run build first so production CSS is available');
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css">${fs.existsSync(path.join(output, 'app.css')) ? '<link rel="stylesheet" href="/app.css">' : ''}</head><body style="margin:0;background:#07090e"><aside style="padding:6px;color:#edcf98;background:#201b12;font:11px system-ui;text-align:center">E2E EDUCATION · OWNER/FIRESTORE FIXTURE SINTÉTICO · NO ES CAPTURA WINDOWS REAL</aside><div id="root"></div><script type="module" src="/app.js"></script></body></html>`;
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url || '/', 'http://fixture').pathname;
  if (pathname === '/api/archive/reserve') {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'E2E_STATIC_FIXTURE_NO_RESERVE_API' }));
    return;
  }
  if (pathname === '/styles.css') { res.setHeader('Content-Type', 'text/css'); res.end(fs.readFileSync(path.join(root, 'dist/assets', cssName))); return; }
  const localFile = pathname === '/' ? null : path.join(output, pathname.slice(1));
  if (localFile && localFile.startsWith(output + path.sep) && fs.existsSync(localFile) && fs.statSync(localFile).isFile()) {
    const ext = path.extname(localFile);
    res.setHeader('Content-Type', ext === '.js' ? 'text/javascript' : ext === '.css' ? 'text/css' : 'application/octet-stream');
    res.end(fs.readFileSync(localFile));
    return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.end(html);
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()),
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const summary = { scope: 'Full App in Chromium with synthetic auth/Firestore fixture; privileged role does not bypass Tomo 02 handoff; no physical Windows/CIM evidence', checks: [], deepLinks: [] };
let context;
try {
  context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await context.route('https://**/*', route => route.abort());
  await context.route('http://127.0.0.1:43921/**', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'E2E_NO_LOCAL_AGENT' }) }));
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    localStorage.clear();
    sessionStorage.clear();
    localStorage.setItem('evo_academia_intro_dismissed', 'true');
    localStorage.setItem('evo_intro_seen', 'true');
    localStorage.setItem('evo_tutor_onboarding_dismissed_v1', 'true');
  });

  const open = async query => {
    await page.goto(`${baseUrl}/${query}`, { waitUntil: 'domcontentloaded' });
    await page.locator('#root *').first().waitFor({ timeout: 20000 });
  };
  const globalBack = () => page.locator('button[aria-label="Volver a la pantalla anterior"]:visible').first().click();
  const waitEducation = async tomeId => {
    await page.locator('[data-testid="evo-education-experience"]').waitFor({ timeout: 15000 });
    await page.locator(`[data-unit-id="unit:tomo-${tomeId}:03"]`).waitFor({ timeout: 15000 });
  };
  const noOverflow = async label => {
    const layout = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
      offenders: [...document.querySelectorAll('body *')].map(element => {
        const rect = element.getBoundingClientRect();
        return { tag: element.tagName, testid: element.getAttribute('data-testid'), className: String(element.className).slice(0, 140), text: (element.textContent || '').trim().slice(0, 90), left: Math.round(rect.left), right: Math.round(rect.right), width: Math.round(rect.width) };
      }).filter(item => item.width > 0 && item.right > document.documentElement.clientWidth + 2).slice(0, 15),
    }));
    assert.ok(layout.scrollWidth <= layout.clientWidth + 1, `${label}: horizontal overflow ${JSON.stringify(layout)}`);
  };

  // N0–N8 in the real WorldMap progress surface: availability never masquerades as mastery.
  await open('?view=world');
  await page.locator('button:visible').filter({ hasText: /^MI EVO$/ }).first().click();
  await page.locator('[data-level-number="0"]').waitFor({ timeout: 15000 });
  assert.equal(await page.locator('[data-level-number]').count(), 9);
  assert.equal(await page.locator('[data-level-number="0"]').getAttribute('data-level-status'), 'GUÍA VISTA');
  for (let level = 1; level <= 8; level += 1) {
    assert.equal(await page.locator(`[data-level-number="${level}"]`).getAttribute('data-level-status'), 'DISPONIBLE', `N${level}`);
  }
  await noOverflow('WorldMap levels desktop');
  summary.checks.push('WorldMap N0–N8: GUÍA VISTA + 8 niveles DISPONIBLE, sin auto-PASS');

  await page.evaluate(() => window.dispatchEvent(new CustomEvent('evo_open_latency_calc')));
  const worldLatency = page.getByRole('dialog', { name: 'Calculador teórico de latencia RAM', exact: true });
  await worldLatency.first().waitFor({ timeout: 10000 });
  assert.equal(await worldLatency.count(), 1, 'App + WorldMap must not open duplicate latency modals');
  await page.keyboard.press('Escape');
  await worldLatency.waitFor({ state: 'detached' });
  summary.checks.push('Evento de latencia con WorldMap montado: un único modal propietario');

  // Authoring definition -> real workspace navigation; fixture cannot become evidence.
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('evo_open_content_factory')));
  const factory = page.getByRole('dialog', { name: 'EVO Content Factory', exact: true });
  await factory.waitFor({ timeout: 10000 });
  await factory.getByRole('button', { name: /6\. Preview de Templates/ }).click();
  await factory.getByRole('button', { name: /Porque puede interrumpir señales dedicadas/ }).click();
  await factory.getByRole('button', { name: 'Verificar Respuesta', exact: true }).click();
  await factory.getByText(/Ejemplo de artefacto · no persistido ni acreditativo/).waitFor();
  await factory.getByRole('button', { name: /ABRIR EXPEDIENTE REAL · NO COPIAR EJEMPLO/ }).click();
  await page.locator('[data-testid="learning-workspace"]').waitFor({ timeout: 15000 });
  const learningState = await page.evaluate(() => Object.keys(localStorage)
    .filter(key => key.startsWith('evo_integrated_learning_v1:') || key.startsWith('evo_integrated_learning_v2:'))
    .map(key => JSON.parse(localStorage.getItem(key) || '{}')));
  assert.ok(learningState.every(profile => Array.isArray(profile.evidence) && profile.evidence.length === 0));
  assert.ok(!learningState.some(profile => JSON.stringify(profile).includes('TEMPLATE_EXAMPLE')));
  assert.equal(new URL(page.url()).searchParams.get('tab'), 'workspace');
  summary.checks.push('Factory TEMPLATE_EXAMPLE abre Workspace real y conserva 0 evidencias');

  // Free theoretical tool from an embedded lesson: direct modal, exact calculation and Escape.
  await open('?view=learning&tab=paths&module=module:tomo-01&e2ePlan=free');
  await page.locator('[data-testid="tomo01-academy"]').waitFor({ timeout: 15000 });
  const aliasUrl = new URL(page.url());
  assert.equal(aliasUrl.searchParams.get('tab'), 'academy', 'legacy Tomo 01 module URL canonicalizes to Academy');
  assert.notEqual(aliasUrl.searchParams.get('module'), 'module:tomo-01');
  assert.match(aliasUrl.searchParams.get('module') || '', /^[A-I]$/, 'module=A–I es parámetro interno de Academy, no un módulo del grafo');
  assert.equal(await page.locator('[data-unit-id^="unit:tomo-01:"]').count(), 0, 'legacy generic Tomo 01 explorer is not mounted');
  await open('?view=learning&tab=cycle&e2ePlan=free');
  assert.equal(await page.getByRole('heading', { name: 'CALCULADOR DE LATENCIA RAM', exact: true }).count(), 0, 'closed calculator must not render inline');
  await page.locator('[data-testid="integrated-cycle-view"] [data-testid="lesson-view"][data-lesson-id="lesson:hardware-memory-latency"]').waitFor({ timeout: 10000 });
  await page.locator('[data-testid="lesson-view"] button[data-source-kind="TOOL"][data-source-id="med-latency-calc"]').click();
  const latency = page.getByRole('dialog', { name: 'Calculador teórico de latencia RAM', exact: true });
  await latency.waitFor({ timeout: 10000 });
  await latency.getByRole('slider', { name: /CAS latency tCL de cálculo/ }).fill('31');
  assert.match(await latency.innerText(), /10[.,]33\s*ns/);
  assert.equal(await page.locator('text=El manual de reparación').count(), 0);
  await page.keyboard.press('Escape');
  await latency.waitFor({ state: 'detached' });
  assert.equal(await page.getByRole('heading', { name: 'CALCULADOR DE LATENCIA RAM', exact: true }).count(), 0);
  await page.locator('[data-testid="evo-education-experience"]').waitFor();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('evo_open_latency_calc')));
  await latency.waitFor({ timeout: 10000 });
  await page.keyboard.press('Escape');
  await latency.waitFor({ state: 'detached' });
  summary.checks.push('Alias legacy paths/module:tomo-01 → Academy; med-latency-calc: cuenta FREE: modal directo/evento global sin paywall ni DOM inline, CL31 = 10,33 ns y Escape');

  const targets = [
    { tome: '02', chapter: 'm03', title: 'MEMORIA' },
    { tome: '03', chapter: 'mod03', title: 'NO ENCIENDE ABSOLUTAMENTE NADA' },
    { tome: '04', chapter: 'not03', title: 'CÓMO DESARMAR SIN ROMPER' },
    { tome: '05', chapter: 't05-c03', title: 'Capa de Red' },
    { tome: '06', chapter: 't06-c03', title: 'Morfología de Malware' },
    { tome: '07', chapter: 't07-c03', title: 'VRAM' },
    { tome: '08', chapter: 't08-m03', title: 'Despertar del CPU' },
    { tome: '09', chapter: 't09-c03', title: 'Funciones' },
    { tome: '10', chapter: 't10-c03', title: 'RAG' },
    { tome: '11', chapter: 't11-c03', title: 'Capacitores' },
    { tome: '12', chapter: 't12-c03', title: 'Detección de Colisiones' },
  ];

  for (const target of targets) {
    await open(`?view=learning&tab=paths&module=module:tomo-${target.tome}`);
    const unit = page.locator(`[data-unit-id="unit:tomo-${target.tome}:03"]`);
    await unit.waitFor({ timeout: 20000 });
    await unit.locator('[data-lesson-id]').first().click();
    const lesson = page.locator('[data-testid="lesson-view"]');
    await lesson.waitFor({ timeout: 10000 });
    const chapterButton = lesson.locator(`button[data-source-kind="CHAPTER"][data-source-id="unit:tomo-${target.tome}:03"]`);
    assert.equal(await chapterButton.count(), 1, `${target.tome}: unique CHAPTER action`);
    await chapterButton.click();

    if (target.tome === '02') {
      const denied = page.locator('[data-testid="tomo02-handoff-gate-denied"]');
      await denied.waitFor({ timeout: 20000 });
      await denied.getByRole('button', { name: 'REVISAR FRONTERA TOMO 01 → 02', exact: true }).click();
      await page.locator('[data-testid="tomo01-academy"]').waitFor({ timeout: 15000 });
      assert.equal(await page.locator('[data-testid="tomo01-academy"]').getAttribute('data-tomo02-unlocked'), 'false');
      await open(`?view=learning&tab=paths&module=module:tomo-${target.tome}`);
      summary.checks.push('Puente Education → Tomo 02 sin handoff: gate denegado y derivación a Academy; OWNER/flags no son bypass');
    } else if (target.tome === '03' || target.tome === '04') {
      const reader = page.locator(`[data-testid="tomo${target.tome}-magazine"]`);
      await reader.waitFor({ timeout: 20000 });
      assert.equal(await reader.getAttribute('data-current-page'), '6');
      assert.equal(await reader.getAttribute('data-view-mode'), 'single');
      assert.ok((await reader.innerText()).toUpperCase().includes(target.title.toUpperCase()), `${target.tome} title`);
      await reader.locator('nav[aria-label="Barra de herramientas de la revista"]').getByRole('button', { name: 'VOLVER', exact: true }).click();
    } else if (target.tome === '08') {
      const reader = page.locator('[data-testid="tomo08-magazine"]');
      await reader.waitFor({ timeout: 20000 });
      assert.equal(await reader.getAttribute('data-current-page'), '6');
      assert.equal(await reader.getAttribute('data-view-mode'), 'continuous');
      await page.waitForFunction(() => {
        const element = document.getElementById('t08-page-6');
        if (!element) return false;
        const rect = element.getBoundingClientRect();
        return rect.top > -250 && rect.top < innerHeight * 0.7 && rect.bottom > 0;
      }, undefined, { timeout: 10000 });
      assert.ok((await page.locator('#t08-page-6').innerText()).toUpperCase().includes(target.title.toUpperCase()));
      await reader.locator('button[title="Volver a la vista general"]').click();
    } else {
      const reader = page.locator(`[data-testid="technical-tome-reader-tomo-${target.tome}"]`);
      await reader.waitFor({ timeout: 20000 });
      assert.equal(await reader.getAttribute('data-active-tab'), 'capitulos');
      assert.equal(await reader.getAttribute('data-chapter-id'), target.chapter);
      assert.equal(await reader.getAttribute('data-chapter-index'), '2');
      assert.ok((await reader.innerText()).toUpperCase().includes(target.title.toUpperCase()), `${target.tome} title`);
      await globalBack();
    }

    await waitEducation(target.tome);
    if (target.tome === '05') {
      // Regression: local editorial Back must pop the tome instead of leaving it behind Education.
      await globalBack();
      await page.locator('[data-testid="evo-education-experience"]').waitFor({ state: 'detached', timeout: 10000 });
      assert.equal(await page.locator('[data-testid="technical-tome-reader-tomo-05"]').count(), 0);
    }
    summary.deepLinks.push(target.tome === '02' ? '02:HANDOFF_GATE_DENIED' : `${target.tome}:${target.chapter}`);
    console.log(target.tome === '02' ? 'PASS deep-link 02 → handoff gate → Academy → Educación' : `PASS deep-link ${target.tome} → ${target.chapter} → Educación`);
  }

  // Education → Archive now exposes all 12 tomes, including previously absent 05–07 and 09–12.
  await open('?view=learning&tab=archive');
  await page.getByRole('button', { name: /Abrir Biblioteca \/ Archivo editorial/ }).click();
  await page.locator('[data-testid="archive-tome-12"]').waitFor({ timeout: 15000 });
  assert.equal(await page.locator('[data-testid^="archive-tome-"]').count(), 11);
  assert.equal(await page.locator('#evo-btn-enter-tomo-01').count(), 1);
  for (let tome = 2; tome <= 12; tome += 1) {
    const id = String(tome).padStart(2, '0');
    assert.equal(await page.locator(`[data-testid="archive-open-tome-${id}"]`).count(), 1, `Archive ${id}`);
  }
  await page.screenshot({ path: path.join(output, 'archive-12-tomes.png'), fullPage: false });
  await noOverflow('Archive desktop');
  await page.setViewportSize({ width: 390, height: 844 });
  await noOverflow('Archive mobile');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('[data-testid="archive-open-tome-11"]').click();
  await page.locator('[data-testid="technical-tome-reader-tomo-11"]').waitFor({ timeout: 20000 });
  summary.checks.push('Archivo editorial: Tomo 01 + 11 tarjetas canónicas 02–12; Tomo 11 abre; responsive 1440/390');

  assert.equal(summary.deepLinks.length, 11);
  assert.deepEqual(pageErrors, [], 'Page errors');
  fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(`EDUCATION_BROWSER_PASS deepLinks=${summary.deepLinks.length} checks=${summary.checks.length} artifacts=${output}`);
} finally {
  await context?.close();
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
