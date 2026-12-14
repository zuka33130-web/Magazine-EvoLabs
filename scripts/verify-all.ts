// ============================================================================
// EVO CORE / TELEMETRY VERIFICATION SUITE
// Readiness is event/HTTP based. No fixed startup sleep, no pairing fallback.
// ============================================================================

import { TelemetryIntegrityService } from '../src/components/evoLabCore/services/telemetryIntegrityService';
import { MachineAdapter } from '../src/components/evoLabCore/services/machineAdapter';
import { normalizeHardwarePayload } from '../src/evoDataCore/normalization/hardwareNormalizer';
import { normalizeServicesPayload, normalizeTelemetryBundle } from '../src/evoDataCore/normalization/telemetryNormalizer';
import { TelemetryStore } from '../src/evoDataCore/storage/telemetryStore';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import { spawn, type ChildProcessWithoutNullStreams } from 'node:child_process';
import { once } from 'node:events';
import os from 'node:os';

let passed = 0;
let failed = 0;

function assert(condition: boolean, msg: string) {
  if (condition) {
    passed++;
    console.log(`  ✓ ${msg}`);
  } else {
    failed++;
    console.error(`  ✗ FAIL: ${msg}`);
  }
}

async function freePort(): Promise<number> {
  const probe = net.createServer();
  await new Promise<void>((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => resolve());
  });
  const address = probe.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  if (!port) throw new Error('No ephemeral TCP port available');
  return port;
}

async function startProcessUntilReady(params: {
  args: string[];
  env?: NodeJS.ProcessEnv;
  ready: (output: string) => boolean;
  label: string;
  timeoutMs: number;
}): Promise<{ child: ChildProcessWithoutNullStreams; output: () => string }> {
  const child = spawn(process.execPath, params.args, {
    cwd: process.cwd(),
    env: { ...process.env, ...params.env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  let stderr = '';
  child.stdout.on('data', (chunk) => { output += chunk.toString(); });
  child.stderr.on('data', (chunk) => { stderr += chunk.toString(); });

  await new Promise<void>((resolve, reject) => {
    let settled = false;
    const finish = (error?: Error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      child.off('exit', onExit);
      child.off('error', onError);
      if (error) reject(error); else resolve();
    };
    const check = () => {
      if (params.ready(output)) finish();
    };
    const onExit = (code: number | null, signal: string | null) => finish(new Error(
      `${params.label} exited before readiness (code=${code}, signal=${signal}): ${stderr || output}`
    ));
    const onError = (error: Error) => finish(error);
    const timer = setTimeout(() => finish(new Error(
      `${params.label} readiness timeout after ${params.timeoutMs}ms: ${stderr || output}`
    )), params.timeoutMs);
    child.stdout.on('data', check);
    child.once('exit', onExit);
    child.once('error', onError);
    check();
  }).catch((error) => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
    throw error;
  });

  return { child, output: () => output };
}

async function stopChild(child: ChildProcessWithoutNullStreams | null) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  const closed = once(child, 'close');
  child.kill('SIGTERM');
  const force = setTimeout(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  }, 3000);
  await closed;
  clearTimeout(force);
}

