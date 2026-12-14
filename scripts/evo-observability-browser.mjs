/** Actual React/WorldMap + Chromium. HTTP fixtures are labelled TEST, not Windows capture evidence. */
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
const output = process.env.EOE_BROWSER_OUTPUT || fs.mkdtempSync(path.join(os.tmpdir(), 'eoe-browser-'));
fs.mkdirSync(output, { recursive: true });
await build({ stdin: { resolveDir: root, loader: 'tsx', contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {EvoWorldMap} from './src/components/world/EvoWorldMap';import {EvoAccessProvider} from './src/auth/EvoAccessContext';import {TutorEvoProvider,useTutorEvo} from './src/components/tutor/TutorEvoContext';function TutorProbe(){window.testTutor=useTutorEvo();return null;}import {localObservabilityEngine} from './src/observability/localEngine';import {METRICS,metricProvenance,derivationMethodForMetric,recomputeMetricDerivation} from './evo-agent/src/observabilityProtocol';import {EvoAgentClient} from './src/components/evoLabCore/services/evoAgentClient';import {EvoDataProvider} from './src/evoDataCore';window.testEngine=localObservabilityEngine;window.testClient=EvoAgentClient;window.testMetrics=METRICS;window.testProtocol={metricProvenance,derivationMethodForMetric,recomputeMetricDerivation};window.testRole='owner';const root=createRoot(document.getElementById('root'));let serial=0;window.testBack={current:null};window.testShow=()=>root.render(<EvoAccessProvider><TutorEvoProvider><EvoDataProvider><TutorProbe/><EvoWorldMap key={++serial} passport={null} completedChaptersCount={0} onEnterZone={()=>{}} initialIntention="diagnosticar" subViewBackHandlerRef={window.testBack}/></EvoDataProvider></TutorEvoProvider></EvoAccessProvider>);import ServiceTransactionRecoveryPanel from './src/observability/ServiceTransactionRecoveryPanel';window.testRecovery=()=>{const journal={ownerInstanceId:'TEST_OWNER',getPending:()=>[],touch:()=>{},reconcile:async()=>{await new Promise(r=>setTimeout(r,120));throw new Error('TEST_RECONCILE_FAILED');}};root.render(<ServiceTransactionRecoveryPanel journal={journal} adapter={{}} compact={false}/>);};window.testShow();` },
  outfile: path.join(output, 'app.js'), bundle: true, format: 'esm', platform: 'browser', loader: { '.png': 'dataurl', '.jpg': 'dataurl', '.webp': 'dataurl', '.svg': 'dataurl' }, define: { 'process.env.NODE_ENV': '"production"' }, alias: { components: root + '/src/components' }, plugins: [{ name: 'test-only-auth', setup(b) {
    b.onResolve({ filter: /EvoAuthProvider$/ }, () => ({ path: 'auth-fixture', namespace: 'test-fixture' }));
    b.onLoad({ filter: /.*/, namespace: 'test-fixture' }, () => ({ contents: `export const useEvoAuth=()=>({user:{uid:'TEST_USER'},emailVerified:true,isOwner:window.testRole==='owner',loading:false,signOut:async()=>{}});export const EvoAuthProvider=({children})=>children;`, loader: 'js' }));
  } }] });
const css = fs.readdirSync(path.join(root, 'dist/assets')).find(f => f.startsWith('index-') && f.endsWith('.css'));
const server = http.createServer((req, res) => {
  if (['/app.js', '/app.css'].includes(req.url)) { res.setHeader('Content-Type', req.url.endsWith('.js') ? 'text/javascript' : 'text/css'); res.end(fs.readFileSync(path.join(output, req.url.slice(1)))); }
  else if (req.url === '/styles.css') { res.setHeader('Content-Type', 'text/css'); res.end(fs.readFileSync(path.join(root, 'dist/assets', css))); }
  else { res.setHeader('Content-Type', 'text/html'); res.end('<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/styles.css"><link rel="stylesheet" href="/app.css"></head><body style="background:#10151b"><aside style="padding:8px;color:#e6d2a4;font:12px system-ui">PRUEBA DE NAVEGADOR · CONTRATO SINTÉTICO · NO ES CAPTURA WINDOWS REAL</aside><div id="root"></div><script type="module" src="/app.js"></script></body></html>'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : fs.existsSync('/tmp/chromium') ? '/tmp/chromium' : chromium.executablePath()), headless: true, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
let page;
try {
  page = await browser.newPage({ viewport: { width: 1440, height: 1100 }, acceptDownloads: true });
  const errors = []; page.on('pageerror', e => errors.push(e.message));
  await page.route('https://**/*', route => route.abort());
  let mode = 'normal', sequence = 0, requests = 0, hasPaired = false, evidenceCpu = 95, serviceState = 'Running', activeLease = null;
  const restoredLeases = new Map();
  const serviceSnapshot = () => ({ name: 'SysMain', displayName: 'TEST SysMain', state: serviceState, startMode: 'Auto', processId: serviceState === 'Running' ? 55 : 0, startName: 'LocalSystem', workingSetMb: serviceState === 'Running' ? 12 : 0, experimentAllowed: true });
  await page.route('http://127.0.0.1:43921/**', async route => {
    const request = route.request(), pathname = new URL(request.url()).pathname;
    const json = (body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
    if (pathname === '/health') return json({ status: 'OK', agent: 'EVO_LOCAL_AGENT', protocol: 'EVO_LOCAL_AGENT_V1', address: '127.0.0.1', port: 43921, version: '1.3.0', platform: 'win32', isWindows: true, pairingRequired: !hasPaired, serviceJournal: 'EVO_AGENT_SERVICE_JOURNAL_V1', capabilities: ['EVO_AGENT_SERVICE_JOURNAL_V1'] });
    if (pathname === '/v1/pair') { if (request.postDataJSON().code !== '123456') return json({ error: 'PAIRING_CODE_INVALID' }, 400); hasPaired = true; return json({ sessionToken: 'a'.repeat(64), expiresAt: new Date(Date.now() + 3600000).toISOString() }); }
    if (pathname === '/v1/pair/revoke') { hasPaired = false; return json({ status: 'REVOKED' }); }
    if (pathname === '/v1/machine') return json({ timestamp: new Date().toISOString(), platform: 'win32',
      cpu: { name: 'TEST CPU 8-Core', numberOfCores: 8, numberOfLogicalProcessors: 16, maxClockSpeedMhz: 4000, currentClockSpeedMhz: 3900, socketDesignation: 'TEST', architecture: 'x64', provenance: 'SYSTEM_REPORTED' },
      gpu: [{ name: 'TEST Dedicated GPU', adapterRAM_GB: 8, vramReliable: true, isDedicated: true, provenance: 'SYSTEM_REPORTED' }], primaryGpu: { name: 'TEST Dedicated GPU', adapterRAM_GB: 8, vramReliable: true, isDedicated: true },
      ram: { totalCapacityGB: 16, totalCapacityBytes: 16 * 1024 ** 3, modulesCount: 1, configuredSpeedMhz: 3200, spdSpeedMhz: 3200, type: 'UNKNOWN', channels: null, modules: [{ capacityGB: 16, manufacturer: 'TEST', partNumber: 'TEST-DIMM', configuredClockSpeedMhz: 3200, speedMhz: 3200, deviceLocator: 'DIMM0', bankLabel: 'BANK0' }] },
      storage: [{ model: 'TEST NVMe', storageType: 'NVMe M.2', sizeGB: 500 }], primaryDisk: { model: 'TEST NVMe', storageType: 'NVMe M.2', sizeGB: 500 },
      motherboard: { manufacturer: 'TEST', product: 'TEST BOARD', version: '1' }, bios: { vendor: 'TEST', version: '1', releaseDate: '2026-01-01' },
      os: { caption: 'TEST Windows 11', version: '10.0.TEST', buildNumber: 'TEST', osArchitecture: '64-bit' },
      network: [{ name: 'TEST Ethernet', adapterType: 'Ethernet 802.3', netConnectionID: 'Ethernet TEST', speedBps: 1000000000, provenance: 'SYSTEM_REPORTED' }] });
    if (pathname === '/v1/services') return json({ provenance: 'SYSTEM_REPORTED', services: [serviceSnapshot()], experimentAllowlist: ['SysMain'], activeExperiment: activeLease, experimentJournal: [...restoredLeases.values()], serviceJournal: 'EVO_AGENT_SERVICE_JOURNAL_V1', serviceJournalError: null, timestamp: new Date().toISOString() });
    if (pathname === '/v1/services/experiment') {
      const body = request.postDataJSON(), before = serviceSnapshot();
      if (!/^[A-Za-z0-9_-]{8,128}$/.test(body.clientTransactionId || '')) return json({ error: 'INVALID_CLIENT_TRANSACTION_ID' }, 400);
      if (body.rollbackExperimentId) {
        if (!activeLease || activeLease.experimentId !== body.rollbackExperimentId) return json({ error: 'SERVICE_EXPERIMENT_FAILED', message: 'LEASE_NOT_FOUND' }, 400);
        serviceState = body.action === 'STOP' ? 'Stopped' : 'Running';
        const result = { success: true, action: body.action, serviceName: 'SysMain', before, after: serviceSnapshot(), timestamp: new Date().toISOString(), experimentId: body.rollbackExperimentId, clientTransactionId: body.clientTransactionId, autoRollbackAtUtc: null, restoredBy: 'AGENT_LEASE', message: 'TEST ONLY' };
        restoredLeases.set(body.rollbackExperimentId, { ...activeLease, journalPhase: 'RESTORED', rollbackResult: result }); activeLease = null;
        return json({ ...result, provenance: 'SYSTEM_REPORTED', safety: 'TEST' });
      }
      if (activeLease) return json({ error: 'SERVICE_EXPERIMENT_FAILED', message: 'EXPERIMENT_ALREADY_ACTIVE' }, 409);
      serviceState = body.action === 'STOP' ? 'Stopped' : 'Running';
      const experimentId = `TEST-LEASE-${body.clientTransactionId}`;
      activeLease = { experimentId, clientTransactionId: body.clientTransactionId, serviceName: 'SysMain', action: body.action, restoreAction: body.action === 'STOP' ? 'START' : 'STOP', initialState: before.state, initialStartMode: before.startMode, journalPhase: 'ACTIVE', autoRollbackAtUtc: new Date(Date.now() + Number(body.autoRollbackMs || 30000)).toISOString(), changeTimestamp: new Date().toISOString(), rollbackResult: null };
      return json({ success: true, action: body.action, serviceName: 'SysMain', before, after: serviceSnapshot(), timestamp: new Date().toISOString(), experimentId, clientTransactionId: body.clientTransactionId, autoRollbackAtUtc: activeLease.autoRollbackAtUtc, message: 'TEST ONLY', provenance: 'SYSTEM_REPORTED', safety: 'TEST' });
    }
    if (pathname !== '/v1/telemetry') return json({ error: 'NOT_FOUND' }, 404);
    requests++;
    assert.equal(request.headers()['x-evo-agent-token'], 'a'.repeat(64));
    if (mode === 'offline') return json({ error: 'TEST_CAPTURE_UNAVAILABLE' }, 503);
    const definitions = await page.evaluate(() => window.testMetrics);
    definitions['cpu.logical.0'] = { label: 'TEST procesador lógico', unit: '%', source: 'node:os.cpus/windows-logical-times-delta' };
    const timestampUtc = new Date().toISOString();
    const samples = Object.entries(definitions).map(([metricId, d]) => {
      const missing = mode === 'missing' || metricId.includes('Latency');
      let value = missing ? null : metricId === 'cpu.total' ? evidenceCpu : metricId === 'memory.physical' ? 32 * 1024 ** 3 : metricId === 'memory.available' || metricId === 'memory.used' ? 16 * 1024 ** 3 : metricId === 'memory.pressure' ? 50 : metricId === 'agent.rss' ? 67108864 : 25;
      const derivationEvidence = missing ? undefined : syntheticDerivationEvidence(metricId, value);
      if (derivationEvidence) value = protocol.recomputeMetricDerivation(metricId, derivationEvidence);
      return { ...(metricId.includes('Latency') ? { counterEvidence: { startTicks: '1000000', endTicks: '1500000', startBase: '2', endBase: '22', frequencyHz: '1000000' } } : {}),
        ...(derivationEvidence ? { derivationEvidence } : {}),
        sessionId: 'TEST-AGENT', metricId, timestampUtc, value, unit: d.unit, source: d.source,
        provenance: syntheticSampleProvenance(metricId), sampleIntervalMs: 1000, validity: missing ? 'UNKNOWN' : 'VALID',
        captureError: mode === 'missing' ? 'TEST_COUNTER_UNAVAILABLE' : metricId.includes('Latency') ? 'TEST_NO_COMPLETED_IO' : null,
        lost: false, late: false, agentVersion: '1.3.0', schemaVersion: '1.0' };
    });
    return json({ observability: { schemaVersion: '1.0', agentVersion: '1.3.0', sessionId: 'TEST-AGENT', sequence: ++sequence, timestampUtc, platform: 'win32', samples, processTotalCount: 142, processSelection: 'TOP_CPU_RAM_UNION', processes: mode === 'missing' ? [] : [{ pid: 123, name: 'TEST_PROCESS', cpuPercent: 10, workingSetBytes: 4096 }], processError: mode === 'missing' ? 'TEST_PROCESS_COUNTER_UNAVAILABLE' : null } });
  });
  await page.addInitScript(() => { localStorage.setItem('evo_academia_intro_dismissed', 'true'); localStorage.setItem('evo_tutor_onboarding_dismissed_v1', 'true'); });
  await page.goto(`http://127.0.0.1:${server.address().port}`);
  const open = () => page.getByRole('button', { name: /EVO LIVE TELEMETRY(?: PRO)? →/ }).click();
  await open(); await page.getByRole('heading', { name: 'EVO Live Telemetry PRO', exact: true }).waitFor();
  assert.equal(requests, 0, 'Mount must not start collecting');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: 'PAIRING_REQUIRED' }).waitFor();
  assert.equal(requests, 0, 'No protected request before pairing');
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.locator('[data-eoe-center]').screenshot({ path: path.join(output, `sin-agente-${width}.png`) });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
  }
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.getByLabel('Código local del agente').fill('000000'); await page.getByRole('button', { name: 'Emparejar', exact: true }).click();
  await page.locator('[data-eoe-connection]').filter({ hasText: 'PAIRING_CODE_INVALID' }).waitFor();
  await page.getByLabel('Código local del agente').fill('123456'); await page.getByRole('button', { name: 'Emparejar', exact: true }).click();
  await page.locator('[data-eoe-connection]').filter({ hasText: 'Emparejado con este origen' }).waitFor();
  assert.equal(await page.getByLabel('Código local del agente').inputValue(), '');
  await page.getByRole('button', { name: 'Perfil ligero / juegos', exact: true }).click();
  assert.equal(await page.getByLabel('Intervalo de captura').inputValue(), '5000'); assert.equal(await page.getByLabel('Intervalo de interfaz').inputValue(), '2000');
  await page.getByLabel('Intervalo de captura').selectOption('1000'); await page.getByLabel('Intervalo de interfaz').selectOption('500');
  await page.getByRole('button', { name: 'Reanudar captura', exact: true }).click();
  await page.waitForFunction(() => window.testEngine.snapshot().frames.some(f => f.samples.some(s => s.value === 25)), { timeout: 10000 });
  const cdp = await page.context().newCDPSession(page); await cdp.send('Performance.enable');
  const before = await cdp.send('Performance.getMetrics'), measuredStart = performance.now();
  await page.waitForFunction(() => window.testEngine.snapshot().frames.length >= 5);
  const after = await cdp.send('Performance.getMetrics'), measuredMs = performance.now() - measuredStart;
  const metrics = result => Object.fromEntries(result.metrics.map(m => [m.name, m.value]));
  const bm = metrics(before), am = metrics(after);
  fs.writeFileSync(path.join(output, 'browser-benchmark.json'), JSON.stringify({ scope: 'Chromium main-thread TaskDuration and JS heap during TEST HTTP fixture, not OS CPU or real Windows capture', viewport: '1440x1100', durationMs: measuredMs, taskDurationDeltaSeconds: am.TaskDuration - bm.TaskDuration, mainThreadTaskDutyPercent: (am.TaskDuration - bm.TaskDuration) / (measuredMs / 1000) * 100, jsHeapBeforeBytes: bm.JSHeapUsedSize, jsHeapAfterBytes: am.JSHeapUsedSize, captureIntervalMs: 1000, renderIntervalMs: 500 }, null, 2));
  await page.getByRole('button', { name: 'Pausar', exact: true }).click();
  const count = requests; await page.waitForTimeout(1200); assert.equal(requests, count, 'Pause must stop requests');
  await page.getByRole('button', { name: 'Análisis técnico', exact: true }).click(); await page.getByText('TEST_PROCESS', { exact: true }).waitFor();
  await page.getByLabel('Métrica del gráfico').selectOption('disk.readLatency'); assert.match(await page.locator('.eoe-inspection').innerText(), /UNKNOWN/);
  await page.getByLabel('Métrica del gráfico').selectOption('cpu.total'); await page.getByLabel('Ventana del gráfico').selectOption('30');
  assert.equal(await page.getByLabel('Inspeccionar muestra').count(), 1);
  await page.locator('[data-eoe-center]').evaluate(el => { const banner = document.createElement('strong'); banner.dataset.testBanner = 'true'; banner.textContent = 'PRUEBA DE CONTRATO · DATOS SINTÉTICOS · NO ES CAPTURA WINDOWS'; banner.style.cssText = 'padding:12px;border:1px solid #9c8860;color:#edcf98;font-size:13px'; el.prepend(banner); });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1100 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.locator('[data-eoe-center]').screenshot({ path: path.join(output, `contrato-test-${width}.png`) });
  }
  await page.locator('[data-test-banner]').evaluate(el => el.remove());
  const downloaded = page.waitForEvent('download'); await page.getByRole('button', { name: 'Exportar JSON', exact: true }).click();
  const download = await downloaded; await download.saveAs(path.join(output, 'test-session.json'));
  const session = JSON.parse(fs.readFileSync(path.join(output, 'test-session.json'), 'utf8')); assert.ok(session.frames.length >= 5); assert.ok(!JSON.stringify(session).includes('a'.repeat(64)));
  mode = 'missing'; await page.getByRole('button', { name: 'Reanudar captura', exact: true }).click();
  await page.getByText('TEST_COUNTER_UNAVAILABLE', { exact: true }).first().waitFor();
  assert.equal(await page.evaluate(() => window.testEngine.snapshot().frames.at(-1).samples.every(s => s.value === null)), true);
  await page.getByLabel('Métrica del gráfico').selectOption('cpu.logical.0');
  mode = 'offline'; await page.getByRole('alert').filter({ hasText: 'TELEMETRY_HTTP_503' }).waitFor();
  assert.equal(await page.getByLabel('Métrica del gráfico').inputValue(), 'cpu.logical.0');
  assert.match(await page.locator('.eoe-inspection').innerText(), /UNKNOWN/);
  mode = 'normal'; await page.waitForFunction(() => window.testEngine.snapshot().phase === 'running' && window.testEngine.snapshot().error === null, { timeout: 10000 });
  await page.getByRole('button', { name: 'Laboratorio experto', exact: true }).click(); assert.equal(await page.locator('.eoe-cost').getAttribute('open'), '');
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.equal(await page.evaluate(() => window.testEngine.snapshot().running), false);
  await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: false }));
  await page.getByRole('button', { name: 'Examinar evidencia con Tutor EVO', exact: true }).click();
  assert.ok((await page.evaluate(() => window.testTutor.currentLocation.whyItMatters)).includes('Una observación de utilización no demuestra'));
  assert.equal(await page.evaluate(() => window.testTutor.isTutorOpen), true);
  // The shared host Back handler must close the new subview and keep diagnosis reachable.
  assert.equal(await page.evaluate(() => window.testBack.current()), true);
  await page.locator('[data-eoe-center]').waitFor({ state: 'detached' });
  await open(); await page.getByRole('button', { name: 'Volver a diagnóstico', exact: true }).click(); assert.equal(await page.locator('[data-eoe-center]').count(), 0);
  // A–D DataCore evidence lab against the same explicitly synthetic HTTP contract.
  await page.getByRole('button', { name: /LABORATORIO DE EVIDENCIA A–D →/ }).click();
  await page.getByRole('heading', { name: 'Laboratorio de evidencia A–D', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Capturar inventario', exact: true }).click();
  await page.getByText('TEST CPU 8-Core', { exact: true }).first().waitFor();
  await page.getByText('Ethernet TEST', { exact: true }).first().waitFor();
  await page.getByRole('button', { name: 'B · LIVE', exact: true }).click();
  await page.getByRole('button', { name: 'Iniciar LIVE', exact: true }).click();
  await page.getByText('6/180 observaciones', { exact: false }).waitFor({ timeout: 25000 });
  await page.getByRole('button', { name: 'Pausar LIVE', exact: true }).click();
  assert.ok((await page.locator('.ev-lab').innerText()).includes('Total CIM: 142'));
  await page.getByRole('button', { name: 'C · Diagnóstico', exact: true }).click();
  await page.getByLabel('Carga reproducible observada').fill('Escena sintética TEST');
  await page.getByText('Ocupación alta de CPU sostenida en la ventana', { exact: true }).waitFor();
  assert.ok((await page.locator('.ev-lab').innerText()).includes('Qué NO demuestra'));
  await page.getByRole('button', { name: 'D · Experimento A/B', exact: true }).click();
  const loadServicesButton = page.getByRole('button', { name: 'Cargar servicios reales desde DataCore', exact: true });
  if (await loadServicesButton.count()) await loadServicesButton.click().catch(() => undefined);
  await page.getByLabel('Servicio experimento A/B').waitFor();
  await page.getByLabel('Duración ventana A/B').selectOption('10');
  await page.getByLabel('Carga experimento A/B').fill('Escena sintética TEST');
  await page.locator('.ev-check input').nth(0).check(); await page.locator('.ev-check input').nth(1).check();
  await page.getByRole('button', { name: 'Ejecutar A/B real', exact: true }).click();
  await page.getByText('ROLLBACK VERIFICADO', { exact: true }).waitFor({ timeout: 45000 });
  assert.equal(serviceState, 'Running');
  const storedReports = await page.evaluate(() => localStorage.getItem('evo.evidence.serviceAb.v1') || '');
  assert.ok(storedReports.includes('EVO_SERVICE_AB_V1')); assert.ok(!storedReports.includes('a'.repeat(64))); assert.ok(!storedReports.includes('TEST_PROCESS'));
  await page.locator('.ev-lab').evaluate(el => { const banner = document.createElement('strong'); banner.dataset.testBanner = 'true'; banner.textContent = 'PRUEBA DE CONTRATO A–D · DATOS SINTÉTICOS · NO ES CAPTURA WINDOWS'; banner.style.cssText = 'padding:12px;border:1px solid #9c8860;color:#edcf98'; el.prepend(banner); });
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 1100 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.locator('.ev-lab').screenshot({ path: path.join(output, `evidencia-ab-test-${width}.png`) });
  }
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.locator('[data-test-banner]').evaluate(el => el.remove());
  await page.evaluate(() => window.testBack.current()); await page.locator('.ev-lab').waitFor({ state: 'detached' });
  // Existing commercial policy: FREE users cannot export telemetry through the new center.
  await page.evaluate(() => { window.testRole = 'free'; window.testShow(); }); await open();
  let unauthorizedDownloads = 0; const onDownload = () => unauthorizedDownloads++; page.on('download', onDownload);
  await page.getByRole('button', { name: 'Exportar CSV', exact: true }).click(); await page.waitForTimeout(200);
  assert.equal(unauthorizedDownloads, 0); assert.ok((await page.locator('body').innerText()).includes('Exportación de telemetría'));
  page.off('download', onDownload);
  // Regression: storage refresh during a failed reconciliation must not erase its alert.
  await page.evaluate(() => window.testRecovery());
  await page.getByRole('alert').filter({ hasText: 'TEST_RECONCILE_FAILED' }).waitFor();
  const retry = page.getByRole('button', { name: 'Reconciliar y restaurar', exact: true });
  await retry.click();
  await page.evaluate(() => window.dispatchEvent(new StorageEvent('storage', { key: 'evo.serviceTransactions.v1' })));
  await page.waitForFunction(() => !document.querySelector('button[disabled]'));
  assert.equal(await page.getByRole('alert').filter({ hasText: 'TEST_RECONCILE_FAILED' }).isVisible(), true);
  assert.deepEqual(errors, []);
  console.log('PASS: actual WorldMap integration, explicit pairing, no automatic capture, quick/technical/expert, intervals/light profile, pause/resume, UNKNOWN counters, disconnect/reconnect, local export and FREE denial, Tutor evidence, Back, A–D DataCore evidence/rollback, persistent recovery errors and 1440/390 responsive layouts.');
  console.log('TEST contract fixture only; Windows real capture NOT verified. Artifacts: ' + output);
} catch (error) {
  if (page) { fs.writeFileSync(path.join(output, 'failure.txt'), await page.locator('body').innerText().catch(() => 'No body')); await page.screenshot({ path: path.join(output, 'failure.png'), fullPage: true }).catch(() => undefined); }
  throw error;
} finally { await browser.close(); await new Promise(r => server.close(r)); }
