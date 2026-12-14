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
import { replayTomo01LabEvidence } from '../src/education/tomo01/labEngine.ts';
import { replayTomo01LessonCheck } from '../src/education/tomo01/lessonCheckEngine.ts';
import { replayTomo01CapstoneEvidence } from '../src/education/tomo01/capstoneEngine.ts';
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
  checks: [] as string[], lessons: [] as string[], labs: [] as string[], examQuestionIds: [] as string[], sequenceQuestionIds: [] as string[], sector00: [] as string[], output,
};
const synthesis: Record<string, string> = {
  A: '500 GB equivalen a 465,66 GiB. Los 81 °C pertenecen al Twin simulado y la temperatura física permanece UNKNOWN hasta contar con sensor admisible.',
  B: 'El uso y la ocupación altos no garantizan GHz ni frecuencia de reloj sostenida: el límite térmico redujo throughput. En el retest con flujo restaurado se recuperó rendimiento.',
  C: 'El tCAS total parcial es teórico; 6400 MT/s implica mayor ancho de banda aunque CL y latencia varían. Committed alto exige revisar proceso, Available y pagefile sin confundirlos.',
  D: 'El promedio de la ventana es 46,95 FPS pero p95=40 ms en los percentiles. Hay compilación de shader y streaming con E/S de disco que explican pausas.',
  E: 'El patrón 4 KiB con IOPS da 102,4 MB/s. La copia sale de caché SLC sostenida; ante alerta SMART warning se prioriza backup, respaldo y copiar datos.',
  F: 'La bifurcación PCIe x8/x8 coincide con el manual y mediré con benchmark. Secure Boot capable con soporte no equivale a enabled: está deshabilitado off.',
  G: 'La captura suma 16 GiB. ConfiguredClockSpeed y clock del B1 quedan UNKNOWN. AdapterRAM no certifica VRAM y toda procedencia es SIMULATED del fixture.',
  H: 'La mediana baja de 111,5 s a 96 s, mejora 13,9%. El mecanismo térmico de temperatura y reloj se verifica con retest A5 control reproducido en clon SIMULATED; con driver confusor sería INCONCLUSO.',
  I: 'Comienzo con proxy y evalúo 32 GiB RAM como alternativa. Exijo p95≤2000 ms en 5 retests y réplicas. El alcance es SIMULATED y transfiere al Tomo 02 Windows kernel.',
};
function correctResponses(lab: Tomo01LabDefinition): Record<string, Tomo01LabResponse> {
  const scenario = createSimulatedLabScenario(lab);
  return Object.fromEntries(lab.tasks.map(task => [task.id, task.kind === 'NUMERIC'
    ? task.formulaKey === 'ramTotalGiB' ? Number(scenario.values.ramTotalBytes) / (1024 ** 3) : task.formulaKey === 'cpuThreads' ? Number(scenario.values.cpuThreads) : Number(task.expected)
    : task.kind === 'CHOICE' ? task.correctOptionId : task.kind === 'MULTI' ? [...task.correctOptionIds] : synthesis[lab.moduleCode]]));
}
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

  const completeLesson = async (lessonId: string, exerciseFailure = false) => {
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
      await runner.locator(`input[type="radio"][value="${wrong.id}"]`).check();
      await runner.getByRole('button', { name: 'VERIFICAR RESPUESTA', exact: true }).click();
      await runner.getByText('REFUERZO NECESARIO · TODAVÍA NO ACREDITA', { exact: true }).waitFor();
      await page!.getByTestId('tomo01-contextual-tutor').click();
      tutor = page!.getByRole('dialog', { name: 'Tutor EVO' });
      await tutor.getByTestId('tutor-suggested-review').getByText(lesson.knowledgeCheck!.remediation, { exact: true }).waitFor();
      await tutor.getByRole('button', { name: 'Cerrar Tutor EVO', exact: true }).click();
      await runner.getByRole('button', { name: 'REINTENTAR CHECK', exact: true }).click();
    }
    await runner.locator(`input[type="radio"][value="${lesson.knowledgeCheck!.correctOptionId}"]`).check();
    await runner.getByRole('button', { name: 'VERIFICAR RESPUESTA', exact: true }).click();
    await runner.getByText('PASSED · COMPRENSIÓN VERIFICADA POR REPLAY', { exact: true }).waitFor();
    if (exerciseFailure) {
      await page!.reload({ waitUntil: 'domcontentloaded' });
      const restored = page!.locator(`[data-testid="tomo01-lesson-runner"][data-lesson-id="${lessonId}"]`);
      await restored.waitFor(); await restored.getByText('CHECK APROBADO', { exact: true }).waitFor();
      assert.equal(await restored.getByRole('button', { name: 'SIGUIENTE ACTIVIDAD', exact: true }).count(), 1);
      summary.checks.push('Check FAILED → refuerzo → PASSED → persistencia tras reload');
    }
    summary.lessons.push(lessonId);
  };

  const fillLab = async (lab: Tomo01LabDefinition, wrong = false) => {
    const runner = page!.locator(`[data-testid="tomo01-lab-runner"][data-lab-id="${lab.id}"]`);
    const answers = correctResponses(lab);
    for (const task of lab.tasks) {
      const card = runner.locator(`[data-task-id="${task.id}"]`);
      if (task.kind === 'NUMERIC') await card.locator('input').fill(wrong ? '0' : String(answers[task.id]));
      else if (task.kind === 'TEXT') await card.locator('textarea').fill(wrong ? 'respuesta insuficiente' : String(answers[task.id]));
      else if (task.kind === 'CHOICE') {
        const option = wrong ? task.options.find(item => item.id !== task.correctOptionId)!.id : task.correctOptionId;
        await card.locator(`input[type="radio"][value="${option}"]`).check();
      } else {
        const selected = wrong ? [task.options.find(item => !task.correctOptionIds.includes(item.id))?.id || task.correctOptionIds[0]] : answers[task.id] as string[];
        for (const option of selected) await card.locator(`input[type="checkbox"][value="${option}"]`).check();
      }
    }
  };
  const completeLab = async (labId: string, exerciseFailure = false) => {
    const lab = getTomo01Lab(labId)!;
    const runner = page!.locator(`[data-testid="tomo01-lab-runner"][data-lab-id="${labId}"]`);
    await runner.waitFor();
    assert.equal(await runner.getAttribute('data-lab-mode'), 'SIMULATED');
    if (lab.moduleCode === 'G') {
      await runner.getByRole('button', { name: 'REAL · DATACORE', exact: true }).click();
      await runner.getByRole('alert').filter({ hasText: /No se pudo activar REAL/ }).waitFor();
      assert.equal(await runner.getAttribute('data-lab-mode'), 'SIMULATED');
      await runner.getByRole('button', { name: 'SIMULATED', exact: true }).click();
      summary.checks.push('Lab G REAL sin agente: fail-closed, permanece SIMULATED');
    } else assert.equal(await runner.getByRole('button', { name: 'REAL · DATACORE', exact: true }).count(), 0, `${lab.moduleCode} must not claim unsupported REAL instruments`);
    if (exerciseFailure) {
      await fillLab(lab, true);
      await runner.getByRole('button', { name: 'CALIFICAR Y SELLAR INTENTO', exact: true }).click();
      await runner.locator('[data-testid="tomo01-lab-result"]').getByText(/REFUERZO REQUERIDO/).waitFor();
      await runner.getByRole('button', { name: 'NUEVO INTENTO · NUEVA SEED', exact: true }).click();
      summary.checks.push('Lab A fallido → corrección visible → nueva seed → recuperación');
    }
    await fillLab(lab);
    await runner.getByRole('button', { name: 'CALIFICAR Y SELLAR INTENTO', exact: true }).click();
    await runner.locator('[data-testid="tomo01-lab-result"]').getByText('100% · PASSED', { exact: true }).waitFor();
    summary.labs.push(labId);
  };

  // Complete every activity through the actual UI and Continue buttons.
  for (let index = 0; index < TOMO01_JOURNEY.length; index += 1) {
    const step = TOMO01_JOURNEY[index];
    if (step.kind === 'LESSON') {
      await completeLesson(step.activityId, index === 0);
      await page.getByRole('button', { name: 'SIGUIENTE ACTIVIDAD', exact: true }).click();
    } else if (step.kind === 'LAB') {
      await completeLab(step.activityId, step.moduleCode === 'A');
      await page.locator(`[data-testid="tomo01-lab-runner"][data-lab-id="${step.activityId}"]`).getByRole('button', { name: 'CONTINUAR RECORRIDO', exact: true }).click();
    } else if (step.kind === 'EXAM') {
      await page.locator('[data-testid="tomo01-exam-gate"]').waitFor();
      assert.match(await page.locator('[data-testid="tomo01-exam-gate"]').innerText(), /18\/18[\s\S]*9\/9/);
      break;
    } else throw new Error(`Unexpected step before exam: ${step.kind}`);
    if (index % 6 === 5) console.log(`[Academy E2E] ${index + 1} actividades recorridas`);
  }
  assert.equal(summary.lessons.length, 18); assert.equal(summary.labs.length, 9);
  summary.checks.push('18 checks + 9 labs completados por UI en modo BEGINNER, todos PASSED 100');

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
  const choose = async (value: string) => capstone.locator(`input[type="radio"][value="${value}"]`).check();
  await choose('CPU_RAM_GPU_STORAGE_PLATFORM_WINDOWS'); await choose('RAM_COMMIT_PRESSURE');
  const resources = capstone.locator('fieldset').filter({ hasText: '3 · Elegí exactamente dos recursos' });
  await resources.locator('label').filter({ hasText: /^RAM$/ }).click();
  await resources.locator('label').filter({ hasText: /^STORAGE$/ }).click();
  await choose('PROXY_WORKFLOW'); await choose('COMPATIBLE_RAM_UPGRADE'); await choose('PRESERVE_AND_VERIFY');
  await capstone.getByLabel('Criterio de aceptación p95 (ms)').fill('2000');
  await capstone.getByLabel('Cantidad mínima de retests por condición').fill('5');
  await choose('SNAPSHOT_AND_BASE_PROFILE'); await choose('BOOT_TO_KERNEL_RESOURCE_DIAGNOSIS');
  await capstone.getByPlaceholder(/Defendé la decisión inicial/).fill('Para edición 4K en el timeline y streaming propongo proxy y RAM compatible. Conservo Pasaporte, evidencia, procedencia y UNKNOWN. Haré retest A/B con p95 y criterio de aceptación. El alcance es SIMULATED, no físico real, y continúa al Tomo 02 Windows kernel y drivers.');
  await capstone.getByRole('checkbox', { name: /Declaro que una decisión/ }).check();
  await capstone.getByRole('button', { name: 'ENTREGAR Y EVALUAR CAPSTONE', exact: true }).click();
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

  const profile = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), `${EVO_LEARNING_STORAGE_KEY}:E2E_OWNER`);
  const project = EVO_CURRICULUM.projects.find(item => item.id === 'project:tomo-01-integral')!;
  const checkEvidence = profile.evidence.filter((item: any) => item.kind === 'LESSON_CHECK' && item.status === 'PASSED');
  const labEvidence = profile.evidence.filter((item: any) => item.kind === 'PRACTICE_RESULT' && item.status === 'PASSED');
  const capstoneEvidence = profile.evidence.find((item: any) => item.kind === 'PROJECT_RESULT' && item.status === 'VERIFIED');
  assert.equal(checkEvidence.length, 18); assert.equal(labEvidence.length, 9); assert.ok(capstoneEvidence);
  for (const item of checkEvidence) assert.equal(replayTomo01LessonCheck(item, EVO_CURRICULUM.lessons.find(lesson => `${lesson.id}:check` === item.activityId)!).valid, true);
  for (const item of labEvidence) assert.equal(replayTomo01LabEvidence(item).valid, true);
  assert.equal(replayTomo01CapstoneEvidence(capstoneEvidence, project, [...profile.evidence, examEvidence]).valid, true);
  summary.checks.push('Capstone UI VERIFIED 100 → 12/12 → Tomo 02 + handoff JSON + replay de toda evidencia persistida + mobile');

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
  await page.getByText('18/18 checks · 9/9 labs', { exact: true }).waitFor();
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
  await page.getByText('18/18 checks · 8/9 labs', { exact: true }).waitFor();
  assert.equal(await page.getByText(/CONTINUAR AL TOMO 02 · LA BIBLIA NEGRA DE WINDOWS/).count(), 0);
  await page.getByRole('button', { name: 'ABRIR EXPEDIENTE TÉCNICO →', exact: true }).click();
  const revokedDossier = page.getByRole('dialog', { name: 'Expediente técnico EVO' });
  await revokedDossier.getByRole('button', { name: 'Acreditaciones (0)', exact: true }).click();
  await revokedDossier.getByText('PENDIENTE', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  summary.checks.push('Tras tamper: Home, Completion, Mi EVO y Dossier revocan el cierre aunque el examen V2 íntegro siga aprobado');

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
  console.log(`EVO_TOMO01_ACADEMY_BROWSER_OK checks=${summary.checks.length} lessons=${summary.lessons.length} labs=${summary.labs.length} exam=${summary.examQuestionIds.length} sequence=${summary.sequenceQuestionIds.length} sector00=${summary.sector00.length} output=${output}`);
} catch (error) {
  if (page) await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => {});
  if (sectorPage) await sectorPage.screenshot({ path: path.join(output, 'sector00-failure.png'), fullPage: true }).catch(() => {});
  fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify({ ...summary, passed: false, pageErrors, error: error instanceof Error ? error.stack : String(error) }, null, 2));
  throw error;
} finally {
  await sectorContext?.close(); await context?.close(); await browser.close(); await new Promise<void>(resolve => server.close(() => resolve()));
}
