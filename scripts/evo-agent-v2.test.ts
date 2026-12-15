/** Synthetic fault-injection tests for the local agent. No physical Windows claim. */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer as reserveServer } from 'node:net';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WindowsServicesExperimentManager, type ServiceExperimentResult, type WindowsServiceSnapshot } from '../evo-agent/src/windowsServices';
import { shutdownAgentSafely } from '../evo-agent/src/lifecycle';

const flush = () => new Promise<void>(resolve => setImmediate(resolve));
function service(state = 'Running', startMode = 'Auto'): WindowsServiceSnapshot {
  return { name: 'SysMain', displayName: 'SysMain', state, startMode, processId: state === 'Running' ? 42 : 0, startName: 'LocalSystem', workingSetMb: state === 'Running' ? 12 : 0, experimentAllowed: true };
}
function result(action: 'START' | 'STOP', state: string, at: string, id: string): ServiceExperimentResult {
  const snap = service(state);
  return { success: true, action, serviceName: 'SysMain', before: snap, after: snap, timestamp: at, message: 'TEST_SYNTHETIC', experimentId: id };
}
function records(path: string): any[] {
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  return Array.isArray(parsed) ? parsed : parsed.records;
}

test('V2 migrates more than 32 V1 records without truncation and keeps full lifecycle evidence', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'evo-v2-migrate-'));
  const journalPath = join(directory, 'journal.json');
  const base = Date.UTC(2026, 10, 1);
  const legacy = Array.from({ length: 40 }, (_, index) => {
    const id = `legacy_${String(index).padStart(3, '0')}`;
    const at = new Date(base + index * 1000).toISOString();
    return {
      schemaVersion: 'EVO_AGENT_SERVICE_JOURNAL_V1', experimentId: id, clientTransactionId: `tx_legacy_${String(index).padStart(3, '0')}`,
      serviceName: 'SysMain', action: 'STOP', restoreAction: 'START', initialState: 'Running', initialStartMode: 'Auto',
      expiresAtMs: base + 60_000 + index * 1000, phase: 'RESTORED', changeResult: result('STOP', 'Stopped', at, id),
      rollbackResult: { ...result('START', 'Running', at, id), restoredBy: 'AUTO_TIMER' }, lastError: null, updatedAtUtc: at,
    };
  });
  try {
    writeFileSync(journalPath, JSON.stringify(legacy));
    let state = 'Running';
    let now = base + 100_000;
    const manager = new WindowsServicesExperimentManager({
      platform: 'win32', journalPath, now: () => now, createId: () => 'v2-after-migration',
      execute: async script => { state = script.includes('Stop-Service') ? 'Stopped' : 'Running'; },
      schedule: () => 1 as any, cancel: () => undefined,
    });
    (manager as any).listServices = async () => [service(state)];
    await manager.recoverFromJournal();
    const disk = JSON.parse(readFileSync(journalPath, 'utf8'));
    assert.equal(disk.schemaVersion, 'EVO_AGENT_SERVICE_JOURNAL_V2');
    assert.equal(disk.records.length, 40);
    assert.equal(manager.getExperimentJournal().length, 40);
    await manager.applyExperiment('SysMain', 'STOP', {
      autoRollbackMs: 20_000, clientTransactionId: 'tx_v2_lifecycle_001', expectedInitialState: 'Running', expectedInitialStartMode: 'Auto', requestOrigin: 'http://localhost:3000',
    });
    now += 2_000;
    await manager.restoreActiveExperiment();
    assert.equal(records(journalPath).length, 41);
    const lease = manager.getExperimentJournal().find(item => item.experimentId === 'v2-after-migration')!;
    assert.equal(lease.journalPhase, 'RESTORED');
    assert.equal(lease.originalSnapshot?.state, 'Running');
    assert.equal(lease.appliedSnapshot?.state, 'Stopped');
    assert.equal(lease.restoredSnapshot?.state, 'Running');
    assert.equal(lease.requestedState, 'Stopped');
    for (const key of ['requestedAtUtc', 'preparedAtUtc', 'appliedAtUtc', 'verifiedAtUtc', 'restoreRequestedAtUtc', 'restoredAtUtc', 'rollbackVerifiedAtUtc', 'completedAtUtc'] as const) {
      assert.ok(lease[key], `${key} must be recorded`);
    }
    const eventTypes = lease.history!.map(event => event.type);
    for (const type of ['EXPERIMENT_REQUESTED', 'PREPARED_DURABLE_BASELINE', 'CHANGE_COMMAND_STARTED', 'CHANGE_COMMAND_RETURNED', 'CHANGE_VERIFIED', 'RESTORE_REQUESTED', 'RESTORE_COMMAND_STARTED', 'RESTORE_VERIFIED']) {
      assert.ok(eventTypes.includes(type), `missing ${type}`);
    }
    assert.ok(lease.history![0].detail.includes('http://localhost:3000'));
    assert.ok(records(journalPath)[0].history.length >= lease.history!.length);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('V2 recovers a crash after PowerShell returned but before ACTIVE/CIM result was durable, without repeating STOP', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'evo-v2-post-command-'));
  const journalPath = join(directory, 'journal.json');
  let state = 'Running';
  let reads = 0;
  let postCommandDisk: string | null = null;
  try {
    const first = new WindowsServicesExperimentManager({
      platform: 'win32', journalPath, createId: () => 'crash-post-command',
      execute: async () => { state = 'Stopped'; }, schedule: () => 1 as any, cancel: () => undefined,
    });
    (first as any).listServices = async () => {
      reads++;
      if (reads === 2) {
        postCommandDisk = readFileSync(journalPath, 'utf8');
        assert.ok(records(journalPath)[0].history.some((event: any) => event.type === 'CHANGE_COMMAND_RETURNED'));
        assert.equal(records(journalPath)[0].phase, 'PREPARED');
      }
      return [service(state)];
    };
    await first.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 30_000, clientTransactionId: 'tx_crash_post_command' });
    assert.ok(postCommandDisk);
    writeFileSync(journalPath, postCommandDisk!); // abrupt crash before post-command CIM/ACTIVE commit
    const commands: string[] = [];
    const recovered = new WindowsServicesExperimentManager({
      platform: 'win32', journalPath,
      execute: async script => { commands.push(script); state = 'Running'; }, schedule: () => 1 as any, cancel: () => undefined,
    });
    (recovered as any).listServices = async () => [service(state)];
    await recovered.recoverFromJournal();
    assert.equal(state, 'Running');
    assert.equal(commands.length, 1);
    assert.ok(commands[0].includes('Start-Service'));
    assert.ok(!commands.some(command => command.includes('Stop-Service')));
    assert.equal(recovered.getExperimentJournal()[0].rollbackResult?.restoredBy, 'AGENT_RECOVERY');
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('V2 file lock serializes two manager processes and a dead-PID lock is reclaimable', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'evo-v2-lock-'));
  const journalPath = join(directory, 'journal.json');
  let state = 'Running';
  let release: () => void = () => {};
  const gate = new Promise<void>(resolve => { release = resolve; });
  const commands: string[] = [];
  const runtime = (id: string, wait = false) => ({
    platform: 'win32' as const, journalPath, createId: () => id,
    execute: async (script: string) => {
      commands.push(script);
      if (wait && script.includes('Stop-Service')) await gate;
      state = script.includes('Stop-Service') ? 'Stopped' : 'Running';
    },
    schedule: () => 1 as any, cancel: () => undefined,
  });
  try {
    const a = new WindowsServicesExperimentManager(runtime('process-a', true));
    const b = new WindowsServicesExperimentManager(runtime('process-b'));
    (a as any).listServices = async () => [service(state)];
    (b as any).listServices = async () => [service(state)];
    const first = a.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 30_000, clientTransactionId: 'tx_process_a_001' });
    await flush();
    const second = assert.rejects(
      b.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 30_000, clientTransactionId: 'tx_process_b_001' }),
      /EXPERIMENT_ALREADY_ACTIVE/
    );
    await new Promise(resolve => setTimeout(resolve, 60));
    assert.equal(commands.filter(command => command.includes('Stop-Service')).length, 1);
    release();
    await first; await second;
    await a.restoreActiveExperiment();
    assert.equal(state, 'Running');

    writeFileSync(`${journalPath}.lock`, JSON.stringify({ owner: 'dead', pid: 99_999_999 }));
    const c = new WindowsServicesExperimentManager(runtime('process-c'));
    (c as any).listServices = async () => [service(state)];
    await c.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 30_000, clientTransactionId: 'tx_process_c_001' });
    await c.restoreActiveExperiment();
    assert.equal(state, 'Running');
  } finally { release(); rmSync(directory, { recursive: true, force: true }); }
});

