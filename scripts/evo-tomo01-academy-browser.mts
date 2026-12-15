/** Full Tomo 01 Academy UI E2E: no evidence injection, synthetic OWNER/Firestore only. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium, type Page } from 'playwright';
import { EVO_CURRICULUM } from '../src/education/curriculumBlueprint.ts';
import { TOMO01_JOURNEY } from '../src/education/tomo01/tomo01Pack.ts';
import { TOMO01_LABS, createSimulatedLabScenario, getTomo01Lab, type Tomo01LabDefinition, type Tomo01LabResponse } from '../src/education/tomo01/labDefinitions.ts';
import { TOMO_01_EXAM_BANK } from '../src/components/exam/data/tomo01ExamData.ts';
import { EVO_LEARNING_STORAGE_KEY } from '../src/education/contracts.ts';
import { replayTomo01LabExperimentEvidence, expectedLabExperimentEffect, expectedLabExperimentObservation, type LabExperimentRun } from '../src/education/tomo01/labExperimentEngine.ts';
import { getTomo01LabExperiment, requiredLabRunConditions } from '../src/education/tomo01/labExperimentDefinitions.ts';
import { getTomo01LessonApplied } from '../src/education/tomo01/lessonAppliedDefinitions.ts';
import { replayTomo01LessonApplied } from '../src/education/tomo01/lessonAppliedEngine.ts';
import { summarizeFrametimeSeries } from '../src/components/labs/tomo07/frametimeStatistics.ts';
import { replayTomo01LessonCheck } from '../src/education/tomo01/lessonCheckEngine.ts';
import { replayTomo01CapstoneV2Evidence, expectedTomo01CapstoneArm, TOMO01_CAPSTONE_CAUSAL_SEQUENCE, TOMO01_CAPSTONE_INVALIDATOR_IDS, TOMO01_CAPSTONE_HANDOFF_IDS } from '../src/education/tomo01/capstoneV2Engine.ts';
import { examAttemptEvidence, prepareExamAttempt } from '../src/education/assessmentEngine.ts';
import { createEmptyTechnicalPassportV2, loadTechnicalPassportV2, mergeTechnicalPassportV2, passportV2ToChapterSpecs, saveTechnicalPassportV2, TECHNICAL_PASSPORT_V2_KEY, type PassportFieldEvidence } from '../src/services/technicalPassportV2.ts';
import { saveUnifiedChapterSpecs } from '../src/services/passportCompatibility.ts';
import type { HardwareRecordStorage } from '../src/services/hardwareRecordStorage.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REQUIRED_SEQUENCE_IDS = ['t01v2_a05', 't01v2_h05', 't01v2_i05'];
const deterministicExam = (() => {
  for (let index = 0; index < 10000; index += 1) {
    const now = Date.parse('2026-12-14T12:00:00.000Z') + index * 1000;
    const uuid = `00000000-0000-4000-8000-${String(index).padStart(12, '0')}`;
    const seed = `tomo-01:${now.toString(36)}:${uuid}`;
    const prepared = prepareExamAttempt(TOMO_01_EXAM_BANK, seed);
    const ids = prepared.questions.map(question => question.id);
    if (REQUIRED_SEQUENCE_IDS.every(id => ids.includes(id))) return { now, uuid, seed, questionIds: ids };
  }
  throw new Error('No deterministic V2 seed containing all SEQUENCE items found');
})();

class FixtureStorage implements HardwareRecordStorage {
  data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
}
const sectorFixtureStorage = new FixtureStorage();
const fixtureNow = new Date().toISOString();
const agentEvidence: PassportFieldEvidence = { provenance: 'AGENT_REPORTED', source: 'E2E_SYNTHETIC_AGENT_FIXTURE_NOT_PHYSICAL_CERTIFICATION', observedAtUtc: fixtureNow, validity: 'VALID', unknownReason: null };
const sectorPhysical = mergeTechnicalPassportV2(createEmptyTechnicalPassportV2(fixtureNow), [
  ['identity.machineId', 'MCH-WIN-0123456789abcdef'], ['inventory.cpu.model', 'Synthetic 8C CPU'],
  ['inventory.memory.totalBytes', 16 * 1024 ** 3], ['inventory.memory.type', 'DDR5'],
  ['inventory.os.caption', 'Windows 11 Pro'], ['inventory.os.version', '10.0.26100'],
  ['inventory.os.buildNumber', '26100'], ['inventory.os.architecture', '64-bit'],
].map(([path, value]) => ({ path: String(path), value, evidence: agentEvidence })), { source: 'E2E_SECTOR00_SYNTHETIC_FIXTURE', nowUtc: fixtureNow, summary: 'Fixture sintético para contrato UI; no certifica hardware del usuario.' });
saveTechnicalPassportV2(sectorPhysical, sectorFixtureStorage, 'E2E_SECTOR00_FIXTURE', 'Fixture sintético aislado.');
saveUnifiedChapterSpecs({ ...passportV2ToChapterSpecs(sectorPhysical), ram: '32 GB DDR5 declarados en fixture' }, sectorFixtureStorage);
const sectorSeededPassport = loadTechnicalPassportV2(sectorFixtureStorage);
assert.ok(sectorSeededPassport.discrepancies.some(item => item.path === 'inventory.memory.declared_vs_totalBytes'));
const sectorFixtureEntries = [...sectorFixtureStorage.data.entries()];
const output = process.env.EVO_TOMO01_BROWSER_OUTPUT || fs.mkdtempSync(path.join(os.tmpdir(), 'evo-tomo01-academy-'));
fs.mkdirSync(output, { recursive: true });

await build({
  stdin: { resolveDir: root, loader: 'tsx', contents: `
    import React from 'react';
    import {createRoot} from 'react-dom/client';
    import App from './src/App';
    import {Tomo02Sector00View} from './src/components/tomo02/sector00/Tomo02Sector00View';
    const sector00Fixture=new URLSearchParams(window.location.search).get('fixture')==='sector00';
    createRoot(document.getElementById('root')).render(sector00Fixture?<Tomo02Sector00View/>:<App/>);
  ` },
  outfile: path.join(output, 'app.js'), bundle: true, format: 'esm', platform: 'browser', jsx: 'automatic',
  define: { 'process.env.NODE_ENV': '"production"' }, alias: { components: path.join(root, 'src/components') },
  loader: { '.png': 'file', '.jpg': 'file', '.jpeg': 'file', '.webp': 'file', '.gif': 'file', '.svg': 'dataurl' }, logLevel: 'error',
  plugins: [{
    name: 'tomo01-academy-offline-owner-fixture',
    setup(b) {
      b.onResolve({ filter: /EvoAuthProvider$/ }, () => ({ path: 'auth-fixture', namespace: 'evo-tomo01-e2e' }));
      b.onResolve({ filter: /^firebase\/firestore$/ }, () => ({ path: 'firestore-fixture', namespace: 'evo-tomo01-e2e' }));
      b.onResolve({ filter: /services\/firebase$/ }, () => ({ path: 'firebase-service-fixture', namespace: 'evo-tomo01-e2e' }));
      b.onLoad({ filter: /.*/, namespace: 'evo-tomo01-e2e' }, args => {
        if (args.path === 'auth-fixture') return { loader: 'js', contents: `
          export const useEvoAuth=()=>({user:{uid:'E2E_OWNER',email:'owner@test.invalid',displayName:'E2E Owner',emailVerified:true},emailVerified:true,isOwner:true,loading:false,displayName:'E2E Owner',email:'owner@test.invalid',photoURL:null,logout:async()=>{},signOut:async()=>{}});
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
const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css">${fs.existsSync(path.join(output, 'app.css')) ? '<link rel="stylesheet" href="/app.css">' : ''}</head><body style="margin:0;background:#07090e"><aside style="padding:6px;color:#edcf98;background:#201b12;font:11px system-ui;text-align:center">E2E TOMO 01 ACADEMY · OWNER/FIRESTORE FIXTURE · SIN EVIDENCIA WINDOWS FÍSICA</aside><div id="root"></div><script type="module" src="/app.js"></script></body></html>`;
const server = http.createServer((req, res) => {
  const pathname = new URL(req.url || '/', 'http://fixture').pathname;
  if (pathname.startsWith('/api/')) { res.writeHead(503, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'E2E_STATIC_FIXTURE_NO_API' })); return; }
  if (pathname === '/styles.css') { res.setHeader('Content-Type', 'text/css'); res.end(fs.readFileSync(path.join(root, 'dist/assets', cssName!))); return; }
  const localFile = pathname === '/' ? null : path.join(output, pathname.slice(1));
  if (localFile && localFile.startsWith(output + path.sep) && fs.existsSync(localFile) && fs.statSync(localFile).isFile()) {
    const ext = path.extname(localFile); res.setHeader('Content-Type', ext === '.js' ? 'text/javascript' : ext === '.css' ? 'text/css' : 'application/octet-stream'); res.end(fs.readFileSync(localFile)); return;
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.end(html);
});
await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
assert.ok(address && typeof address === 'object');
const baseUrl = `http://127.0.0.1:${address.port}`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : chromium.executablePath()),
  headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

