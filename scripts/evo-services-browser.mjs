/** Real React + Chromium E2E for reversible service labs. HTTP responses are a TEST fixture, never Windows evidence. */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { chromium } from 'playwright';
import * as protocol from '../evo-agent/src/observabilityProtocol.ts';
import { syntheticDerivationEvidence, syntheticSampleProvenance } from './observabilityEvidenceFixture.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const output = process.env.EVO_SERVICES_BROWSER_OUTPUT || fs.mkdtempSync(path.join(os.tmpdir(), 'evo-services-browser-'));
fs.mkdirSync(output, { recursive: true });
const fixtureEntry = `
import React from 'react';
import { createRoot } from 'react-dom/client';
import { EvoAccessProvider } from './src/auth/EvoAccessContext';
import { TutorEvoProvider } from './src/components/tutor/TutorEvoContext';
import { EvoDataProvider, EvoDataCore } from './src/evoDataCore';
import { EvoAgentClient } from './src/components/evoLabCore/services/evoAgentClient';
import { EvoWindowsXRayLab } from './src/components/world/labs/windowsMatrix/EvoWindowsXRayLab';
import { WindowsServicesTelemetryLab } from './src/components/world/labs/windowsMatrix/services/WindowsServicesTelemetryLab';
import EvoEvidenceLab from './src/components/observability/EvoEvidenceLab';
import { METRICS, metricProvenance, derivationMethodForMetric, recomputeMetricDerivation } from './evo-agent/src/observabilityProtocol';
window.testMetrics = METRICS;window.testProtocol = { metricProvenance, derivationMethodForMetric, recomputeMetricDerivation };
window.testPair = () => EvoAgentClient.pair('123456');
window.testStop = () => EvoAgentClient.stopTelemetrySampling();
const root = createRoot(document.getElementById('root'));
let serial = 0;
window.testMount = (view) => root.render(
  <EvoAccessProvider><TutorEvoProvider><EvoDataProvider>
    {view === 'xray' ? <EvoWindowsXRayLab key={++serial} initialScenario="services" />
      : view === 'matrix' ? <WindowsServicesTelemetryLab key={++serial} />
      : <EvoEvidenceLab key={++serial} onBack={() => window.testMount('xray')} />}
  </EvoDataProvider></TutorEvoProvider></EvoAccessProvider>
);
`;
await build({
  stdin: { resolveDir: root, loader: 'tsx', contents: fixtureEntry },
  outfile: path.join(output, 'app.js'), bundle: true, format: 'esm', platform: 'browser',
  loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"' }, alias: { components: `${root}/src/components` },
  plugins: [{ name: 'test-only-auth', setup(b) {
    b.onResolve({ filter: /EvoAuthProvider$/ }, () => ({ path: 'auth-fixture', namespace: 'test-fixture' }));
    b.onLoad({ filter: /.*/, namespace: 'test-fixture' }, () => ({ contents: `export const useEvoAuth=()=>({user:{uid:'TEST_USER'},emailVerified:true,isOwner:true,loading:false,signOut:async()=>{}});export const EvoAuthProvider=({children})=>children;`, loader: 'js' }));
  } }],
});
const cssName = fs.readdirSync(path.join(root, 'dist/assets')).find(file => file.startsWith('index-') && file.endsWith('.css'));
assert.ok(cssName, 'Run npm run build first so the production CSS fixture is available');
const server = http.createServer((req, res) => {
  if (req.url === '/app.js') { res.setHeader('Content-Type', 'text/javascript'); res.end(fs.readFileSync(path.join(output, 'app.js'))); return; }
  if (req.url === '/app.css') { res.setHeader('Content-Type', 'text/css'); res.end(fs.readFileSync(path.join(output, 'app.css'))); return; }
  if (req.url === '/styles.css') { res.setHeader('Content-Type', 'text/css'); res.end(fs.readFileSync(path.join(root, 'dist/assets', cssName))); return; }
  res.setHeader('Content-Type', 'text/html');
  res.end('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/app.css"></head><body style="margin:0;background:#090d12"><aside style="padding:8px;color:#edcf98;background:#201b12;font:12px system-ui;text-align:center">PRUEBA E2E CHROMIUM · FIXTURE HTTP SINTÉTICO · NO ES CAPTURA WINDOWS REAL</aside><div id="root"></div><script type="module" src="/app.js"></script></body></html>');
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : fs.existsSync('/tmp/chromium') ? '/tmp/chromium' : chromium.executablePath()),
  headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const token = 'a'.repeat(64);
let page;
const summary = { scope: 'Synthetic HTTP TEST fixture in Chromium; not a real Windows/CIM run', checks: [], transactions: [] };
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, acceptDownloads: true });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  await page.route('https://**/*', route => route.abort());

  let paired = false;
  let sequence = 0;
  let serviceState = 'Running';
  let workingSetUnknown = false;
  let activeLease = null;
  let leaseCounter = 0;
  const restoredLeases = new Map();
  const applyCounts = new Map();
  const rollbackCounts = new Map();
  let loseNextApply = false;
  let notifyLostApply = null;
  const serviceSnapshot = () => ({
    name: 'SysMain', displayName: 'TEST SysMain', state: serviceState, startMode: 'Auto',
    processId: serviceState === 'Running' ? 55 : 0, startName: 'LocalSystem',
    workingSetMb: workingSetUnknown && serviceState !== 'Running' ? null : serviceState === 'Running' ? 12 : 0,
    experimentAllowed: true,
  });
  const publicLease = lease => lease ? {
    experimentId: lease.experimentId, clientTransactionId: lease.clientTransactionId,
    serviceName: lease.serviceName, action: lease.action, restoreAction: lease.restoreAction,
    initialState: lease.initialState, initialStartMode: lease.initialStartMode,
    journalPhase: lease.journalPhase, autoRollbackAtUtc: lease.autoRollbackAtUtc,
    changeTimestamp: lease.changeTimestamp, rollbackResult: lease.rollbackResult || null,
  } : null;

  await page.route('http://127.0.0.1:43921/**', async route => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (pathname === '/health') return json({ status: 'OK', agent: 'EVO_LOCAL_AGENT', address: '127.0.0.1', port: 43921, version: '1.3.0', protocol: 'EVO_LOCAL_AGENT_V1', platform: 'win32', isWindows: true, pairingRequired: !paired, serviceJournal: 'EVO_AGENT_SERVICE_JOURNAL_V1', timestamp: new Date().toISOString() });
    if (pathname === '/v1/capabilities') return json({ version: '1.3.0', capabilities: ['EVO_AGENT_SERVICE_JOURNAL_V1'], allowedEndpoints: ['/health', '/v1/telemetry', '/v1/services', '/v1/services/experiment'] });
    if (pathname === '/v1/pair') {
      if (request.postDataJSON()?.code !== '123456') return json({ error: 'PAIRING_CODE_INVALID' }, 400);
      paired = true;
      return json({ sessionToken: token, expiresAt: new Date(Date.now() + 3_600_000).toISOString() });
    }
    if (pathname === '/v1/pair/revoke') { paired = false; return json({ status: 'REVOKED' }); }
    if (request.headers()['x-evo-agent-token'] !== token || !paired) return json({ error: 'UNAUTHORIZED_TOKEN' }, 401);
    if (pathname === '/v1/telemetry/start' || pathname === '/v1/telemetry/stop') return json({ success: true, sampling: pathname.endsWith('start'), timestamp: new Date().toISOString() });
    if (pathname === '/v1/services') return json({
      provenance: 'SYSTEM_REPORTED', services: [serviceSnapshot()], experimentAllowlist: ['SysMain'],
      activeExperiment: publicLease(activeLease), experimentJournal: [...restoredLeases.values()].map(publicLease),
      serviceJournal: 'EVO_AGENT_SERVICE_JOURNAL_V1', serviceJournalError: null, timestamp: new Date().toISOString(),
    });
    if (pathname === '/v1/services/experiment') {
      const body = request.postDataJSON();
      if (!/^[A-Za-z0-9_-]{8,128}$/.test(body?.clientTransactionId || '')) return json({ error: 'INVALID_CLIENT_TRANSACTION_ID' }, 400);
      const before = serviceSnapshot();
      if (body.rollbackExperimentId) {
        rollbackCounts.set(body.clientTransactionId, (rollbackCounts.get(body.clientTransactionId) || 0) + 1);
        const completed = restoredLeases.get(body.rollbackExperimentId);
        if (completed) return json({ ...completed.rollbackResult, provenance: 'SYSTEM_REPORTED', safety: 'TEST' });
        if (!activeLease || activeLease.experimentId !== body.rollbackExperimentId || activeLease.restoreAction !== body.action) {
          return json({ error: 'SERVICE_EXPERIMENT_FAILED', message: 'LEASE_NOT_FOUND_OR_ACTION_MISMATCH' }, 409);
        }
        serviceState = body.action === 'STOP' ? 'Stopped' : 'Running';
        const result = {
          success: true, action: body.action, serviceName: 'SysMain', before, after: serviceSnapshot(),
          timestamp: new Date().toISOString(), experimentId: body.rollbackExperimentId,
          clientTransactionId: body.clientTransactionId, autoRollbackAtUtc: null,
          restoredBy: 'AGENT_LEASE', message: 'TEST rollback only',
        };
        const terminal = { ...activeLease, journalPhase: 'RESTORED', rollbackResult: result };
        restoredLeases.set(terminal.experimentId, terminal); activeLease = null;
        summary.transactions.push({ tx: body.clientTransactionId, event: 'RESTORED', action: body.action });
        return json({ ...result, provenance: 'SYSTEM_REPORTED', safety: 'TEST' });
      }
      const existing = activeLease?.clientTransactionId === body.clientTransactionId ? activeLease
        : [...restoredLeases.values()].find(item => item.clientTransactionId === body.clientTransactionId);
      if (existing) return json({ ...(existing.changeResult || existing.rollbackResult), provenance: 'SYSTEM_REPORTED', safety: 'TEST' });
      if (activeLease) return json({ error: 'SERVICE_EXPERIMENT_FAILED', message: 'EXPERIMENT_ALREADY_ACTIVE' }, 409);
      if (body.serviceName !== 'SysMain' || !['STOP', 'START'].includes(body.action)) return json({ error: 'SERVICE_NOT_ALLOWLISTED' }, 403);
      applyCounts.set(body.clientTransactionId, (applyCounts.get(body.clientTransactionId) || 0) + 1);
      serviceState = body.action === 'STOP' ? 'Stopped' : 'Running';
      const experimentId = `TEST_LEASE_${++leaseCounter}`;
      const timestamp = new Date().toISOString();
      const changeResult = {
        success: true, action: body.action, serviceName: 'SysMain', before, after: serviceSnapshot(), timestamp,
        experimentId, clientTransactionId: body.clientTransactionId,
        autoRollbackAtUtc: new Date(Date.now() + Number(body.autoRollbackMs || 30_000)).toISOString(),
        autoRollbackAt: null, restoredBy: null, message: 'TEST mutation only',
      };
      activeLease = {
        experimentId, clientTransactionId: body.clientTransactionId, serviceName: 'SysMain', action: body.action,
        restoreAction: body.action === 'STOP' ? 'START' : 'STOP', initialState: before.state, initialStartMode: before.startMode,
        journalPhase: 'ACTIVE', autoRollbackAtUtc: changeResult.autoRollbackAtUtc, changeTimestamp: timestamp, changeResult,
      };
      summary.transactions.push({ tx: body.clientTransactionId, event: 'APPLIED', action: body.action });
      if (loseNextApply) {
        loseNextApply = false;
        await route.abort('failed');
        notifyLostApply?.(body.clientTransactionId);
        return;
      }
      return json({ ...changeResult, provenance: 'SYSTEM_REPORTED', safety: 'TEST' });
    }
    if (pathname !== '/v1/telemetry') return json({ error: 'NOT_FOUND' }, 404);
    const definitions = await page.evaluate(() => window.testMetrics);
    const timestampUtc = new Date().toISOString();
    const samples = Object.entries(definitions).map(([metricId, definition]) => {
      const noIo = metricId.includes('Latency');
      let value = noIo ? null : metricId === 'memory.physical' ? 32 * 1024 ** 3 : metricId === 'memory.available' || metricId === 'memory.used' ? 16 * 1024 ** 3 : metricId === 'memory.pressure' ? 50 : metricId === 'agent.rss' ? 67_108_864 : 25;
      const derivationEvidence = noIo ? undefined : syntheticDerivationEvidence(metricId, value);
      if (derivationEvidence) value = protocol.recomputeMetricDerivation(metricId, derivationEvidence);
      return {
        ...(derivationEvidence ? { derivationEvidence } : {}),
        sessionId: 'TEST-AGENT', metricId, timestampUtc, value, unit: definition.unit, source: definition.source,
        provenance: syntheticSampleProvenance(metricId), sampleIntervalMs: 1000, validity: noIo ? 'UNKNOWN' : 'VALID',
        captureError: noIo ? 'TEST_NO_COMPLETED_IO' : null, lost: false, late: false,
        agentVersion: '1.3.0', schemaVersion: '1.0',
      };
    });
    return json({ observability: {
      schemaVersion: '1.0', agentVersion: '1.3.0', sessionId: 'TEST-AGENT', sequence: ++sequence,
      timestampUtc, platform: 'win32', samples, processTotalCount: 142, processSelection: 'TOP_CPU_RAM_UNION',
      processes: [{ pid: 123, name: 'TEST_PROCESS', cpuPercent: 10, workingSetBytes: 4096 }], processError: null,
    } });
  });

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const mount = async view => {
    await page.evaluate(async name => { await window.testPair(); window.testMount(name); }, view);
  };
  const journalRecords = () => page.evaluate(() => JSON.parse(localStorage.getItem('evo.serviceTransactions.v1') || '[]'));
  const assertResponsive = async name => {
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 1100 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, `${name} overflows ${width}px`);
      await page.screenshot({ path: path.join(output, `${name}-${width}.png`), fullPage: false });
    }
    await page.setViewportSize({ width: 1440, height: 1100 });
  };

  await page.goto(baseUrl);
  await mount('xray');
  await page.getByRole('button', { name: 'MI PC REAL', exact: true }).click();
  await page.getByRole('button', { name: 'PREPARAR EXPERIMENTO STOP', exact: true }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'PREPARAR EXPERIMENTO STOP', exact: true }).click();
  await page.getByRole('button', { name: 'CONFIRMAR EXPERIMENTO', exact: true }).click();
  await page.getByText('MICRO-EXPERIMENTO REAL · RESTORED VERIFICADO', { exact: true }).waitFor({ timeout: 20000 });
  const xrayText = await page.locator('#root').innerText();
  assert.match(xrayText, /BEFORE · OCUPACIÓN RAM[\s\S]*50%/);
  assert.match(xrayText, /DURANTE B · OCUPACIÓN RAM[\s\S]*50%/);
  assert.match(xrayText, /RESTORED · CIM[\s\S]*Running \/ Auto/);
  assert.equal(serviceState, 'Running');
  const xrayRecord = (await journalRecords()).find(item => item.owner === 'WINDOWS_XRAY');
  assert.equal(xrayRecord.phase, 'RESTORED');
  assert.equal(applyCounts.get(xrayRecord.clientTransactionId), 1);
  assert.equal(rollbackCounts.get(xrayRecord.clientTransactionId), 1);
  await assertResponsive('xray-restored-test');
  summary.checks.push('X-Ray BEFORE → DURANTE B → RESTORED, TX idempotence and responsive layout');
  await page.evaluate(() => window.testStop());

  await mount('matrix');
  await page.getByRole('button', { name: /^REAL PC/ }).click();
  await page.getByRole('button', { name: '[ SOLICITAR STOP EN PC REAL ]', exact: true }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: '[ SOLICITAR STOP EN PC REAL ]', exact: true }).click();
  await page.getByRole('button', { name: 'CONFIRMAR Y EJECUTAR', exact: true }).click();
  await page.getByText(/RESTORED verificado por AGENT_LEASE_AND_CIM/).waitFor({ timeout: 20000 });
  let matrixText = await page.locator('#root').innerText();
  assert.match(matrixText, /OBSERVACIÓN REAL ACOTADA \/\/ BEFORE → DURANTE B → RESTORED/);
  assert.match(matrixText, /-12\.0 MB/);
  assert.match(matrixText, /NO HAY DATOS SUFICIENTES \(INCONCLUSO\)/);
  assert.equal(serviceState, 'Running');
  summary.checks.push('Matrix REAL micro-experiment reports bounded Working Set delta, not causal gain');

  workingSetUnknown = true;
  await page.getByRole('button', { name: '[ SOLICITAR STOP EN PC REAL ]', exact: true }).click();
  await page.getByRole('button', { name: 'CONFIRMAR Y EJECUTAR', exact: true }).click();
  await page.getByText(/Working Set BEFORE\/DURING UNKNOWN; no se calcula delta/).waitFor({ timeout: 20000 });
  matrixText = await page.locator('#root').innerText();
  assert.match(matrixText, /DURANTE B[\s\S]{0,100}UNKNOWN/);
  assert.match(matrixText, /DELTA[\s\S]{0,80}UNKNOWN/);
  workingSetUnknown = false;
  await assertResponsive('matrix-unknown-test');
  summary.checks.push('Matrix keeps missing Working Set and delta UNKNOWN');
  await page.evaluate(() => window.testStop());

  // Lost APPLY response + real same-tab reload. The POST has already mutated the fixture;
  // recovery must adopt that exact lease/TX and issue only its inverse rollback.
  await mount('xray');
  await page.getByRole('button', { name: 'MI PC REAL', exact: true }).click();
  await page.getByRole('button', { name: 'PREPARAR EXPERIMENTO STOP', exact: true }).waitFor({ timeout: 15000 });
  await page.getByRole('button', { name: 'PREPARAR EXPERIMENTO STOP', exact: true }).click();
  const lostTxPromise = new Promise(resolve => { notifyLostApply = resolve; });
  loseNextApply = true;
  await page.getByRole('button', { name: 'CONFIRMAR EXPERIMENTO', exact: true }).click();
  const lostTx = await lostTxPromise;
  await page.reload({ waitUntil: 'domcontentloaded' });
  await mount('xray');
  await page.getByRole('button', { name: 'MI PC REAL', exact: true }).click();
  await page.getByText('1 transacción(es) reconciliada(s) y verificada(s) por CIM (State + StartMode).', { exact: true }).waitFor({ timeout: 20000 });
  await page.getByText('JOURNAL REAL · SIN CAMBIOS PENDIENTES', { exact: true }).waitFor();
  const recovered = (await journalRecords()).find(item => item.clientTransactionId === lostTx);
  assert.ok(recovered, 'same clientTransactionId survives reload');
  assert.equal(recovered.phase, 'RESTORED');
  assert.equal(recovered.ownerInstanceId, await page.evaluate(() => sessionStorage.getItem('evo.serviceTransactionOwner.v1')));
  assert.equal(applyCounts.get(lostTx), 1, 'reload must not repeat STOP');
  assert.equal(rollbackCounts.get(lostTx), 1, 'reload must restore exactly once');
  assert.equal(serviceState, 'Running');
  summary.checks.push('Lost APPLY HTTP + real reload reconciles same TX/lease, one STOP and one START');
  await page.evaluate(() => window.testStop());

  await mount('evidence');
  await page.getByRole('button', { name: 'D · Experimento A/B', exact: true }).click();
  const loadServicesButton = page.getByRole('button', { name: 'Cargar servicios reales desde DataCore', exact: true });
  if (await loadServicesButton.count()) await loadServicesButton.click().catch(() => undefined);
  await page.getByLabel('Servicio experimento A/B').waitFor({ timeout: 15000 });
  await page.getByLabel('Duración ventana A/B').selectOption('10');
  await page.getByLabel('Carga experimento A/B').fill('Carga sintética TEST constante');
  await page.locator('.ev-check input').nth(0).check();
  await page.locator('.ev-check input').nth(1).check();
  await page.getByRole('button', { name: 'Ejecutar A/B real', exact: true }).click();
  await page.getByText('ROLLBACK VERIFICADO', { exact: true }).waitFor({ timeout: 60000 });
  const reports = await page.evaluate(() => JSON.parse(localStorage.getItem('evo.evidence.serviceAb.v1') || '[]'));
  assert.equal(reports.length, 1);
  assert.equal(reports[0].schemaVersion, 'EVO_SERVICE_AB_V1');
  assert.equal(reports[0].rollback.verified, true);
  assert.ok(reports[0].before.sampleCount >= 5 && reports[0].after.sampleCount >= 5);
  assert.equal(serviceState, 'Running');
  assert.ok(!JSON.stringify(reports).includes(token));
  await assertResponsive('evidence-ab-test');
  summary.checks.push('Evidence A–D executes equal 10 s windows, persists report and verifies rollback');
  assert.deepEqual(errors, []);
  fs.writeFileSync(path.join(output, 'summary.json'), JSON.stringify(summary, null, 2));
  console.log(`PASS: ${summary.checks.length} Chromium service-lab checks. TEST fixture only; Windows/CIM NOT verified. Artifacts: ${output}`);
} catch (error) {
  if (page) {
    fs.writeFileSync(path.join(output, 'failure.txt'), await page.locator('body').innerText().catch(() => 'No body'));
    await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => undefined);
  }
  throw error;
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