test('V2 refuses mutation when durable PREPARED cannot be written or baseline StartMode is not actionable', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'evo-v2-write-fail-'));
  const blocker = join(directory, 'not-a-directory');
  writeFileSync(blocker, 'x');
  let commands = 0;
  try {
    const broken = new WindowsServicesExperimentManager({
      platform: 'win32', journalPath: join(blocker, 'journal.json'),
      execute: async () => { commands++; }, schedule: () => 1 as any, cancel: () => undefined,
    });
    (broken as any).listServices = async () => [service()];
    await assert.rejects(
      broken.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 20_000, clientTransactionId: 'tx_disk_failure_01' })
    );
    assert.equal(commands, 0);

    for (const startMode of ['UNKNOWN', 'Disabled']) {
      const manager = new WindowsServicesExperimentManager({
        platform: 'win32', journalPath: null,
        execute: async () => { commands++; }, schedule: () => 1 as any, cancel: () => undefined,
      });
      (manager as any).listServices = async () => [service(startMode === 'Disabled' ? 'Stopped' : 'Running', startMode)];
      await assert.rejects(
        manager.applyExperiment('SysMain', startMode === 'Disabled' ? 'START' : 'STOP', { autoRollbackMs: 20_000, clientTransactionId: `tx_mode_${startMode.toLowerCase()}_01` }),
        startMode === 'Disabled' ? /SERVICE_START_MODE_DISABLED/ : /SERVICE_START_MODE_UNKNOWN/
      );
    }
    assert.equal(commands, 0);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('safe shutdown restores before keep-alive drain completes and reports failure closed', async () => {
  let announceRequest: () => void = () => {};
  const requestSeen = new Promise<void>(resolve => { announceRequest = resolve; });
  const server = http.createServer((_req, _res) => { announceRequest(); /* intentionally held keep-alive request */ });
  server.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => server.once('listening', resolve));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const request = http.get({ host: '127.0.0.1', port: address.port, path: '/hold', agent: new http.Agent({ keepAlive: true }) });
  request.on('error', () => undefined);
  await requestSeen;
  let active: object | null = {};
  let restoreStarted = false;
  let closeObservedAfterRestore = false;
  const originalClose = server.close.bind(server);
  server.close = ((callback?: (error?: Error) => void) => originalClose(error => {
    closeObservedAfterRestore = restoreStarted && active === null;
    callback?.(error);
  })) as typeof server.close;
  const outcome = await shutdownAgentSafely({
    server, drainTimeoutMs: 100, restoreTimeoutMs: 1000,
    services: {
      getActiveExperiment: () => active as any,
      restoreActiveExperiment: async () => {
        restoreStarted = true;
        await new Promise(resolve => setTimeout(resolve, 20));
        active = null;
        return null;
      },
    },
  });
  assert.equal(outcome.ok, true);
  assert.equal(outcome.restored, true);
  assert.equal(closeObservedAfterRestore, true);
  request.destroy();

  const failingServer = http.createServer();
  failingServer.listen(0, '127.0.0.1');
  await new Promise<void>(resolve => failingServer.once('listening', resolve));
  const failed = await shutdownAgentSafely({
    server: failingServer, restoreTimeoutMs: 60, drainTimeoutMs: 20,
    services: {
      getActiveExperiment: () => ({ journalPhase: 'UNVERIFIED' }) as any,
      restoreActiveExperiment: async () => { throw new Error('TEST_CIM_UNAVAILABLE'); },
    },
  });
  assert.equal(failed.ok, false);
  assert.equal(failed.restored, false);
  assert.match(failed.error || '', /TEST_CIM_UNAVAILABLE|TIMEOUT/);
});