const summary = {
  scope: 'Full Academy UI in Chromium; synthetic OWNER/Firestore fixture; SIMULATION_VALIDATED only; zero physical certification',
  checks: [] as string[], lessons: [] as string[], labs: [] as string[], examQuestionIds: [] as string[], sequenceQuestionIds: [] as string[], tools: [] as string[], sector00: [] as string[], output,
};
async function noOverflow(page: Page, label: string) {
  const layout = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  assert.ok(layout.scroll <= layout.client + 1, `${label}: overflow ${JSON.stringify(layout)}`);
}

let context;
let sectorContext;
let page: Page | undefined;
let sectorPage: Page | undefined;
const pageErrors: string[] = [];
try {
  context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, acceptDownloads: true });
  await context.route('https://**/*', route => route.abort());
  await context.route('http://127.0.0.1:43921/**', route => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'E2E_NO_LOCAL_AGENT' }) }));
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => pageErrors.push(error.message));
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('__tomo01_e2e_initialized')) {
      localStorage.clear(); sessionStorage.clear(); sessionStorage.setItem('__tomo01_e2e_initialized', 'true');
    }
    localStorage.setItem('evo_academia_intro_dismissed', 'true'); localStorage.setItem('evo_intro_seen', 'true'); localStorage.setItem('evo_tutor_onboarding_dismissed_v1', 'true');
  });

  await page.goto(`${baseUrl}/?view=learning&tab=academy&module=module:tomo-01`, { waitUntil: 'domcontentloaded' });
  const academy = page.locator('[data-testid="tomo01-academy"]');
  await academy.waitFor({ timeout: 25000 });
  assert.equal(academy.getAttribute ? await academy.getAttribute('data-tomo02-unlocked') : null, 'false');
  let url = new URL(page.url());
  assert.equal(url.searchParams.get('module'), 'A'); assert.equal(url.searchParams.get('activity'), TOMO01_JOURNEY[0].activityId);
  assert.equal(await page.locator(`[data-activity-id="${TOMO01_JOURNEY[2].activityId}"]`).isDisabled(), true, 'BEGINNER locks first lab');
  await page.locator('[data-academy-module="B"]').click();
  assert.equal(new URL(page.url()).searchParams.get('module'), 'A', 'locked module cannot bypass BEGINNER');
  await page.setViewportSize({ width: 390, height: 844 }); await noOverflow(page, 'Academy initial mobile'); await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByTestId('tomo01-contextual-tutor').click();
  let tutor = page.getByRole('dialog', { name: 'Tutor EVO' });
  await tutor.getByText('GUÍA DETERMINISTA', { exact: true }).waitFor();
  await tutor.getByText(/Módulo A · Lección 1\/2/).waitFor();
  await tutor.getByRole('button', { name: 'CPU (Procesador Central)', exact: true }).click();
  await tutor.getByText('El cerebro de la computadora que ejecuta instrucciones una tras otra a miles de millones de ciclos por segundo.', { exact: true }).waitFor();
  await tutor.getByRole('button', { name: 'Cerrar Tutor EVO', exact: true }).click();
  summary.checks.push('Deep-link legacy canonicalizado + BEGINNER secuencial + mobile sin overflow + Tutor A1 y glosario contextual');

  const sealedLabRuns = new Map<string, LabExperimentRun[]>();
  const fillApplied = async (lessonId: string, wrong = false) => {
    const definition = getTomo01LessonApplied(lessonId)!;
    const panel = page!.locator(`[data-lesson-id="${lessonId}"] [data-testid="tomo01-lesson-applied"]`);
    const observation = wrong ? definition.observation.options.find(option => option.id !== definition.observation.correctOptionId)!.id : definition.observation.correctOptionId;
    await panel.locator(`input[name="observation-${lessonId}"][value="${observation}"]`).check();
    if (definition.exercise.kind === 'NUMERIC') await panel.getByTestId('applied-numeric').fill(String(definition.exercise.expected).replace('.', ','));
    else for (const id of definition.exercise.correctOptionIds) await panel.locator(`input[type="checkbox"][value="${id}"]`).check();
    await panel.locator(`input[name="transfer-${lessonId}"][value="${definition.transfer.correctOptionId}"]`).check();
  };
  const completeLesson = async (lessonId: string, exerciseFailure = false, exerciseDraftReload = false) => {
    const lesson = EVO_CURRICULUM.lessons.find(item => item.id === lessonId)!;
    const runner = page!.locator(`[data-testid="tomo01-lesson-runner"][data-lesson-id="${lessonId}"]`);
    await runner.waitFor();
    const register = runner.getByRole('button', { name: 'REGISTRAR ESTUDIO', exact: true });
    if (await register.count()) {
      await runner.getByRole('checkbox', { name: /Leí el modelo/ }).check();
      await register.click();
    }
    if (exerciseFailure) {
      const wrong = lesson.knowledgeCheck!.options.find(option => option.id !== lesson.knowledgeCheck!.correctOptionId)!;
      await runner.locator(`input[name^="check-"][value="${wrong.id}"]`).check();
      await runner.getByRole('button', { name: 'VERIFICAR RESPUESTA', exact: true }).click();
      await runner.getByText('REFUERZO NECESARIO · TODAVÍA NO ACREDITA', { exact: true }).waitFor();
      await page!.getByTestId('tomo01-contextual-tutor').click();
      tutor = page!.getByRole('dialog', { name: 'Tutor EVO' });
      await tutor.getByTestId('tutor-suggested-review').getByText(lesson.knowledgeCheck!.remediation, { exact: true }).waitFor();
      await tutor.getByRole('button', { name: 'Cerrar Tutor EVO', exact: true }).click();
      await runner.getByRole('button', { name: 'REINTENTAR CHECK', exact: true }).click();
    }
    await runner.locator(`input[name^="check-"][value="${lesson.knowledgeCheck!.correctOptionId}"]`).check();
    await runner.getByRole('button', { name: 'VERIFICAR RESPUESTA', exact: true }).click();
    await runner.getByText('PASSED · COMPRENSIÓN VERIFICADA POR REPLAY', { exact: true }).waitFor();
    if (exerciseFailure) {
      await page!.reload({ waitUntil: 'domcontentloaded' });
      const restored = page!.locator(`[data-testid="tomo01-lesson-runner"][data-lesson-id="${lessonId}"]`);
      await restored.waitFor(); await restored.getByText('CHECK ✓', { exact: true }).waitFor();
      assert.equal(await restored.getByRole('link', { name: 'CONTINUAR A APLICACIÓN', exact: true }).count(), 1);
      summary.checks.push('Check FAILED → refuerzo → PASSED → persistencia tras reload; aplicación aún obligatoria');
    }
    const applied = runner.getByTestId('tomo01-lesson-applied');
    if (exerciseDraftReload) {
      const definition = getTomo01LessonApplied(lessonId)!;
      await applied.locator(`input[name="observation-${lessonId}"][value="${definition.observation.correctOptionId}"]`).check();
      await page!.waitForTimeout(420); await page!.reload({ waitUntil: 'domcontentloaded' });
      const restoredPanel = page!.locator(`[data-lesson-id="${lessonId}"] [data-testid="tomo01-lesson-applied"]`);
      await restoredPanel.waitFor();
      assert.equal(await restoredPanel.locator(`input[name="observation-${lessonId}"][value="${definition.observation.correctOptionId}"]`).isChecked(), true);
      assert.equal(await restoredPanel.getByRole('button', { name: 'SIGUIENTE ACTIVIDAD', exact: true }).count(), 0);
      summary.checks.push('Draft de aplicación persiste tras reload sin convertirse en evidencia ni desbloquear navegación');
    }
    if (exerciseFailure) {
      await fillApplied(lessonId, true);
      await applied.getByRole('button', { name: 'EVALUAR ACTIVIDAD APLICADA', exact: true }).click();
      await applied.getByText('70% · APLICACIÓN · REFUERZO REQUERIDO', { exact: true }).waitFor();
      assert.equal(await applied.getByRole('button', { name: 'SIGUIENTE ACTIVIDAD', exact: true }).count(), 0);
      await applied.getByRole('button', { name: 'CORREGIR Y REINTENTAR', exact: true }).click();
      summary.checks.push('Aplicación 70% → refuerzo estructurado → corrección → PASSED 100');
    }
    await fillApplied(lessonId);
    await applied.getByRole('button', { name: 'EVALUAR ACTIVIDAD APLICADA', exact: true }).click();
    await applied.getByText('100% · APLICACIÓN PASSED', { exact: true }).waitFor();
    assert.equal(await applied.getAttribute('data-applied-status'), 'PASSED');
    summary.lessons.push(lessonId);
  };

  const executeSequence = async (labId: string) => {
    const runner = page!.locator(`[data-testid="tomo01-lab-runner"][data-lab-id="${labId}"]`);
    const definition = getTomo01LabExperiment(labId);
    const runsNode = runner.getByTestId('tomo01-experiment-runs-json');
    const restored = await runsNode.count() ? JSON.parse((await runsNode.textContent()) || '[]') as LabExperimentRun[] : [];
    for (const condition of requiredLabRunConditions(definition).slice(restored.length)) {
      await runner.getByTestId('tomo01-experiment-run').click();
      await runner.locator(`[data-run-condition="${condition}"]`).first().waitFor();
    }
    const runs = JSON.parse(await runner.getByTestId('tomo01-experiment-runs-json').textContent()) as LabExperimentRun[];
    assert.equal(runs.length, requiredLabRunConditions(definition).length);
    assert.ok(runs.every(run => /^[a-f0-9]{64}$/.test(run.runHash)));
    return runs;
  };
  const fillExperimentRubric = async (labId: string, runs: LabExperimentRun[], wrong = false, inconclusive = false) => {
    const runner = page!.locator(`[data-testid="tomo01-lab-runner"][data-lab-id="${labId}"]`);
    const definition = getTomo01LabExperiment(labId);
    for (const id of definition.requiredEvidenceMetricIds) await runner.locator(`input[data-metric-id="${id}"]`).check();
    const effect = expectedLabExperimentEffect(definition, runs)!;
    await runner.locator('#experiment-effect').fill(wrong ? String(effect + 1000) : String(effect).replace('.', ','));
    const choose = (criterion: string, value: string) => runner.locator(`[data-criterion="${criterion}"] input[type="radio"][value="${value}"]`).check();
    await choose('observationId', expectedLabExperimentObservation(definition, runs));
    await choose('hypothesisId', definition.hypotheses.correctOptionId);
    await choose('decisionId', inconclusive ? 'ISOLATE_AND_REPEAT' : definition.decision.correctOptionId);
    await choose('recoveryId', definition.recovery.correctOptionId);
    await choose('nextEvidenceId', definition.nextEvidence.correctOptionId);
    await choose('scopeOptionId', 'SIMULATION_BOUNDED');
  };
  const completeLab = async (labId: string, exerciseFailure = false, exerciseDraftReload = false, exerciseNegative = false) => {
    const lab = getTomo01Lab(labId)!;
    const runner = page!.locator(`[data-testid="tomo01-lab-runner"][data-lab-id="${labId}"]`);
    await runner.waitFor();
    assert.equal(await runner.getAttribute('data-lab-mode'), 'SIMULATED');
    if (lab.moduleCode === 'G') {
      const realButton = runner.getByTestId('tomo01-load-real-inventory');
      assert.equal(await realButton.isDisabled(), true, 'REAL inventory requires paired eligible Windows DataCore');
      await runner.getByText('SIN VÍNCULO FÍSICO ACTIVO · MESA SIMULATED', { exact: true }).waitFor();
      summary.checks.push('Lab G REAL sin agente: acción deshabilitada fail-closed; permanece SIMULATED');
    } else assert.equal(await runner.getByTestId('tomo01-load-real-inventory').count(), 0, `${lab.moduleCode} has no REAL inventory adapter`);
    if (exerciseNegative) {
      await runner.locator('[data-parameter-key="driverChanged"]').selectOption('YES');
      const negativeRuns = await executeSequence(labId);
      await fillExperimentRubric(labId, negativeRuns, false, true);
      await runner.getByTestId('tomo01-experiment-submit').click();
      await runner.getByTestId('tomo01-lab-result').getByText('100% · INCONCLUSIVE · MÉTODO RECONOCIDO, NO ACREDITA', { exact: true }).waitFor();
      assert.equal(await runner.getByRole('button', { name: 'CONTINUAR RECORRIDO', exact: true }).count(), 0);
      page!.once('dialog', dialog => dialog.accept());
      await runner.getByRole('button', { name: 'REPETIR PROTOCOLO LIMPIO', exact: true }).click();
      assert.equal(await runner.locator('[data-parameter-key="driverChanged"]').inputValue(), 'NO');
      summary.checks.push('Lab H confusor declarado → 100 método / INCONCLUSIVE no elegible → protocolo limpio nuevo');
    }
    if (exerciseDraftReload) {
      await runner.getByTestId('tomo01-experiment-run').click();
      await runner.locator('[data-run-condition="A"]').first().waitFor();
      const seed = await runner.getAttribute('data-protocol-seed');
      await page!.waitForTimeout(420); await page!.reload({ waitUntil: 'domcontentloaded' });
      await runner.waitFor();
      assert.equal(await runner.getAttribute('data-protocol-seed'), seed);
      assert.equal(await runner.locator('[data-run-condition="A"]').first().count(), 1);
      assert.match(await runner.getByTestId('tomo01-experiment-run').innerText(), /EJECUTAR B/);
      summary.checks.push('Draft de mesa: prefijo A + runHash + seed restaurados tras reload; siguiente brazo B');
    }
    let runs = await executeSequence(labId);
    if (exerciseFailure) {
      await fillExperimentRubric(labId, runs, true);
      await runner.getByTestId('tomo01-experiment-submit').click();
      await runner.getByTestId('tomo01-lab-result').getByText('85% · REFUERZO REQUERIDO', { exact: true }).waitFor();
      await runner.getByRole('button', { name: 'CORREGIR RÚBRICA · MISMAS CORRIDAS', exact: true }).click();
      assert.equal(await runner.locator('[data-run-condition="A2"]').first().count(), 1, 'rubric retry preserves controlled runs');
      summary.checks.push('Lab A efecto incorrecto → crítico FAILED pese a 85% → misma secuencia controlada → recuperación');
    }
    await fillExperimentRubric(labId, runs);
    await runner.getByTestId('tomo01-experiment-submit').click();
    await runner.getByTestId('tomo01-lab-result').getByText('100% · PASSED', { exact: true }).waitFor();
    sealedLabRuns.set(lab.moduleCode, runs);
    if (lab.moduleCode === 'I') {
      assert.equal(new Set(runs.map(run => Number(run.metrics.p95Ms))).size, 4, 'MULTI_ARM UI must execute distinct A/B/C/A2 metrics');
      assert.ok(Number(runs.find(run => run.condition === 'B')!.metrics.p95Ms) < Number(runs.find(run => run.condition === 'A')!.metrics.p95Ms));
      summary.checks.push('Lab I MULTI_ARM UI ejecuta A/B/C/A2 con parámetros y métricas diferenciadas');
    }
    summary.labs.push(labId);
  };

  // Complete every activity through the actual UI and Continue buttons.
  for (let index = 0; index < TOMO01_JOURNEY.length; index += 1) {
    const step = TOMO01_JOURNEY[index];
    if (step.kind === 'LESSON') {
      await completeLesson(step.activityId, index === 0, index === 2);
      await page.getByRole('button', { name: 'SIGUIENTE ACTIVIDAD', exact: true }).click();
    } else if (step.kind === 'LAB') {
      await completeLab(step.activityId, step.moduleCode === 'A', step.moduleCode === 'B', step.moduleCode === 'H');
      await page.locator(`[data-testid="tomo01-lab-runner"][data-lab-id="${step.activityId}"]`).getByRole('button', { name: 'CONTINUAR RECORRIDO', exact: true }).click();
    } else if (step.kind === 'EXAM') {
      await page.locator('[data-testid="tomo01-exam-gate"]').waitFor();
      assert.match(await page.locator('[data-testid="tomo01-exam-gate"]').innerText(), /18\/18[\s\S]*9\/9/);
      break;
    } else throw new Error(`Unexpected step before exam: ${step.kind}`);
    if (index % 6 === 5) console.log(`[Academy E2E] ${index + 1} actividades recorridas`);
  }
  assert.equal(summary.lessons.length, 18); assert.equal(summary.labs.length, 9);
  summary.checks.push('18 estudios + 18 checks + 18 aplicaciones + 9 experimentos completados por UI en BEGINNER, todos PASSED 100');

  // Passport readiness via explicit justified UNKNOWN, never fabricated measurements.
  await academy.getByRole('button', { name: /PASAPORTE V2 ·/ }).click();
  const editor = page.locator('[data-testid="technical-passport-v2-editor"]');
  await editor.waitFor();
  await editor.getByRole('button', { name: /Evidencias \(/ }).click();
  await editor.getByPlaceholder(/Preview Linux sin agente/).fill('Chromium E2E Linux sin agente Windows físico; todos los campos no observados permanecen UNKNOWN.');
  await editor.getByRole('button', { name: /JUSTIFICAR CAMPOS VACÍOS/ }).click();
  await editor.getByText('READY FOR SIMULATED HANDOFF', { exact: true }).waitFor();
  await page.keyboard.press('Escape'); await editor.waitFor({ state: 'detached' });
  summary.checks.push('Pasaporte V2: UNKNOWN justificado → READY, sin machineId físico');

  // Actual 18-question bank exam, including any sequence/multi-select items selected by the live seed.
  await page.locator('[data-testid="tomo01-exam-gate"]').getByRole('button', { name: 'INICIAR EXAMEN INTEGRAL', exact: true }).click();
  await page.locator('[data-testid="education-exam-workspace"]').waitFor();
  await page.evaluate(`(() => {
    const now = ${JSON.stringify(deterministicExam.now)};
    const uuid = ${JSON.stringify(deterministicExam.uuid)};
    window.__evoExamEntropyRestore = {
      now: Date.now,
      randomUUIDDescriptor: Object.getOwnPropertyDescriptor(window.crypto, 'randomUUID'),
    };
    Date.now = function () { return now; };
    Object.defineProperty(window.crypto, 'randomUUID', { configurable: true, value: function () { return uuid; } });
  })()`);
  try {
    await page.getByRole('button', { name: 'COMENZAR EXAMEN FINAL', exact: true }).click();
    await page.locator('[data-testid="exam-current-question"]').waitFor();
  } finally {
    await page.evaluate(() => {
      const target = window as any;
      const restore = target.__evoExamEntropyRestore;
      Date.now = restore.now;
      if (restore.randomUUIDDescriptor) Object.defineProperty(window.crypto, 'randomUUID', restore.randomUUIDDescriptor);
      else Reflect.deleteProperty(window.crypto, 'randomUUID');
      delete target.__evoExamEntropyRestore;
    });
  }
  const readSequenceOrder = () => page!.evaluate('Array.from(document.querySelectorAll(\'[data-testid="exam-current-question"] [data-sequence-step-id]\'), node => node.getAttribute(\'data-sequence-step-id\'))') as Promise<string[]>;
  for (let index = 0; index < 18; index += 1) {
    const card = page.locator('[data-testid="exam-current-question"]');
    await card.waitFor();
    const questionId = (await card.getAttribute('data-question-id'))!;
    const question = TOMO_01_EXAM_BANK.questions.find(item => item.id === questionId);
    assert.ok(question, `Unknown live exam question ${questionId}`);
    assert.ok(!summary.examQuestionIds.includes(questionId), `Duplicate exam question ${questionId}`);
    summary.examQuestionIds.push(questionId);
    if (question.type === 'SEQUENCE') {
      const expected = [...question.sequenceSteps!].sort((a, b) => a.correctIndex - b.correctIndex).map(step => step.id);
      const initial = await readSequenceOrder();
      assert.ok(Array.isArray(initial) && initial.length === expected.length, `${questionId} sequence DOM readable`);
      await page.getByText(`${index}/18 respondidas`, { exact: true }).waitFor();
      await page.getByRole('button', { name: `Revisar (${index})`, exact: true }).waitFor();
      assert.notDeepEqual(initial, expected, `${questionId} must start unsolved`);
      if (summary.sequenceQuestionIds.length === 0) await page.screenshot({ path: path.join(output, 'tomo01-exam-sequence-initial.png'), fullPage: true });
      for (let target = 0; target < expected.length; target += 1) {
        let current = await readSequenceOrder();
        while (current[target] !== expected[target]) {
          const from = current.indexOf(expected[target]);
          assert.ok(from > target, `Cannot order ${questionId}: ${current.join(',')}`);
          await card.locator(`[data-sequence-step-id="${expected[target]}"]`).getByTitle('Subir paso').click();
          current = await readSequenceOrder();
        }
      }
      const solved = await readSequenceOrder();
      assert.deepEqual(solved, expected, `${questionId} UI reorder`);
      await page.getByText(`${index + 1}/18 respondidas`, { exact: true }).waitFor();
      summary.sequenceQuestionIds.push(questionId);
    } else {
      const correct = question.options!.filter(option => option.isCorrect).map(option => option.id);
      assert.ok(correct.length > 0, questionId);
      for (const optionId of correct) await card.locator(`[data-option-id="${optionId}"]`).click();
    }
    if (index < 17) await page.getByRole('button', { name: 'Siguiente', exact: true }).click();
    else await page.getByRole('button', { name: 'Revisar y Entregar', exact: true }).click();
  }
  await page.getByText('¡Completaste todas las preguntas!', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'CONFIRMAR Y ENTREGAR AHORA', exact: true }).click();
  await page.getByText('18 de 18 correctas', { exact: true }).waitFor();
  assert.deepEqual(summary.examQuestionIds, deterministicExam.questionIds, 'live exam must match the pinned seed');
  assert.deepEqual([...summary.sequenceQuestionIds].sort(), [...REQUIRED_SEQUENCE_IDS].sort(), 'all three SEQUENCE types exercised in Chromium');
  const storedExam = await page.evaluate(() => JSON.parse(localStorage.getItem('evo_labs_exam_history_tomo-01') || '[]')[0]);
  assert.equal(storedExam.attemptSeed, deterministicExam.seed);
  const examEvidence = examAttemptEvidence(storedExam, EVO_CURRICULUM);
  assert.equal(examEvidence.status, 'PASSED'); assert.equal(examEvidence.artifact?.replayVerified, true);
  await page.getByRole('button', { name: 'Volver a Academy · revisar Capstone', exact: true }).click();
  await page.locator('[data-testid="tomo01-capstone-runner"]').waitFor();
  summary.checks.push(`Examen bancario real UI: 18 ítems únicos (${summary.examQuestionIds.filter(id => TOMO_01_EXAM_BANK.questions.find(q => q.id === id)?.type === 'SEQUENCE').length} SEQUENCE), 100%, replay OK y retorno examOrigin → Capstone`);

  const openCompletionFromIndex = async () => {
    await page!.goto(`${baseUrl}/?view=index`, { waitUntil: 'domcontentloaded' });
    await page!.getByRole('button', { name: 'VER CONSTANCIA DE COMPRENSIÓN →', exact: true }).click();
    await page!.getByRole('heading', { name: /BASE TÉCNICA E INTERACTIVA COMPLETADA/ }).waitFor();
    await page!.getByText(/COMPREHENSION_ONLY/).first().waitFor();
  };
  // V2 exam is sufficient to resume Academy even when the seven classic reading flags are untouched.
  assert.equal(await page.evaluate(() => Object.keys(localStorage).filter(key => /chapter.*complete|completed.*chapter/i.test(key)).length), 0);
  await openCompletionFromIndex();
  await page.getByRole('button', { name: /2\. CONTINUAR ACADEMY V2/ }).click();
  await academy.waitFor(); assert.equal(await academy.getAttribute('data-tomo02-unlocked'), 'false');
  await page.goto(`${baseUrl}/?view=world`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Examen V2 aprobado · completá los gates de Academy', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'CONTINUAR MISIÓN', exact: true }).click();
  await academy.waitFor(); assert.equal(await academy.getAttribute('data-tomo02-unlocked'), 'false');
  await page.goto(`${baseUrl}/?view=world`, { waitUntil: 'domcontentloaded' });
  await page.locator('nav[aria-label="Navegación principal del campus"]').getByRole('button', { name: 'TOMOS', exact: true }).click();
  await page.getByText(/0 de 7 capítulos \(EXAMEN V2 APROBADO · ACADEMY EN CURSO\)/).waitFor();
  await page.getByRole('button', { name: 'COMPLETAR GATES ACADEMY →', exact: true }).click();
  await academy.waitFor(); assert.equal(await academy.getAttribute('data-tomo02-unlocked'), 'false');
  await page.goto(`${baseUrl}/?view=learning&tab=academy&activity=project:tomo-01-integral`, { waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="tomo01-capstone-runner"]').waitFor();
  summary.checks.push('Examen V2 sin flags de lectura clásica: Completion → Academy, Home → Academy y Biblioteca → Academy; Tomo 02 sigue cerrado');

  const capstone = page.locator('[data-testid="tomo01-capstone-runner"]');
  assert.equal(await capstone.getAttribute('data-capstone-version'), '2');
  await capstone.getByText('9/9 Labs · 1/1 examen', { exact: true }).waitFor();
  const choose = async (value: string) => capstone.locator(`input[type="radio"][value="${value}"]`).check();
  await choose('CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS');
  for (const [index, id] of TOMO01_CAPSTONE_CAUSAL_SEQUENCE.entries()) await capstone.getByLabel(`Paso causal ${index + 1}`).selectOption(id);
  for (const id of TOMO01_CAPSTONE_INVALIDATOR_IDS) await capstone.locator(`input[data-invalidator-id="${id}"]`).check();
  await choose('CONTROLLED_CONTRADICTION');
  const labIRuns = sealedLabRuns.get('I')!;
  const metric = (condition: string) => Number(labIRuns.find(run => run.condition === condition)!.metrics.p95Ms);
  const readout = { baselineP95Ms: metric('A'), proxyP95Ms: metric('B'), ramP95Ms: metric('C'), returnP95Ms: metric('A2'), acceptanceP95Ms: Number(labIRuns[0].parameters.acceptanceP95Ms), retestSamples: Math.min(...labIRuns.map(run => run.sampleCount)) };
  for (const [key, label] of [['baselineP95Ms', 'A · baseline p95'], ['proxyP95Ms', 'B · proxy p95'], ['ramP95Ms', 'C · 32 GiB p95'], ['returnP95Ms', 'A2 · retorno p95'], ['acceptanceP95Ms', 'Criterio de aceptación p95'], ['retestSamples', 'Réplicas por brazo']] as const) {
    await capstone.getByLabel(label, { exact: true }).fill(String(readout[key]));
  }
  const arm = expectedTomo01CapstoneArm(readout);
  await choose(arm.recommended); await choose(arm.secondary); await choose('PRESERVE_AND_VERIFY');
  await choose('SNAPSHOT_AND_BASE_PROFILE'); await choose('BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS');
  for (const id of TOMO01_CAPSTONE_HANDOFF_IDS) await capstone.locator(`input[data-handoff-id="${id}"]`).check();
  await capstone.getByRole('checkbox', { name: /Declaro que esta integración/ }).check();
  // Empty optional note proves structure/readout, not prose length or keywords, drives verification.
  await capstone.getByRole('button', { name: 'ENTREGAR Y VERIFICAR CAPSTONE V2', exact: true }).click();
  await capstone.locator('[data-testid="tomo01-capstone-result"]').getByText('100/100 · VERIFIED · SIMULATION_VALIDATED', { exact: true }).waitFor();
  await page.getByTestId('tomo01-open-transition').click();
  const transition = page.locator('[data-testid="tomo01-transition-panel"]');
  await transition.waitFor();
  await transition.getByText('PASSED · SIMULATION_VALIDATED', { exact: true }).waitFor();
  assert.equal(await academy.getAttribute('data-tomo02-unlocked'), 'true');
  assert.equal(await transition.getByRole('button', { name: 'ENTRAR AL TOMO 02 · WINDOWS', exact: true }).isEnabled(), true);
  await page.screenshot({ path: path.join(output, 'tomo01-transition-passed.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 }); await noOverflow(page, 'Academy transition mobile'); await page.setViewportSize({ width: 1440, height: 1000 });

  const downloadPromise = page.waitForEvent('download');
  await transition.getByRole('button', { name: 'EXPORTAR HANDOFF LOCAL', exact: true }).click();
  const download = await downloadPromise;
  const handoffPath = path.join(output, 'EVO-Tomo01-handoff.json'); await download.saveAs(handoffPath);
  const handoff = JSON.parse(fs.readFileSync(handoffPath, 'utf8'));
  assert.equal(handoff.tomo02Unlocked, true); assert.equal(handoff.outcomeScope, 'SIMULATION_VALIDATED');
  assert.equal(handoff.counts.lessonsPassed, 18); assert.equal(handoff.counts.labsPassed, 9); assert.equal(handoff.counts.competenciesDemonstrated, 12);
  assert.equal(handoff.passport.identity.machineId, null);
  const skipLinkState = await page.locator('.evo-skip-link').evaluate(node => ({ focused: document.activeElement === node, top: getComputedStyle(node).top }));
  assert.deepEqual(skipLinkState, { focused: false, top: '-80px' });
  await page.goto(`${baseUrl}/?view=learning&tab=academy&activity=project:tomo-01-integral`, { waitUntil: 'domcontentloaded' });
  const verifiedCapstone = page.locator('[data-testid="tomo01-capstone-runner"]');
  await verifiedCapstone.getByRole('button', { name: 'PROGRESAR AL TOMO 02 · WINDOWS', exact: true }).click();
  await page.locator('[data-testid="tomo02-cover"]').waitFor();
  await page.goto(`${baseUrl}/?view=learning&tab=paths&module=module:tomo-02`, { waitUntil: 'domcontentloaded' });
  const tomo02Unit = page.locator('[data-unit-id="unit:tomo-02:03"]');
  await tomo02Unit.locator('[data-lesson-id]').first().click();
  await page.locator('[data-testid="lesson-view"] button[data-source-kind="CHAPTER"][data-source-id="unit:tomo-02:03"]').click();
  const tomo02Reader = page.locator('[data-testid="tomo02-module-reader"]');
  await tomo02Reader.waitFor(); assert.equal(await tomo02Reader.getAttribute('data-chapter-id'), 'm03');
  assert.match((await tomo02Reader.innerText()).toUpperCase(), /MEMORIA/);
  await page.goto(`${baseUrl}/?view=learning&tab=academy&activity=transition:tomo-02`, { waitUntil: 'domcontentloaded' });
  await transition.waitFor();
  summary.checks.push('Capstone V2 restaurado: PROGRESAR abre portada y lector Tomo 02 m03; skip-link permanece oculto sin foco');


  const profile = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), `${EVO_LEARNING_STORAGE_KEY}:E2E_OWNER`);
  const project = EVO_CURRICULUM.projects.find(item => item.id === 'project:tomo-01-integral')!;
  const studyEvidence = profile.evidence.filter((item: any) => item.kind === 'LESSON_COMPLETION' && item.status === 'COMPLETED');
  const checkEvidence = profile.evidence.filter((item: any) => item.kind === 'LESSON_CHECK' && item.activityId.endsWith(':check') && item.status === 'PASSED');
  const appliedEvidence = profile.evidence.filter((item: any) => item.kind === 'LESSON_CHECK' && item.activityId.endsWith(':applied') && item.status === 'PASSED');
  const labEvidence = profile.evidence.filter((item: any) => item.kind === 'PRACTICE_RESULT' && item.status === 'PASSED');
  const capstoneEvidence = profile.evidence.find((item: any) => item.kind === 'PROJECT_RESULT' && item.status === 'VERIFIED');
  assert.equal(studyEvidence.length, 18); assert.equal(checkEvidence.length, 18); assert.equal(appliedEvidence.length, 18); assert.equal(labEvidence.length, 9); assert.ok(capstoneEvidence);
  for (const item of checkEvidence) assert.equal(replayTomo01LessonCheck(item, EVO_CURRICULUM.lessons.find(lesson => `${lesson.id}:check` === item.activityId)!).valid, true);
  for (const item of appliedEvidence) assert.equal(replayTomo01LessonApplied(item, EVO_CURRICULUM.lessons.find(lesson => `${lesson.id}:applied` === item.activityId)!).valid, true);
  for (const item of labEvidence) assert.equal(replayTomo01LabExperimentEvidence(item).valid, true);
  assert.equal(replayTomo01CapstoneV2Evidence(capstoneEvidence, project, [...profile.evidence, examEvidence]).valid, true);
  summary.checks.push('Capstone V2 UI VERIFIED 100 → 12/12 → Tomo 02 + handoff JSON + replay de toda evidencia persistida + mobile');

  await openCompletionFromIndex();
  await page.getByRole('button', { name: /2\. CONTINUAR A LA BIBLIOTECA/ }).click();
  await page.getByText(/\(ACADEMY V2 · SIMULATION_VALIDATED\)/).waitFor();
  await page.getByRole('button', { name: 'VER CIERRE ACADEMY →', exact: true }).click();
  await academy.waitFor(); assert.equal(await academy.getAttribute('data-tomo02-unlocked'), 'true');
  await page.goto(`${baseUrl}/?view=world`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Academy V2 validada en simulación · Tomo 02 habilitado', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'CONTINUAR MISIÓN', exact: true }).click();
  await page.locator('[data-testid="tomo02-cover"]').waitFor();
  summary.checks.push('Handoff íntegro propaga a Completion/Biblioteca/Home: VER CIERRE Academy y CONTINUAR MISIÓN abre Tomo 02');

  await page.goto(`${baseUrl}/?view=progreso`, { waitUntil: 'domcontentloaded' });
  await page.getByText('MI EVO // PROGRESO Y EVIDENCIAS', { exact: true }).waitFor();
  await page.getByText('18/18 lecciones · 9/9 labs', { exact: true }).waitFor();
  await page.getByText('VALIDADAS · REAL: 0', { exact: true }).waitFor();
  await page.getByText('DEMOSTRADAS · SIM: 12', { exact: true }).waitFor();
  await page.getByText(/CONTINUAR AL TOMO 02 · LA BIBLIA NEGRA DE WINDOWS/).waitFor();
  assert.equal(await page.getByText('APROBADO (≥70%)', { exact: true }).count(), 0);
  await page.getByRole('button', { name: 'ABRIR FRONTERA TOMO 02 →', exact: true }).click();
  await academy.waitFor();
  await transition.getByText('PASSED · SIMULATION_VALIDATED', { exact: true }).waitFor();
  assert.equal(new URL(page.url()).searchParams.get('activity'), 'transition:tomo-02');
  await page.goto(`${baseUrl}/?view=progreso`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'ABRIR EXPEDIENTE TÉCNICO →', exact: true }).click();
  const dossier = page.getByRole('dialog', { name: 'Expediente técnico EVO' });
  await dossier.getByText('TOMO 01 V2 // EXPEDIENTE LOCAL RECOMPUTADO', { exact: true }).waitFor();
  const dossierDownloadPromise = page.waitForEvent('download');
  await dossier.getByRole('button', { name: 'JSON', exact: true }).click();
  const dossierDownload = await dossierDownloadPromise;
  const dossierPath = path.join(output, 'EVO-technical-identity-v2.json'); await dossierDownload.saveAs(dossierPath);
  const dossierExport = JSON.parse(fs.readFileSync(dossierPath, 'utf8'));
  assert.equal(dossierExport.format, 'EVO_TECHNICAL_IDENTITY_V2');
  assert.equal(dossierExport.authority, 'LOCAL_USER_CONTROLLED_NOT_SERVER_VERIFIED');
  assert.equal(dossierExport.profile.metricsSummary.completedLabsCount, 9);
  assert.equal(dossierExport.profile.metricsSummary.verifiedCapabilities, 0);
  assert.equal(dossierExport.profile.acreditaciones[0].outcomeScope, 'SIMULATION_VALIDATED');
  assert.ok(!JSON.stringify(dossierExport).includes('16GB RAM'));
  await dossier.getByRole('button', { name: 'Exámenes (1)', exact: true }).click();
  await dossier.getByText('PASSED · COMPREHENSION_ONLY', { exact: true }).waitFor();
  await dossier.getByRole('button', { name: 'Acreditaciones (1)', exact: true }).click();
  await dossier.getByText(/Estado de requisitos · alcance SIMULATION_VALIDATED/).waitFor();
  await page.keyboard.press('Escape');
  await dossier.waitFor({ state: 'hidden' });
  summary.checks.push('Mi EVO + Dossier V2: 12 SIMULATED/0 REAL, examen COMPREHENSION_ONLY, JSON local sin defaults y Escape accesible');

  // A schema-valid but altered score must revoke the visible unlock on reload.
  await page.evaluate(key => {
    const value = JSON.parse(localStorage.getItem(key)!);
    const lab = value.evidence.find((item: any) => item.kind === 'PRACTICE_RESULT' && item.status === 'PASSED');
    lab.scorePct = 20; localStorage.setItem(key, JSON.stringify(value));
  }, `${EVO_LEARNING_STORAGE_KEY}:E2E_OWNER`);
  await page.goto(`${baseUrl}/?view=learning&tab=academy&activity=transition:tomo-02`, { waitUntil: 'domcontentloaded' });
  await academy.waitFor();
  assert.equal(await academy.getAttribute('data-tomo02-unlocked'), 'false');
  await transition.waitFor();
  await transition.getByText('Tomo 02 permanece bloqueado', { exact: true }).waitFor();
  assert.equal(await transition.getByRole('button', { name: 'ENTRAR AL TOMO 02 · WINDOWS', exact: true }).isDisabled(), true);
  await page.screenshot({ path: path.join(output, 'tomo01-tamper-revoked.png'), fullPage: true });
  summary.checks.push('Tamper de score en localStorage + reload: replay rechaza y revoca Tomo 02/capstone');
  await page.goto(`${baseUrl}/?view=world`, { waitUntil: 'domcontentloaded' });
  await page.getByText('Examen V2 aprobado · completá los gates de Academy', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'CONTINUAR MISIÓN', exact: true }).click();
  await academy.waitFor(); assert.equal(await academy.getAttribute('data-tomo02-unlocked'), 'false');
  await openCompletionFromIndex();
  await page.getByRole('button', { name: /2\. CONTINUAR ACADEMY V2/ }).waitFor();
  await page.goto(`${baseUrl}/?view=progreso`, { waitUntil: 'domcontentloaded' });
  await page.getByText('18/18 lecciones · 8/9 labs', { exact: true }).waitFor();
  assert.equal(await page.getByText(/CONTINUAR AL TOMO 02 · LA BIBLIA NEGRA DE WINDOWS/).count(), 0);
  await page.getByRole('button', { name: 'ABRIR EXPEDIENTE TÉCNICO →', exact: true }).click();
  const revokedDossier = page.getByRole('dialog', { name: 'Expediente técnico EVO' });
  await revokedDossier.getByRole('button', { name: 'Acreditaciones (0)', exact: true }).click();
  await revokedDossier.getByText('PENDIENTE', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  summary.checks.push('Tras tamper: Home, Completion, Mi EVO y Dossier revocan el cierre aunque el examen V2 íntegro siga aprobado');

  await page.goto(`${baseUrl}/?view=learning&tab=academy&activity=project:tomo-01-integral`, { waitUntil: 'domcontentloaded' });
  await academy.getByRole('button', { name: /Intermedio autónomo/ }).click();
  assert.equal(await academy.getAttribute('data-tomo02-unlocked'), 'false');
  const revokedCapstone = page.locator('[data-testid="tomo01-capstone-runner"]');
  await revokedCapstone.getByText('100/100 · SUBMITTED · PENDING_VALIDATION', { exact: true }).waitFor();
  await revokedCapstone.getByText(/VERIFIED queda revocado/).waitFor();
  assert.equal(await revokedCapstone.getByLabel('Evidencia Lab I').inputValue(), '');
  summary.checks.push('Capstone V2 revocado permanece visible tras reload como PENDING_VALIDATION y desenlaza el Lab alterado');
  await page.waitForTimeout(400);
  await page.evaluate(key => {
    const value = JSON.parse(localStorage.getItem(key)!);
    value.journey.tomo01.drafts['project:tomo-01-integral'].payload.submission.causalSequence = null;
    localStorage.setItem(key, JSON.stringify(value));
  }, `${EVO_LEARNING_STORAGE_KEY}:E2E_OWNER`);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('[data-testid="tomo01-capstone-runner"]').waitFor();
  assert.equal(await page.getByLabel('Paso causal 1').inputValue(), 'WINDOWS_COMMIT_BUDGET');
  summary.checks.push('Draft Capstone corrupto (causalSequence=null) se descarta sin pageerror ni promover evidencia');


  // Canonical tool deep links, aliases, CSV provenance and RAM draft/result separation.
  await page.goto(`${baseUrl}/?tool=med-frametime-analyzer`, { waitUntil: 'domcontentloaded' });
  const analyzer = page.getByTestId('tomo01-frametime-analyzer');
  await analyzer.waitFor();
  await analyzer.getByRole('button', { name: 'CSV PEGADO', exact: true }).click();
  await analyzer.getByRole('alert').filter({ hasText: /al menos 30 cuadros/ }).waitFor();
  const csvValues = Array.from({ length: 120 }, (_, index) => index >= 118 ? 40 + index - 118 : 8 + (index % 5) / 10);
  const csvText = `"Application";"MsBetweenPresents"\n${csvValues.map(value => `"e2e.exe";"${String(value).replace('.', ',')}"`).join('\n')}`;
  await analyzer.getByLabel('Serie CSV de frametimes').fill(csvText);
  const expectedFrames = summarizeFrametimeSeries(csvValues)!;
  await page.waitForFunction(() => (document.querySelector('[data-frametime-stat="N"]')?.textContent || '').includes('120'));
  assert.match(await analyzer.locator('[data-frametime-stat="1% Low"]').innerText(), new RegExp(expectedFrames.onePercentLowFps.toFixed(2).replace('.', '\\.')));
  assert.match(await analyzer.locator('[data-frametime-stat="P99 frametime"]').innerText(), new RegExp(expectedFrames.p99FrametimeMs.toFixed(3).replace('.', '\\.')));
  await analyzer.locator('figure').getByText('USER_REPORTED', { exact: true }).waitFor();
  const frameDownloadPromise = page.waitForEvent('download');
  await analyzer.getByRole('button', { name: 'EXPORTAR JSON + SERIE', exact: true }).click();
  const frameDownload = await frameDownloadPromise; const framePath = path.join(output, 'EVO-frametime-user-series.json'); await frameDownload.saveAs(framePath);
  const frameArtifact = JSON.parse(fs.readFileSync(framePath, 'utf8'));
  assert.equal(frameArtifact.sourceMode, 'USER_REPORTED'); assert.equal(frameArtifact.presentMonExecuted, false); assert.equal(frameArtifact.physicalWindowsHardwareValidated, false);
  assert.equal(frameArtifact.summary.onePercentLowFps, expectedFrames.onePercentLowFps);
  await analyzer.getByLabel('Serie CSV de frametimes').fill(csvText.replace(/"41"$/, '"41'));
  await analyzer.getByRole('alert').waitFor();
  assert.equal(await analyzer.getByRole('button', { name: 'EXPORTAR JSON + SERIE', exact: true }).isDisabled(), true);
  await page.setViewportSize({ width: 390, height: 844 }); await noOverflow(page, 'Frametime analyzer mobile');
  await analyzer.getByRole('button', { name: 'SERIE SINTÉTICA', exact: true }).click();
  await page.screenshot({ path: path.join(output, 'tomo01-frametime-analyzer-mobile.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  summary.tools.push('?tool=med-frametime-analyzer + CSV ;/comillas/coma decimal + 1% Low/P99 + USER_REPORTED + JSON + error fail-closed + mobile');

  await page.goto(`${baseUrl}/?tool=hw-04`, { waitUntil: 'domcontentloaded' });
  let ramDialog = page.getByRole('dialog', { name: 'Calculador teórico de latencia RAM' });
  await ramDialog.waitFor();
  await ramDialog.getByLabel('Tasa RAM numérica (MT/s)').fill('6400');
  await ramDialog.getByLabel('CAS latency numérica').fill('32');
  await ramDialog.getByRole('button', { name: 'GUARDAR EN EXPEDIENTE V2', exact: true }).click();
  await ramDialog.getByText(/DERIVED, no acredita Lab C por sí solo/).waitFor();
  await page.waitForTimeout(400);
  await page.keyboard.press('Escape'); await ramDialog.waitFor({ state: 'detached' });
  const ramCoexistence = await page.evaluate(key => {
    const profile = JSON.parse(localStorage.getItem(key)!);
    const draft = profile.journey.tomo01.drafts['practice:tomo-01:memory-bandwidth-pressure'].payload;
    return { protocolSeed: draft.protocolSeed, ramToolDraft: draft.ramToolDraft, ramResults: profile.evidence.filter((item: any) => item.kind === 'DIAGNOSTIC_RESULT' && item.artifact?.toolId === 'med-latency-calc'), passedC: profile.evidence.filter((item: any) => item.activityId === 'practice:tomo-01:memory-bandwidth-pressure' && item.status === 'PASSED') };
  }, `${EVO_LEARNING_STORAGE_KEY}:E2E_OWNER`);
  assert.ok(ramCoexistence.protocolSeed); assert.equal(ramCoexistence.ramToolDraft.freq, 6400); assert.equal(ramCoexistence.ramToolDraft.cl, 32);
  assert.equal(ramCoexistence.ramResults.length, 1); assert.equal(ramCoexistence.ramResults[0].scorePct, null); assert.equal(ramCoexistence.ramResults[0].artifact.accreditsPractice, false); assert.equal(ramCoexistence.passedC.length, 1);
  await page.goto(`${baseUrl}/?tool=med-latency-calc`, { waitUntil: 'domcontentloaded' });
  ramDialog = page.getByRole('dialog', { name: 'Calculador teórico de latencia RAM' }); await ramDialog.waitFor();
  assert.equal(await ramDialog.getByLabel('Tasa RAM numérica (MT/s)').inputValue(), '6400');
  await ramDialog.getByText('Borrador RAM restaurado desde perfil V2.', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  summary.tools.push('Alias hw-04 → RAM; cálculo DERIVED score=null no acredita Lab C; ramToolDraft + protocolo coexisten y restauran tras reload');

  // Isolated Sector 00 bridge fixture: V2 handoff visible, RAM contrast and authority preservation.
  sectorContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  await sectorContext.addInitScript(entries => {
    localStorage.clear();
    for (const [key, value] of entries) localStorage.setItem(key, value);
    localStorage.setItem('evo_academia_intro_dismissed', 'true');
  }, sectorFixtureEntries);
  sectorPage = await sectorContext.newPage();
  sectorPage.setDefaultTimeout(15000);
  sectorPage.on('pageerror', error => pageErrors.push(error.message));
  await sectorPage.goto(`${baseUrl}/?fixture=sector00`, { waitUntil: 'domcontentloaded' });
  await sectorPage.getByRole('button', { name: 'PASAPORTE 001', exact: true }).click();
  const initialPassportDialog = sectorPage.getByRole('dialog', { name: /PASAPORTE WINDOWS EVO 001/ });
  const initialDocumentStatus = initialPassportDialog.getByTestId('sector00-document-status');
  await initialDocumentStatus.waitFor(); assert.equal(await initialDocumentStatus.innerText(), '4/14 REPORTADOS');
  const handoffPanel = sectorPage.getByTestId('sector00-passport-v2-handoff');
  await handoffPanel.waitFor();
  assert.match(await handoffPanel.innerText(), /Synthetic 8C CPU[\s\S]*16 GiB/);
  const ramAlert = sectorPage.getByTestId('sector00-ram-discrepancy');
  await ramAlert.waitFor();
  const ramText = await ramAlert.innerText();
  assert.match(ramText, /16 GiB \(AGENT_REPORTED\)/);
  assert.match(ramText, /32 GB DDR5 declarados en fixture.*USER_ENTERED/);
  await sectorPage.screenshot({ path: path.join(output, 'sector00-passport-ram-discrepancy.png'), fullPage: true });
  await sectorPage.getByRole('button', { name: 'ENTENDIDO / CONTINUAR', exact: true }).click();
  await sectorPage.getByRole('button', { name: 'INICIAR MISIÓN DE IDENTIDAD', exact: true }).click();
  await sectorPage.getByTestId('sector00-mission-v2-handoff').getByText(/4\/4 campos Windows/).waitFor();
  await sectorPage.locator('#sector00-mission-edition').fill('Windows 11 Enterprise declarado');
  await sectorPage.locator('#sector00-mission-systemDrive').fill('C:');
  await sectorPage.locator('#sector00-mission-windowsPath').fill('C:\\Windows');
  await sectorPage.locator('#sector00-mission-userProfile').fill('C:\\Users\\E2E');
  await sectorPage.locator('#sector00-mission-accountType').fill('Cuenta Local declarada');
  await sectorPage.locator('#sector00-mission-privilege').fill('Administrador declarado');
  await sectorPage.getByRole('button', { name: 'GUARDAR PASAPORTE WINDOWS EVO 001', exact: true }).click();
  await sectorPage.getByText(/Pasaporte guardado con discrepancia:.*conservó AGENT_REPORTED en edition/).waitFor();
  assert.equal(await sectorPage.locator('#sector00-mission-edition').inputValue(), 'Windows 11 Enterprise declarado', 'rejected declaration stays visible for contrast');
  assert.equal(await sectorPage.getByLabel('Procedencia de 1. EDICIÓN DE WINDOWS').inputValue(), 'USER_DECLARED');
  const savedSectorV2 = await sectorPage.evaluate(key => JSON.parse(localStorage.getItem(key)!), TECHNICAL_PASSPORT_V2_KEY);
  assert.equal(savedSectorV2.inventory.os.caption, 'Windows 11 Pro');
  assert.equal(savedSectorV2.evidenceMap['inventory.os.caption'].provenance, 'AGENT_REPORTED');
  assert.ok(savedSectorV2.discrepancies.some((item: any) => item.path === 'inventory.os.caption' && item.candidateValue === 'Windows 11 Enterprise declarado'));
  assert.equal(savedSectorV2.inventory.memory.totalBytes, 16 * 1024 ** 3);
  assert.ok(savedSectorV2.discrepancies.some((item: any) => item.path === 'inventory.memory.declared_vs_totalBytes'));
  await sectorPage.setViewportSize({ width: 390, height: 844 }); await noOverflow(sectorPage, 'Sector 00 mission mobile');
  await sectorPage.screenshot({ path: path.join(output, 'sector00-mission-authority-mobile.png'), fullPage: true });
  await sectorPage.getByRole('button', { name: 'VOLVER AL SECTOR', exact: true }).click();
  await sectorPage.getByRole('button', { name: 'PASAPORTE 001', exact: true }).click();
  const authoritativeDialog = sectorPage.getByRole('dialog', { name: /PASAPORTE WINDOWS EVO 001/ });
  await authoritativeDialog.waitFor();
  assert.equal(await authoritativeDialog.getByTestId('sector00-document-status').innerText(), '4/14 REPORTADOS');
  const editionValue = authoritativeDialog.getByText('Windows 11 Pro', { exact: true });
  await editionValue.waitFor();
  const editionCard = editionValue.locator('xpath=ancestor::div[contains(@class,"p-3.5")][1]');
  assert.match(await editionCard.innerText(), /Edición del SO[\s\S]*SYSTEM_REPORTED[\s\S]*Windows 11 Pro/);
  await noOverflow(sectorPage, 'Sector 00 authoritative passport mobile');
  await sectorPage.keyboard.press('Escape');
  await authoritativeDialog.waitFor({ state: 'detached' });
  summary.sector00.push('Modal recibe Pasaporte V2: 16 GiB AGENT_REPORTED + discrepancia 32 GB USER_ENTERED visible');
  summary.sector00.push('Misión 00 hidrata 4/4 Windows; edición manual queda como discrepancia y no rebaja autoridad; baseline RAM intacto; mobile sin overflow');
  await sectorContext.close(); sectorContext = undefined;

  assert.deepEqual(pageErrors, [], `Browser page errors: ${pageErrors.join(' | ')}`);
  summary.checks.push('0 pageerror durante todo el recorrido');
  fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify({ ...summary, passed: true }, null, 2));
  console.log(`EVO_TOMO01_ACADEMY_BROWSER_OK checks=${summary.checks.length} lessons=${summary.lessons.length} labs=${summary.labs.length} exam=${summary.examQuestionIds.length} sequence=${summary.sequenceQuestionIds.length} tools=${summary.tools.length} sector00=${summary.sector00.length} output=${output}`);
} catch (error) {
  if (page) await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => {});
  if (sectorPage) await sectorPage.screenshot({ path: path.join(output, 'sector00-failure.png'), fullPage: true }).catch(() => {});
  fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify({ ...summary, passed: false, pageErrors, error: error instanceof Error ? error.stack : String(error) }, null, 2));
  throw error;
} finally {
  await sectorContext?.close(); await context?.close(); await browser.close(); await new Promise<void>(resolve => server.close(() => resolve()));
}