async function runTests() {
  console.log('=== TEST 1: WEB SERVER READINESS + SERVER_HOST_SCAN_DISABLED ===');
  let webChild: ChildProcessWithoutNullStreams | null = null;
  try {
    const port = await freePort();
    const started = await startProcessUntilReady({
      args: ['--import', 'tsx', 'server.ts'],
      env: { NODE_ENV: 'production', PORT: String(port), MERCADOPAGO_WEBHOOK_SECRET: '' },
      ready: (output) => output.includes(`EVO LABS Commerce Core running on http://0.0.0.0:${port}`),
      label: 'EVO web server',
      timeoutMs: 30_000,
    });
    webChild = started.child;
    const res = await fetch(`http://127.0.0.1:${port}/api/telemetry/live-scan`);
    const body = await res.json();
    assert(res.status === 410, `legacy live-scan returns HTTP 410 Gone (got ${res.status})`);
    assert(body.code === 'LOCAL_AGENT_REQUIRED', `explicit LOCAL_AGENT_REQUIRED code (got ${body.code})`);
    assert(body.hardware === null && body.machine === null, 'web route never returns host hardware or a machine');
    assert(!body.CPU && !body.GPU && !body.RAM_GB && !body.totalmem && !body.cpus, 'no fake or os.* host fields');
    assert(res.headers.get('x-evo-hardware-source') === 'EVO_LOCAL_AGENT_ONLY', 'hardware source header is explicit');

    const webhook = await fetch(`http://127.0.0.1:${port}/api/webhook/mercadopago`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
    });
    const webhookBody = await webhook.json();
    assert(webhook.status === 503 && webhookBody.error === 'WEBHOOK_SECRET_NOT_CONFIGURED', 'production webhook fails closed when secret is missing');
  } catch (err: any) {
    assert(false, `web server verification: ${err.message}`);
  } finally {
    await stopChild(webChild);
  }

  console.log('\n=== TEST 2: SERVER_HARDWARE_FALLBACK_REMOVED ===');
  const viteConfig = fs.readFileSync(path.resolve('vite.config.ts'), 'utf-8');
  assert(!viteConfig.includes('os.cpus()'), 'vite.config.ts has NO os.cpus() fallback');
  assert(!viteConfig.includes('os.totalmem()'), 'vite.config.ts has NO os.totalmem() fallback');
  assert(!viteConfig.includes('os.platform()'), 'vite.config.ts has NO os.platform() fallback');
  assert(!viteConfig.includes('telemetryApiPlugin') && !viteConfig.includes('handleLiveScanRequest'), 'Vite has no duplicate live-scan middleware');

  const liveScanCode = fs.readFileSync(path.resolve('src/server/liveScanHandler.ts'), 'utf-8');
  assert(!liveScanCode.includes('execFile') && !liveScanCode.includes('child_process'), 'web liveScanHandler does not execute PowerShell/child processes');
  const telemetryServiceCode = fs.readFileSync(
    path.resolve('src/components/evoLabCore/services/telemetryIntegrityService.ts'), 'utf-8'
  );
  assert(!telemetryServiceCode.includes("fetch('/api/telemetry/live-scan')"), 'frontend integrity facade does not scan the web host');
  assert(telemetryServiceCode.includes('EvoDataCore'), 'frontend integrity facade uses EvoDataCore');

  console.log('\n=== TEST 3: MACHINE_CREATION_GUARD ===');
  const evalResult = TelemetryIntegrityService.evaluateTelemetryIntegrity({
    error: 'AUTODETECTION_FAILED', message: 'Host platform does not support WMI',
  });
  assert(evalResult.machine === null, 'evaluateTelemetryIntegrity returns machine === null on capture failure');
  assert(evalResult.status === 'AUTODETECTION_FAILED', 'legacy AUTODETECTION_FAILED status is preserved');
  assert(evalResult.code === 'CAPTURE_FAILED', 'explicit CAPTURE_FAILED code is exposed');
  assert(evalResult.integrityScore === 0, 'integrityScore is 0 without evidence');
  assert(evalResult.discrepancies.length > 0, 'unavailable capture is explained as UNKNOWN');

  const scanResult = await TelemetryIntegrityService.scanAndValidateLiveEndpoint();
  assert(scanResult.machine === null, 'DataCore scan without local agent returns no machine');
  assert(scanResult.status === 'UNAVAILABLE', `DataCore scan status is ${scanResult.status}`);
  assert(scanResult.code === 'AGENT_NOT_CONNECTED', `explicit AGENT_NOT_CONNECTED code (got ${scanResult.code})`);

  console.log('\n=== TEST 4: LOCALSTORAGE_GUARD ===');
  assert(typeof localStorage === 'undefined', "Node environment has no browser localStorage");
  const testMachine = MachineAdapter.createBlankMachine('Test Machine');
  let threwOnSave = false;
  try { MachineAdapter.saveActiveMachine(testMachine); } catch { threwOnSave = true; }
  assert(!threwOnSave, 'MachineAdapter.saveActiveMachine is safe without localStorage');
  let loadedMachine: any = null;
  let threwOnLoad = false;
  try { loadedMachine = MachineAdapter.loadExistingMachine(); } catch { threwOnLoad = true; }
  assert(!threwOnLoad && loadedMachine?.id, 'MachineAdapter.loadExistingMachine returns a blank UNKNOWN machine safely');
  assert(loadedMachine.cpu.cores === null && loadedMachine.ram.channels === null, 'blank machine uses null, not zero defaults');

  console.log('\n=== TEST 5: REAL LOCAL AGENT PAIRING / AUTH / PLATFORM CONTRACT ===');
  const physicalHostRequested = process.argv.includes('--physical-host');
  if (physicalHostRequested) assert(process.platform === 'win32', '--physical-host attestation is only accepted on a native Windows process');
  let agentChild: ChildProcessWithoutNullStreams | null = null;
  let finalizeWindowsAcceptance: (() => void) | null = null;
  try {
    const agentPort = await freePort();
    const agentUrl = `http://127.0.0.1:${agentPort}`;
    const origin = 'http://localhost:3000';
    const started = await startProcessUntilReady({
      args: ['--import', 'tsx', 'evo-agent/src/index.ts'],
      env: { EVO_AGENT_PORT: String(agentPort) },
      ready: (output) =>
        output.includes(`Servidor escuchando en: http://127.0.0.1:${agentPort}`) &&
        /\[PAIRING\].*?: \d{6}/.test(output),
      label: 'EVO Local Agent',
      timeoutMs: 20_000,
    });
    agentChild = started.child;
    const pairingCode = started.output().match(/\[PAIRING\].*?: (\d{6})/)?.[1];
    assert(Boolean(pairingCode), 'pairing code is extracted from the actual spawned agent (no fallback)');

    const healthRes = await fetch(`${agentUrl}/health`, { headers: { Origin: origin } });
    const healthJson = await healthRes.json();
    assert(healthRes.status === 200 && healthJson.status === 'OK', 'agent /health is reachable after real readiness');
    assert(healthJson.pid === agentChild.pid && healthJson.port === agentPort, 'health belongs to the spawned process and test port');
    assert(healthJson.sessionToken === undefined && healthJson.code === undefined, 'health never leaks credentials');

    const wrongCode = pairingCode === '000000' ? '000001' : '000000';
    const badPair = await fetch(`${agentUrl}/v1/pair`, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: wrongCode }),
    });
    assert(badPair.status === 400 && (await badPair.json()).error === 'PAIRING_CODE_INVALID', 'incorrect pairing code is rejected');

    const pairRes = await fetch(`${agentUrl}/v1/pair`, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: pairingCode }),
    });
    const pairJson = await pairRes.json();
    const token = pairJson.sessionToken;
    assert(pairRes.status === 200 && /^[a-f0-9]{64}$/.test(token || ''), 'real generated pairing code returns a session token');

    const unauthMachineRes = await fetch(`${agentUrl}/v1/machine`, { headers: { Origin: origin } });
    assert(unauthMachineRes.status === 401, 'GET /v1/machine without token returns 401');
    const wrongTokenRes = await fetch(`${agentUrl}/v1/machine`, {
      headers: { Origin: origin, Authorization: `Bearer ${'0'.repeat(64)}` },
    });
    assert(wrongTokenRes.status === 401 && (await wrongTokenRes.json()).error === 'UNAUTHORIZED_TOKEN', 'GET /v1/machine with wrong token returns 401');

    const authHeaders = { Origin: origin, 'X-Evo-Agent-Token': token };
    const authMachineRes = await fetch(`${agentUrl}/v1/machine`, { headers: authHeaders });
    const machineInventory = await authMachineRes.json();
    if (process.platform === 'win32') {
      assert(authMachineRes.status === 200, `Windows /v1/machine returns 200 (got ${authMachineRes.status})`);
      const canonical = MachineAdapter.fromAgentPayload(machineInventory, { nowMs: Date.now() });
      assert(canonical.source === 'AUTODETECT' && canonical.notes.includes('EVO Local Agent'), 'Windows CIM payload adapts to canonical Machine with agent origin');
      assert(typeof canonical.cpu.model === 'string' && canonical.cpu.model !== 'UNKNOWN', 'Windows physical CPU was captured');
      assert(typeof canonical.ram.sizeGb === 'number' && canonical.ram.sizeGb > 0, 'Windows physical RAM was captured');
      assert(canonical.ram.channels === null && canonical.psu.wattageW === null, 'Windows capture keeps non-WMI properties UNKNOWN');
      const osCaption = typeof machineInventory.os?.caption === 'string' ? machineInventory.os.caption : '';
      const clientOsSupported = /\bWindows (?:10|11)\b/i.test(osCaption) && !/\bServer\b/i.test(osCaption);
      assert(clientOsSupported, 'native physical acceptance requires a Windows 10/11 client CIM caption');
      const hardwareNow = Date.now();
      const hardwareSnapshot = normalizeHardwarePayload(machineInventory, { sessionId: 'WINDOWS-ACCEPTANCE', sequence: 1, nowMs: hardwareNow });
      assert(hardwareSnapshot.canonicalMachine?.id === canonical.id && hardwareSnapshot.agentConnected && hardwareSnapshot.error === null, 'native CIM inventory normalizes into an accredited DataCore hardware snapshot');
      assert(Object.values(hardwareSnapshot.temperatures).every(field => field.value === null && field.provenance === 'UNKNOWN'), 'native CIM inventory never invents CPU/GPU/ambient temperatures');
    } else {
      assert(authMachineRes.status === 503, `non-Windows /v1/machine fails explicitly (got ${authMachineRes.status})`);
      assert(machineInventory.code === 'PLATFORM_UNSUPPORTED' && machineInventory.legacyCode === 'PLATFORM_NOT_SUPPORTED' && machineInventory.hardware === null, 'non-Windows payload exposes canonical + legacy platform codes and null hardware');
      const normalized = normalizeHardwarePayload(machineInventory, { sessionId: 'VERIFY-ALL', sequence: 1 });
      assert(normalized.canonicalMachine === null && normalized.error?.includes('PLATFORM_UNSUPPORTED') === true, 'unsupported platform never becomes a Machine');
      console.log('  → Windows physical CIM/WMI inventory assertion requires running this same suite on Windows.');
    }

    const telemetryRes = await fetch(`${agentUrl}/v1/telemetry`, { headers: authHeaders });
    const telemetry = await telemetryRes.json();
    assert(telemetryRes.status === 200 && telemetry.observability?.schemaVersion === '1.0', 'authenticated telemetry endpoint is accessible');
    if (process.platform !== 'win32') {
      assert(telemetry.cpu.utilizationPercent === null && telemetry.observability.samples.every((s: any) => s.value === null), 'non-Windows telemetry contains UNKNOWN/null, not zeros');
    } else {
      const startedAt = Date.now();
      const passedBeforeNative = passed;
      const failedBeforeNative = failed;
      const nativeChecks: string[] = [];
      const startRes = await fetch(`${agentUrl}/v1/telemetry/start`, {
        method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: JSON.stringify({ intervalMs: 1000 }),
      });
      assert(startRes.status === 200 && (await startRes.json()).status === 'STARTED', 'native Windows telemetry sampling starts through the authenticated endpoint');
      try {
        let live: any = null;
        let normalized: ReturnType<typeof normalizeTelemetryBundle> | null = null;
        let localSequence = 0;
        const deadline = Date.now() + 20_000;
        while (Date.now() < deadline) {
          const response = await fetch(`${agentUrl}/v1/telemetry`, { headers: authHeaders, signal: AbortSignal.timeout(8000) });
          if (response.ok) {
            const candidate = await response.json();
            const candidateNow = Date.now();
            const candidateNormalized = normalizeTelemetryBundle(candidate, {
              sessionId: 'WINDOWS-ACCEPTANCE', sequence: ++localSequence,
              processSequence: localSequence, networkSequence: localSequence,
              expectedIntervalMs: 1000, nowMs: candidateNow,
            });
            live = candidate;
            normalized = candidateNormalized;
            if (candidateNormalized.telemetry.cpu.totalPercent.validity === 'VALID') break;
          }
          await new Promise(resolve => setTimeout(resolve, 1050));
        }
        const cpu = normalized?.telemetry.cpu.totalPercent;
        const cpuValid = Boolean(live && cpu?.validity === 'VALID' && typeof cpu.value === 'number' && cpu.value >= 0 && cpu.value <= 100);
        assert(cpuValid, 'native telemetry reaches a post-warmup VALID CPU delta within the bounded polling window');
        if (cpuValid) nativeChecks.push('CPU_DELTA_VALID');
        const memoryValid = Boolean(normalized?.telemetry.memory.usedBytes.validity === 'VALID' && normalized.telemetry.memory.pressurePercent.validity === 'VALID');
        assert(memoryValid, 'native memory counters and derived pressure normalize as VALID');
        if (memoryValid) nativeChecks.push('MEMORY_DERIVATION_VALID');
        const derivedFields = normalized ? Object.values(normalized.telemetry.fields).filter(field => field.validity === 'VALID' && ['CALCULATED', 'DERIVED'].includes(field.provenance)) : [];
        const lineageValid = derivedFields.length > 0 && derivedFields.every(field => Boolean(field.derivationMethod && field.derivedFrom?.length && field.lineageProvenances?.length && !field.lineageProvenances.includes('UNKNOWN')));
        assert(lineageValid, 'every VALID native derived metric carries recomputable method and non-UNKNOWN lineage');
        if (lineageValid) nativeChecks.push('DERIVED_LINEAGE_VALID');
        const thermalUnknown = Boolean(normalized && Object.values(normalized.telemetry.temperatures).every(field => field.value === null && field.provenance === 'UNKNOWN'));
        assert(thermalUnknown, 'native counter telemetry keeps unavailable thermal sensors UNKNOWN');
        if (thermalUnknown) nativeChecks.push('THERMAL_UNKNOWN');
        if (normalized && live) {
          const store = new TelemetryStore('WINDOWS-ACCEPTANCE', { hardware: 300_000, telemetry: 10_000, processes: 10_000, network: 10_000, services: 60_000 });
          const entry = store.setCategoryData('telemetry', normalized.telemetry, { sampleIncrement: 1, nowMs: Date.now() });
          const storeValid = !entry.isStale && store.getValidCached('telemetry')?.agentSequence === live.observability.sequence && store.getTelemetryHistory().length === 1;
          assert(storeValid, 'native frame survives DataCore temporal store ordering and freshness guards');
          if (storeValid) nativeChecks.push('STORE_TEMPORAL_VALID');
        }
      } finally {
        await fetch(`${agentUrl}/v1/telemetry/stop`, { method: 'POST', headers: { ...authHeaders, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => undefined);
      }

      const servicesRes = await fetch(`${agentUrl}/v1/services`, { headers: authHeaders, signal: AbortSignal.timeout(15_000) });
      const servicesPayload = await servicesRes.json();
      const servicesRead = servicesRes.status === 200 && Array.isArray(servicesPayload.services) && servicesPayload.services.length > 0;
      assert(servicesRead, 'native Win32_Service inventory is readable without mutating services');
      if (servicesRead) nativeChecks.push('SERVICES_CIM_READ_ONLY');
      const normalizedServices = normalizeServicesPayload(servicesPayload, { sessionId: 'WINDOWS-ACCEPTANCE', sequence: 1, nowMs: Date.now() });
      const servicesNormalized = normalizedServices.error === null && normalizedServices.items.length === servicesPayload.services?.length && normalizedServices.serviceJournal === 'EVO_AGENT_SERVICE_JOURNAL_V2';
      assert(servicesNormalized, 'native services normalize with CIM fields and a verified V2 recovery journal');
      if (servicesNormalized) nativeChecks.push('SERVICES_JOURNAL_V2_VALID');
      const noActiveLease = servicesPayload.activeExperiment === null;
      assert(noActiveLease, 'read-only native acceptance leaves no active service experiment lease');
      if (noActiveLease) nativeChecks.push('NO_SERVICE_MUTATION_LEASE');
      const allowed = new Set<string>((servicesPayload.experimentAllowlist || []).map((name: string) => name.toLowerCase()));
      const allowlistExact = allowed.size >= 3 && Array.isArray(servicesPayload.services) && servicesPayload.services.every((svc: any) => svc.experimentAllowed === allowed.has(String(svc.name).toLowerCase()));
      assert(allowlistExact, 'native experiment flags exactly match the server allowlist');
      if (allowlistExact) nativeChecks.push('SERVICE_ALLOWLIST_EXACT');

      const virtualEvidence = [
        machineInventory.motherboard?.manufacturer,
        machineInventory.motherboard?.product,
        machineInventory.bios?.vendor,
        machineInventory.bios?.version,
        ...(Array.isArray(machineInventory.gpu) ? machineInventory.gpu.map((gpu: any) => gpu?.name ?? gpu?.model) : [machineInventory.primaryGpu?.name]),
      ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
      const virtualSignature = virtualEvidence.find(value => /\b(vmware|virtualbox|qemu|kvm|virtual machine|hyper-v|parallels|bochs|xen|amazon ec2|google compute engine|openstack|proxmox)\b/i.test(value)) || null;
      const attestationAccepted = !(physicalHostRequested && virtualSignature);
      assert(attestationAccepted, 'physical-host attestation is rejected when CIM exposes a known virtual-platform signature');
      if (attestationAccepted && physicalHostRequested) nativeChecks.push('OPERATOR_PHYSICAL_HOST_ATTESTATION_ACCEPTED');
      const reportPath = process.env.EVO_WINDOWS_ACCEPTANCE_REPORT || path.resolve('artifacts/windows-native-acceptance.json');
      const nativeAssertions = { passed: passed - passedBeforeNative, failed: failed - failedBeforeNative };
      finalizeWindowsAcceptance = () => {
        const suitePassed = failed === 0;
        const windowsNativeAgentValidated = suitePassed;
        const physicalWindowsHardwareValidated = suitePassed && physicalHostRequested && !virtualSignature;
        fs.mkdirSync(path.dirname(reportPath), { recursive: true });
        fs.writeFileSync(reportPath, JSON.stringify({
          schemaVersion: 'EVO_WINDOWS_NATIVE_ACCEPTANCE_V1',
          capturedAtUtc: new Date().toISOString(),
          host: { hostname: os.hostname(), platform: process.platform, release: os.release(), arch: process.arch, osCaption: machineInventory.os?.caption ?? 'UNKNOWN', windows10Or11Client: /\bWindows (?:10|11)\b/i.test(String(machineInventory.os?.caption || '')) && !/\bServer\b/i.test(String(machineInventory.os?.caption || '')) },
          agent: { version: healthJson.version, protocol: healthJson.protocol, stoppedCleanly: agentChild?.exitCode === 0 },
          scope: { cimInventory: true, nativeCounters: true, serviceReadAndJournal: true, serviceMutation: false, ring0ThermalSensors: false, etw: false, presentMon: false, capFrameX: false, ldat: false },
          nativeGateDurationMs: Date.now() - startedAt,
          assertions: { nativeGate: nativeAssertions, fullSuite: { passed, failed } },
          suitePassed,
          checks: nativeChecks,
          windowsNativeAgentValidated,
          physicalHostAttestation: physicalHostRequested ? 'CLI_OPERATOR_CONFIRMED_PHYSICAL_HOST' : 'NOT_DECLARED',
          virtualPlatformScreen: { status: virtualSignature ? 'KNOWN_VIRTUAL_SIGNATURE' : 'NO_KNOWN_SIGNATURE_NOT_PHYSICAL_PROOF', evidence: virtualSignature },
          physicalWindowsHardwareValidated,
          physicalValidationStatus: physicalWindowsHardwareValidated ? 'VALIDATED_FOR_THIS_HOST_SCOPE' : !suitePassed ? (virtualSignature && physicalHostRequested ? 'REJECTED_VIRTUAL_PLATFORM' : 'FAILED') : !physicalHostRequested ? 'AWAITING_EXPLICIT_PHYSICAL_HOST_FLAG' : 'FAILED',
          externalBenchmarkCorrelationValidated: false,
        }, null, 2) + '\n');
        console.log(`  → Native Windows acceptance evidence: ${reportPath}`);
      };
    }

    const reusedPair = await fetch(`${agentUrl}/v1/pair`, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: pairingCode }),
    });
    assert(reusedPair.status === 400, 'single-use pairing code cannot be replayed');
  } catch (err: any) {
    assert(false, `agent integration: ${err.message}`);
  } finally {
    await stopChild(agentChild);
  }
  finalizeWindowsAcceptance?.();

  console.log('\n============================================================');
  console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
  console.log('============================================================');
  process.exit(failed > 0 ? 1 : 0);
}

runTests().catch((err) => {
  console.error('Test execution error:', err);
  process.exit(1);
});