test('real HTTP agent honors EVO_AGENT_PORT and exits 0 on SIGTERM with an idle keep-alive client', async () => {
  const reservation = reserveServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const address = reservation.address();
  assert.ok(address && typeof address === 'object');
  const port = address.port;
  await new Promise<void>(resolve => reservation.close(() => resolve()));
  const localAppData = mkdtempSync(join(tmpdir(), 'evo-v2-shutdown-http-'));
  const root = new URL('..', import.meta.url).pathname;
  const child = spawn(process.execPath, ['--import', 'tsx', 'evo-agent/src/index.ts'], {
    cwd: root, env: { ...process.env, EVO_AGENT_PORT: String(port), LOCALAPPDATA: localAppData }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  const agent = new http.Agent({ keepAlive: true });
  let output = '';
  child.stderr.on('data', chunk => { output += String(chunk); });
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`startup timeout: ${output}`)), 15_000);
      child.stdout.on('data', chunk => {
        output += String(chunk);
        if (output.includes('Servidor escuchando')) { clearTimeout(timer); resolve(); }
      });
      child.once('exit', code => { clearTimeout(timer); reject(new Error(`early exit ${code}: ${output}`)); });
    });
    const health = await new Promise<{ status: number; body: any }>((resolve, reject) => {
      http.get({ host: '127.0.0.1', port, path: '/health', agent }, response => {
        let raw = '';
        response.on('data', chunk => { raw += chunk; });
        response.on('end', () => resolve({ status: response.statusCode || 0, body: JSON.parse(raw) }));
      }).on('error', reject);
    });
    assert.equal(health.status, 200);
    assert.equal(health.body.port, port);
    assert.equal(health.body.serviceJournal, 'EVO_AGENT_SERVICE_JOURNAL_V2');
    assert.equal(health.body.recoveryState, 'READY');
    const exited = once(child, 'exit');
    child.kill('SIGTERM');
    const [code, signal] = await Promise.race([
      exited,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`SIGTERM timeout: ${output}`)), 8_000)),
    ]);
    assert.equal(signal, null);
    assert.equal(code, 0, output);
  } finally {
    agent.destroy();
    if (child.exitCode === null && child.signalCode === null) { child.kill('SIGKILL'); await once(child, 'exit'); }
    rmSync(localAppData, { recursive: true, force: true });
  }
});
