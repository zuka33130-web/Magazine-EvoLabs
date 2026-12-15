/** Synthetic TEST inputs exercise evidence rules and safety state machines only; never real PC evidence. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer as createNetServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  captureGaps, compareWindows, diagnoseObservations, metricStats, runServiceABExperiment,
  summarizeWindow, type LiveMetricId, type LiveObservation,
} from '../src/observability/evidenceLab';
import {
  ServiceTransactionJournal, type ServiceTransactionAdapter, type ServiceTransactionStorage,
} from '../src/observability/serviceTransactionJournal';
import {
  WindowsServicesExperimentManager,
  type ServiceExperimentResult,
  type WindowsServiceSnapshot,
} from '../evo-agent/src/windowsServices';
import type {
  AgentServiceExperimentLease,
  AgentServiceExperimentOptions,
  AgentServiceExperimentResponse,
  AgentWindowsService,
} from '../src/components/evoLabCore/services/evoAgentClient';
import { createDataField, createUnknownField } from '../src/evoDataCore/types/provenance.types';
import type { ServicesCategorySnapshot } from '../src/evoDataCore/types/process.types';

function observation(at: number, sequence: number, values: Partial<Record<LiveMetricId, number | null>> = {}, processCpu: number | null = null): LiveObservation {
  const unit: Record<LiveMetricId, string> = {
    'cpu.total': '%', 'memory.pressure': '%', 'memory.commitRatio': '%', 'disk.activity': '%',
    'disk.readLatency': 'ms', 'disk.writeLatency': 'ms', 'network.receive': 'bytes/s', 'network.send': 'bytes/s',
    'collector.duration': 'ms', 'agent.cpu': '%',
  };
  const metrics = Object.fromEntries(Object.entries(unit).map(([id, metricUnit]) => {
    const value = values[id as LiveMetricId] === undefined ? 10 : values[id as LiveMetricId]!;
    return [id, { value, unit: metricUnit, provenance: value === null ? 'UNKNOWN' : 'MEASURED', validity: value === null ? 'UNKNOWN' : 'VALID', source: 'TEST_SYNTHETIC', error: value === null ? 'TEST_UNKNOWN' : null }];
  })) as LiveObservation['metrics'];
  return {
    capturedAtUtc: new Date(at).toISOString(), receivedAtMs: at + 5, sequence, sessionId: 'TEST', intervalMs: 2000, metrics,
    processes: processCpu === null ? [] : [{ pid: 77, name: 'test-workload.exe', cpuPercent: processCpu, workingSetBytes: 0 }],
    selectedProcessCount: processCpu === null ? 0 : 1, totalProcessCount: 120, captureError: null,
  };
}
function series(values: number[], start = Date.UTC(2026, 11, 12), processCpu: number | null = null): LiveObservation[] {
  return values.map((cpu, index) => observation(start + index * 2000, index + 1, { 'cpu.total': cpu }, processCpu));
}

class MemoryStorage implements ServiceTransactionStorage {
  readonly values = new Map<string, string>();
  failWrites = false;
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) {
    if (this.failWrites) throw new Error('TEST_QUOTA_EXCEEDED');
    this.values.set(key, value);
  }
}

test('diagnostic rules reject a single spike, preserve zero and explain sustained CPU without causal overclaim', () => {
  const spike = diagnoseObservations([observation(Date.now(), 1, { 'cpu.total': 100 })]);
  assert.equal(spike[0].level, 'INSUFFICIENT_EVIDENCE');
  const stats = metricStats(series([0, 0, 0, 0, 0, 0]), 'cpu.total');
  assert.equal(stats.mean, 0); assert.equal(stats.min, 0); assert.equal(stats.count, 6);
  const findings = diagnoseObservations(series([95, 96, 94, 100, 92, 97], undefined, 180), 'Escena fija TEST');
  const cpu = findings.find(item => item.id === 'cpu-sustained')!;
  assert.equal(cpu.level, 'ATTENTION');
  assert.match(cpu.interpretation, /test-workload\.exe/);
  assert.match(cpu.doesNotProve, /No demuestra/);
  assert.equal(cpu.evidenceUtc.from?.endsWith('Z'), true);
});

test('UTC/sequence gaps remain explicit and comparisons never invent relative gain from a zero baseline', () => {
  const observations = series([10, 10, 10, 10]);
  observations[3] = observation(Date.parse(observations[2].capturedAtUtc) + 9000, 5, { 'cpu.total': 10 });
  const gaps = captureGaps(observations);
  assert.equal(gaps.length, 1); assert.equal(gaps[0].missingSequences, 1); assert.equal(gaps[0].elapsedMs, 9000);
  const before = summarizeWindow(series([0, 0, 0, 0, 0, 0]));
  const after = summarizeWindow(series([10, 10, 10, 10, 10, 10], Date.UTC(2026, 11, 12, 1)));
  const result = compareWindows(before, after, false);
  assert.equal(result.comparable, false);
  const cpu = result.metrics.find(item => item.metricId === 'cpu.total')!;
  assert.equal(cpu.deltaAfterMinusBefore, 10); assert.equal(cpu.relativePercent, null);
  const noise = compareWindows(before, summarizeWindow(series([1, 1, 1, 1, 1, 1], Date.UTC(2026, 11, 12, 1))), true);
  assert.equal(noise.metrics[0].interpretation, 'NO_DETECTABLE_DIFFERENCE');
});

function servicesSnapshot(
  serviceName: string,
  state: string,
  workingSetMb: number,
  activeExperiment: AgentServiceExperimentLease | null = null,
  experimentJournal: AgentServiceExperimentLease[] = [],
  startMode = 'Auto',
  serviceJournal: ServicesCategorySnapshot['serviceJournal'] = 'EVO_AGENT_SERVICE_JOURNAL_V1'
): ServicesCategorySnapshot {
  const field = <T,>(id: string, value: T | null, unit: string) => value === null
    ? createUnknownField<T>(id, unit, 'TEST_UNKNOWN')
    : createDataField<T>({ id, value, unit, source: 'TEST_CIM', provenance: 'SYSTEM_REPORTED' });
  const count = field('services.count', 1, 'count');
  return {
    category: 'services', capturedAtUtc: new Date().toISOString(), sessionId: 'TEST', sequence: 1, error: null,
    count, experimentAllowlist: ['SysMain', 'WSearch', 'Spooler', 'DiagTrack'], fields: { [count.id]: count },
    activeExperiment, experimentJournal, serviceJournal, serviceJournalError: serviceJournal === 'UNVERIFIED' ? 'TEST_RECOVERY_BLOCKED' : null,
    items: [{ name: serviceName, displayName: 'Servicio TEST', state: field(`services.${serviceName}.state`, state, 'text'), startMode: field(`services.${serviceName}.startMode`, startMode, 'text'), processId: field(`services.${serviceName}.pid`, state === 'Running' ? 42 : 0, 'count'), startName: field(`services.${serviceName}.account`, 'LocalSystem', 'text'), workingSetMb: field(`services.${serviceName}.workingSetMb`, workingSetMb, 'MB'), experimentAllowed: true }],
  };
}

function rawService(name: string, state: string, startMode = 'Auto'): AgentWindowsService {
  return { name, displayName: 'Servicio TEST', state, startMode, processId: state === 'Running' ? 42 : 0, startName: 'LocalSystem', workingSetMb: state === 'Running' ? 20 : 0, experimentAllowed: true };
}

function createMockAgentAdapter(initialName = 'SysMain', initialState = 'Running') {
  let state = initialState;
  let startMode = 'Auto';
  let sequence = 0;
  let active: AgentServiceExperimentLease | null = null;
  const completed: AgentServiceExperimentLease[] = [];
  const calls: Array<{ action: 'STOP' | 'START'; options?: AgentServiceExperimentOptions }> = [];
  let loseNextApplyResponse = false;
  let autoRestoreBeforeResponseLoss = false;
  const restore = (lease: AgentServiceExperimentLease, tx?: string): AgentServiceExperimentResponse => {
    const before = rawService(lease.serviceName, state, startMode);
    state = lease.initialState;
    const result: AgentServiceExperimentResponse = {
      success: true, action: lease.restoreAction, serviceName: lease.serviceName, before,
      after: rawService(lease.serviceName, state, startMode), timestamp: new Date().toISOString(),
      message: 'TEST_RESTORED', provenance: 'SYSTEM_REPORTED', safety: 'TEST', experimentId: lease.experimentId,
      clientTransactionId: tx, autoRollbackAtUtc: null, restoredBy: 'USER',
    };
    active = null;
    completed.unshift({ ...lease, journalPhase: 'RESTORED', rollbackResult: result });
    return result;
  };
  const adapter: ServiceTransactionAdapter = {
    getServices: async () => servicesSnapshot(initialName, state, state === 'Running' ? 20 : 0, active, completed, startMode),
    apply: async (name, action, options) => {
      calls.push({ action, options });
      if (options?.rollbackExperimentId) {
        if (!active || active.experimentId !== options.rollbackExperimentId) {
          const done = completed.find(item => item.experimentId === options.rollbackExperimentId);
          if (done?.rollbackResult) return done.rollbackResult;
          throw new Error('EXPERIMENT_LEASE_NOT_FOUND');
        }
        return restore(active, options.clientTransactionId);
      }
      if (!options?.clientTransactionId || !options.autoRollbackMs) throw new Error('TEST_LEASE_REQUIRED');
      const before = rawService(name, state, startMode);
      const initialState = state, initialStartMode = startMode;
      state = action === 'STOP' ? 'Stopped' : 'Running';
      const experimentId = `test-lease-${++sequence}`;
      const lease: AgentServiceExperimentLease = {
        experimentId, clientTransactionId: options.clientTransactionId, serviceName: name, action,
        restoreAction: action === 'STOP' ? 'START' : 'STOP', initialState, initialStartMode,
        journalPhase: 'ACTIVE', autoRollbackAtUtc: new Date(Date.now() + options.autoRollbackMs).toISOString(),
        changeTimestamp: new Date().toISOString(), rollbackResult: null,
      };
      active = lease;
      const response: AgentServiceExperimentResponse = {
        success: true, action, serviceName: name, before, after: rawService(name, state, startMode),
        timestamp: new Date().toISOString(), message: 'TEST_CHANGED', provenance: 'SYSTEM_REPORTED', safety: 'TEST',
        experimentId, clientTransactionId: options.clientTransactionId, autoRollbackAtUtc: lease.autoRollbackAtUtc,
      };
      if (loseNextApplyResponse) {
        loseNextApplyResponse = false;
        if (autoRestoreBeforeResponseLoss) restore(lease, options.clientTransactionId);
        throw new Error('TEST_HTTP_RESPONSE_LOST_AFTER_COMMAND');
      }
      return response;
    },
  };
  return {
    adapter, calls,
    get state() { return state; }, set state(value: string) { state = value; },
    get startMode() { return startMode; }, set startMode(value: string) { startMode = value; },
    set loseNextApplyResponse(value: boolean) { loseNextApplyResponse = value; },
    set autoRestoreBeforeResponseLoss(value: boolean) { autoRestoreBeforeResponseLoss = value; },
  };
}

test('A/B orchestrator uses equal windows, durable transaction, opposite action and final CIM verification', async () => {
  const mock = createMockAgentAdapter('SysMain', 'Running');
  const storage = new MemoryStorage();
  const events: string[] = [];
  let now = Date.UTC(2026, 11, 12);
  const report = await runServiceABExperiment(
    { serviceName: 'SysMain', durationMs: 20_000, intervalMs: 2000, workload: 'Escena TEST', stableWorkloadDeclared: true },
    {
      now: () => (now += 1000), ...mock.adapter,
      transactionJournal: new ServiceTransactionJournal({ storage, ownerInstanceId: 'tab_ab_1' }),
      captureWindow: async phase => { events.push(`CAPTURE_${phase}`); return series([10, 10, 10, 10, 10, 10], now); },
    }, () => undefined, new AbortController().signal
  );
  assert.equal(report.status, 'COMPLETE'); assert.equal(report.rollback.verified, true);
  assert.equal(report.initialState, 'Running'); assert.equal(report.rollback.finalState, 'Running');
  assert.equal(report.serviceWorkingSetMb.changed, 0);
  assert.equal(report.journal.phase, 'RESTORED'); assert.equal(report.journal.verification, 'AGENT_LEASE_AND_CIM');
  assert.deepEqual(events, ['CAPTURE_BEFORE', 'CAPTURE_AFTER']);
  assert.equal(mock.calls[0].action, 'STOP'); assert.equal(mock.calls[1].action, 'START');
  assert.match(JSON.stringify(mock.calls[0].options), /110000/);
  assert.match(JSON.stringify(mock.calls[0].options), /clientTransactionId/);
  assert.match(JSON.stringify(mock.calls[1].options), /rollbackExperimentId/);
});

test('abort during AFTER still restores via journal; disallowed service never reaches capture/action', async () => {
  const mock = createMockAgentAdapter('WSearch', 'Stopped');
  const controller = new AbortController();
  const report = await runServiceABExperiment(
    { serviceName: 'WSearch', durationMs: 20_000, intervalMs: 2000, workload: 'TEST', stableWorkloadDeclared: true },
    {
      ...mock.adapter, transactionJournal: new ServiceTransactionJournal({ storage: new MemoryStorage(), ownerInstanceId: 'tab_abort' }),
      captureWindow: async phase => { if (phase === 'AFTER') controller.abort(); controller.signal.throwIfAborted(); return series([5, 5, 5, 5, 5, 5]); },
    }, () => undefined, controller.signal
  );
  assert.equal(mock.calls.length, 2); assert.equal(mock.state, 'Stopped');
  assert.equal(report.rollback.verified, true); assert.equal(report.status, 'ROLLED_BACK_AFTER_ERROR');
  let captured = false;
  const blocked = await runServiceABExperiment(
    { serviceName: 'RpcSs', durationMs: 20_000, intervalMs: 2000, workload: 'TEST', stableWorkloadDeclared: true },
    {
      getServices: async () => servicesSnapshot('RpcSs', 'Running', 1),
      transactionJournal: new ServiceTransactionJournal({ storage: new MemoryStorage(), ownerInstanceId: 'tab_blocked' }),
      captureWindow: async () => { captured = true; return []; }, apply: async () => { throw new Error('MUST_NOT_RUN'); },
    }, () => undefined, new AbortController().signal
  );
  assert.equal(captured, false); assert.match(blocked.errors[0], /ALLOWLIST/);
  assert.equal(blocked.status, 'ABORTED_BEFORE_MUTATION');
});

test('A/B adopts the identical agent lease when the mutation HTTP response is lost', async () => {
  const mock = createMockAgentAdapter('SysMain', 'Running');
  mock.loseNextApplyResponse = true;
  const storage = new MemoryStorage();
  const report = await runServiceABExperiment(
    { serviceName: 'SysMain', durationMs: 10_000, intervalMs: 2000, workload: 'TEST perdida HTTP', stableWorkloadDeclared: true },
    {
      ...mock.adapter, transactionJournal: new ServiceTransactionJournal({ storage, ownerInstanceId: 'tab_lost_http' }),
      captureWindow: async () => series([10, 10, 10, 10, 10, 10]),
    }, () => undefined, new AbortController().signal
  );
  assert.equal(mock.calls.filter(call => !call.options?.rollbackExperimentId).length, 1);
  assert.equal(report.status, 'COMPLETE'); assert.equal(report.journal.phase, 'RESTORED');
  assert.match(report.journal.lastError || '', /Respuesta inicial incierta/);
});

function windowsService(state: string, startMode = 'Auto'): WindowsServiceSnapshot {
  return { name: 'SysMain', displayName: 'SysMain', state, startMode, processId: state === 'Running' ? 10 : 0, startName: 'LocalSystem', workingSetMb: state === 'Running' ? 12 : 0, experimentAllowed: true };
}
const flush = () => new Promise<void>(resolve => setImmediate(resolve));
async function waitUntil(predicate: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.fail('Timed out waiting for asynchronous CIM reconciliation');
}

function readAgentRecords(path: string): any[] {
  const parsed = JSON.parse(readFileSync(path, 'utf8'));
  return Array.isArray(parsed) ? parsed : parsed.records;
}
function writeAgentRecords(path: string, records: any[]): void {
  writeFileSync(path, JSON.stringify({ schemaVersion: 'EVO_AGENT_SERVICE_JOURNAL_V2', records }, null, 2));
}


test('agent requires durable transaction + bounded lease, is single and auto-restores without browser', async () => {
  let state = 'Running', timerCallback: (() => void) | null = null, now = 1_000;
  const commands: string[] = [];
  const manager = new WindowsServicesExperimentManager({
    platform: 'win32', now: () => now, createId: () => 'fixed-lease', journalPath: null,
    execute: async script => { commands.push(script); state = script.includes('Stop-Service') ? 'Stopped' : 'Running'; },
    schedule: callback => { timerCallback = callback; return 1 as any; }, cancel: () => { timerCallback = null; },
  });
  (manager as any).listServices = async () => [windowsService(state)];
  await assert.rejects(manager.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 10_000 }), /CLIENT_TRANSACTION_ID_REQUIRED/);
  await assert.rejects(manager.applyExperiment('SysMain', 'STOP', { clientTransactionId: 'tx_required_1' }), /INVALID_ROLLBACK_WINDOW/);
  assert.equal(commands.length, 0);
  const options = { autoRollbackMs: 10_000, clientTransactionId: 'tx_fixed_lease' };
  const changed = await manager.applyExperiment('sysmain', 'STOP', options);
  assert.equal(state, 'Stopped'); assert.equal(changed.after?.state, 'Stopped'); assert.equal(changed.autoRollbackAtUtc, new Date(11_000).toISOString());
  const replay = await manager.applyExperiment('SysMain', 'STOP', options);
  assert.equal(replay.experimentId, 'fixed-lease'); assert.equal(commands.length, 1);
  await assert.rejects(manager.applyExperiment('SysMain', 'START', { autoRollbackMs: 10_000, clientTransactionId: 'tx_other_lease' }), /EXPERIMENT_ALREADY_ACTIVE/);
  now = 11_000; timerCallback!(); await waitUntil(() => manager.getActiveExperiment() === null);
  assert.equal(state, 'Running'); assert.equal(manager.getActiveExperiment(), null); assert.equal(commands.length, 2);
  const idempotent = await manager.applyExperiment('SysMain', 'START', { rollbackExperimentId: 'fixed-lease', clientTransactionId: 'tx_fixed_lease' });
  assert.equal(idempotent.success, true); assert.equal(commands.length, 2);
  await assert.rejects(manager.applyExperiment('SysMain', 'STOP', options), /EXPERIMENT_ALREADY_RESTORED/);
  await assert.rejects(manager.applyExperiment('RpcSs', 'STOP', options), /ALLOWLIST/); assert.equal(commands.length, 2);
});

test('agent writes PREPARED before command and recovers ACTIVE/PREPARED journal after process restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'evo-service-journal-'));
  const journalPath = join(directory, 'journal.json');
  let state = 'Running', now = 5_000;
  const commands: string[] = [];
  const runtime = {
    platform: 'win32' as const, now: () => now, journalPath,
    schedule: (_callback: () => void) => 1 as any, cancel: () => undefined,
    execute: async (script: string) => {
      const disk = readAgentRecords(journalPath);
      if (script.includes('Stop-Service')) assert.equal(disk[0].phase, 'PREPARED', 'write-ahead intent must reach disk before PowerShell');
      else assert.equal(disk[0].phase, 'ROLLBACK_REQUESTED');
      commands.push(script); state = script.includes('Stop-Service') ? 'Stopped' : 'Running';
    },
  };
  try {
    const first = new WindowsServicesExperimentManager({ ...runtime, createId: () => 'restart-lease' });
    (first as any).listServices = async () => [windowsService(state)];
    await first.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 20_000, clientTransactionId: 'tx_restart_123' });
    assert.equal(state, 'Stopped');
    assert.equal(readAgentRecords(journalPath)[0].phase, 'ACTIVE');

    // Simulate crash immediately after PREPARED (before the command result was known).
    const prepared = readAgentRecords(journalPath);
    prepared[0].phase = 'PREPARED'; prepared[0].changeResult = null; prepared[0].appliedAtUtc = null; prepared[0].verifiedAtUtc = null;
    writeAgentRecords(journalPath, prepared);
    commands.length = 0;
    const recovered = new WindowsServicesExperimentManager({ ...runtime, createId: () => 'unused' });
    (recovered as any).listServices = async () => [windowsService(state)];
    await recovered.recoverFromJournal();
    assert.equal(state, 'Running'); assert.equal(commands.length, 1);
    assert.equal(recovered.getActiveExperiment(), null);
    const descriptor = recovered.getExperimentJournal().find(item => item.clientTransactionId === 'tx_restart_123')!;
    assert.equal(descriptor.journalPhase, 'RESTORED'); assert.equal(descriptor.initialState, 'Running');
    assert.equal(descriptor.rollbackResult?.restoredBy, 'AGENT_RECOVERY');
    await assert.rejects(
      recovered.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 20_000, clientTransactionId: 'tx_restart_123' }),
      /EXPERIMENT_ALREADY_RESTORED/
    );
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('agent corrupt or structurally invalid journal stays read-only UNVERIFIED without overwriting evidence', async () => {
  for (const content of [
    '{not-json',
    JSON.stringify([{
      schemaVersion: 'EVO_AGENT_SERVICE_JOURNAL_V1', experimentId: 'bad-inverse', clientTransactionId: 'tx_bad_inverse',
      serviceName: 'SysMain', action: 'STOP', restoreAction: 'STOP', initialState: 'Running', initialStartMode: 'Auto',
      expiresAtMs: 30_000, phase: 'ACTIVE', changeResult: { success: true }, rollbackResult: null,
      lastError: null, updatedAtUtc: new Date(5_000).toISOString(),
    }]),
    JSON.stringify({ schemaVersion: 'EVO_AGENT_SERVICE_JOURNAL_FUTURE', records: [] }),
  ]) {
    const directory = mkdtempSync(join(tmpdir(), 'evo-service-corrupt-'));
    const journalPath = join(directory, 'journal.json');
    writeFileSync(journalPath, content);
    let commands = 0;
    try {
      const manager = new WindowsServicesExperimentManager({
        platform: 'win32', now: () => 10_000, journalPath, execute: async () => { commands += 1; },
        schedule: () => 1 as any, cancel: () => undefined,
      });
      await manager.recoverFromJournal();
      assert.equal(manager.getJournalStatus().protocol, 'UNVERIFIED');
      assert.match(manager.getJournalStatus().error || '', /SERVICE_JOURNAL_CORRUPT/);
      await assert.rejects(
        manager.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 20_000, clientTransactionId: 'tx_after_corrupt' }),
        /SERVICE_JOURNAL_RECOVERY_BLOCKED: SERVICE_JOURNAL_CORRUPT/
      );
      assert.equal(commands, 0);
      assert.equal(readFileSync(journalPath, 'utf8'), content, 'corrupt evidence is never silently replaced');
    } finally { rmSync(directory, { recursive: true, force: true }); }
  }
});

test('agent orphan journal without clientTransactionId persists UNVERIFIED and blocks mutations across restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'evo-service-orphan-'));
  const journalPath = join(directory, 'journal.json');
  const orphan = {
    schemaVersion: 'EVO_AGENT_SERVICE_JOURNAL_V1', experimentId: 'orphan-lease', clientTransactionId: null,
    serviceName: 'SysMain', action: 'STOP', restoreAction: 'START', initialState: 'Running', initialStartMode: 'Auto',
    expiresAtMs: 30_000, phase: 'ACTIVE', changeResult: { success: true }, rollbackResult: null,
    lastError: null, updatedAtUtc: new Date(5_000).toISOString(),
  };
  writeFileSync(journalPath, JSON.stringify([orphan]));
  let commands = 0;
  try {
    const runtime = {
      platform: 'win32' as const, now: () => 10_000, journalPath,
      execute: async () => { commands += 1; }, schedule: () => 1 as any, cancel: () => undefined,
    };
    const first = new WindowsServicesExperimentManager(runtime);
    (first as any).listServices = async () => [windowsService('Stopped')];
    await first.recoverFromJournal();
    assert.equal(first.getJournalStatus().protocol, 'UNVERIFIED');
    assert.match(first.getJournalStatus().error || '', /JOURNAL_WITHOUT_CLIENT_TRANSACTION_ID \(SysMain\/orphan-lease\)/);
    assert.equal(first.getActiveExperiment(), null);
    const persisted = readAgentRecords(journalPath)[0];
    assert.equal(persisted.phase, 'UNVERIFIED'); assert.match(persisted.lastError, /revisión manual requerida/);
    await assert.rejects(
      first.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 20_000, clientTransactionId: 'tx_blocked_orphan' }),
      /SERVICE_JOURNAL_RECOVERY_BLOCKED/
    );
    const restarted = new WindowsServicesExperimentManager(runtime);
    await restarted.recoverFromJournal();
    assert.equal(restarted.getJournalStatus().protocol, 'UNVERIFIED');
    assert.equal(commands, 0, 'neither recovery nor blocked mutation may invoke PowerShell');
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('agent keeps UNVERIFIED lease and retries failed rollback until CIM confirms', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'evo-service-retry-'));
  const journalPath = join(directory, 'journal.json');
  let state = 'Running', startMode = 'Auto', starts = 0;
  let retry: (() => void) | null = null;
  try {
    const manager = new WindowsServicesExperimentManager({
      platform: 'win32', journalPath, createId: (() => { let n = 0; return () => n++ === 0 ? 'retry-lease' : `retry-lease-${n}`; })(),
      execute: async script => {
        if (script.includes('Stop-Service')) { state = 'Stopped'; return; }
        starts++;
        if (starts === 1) throw new Error('TEST_START_FAILED');
        state = 'Running';
      },
      schedule: callback => { retry = callback; return 1 as any; }, cancel: () => { retry = null; },
    });
    (manager as any).listServices = async () => [windowsService(state, startMode)];
    await manager.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 30_000, clientTransactionId: 'tx_retry_123' });
    await assert.rejects(
      manager.applyExperiment('SysMain', 'START', { rollbackExperimentId: 'retry-lease', clientTransactionId: 'tx_retry_123' }),
      /TEST_START_FAILED/
    );
    assert.equal(manager.getActiveExperiment()?.journalPhase, 'UNVERIFIED');
    assert.equal(readAgentRecords(journalPath)[0].phase, 'UNVERIFIED');
    retry!(); await waitUntil(() => manager.getActiveExperiment() === null);
    assert.equal(state, 'Running'); assert.equal(manager.getActiveExperiment(), null);
    assert.equal(manager.getExperimentJournal()[0].journalPhase, 'RESTORED');

    // State alone is insufficient if StartMode changed during the lease.
    const secondLease = await manager.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 30_000, clientTransactionId: 'tx_startmode_1' });
    startMode = 'Manual';
    await assert.rejects(
      manager.applyExperiment('SysMain', 'START', { rollbackExperimentId: secondLease.experimentId, clientTransactionId: 'tx_startmode_1' }),
      /SERVICE_START_MODE_CHANGED_UNEXPECTEDLY/
    );
    assert.equal(state, 'Stopped', 'external StartMode interference must fail closed before issuing START');
    assert.equal(manager.getActiveExperiment()?.journalPhase, 'UNVERIFIED');
    startMode = 'Auto'; retry!(); await waitUntil(() => manager.getActiveExperiment() === null);
    assert.equal(state, 'Running'); assert.equal(manager.getActiveExperiment(), null);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test('agent attempts immediate restoration when post-change CIM verification fails', async () => {
  let state = 'Running', reads = 0;
  const manager = new WindowsServicesExperimentManager({
    platform: 'win32', createId: () => 'verify-failure', journalPath: null,
    execute: async script => { state = script.includes('Stop-Service') ? 'Stopped' : 'Running'; },
  });
  (manager as any).listServices = async () => {
    reads++;
    if (reads === 2) throw new Error('TEST_CIM_READ_FAILED');
    return [windowsService(state)];
  };
  await assert.rejects(
    manager.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 10_000, clientTransactionId: 'tx_cim_failure' }),
    /TEST_CIM_READ_FAILED/
  );
  assert.equal(state, 'Running'); assert.equal(manager.getActiveExperiment(), null);
});

test('browser journal never sends mutation when durable PREPARED cannot be written', async () => {
  const storage = new MemoryStorage(); storage.failWrites = true;
  const mock = createMockAgentAdapter();
  const journal = new ServiceTransactionJournal({ storage, ownerInstanceId: 'tab_storage_fail' });
  await assert.rejects(
    journal.start({ serviceName: 'SysMain', action: 'STOP', owner: 'MATRIX_SERVICES', leaseMs: 30_000 }, mock.adapter),
    /BROWSER_SERVICE_JOURNAL_WRITE_FAILED/
  );
  assert.equal(mock.calls.length, 0); assert.equal(mock.state, 'Running'); assert.equal(journal.getPending().length, 0);
});

test('browser adopts lease after uncertain POST and restores exactly once', async () => {
  const mock = createMockAgentAdapter(); mock.loseNextApplyResponse = true;
  const journal = new ServiceTransactionJournal({ storage: new MemoryStorage(), ownerInstanceId: 'tab_adopt' });
  const started = await journal.start({ serviceName: 'SysMain', action: 'STOP', owner: 'MATRIX_SERVICES', leaseMs: 30_000 }, mock.adapter);
  assert.equal(started.adoptedAfterUncertainApply, true); assert.equal(started.record.phase, 'APPLIED');
  assert.equal(mock.calls.length, 1); assert.equal(mock.state, 'Stopped');
  const restored = await journal.restore(started.record, mock.adapter);
  assert.equal(restored.record.phase, 'RESTORED'); assert.equal(restored.record.terminalVerification, 'AGENT_LEASE_AND_CIM');
  assert.equal(mock.state, 'Running'); assert.equal(mock.calls.length, 2); assert.equal(journal.getPending().length, 0);
});

test('browser reconciles auto-restored lost POST without claiming a new mutation or leaving UNVERIFIED', async () => {
  const mock = createMockAgentAdapter();
  mock.loseNextApplyResponse = true; mock.autoRestoreBeforeResponseLoss = true;
  const journal = new ServiceTransactionJournal({ storage: new MemoryStorage(), ownerInstanceId: 'tab_auto_done' });
  await assert.rejects(
    journal.start({ serviceName: 'SysMain', action: 'STOP', owner: 'WINDOWS_XRAY', leaseMs: 30_000 }, mock.adapter),
    /TEST_HTTP_RESPONSE_LOST/
  );
  const record = journal.list()[0];
  assert.equal(record.phase, 'RESTORED'); assert.equal(record.terminalVerification, 'AGENT_JOURNAL_AND_CIM');
  assert.equal(journal.getPending().length, 0); assert.equal(mock.state, 'Running');
});

test('same-tab reload restores pending journal; a fresh live other tab is deferred until stale', async () => {
  let now = Date.UTC(2026, 11, 12);
  const storage = new MemoryStorage();
  const mock = createMockAgentAdapter();
  const first = new ServiceTransactionJournal({ storage, now: () => now, ownerInstanceId: 'tab_reload_same' });
  const started = await first.start({ serviceName: 'SysMain', action: 'STOP', owner: 'EVIDENCE_AB', leaseMs: 60_000 }, mock.adapter);
  const reloaded = new ServiceTransactionJournal({ storage, now: () => now, ownerInstanceId: 'tab_reload_same' });
  const recovery = await reloaded.reconcile(mock.adapter);
  assert.equal(recovery.restored[0]?.clientTransactionId, started.record.clientTransactionId);
  assert.equal(mock.state, 'Running');

  await first.start({ serviceName: 'SysMain', action: 'STOP', owner: 'EVIDENCE_AB', leaseMs: 60_000 }, mock.adapter);
  const callsBefore = mock.calls.length;
  const otherTab = new ServiceTransactionJournal({ storage, now: () => now, ownerInstanceId: 'tab_other_live' });
  const deferred = await otherTab.reconcile(mock.adapter);
  assert.equal(deferred.deferred.length, 1); assert.equal(mock.calls.length, callsBefore); assert.equal(mock.state, 'Stopped');
  now += 20_001;
  const staleRecovery = await otherTab.reconcile(mock.adapter);
  assert.equal(staleRecovery.restored.length, 1); assert.equal(mock.state, 'Running');
});

test('legacy agent lease can still be restored, but new mutations require journal protocol v1', async () => {
  let state = 'Stopped';
  let rollbackCalls = 0;
  const legacyLease: AgentServiceExperimentLease = {
    experimentId: 'legacy-active', clientTransactionId: null, serviceName: 'SysMain', action: 'STOP', restoreAction: 'START',
    initialState: 'Running', initialStartMode: 'Auto', journalPhase: 'ACTIVE',
    autoRollbackAtUtc: new Date(Date.now() + 30_000).toISOString(), changeTimestamp: null, rollbackResult: null,
  };
  let activeLegacy: AgentServiceExperimentLease | null = legacyLease;
  const legacyAdapter: ServiceTransactionAdapter = {
    getServices: async () => servicesSnapshot('SysMain', state, state === 'Running' ? 20 : 0, activeLegacy, [], 'Auto', null),
    apply: async (_name, action, options) => {
      assert.equal(action, 'START'); assert.equal(options?.rollbackExperimentId, 'legacy-active');
      assert.equal(options?.clientTransactionId, undefined);
      rollbackCalls++; state = 'Running'; activeLegacy = null;
      return { success: true, action, serviceName: 'SysMain', before: rawService('SysMain', 'Stopped'), after: rawService('SysMain', 'Running'), timestamp: new Date().toISOString(), message: 'TEST', provenance: 'SYSTEM_REPORTED', safety: 'TEST', experimentId: 'legacy-active', autoRollbackAtUtc: null };
    },
  };
  const journal = new ServiceTransactionJournal({ storage: new MemoryStorage(), ownerInstanceId: 'tab_legacy' });
  const recovered = await journal.reconcile(legacyAdapter);
  assert.equal(recovered.restored.length, 1); assert.equal(rollbackCalls, 1); assert.equal(state, 'Running');
  await assert.rejects(
    journal.start({ serviceName: 'SysMain', action: 'STOP', owner: 'MATRIX_SERVICES', leaseMs: 30_000 }, {
      ...legacyAdapter,
      getServices: async () => servicesSnapshot('SysMain', 'Running', 20, null, [], 'Auto', null),
    }),
    /AGENT_UPDATE_REQUIRED_SERVICE_JOURNAL/
  );
  assert.equal(rollbackCalls, 1);
});


test('agente HTTP real bloquea POST con journal corrupto: 409, diagnóstico y evidencia intacta', async () => {
  const root = new URL('..', import.meta.url).pathname;
  const localAppData = mkdtempSync(join(tmpdir(), 'evo-agent-http-'));
  const journalDir = join(localAppData, 'EvoLabs', 'agent');
  mkdirSync(journalDir, { recursive: true });
  const journalFile = join(journalDir, 'service-journal-v1.json');
  const damaged = Buffer.from('{"schemaVersion":"EVO_AGENT_SERVICE_JOURNAL_V1","records":[', 'utf8');
  writeFileSync(journalFile, damaged);
  const reservation = createNetServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const address = reservation.address();
  assert.ok(address && typeof address === 'object');
  const port = address.port;
  await new Promise<void>(resolve => reservation.close(() => resolve()));
  const child = spawn(process.execPath, ['--import', 'tsx', 'evo-agent/src/index.ts'], {
    cwd: root,
    env: { ...process.env, EVO_AGENT_PORT: String(port), LOCALAPPDATA: localAppData },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let stdout = '', stderr = '';
  child.stderr.on('data', chunk => { stderr += String(chunk); });
  try {
    const code = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Agent start timeout\n${stdout}\n${stderr}`)), 15_000);
      child.stdout.on('data', chunk => {
        stdout += String(chunk);
        const match = stdout.match(/\[PAIRING\][^\n]*?(\d{6})/);
        if (match && stdout.includes('Servidor escuchando')) { clearTimeout(timer); resolve(match[1]); }
      });
      child.once('exit', exitCode => { clearTimeout(timer); reject(new Error(`Agent exited ${exitCode}\n${stdout}\n${stderr}`)); });
    });
    const base = `http://127.0.0.1:${port}`;
    const degradedHealth = await (await fetch(`${base}/health`)).json() as any;
    assert.equal(degradedHealth.status, 'DEGRADED');
    assert.equal(degradedHealth.recoveryState, 'BLOCKED');
    assert.equal(degradedHealth.serviceJournal, 'UNVERIFIED');
    const mutationBody = JSON.stringify({ serviceName: 'SysMain', action: 'STOP', autoRollbackMs: 30_000, clientTransactionId: 'HTTP_TEST_TX_0001' });
    const unauthenticated = await fetch(`${base}/v1/services/experiment`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: mutationBody });
    assert.equal(unauthenticated.status, 401, 'service mutations always require a paired session');
    const invalidToken = await fetch(`${base}/v1/services`, { headers: { 'x-evo-agent-token': '0'.repeat(64) } });
    assert.equal(invalidToken.status, 401);
    const pair = await fetch(`${base}/v1/pair`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code }) });
    assert.equal(pair.status, 200);
    const { sessionToken } = await pair.json() as { sessionToken: string };
    assert.match(sessionToken, /^[0-9a-f]{64}$/);
    const response = await fetch(`${base}/v1/services/experiment`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-evo-agent-token': sessionToken },
      body: JSON.stringify({ serviceName: 'SysMain', action: 'STOP', autoRollbackMs: 30_000, clientTransactionId: 'HTTP_TEST_TX_0001' }),
    });
    assert.equal(response.status, 409);
    const payload = await response.json() as { error: string; message: string };
    assert.equal(payload.error, 'SERVICE_EXPERIMENT_FAILED');
    assert.match(payload.message, /SERVICE_JOURNAL_RECOVERY_BLOCKED/);
    assert.deepEqual(readFileSync(journalFile), damaged, 'POST must not overwrite damaged journal evidence');
  } finally {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGKILL');
      await once(child, 'exit');
    }
    rmSync(localAppData, { recursive: true, force: true });
  }
});
