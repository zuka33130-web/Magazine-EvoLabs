/** Synthetic TEST inputs exercise evidence rules and safety state machines only; never real PC evidence. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  captureGaps, compareWindows, diagnoseObservations, metricStats, runServiceABExperiment,
  summarizeWindow, type LiveMetricId, type LiveObservation,
} from '../src/observability/evidenceLab';
import { WindowsServicesExperimentManager, type WindowsServiceSnapshot } from '../evo-agent/src/windowsServices';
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

function servicesSnapshot(serviceName: string, state: string, workingSetMb: number): ServicesCategorySnapshot {
  const field = <T,>(id: string, value: T | null, unit: string) => value === null
    ? createUnknownField<T>(id, unit, 'TEST_UNKNOWN')
    : createDataField<T>({ id, value, unit, source: 'TEST_CIM', provenance: 'SYSTEM_REPORTED' });
  const count = field('services.count', 1, 'count');
  return {
    category: 'services', capturedAtUtc: new Date().toISOString(), sessionId: 'TEST', sequence: 1, error: null,
    count, experimentAllowlist: ['SysMain'], fields: { [count.id]: count },
    items: [{ name: serviceName, displayName: 'Servicio TEST', state: field(`services.${serviceName}.state`, state, 'text'), startMode: field(`services.${serviceName}.startMode`, 'Auto', 'text'), processId: field(`services.${serviceName}.pid`, state === 'Running' ? 42 : 0, 'count'), startName: field(`services.${serviceName}.account`, 'LocalSystem', 'text'), workingSetMb: field(`services.${serviceName}.workingSetMb`, workingSetMb, 'MB'), experimentAllowed: true }],
  };
}

test('A/B orchestrator uses equal windows, opposite action, lease rollback and final state/start-mode verification', async () => {
  let state = 'Running';
  const events: string[] = [];
  let now = Date.UTC(2026, 11, 12);
  const report = await runServiceABExperiment(
    { serviceName: 'SysMain', durationMs: 20_000, intervalMs: 2000, workload: 'Escena TEST', stableWorkloadDeclared: true },
    {
      now: () => (now += 1000),
      getServices: async () => servicesSnapshot('SysMain', state, state === 'Running' ? 20 : 0),
      captureWindow: async phase => { events.push(`CAPTURE_${phase}`); return series([10, 10, 10, 10, 10, 10], now); },
      apply: async (name, action, options) => {
        events.push(`${action}:${JSON.stringify(options)}`);
        const before = { name, displayName: 'Servicio TEST', state, startMode: 'Auto', processId: state === 'Running' ? 42 : 0, startName: 'LocalSystem', workingSetMb: state === 'Running' ? 20 : 0, experimentAllowed: true };
        state = action === 'STOP' ? 'Stopped' : 'Running';
        const after = { ...before, state, processId: state === 'Running' ? 42 : 0, workingSetMb: state === 'Running' ? 20 : 0 };
        return { success: true, action, serviceName: name, before, after, timestamp: new Date(now).toISOString(), message: 'TEST', provenance: 'SYSTEM_REPORTED', safety: 'TEST', experimentId: 'lease-1', autoRollbackAtUtc: '2026-12-12T00:02:00.000Z' };
      },
    }, () => undefined, new AbortController().signal
  );
  assert.equal(report.status, 'COMPLETE'); assert.equal(report.rollback.verified, true);
  assert.equal(report.initialState, 'Running'); assert.equal(report.rollback.finalState, 'Running');
  assert.equal(report.serviceWorkingSetMb.changed, 0);
  assert.deepEqual(events.map(event => event.split(':')[0]), ['CAPTURE_BEFORE', 'STOP', 'CAPTURE_AFTER', 'START']);
  assert.match(events[1], /110000/); assert.match(events[3], /rollbackExperimentId/);
});

test('abort during AFTER still executes and verifies rollback; disallowed service never reaches capture/action', async () => {
  let state = 'Stopped', actions = 0;
  const controller = new AbortController();
  const report = await runServiceABExperiment(
    { serviceName: 'WSearch', durationMs: 20_000, intervalMs: 2000, workload: 'TEST', stableWorkloadDeclared: true },
    {
      getServices: async () => servicesSnapshot('WSearch', state, state === 'Running' ? 5 : 0),
      captureWindow: async phase => { if (phase === 'AFTER') controller.abort(); controller.signal.throwIfAborted(); return series([5, 5, 5, 5, 5, 5]); },
      apply: async (name, action) => { actions++; state = action === 'START' ? 'Running' : 'Stopped'; return { success: true, action, serviceName: name, before: null, after: null, timestamp: new Date().toISOString(), message: 'TEST', provenance: 'SYSTEM_REPORTED', safety: 'TEST', experimentId: 'lease-abort' }; },
    }, () => undefined, controller.signal
  );
  assert.equal(actions, 2); assert.equal(state, 'Stopped'); assert.equal(report.rollback.verified, true); assert.equal(report.status, 'ROLLED_BACK_AFTER_ERROR');
  let captured = false;
  const blocked = await runServiceABExperiment(
    { serviceName: 'RpcSs', durationMs: 20_000, intervalMs: 2000, workload: 'TEST', stableWorkloadDeclared: true },
    { getServices: async () => servicesSnapshot('RpcSs', 'Running', 1), captureWindow: async () => { captured = true; return []; }, apply: async () => { throw new Error('MUST_NOT_RUN'); } },
    () => undefined, new AbortController().signal
  );
  assert.equal(captured, false); assert.match(blocked.errors[0], /ALLOWLIST/);
});

function windowsService(state: string): WindowsServiceSnapshot {
  return { name: 'SysMain', displayName: 'SysMain', state, startMode: 'Auto', processId: state === 'Running' ? 10 : 0, startName: 'LocalSystem', workingSetMb: state === 'Running' ? 12 : 0, experimentAllowed: true };
}
const flush = () => new Promise<void>(resolve => setImmediate(resolve));

test('agent service lease is single, verified and auto-restores even without a browser rollback request', async () => {
  let state = 'Running', timerCallback: (() => void) | null = null, now = 1_000;
  const commands: string[] = [];
  const manager = new WindowsServicesExperimentManager({
    platform: 'win32', now: () => now, createId: () => 'fixed-lease',
    execute: async script => { commands.push(script); state = script.includes('Stop-Service') ? 'Stopped' : 'Running'; },
    schedule: callback => { timerCallback = callback; return 1 as any; }, cancel: () => { timerCallback = null; },
  });
  (manager as any).listServices = async () => [windowsService(state)];
  const changed = await manager.applyExperiment('sysmain', 'STOP', { autoRollbackMs: 10_000 });
  assert.equal(state, 'Stopped'); assert.equal(changed.after?.state, 'Stopped'); assert.equal(changed.autoRollbackAtUtc, new Date(11_000).toISOString());
  await assert.rejects(manager.applyExperiment('SysMain', 'START'), /EXPERIMENT_ALREADY_ACTIVE/);
  now = 11_000; timerCallback!(); await flush(); await flush();
  assert.equal(state, 'Running'); assert.equal(manager.getActiveExperiment(), null); assert.equal(commands.length, 2);
  const idempotent = await manager.applyExperiment('SysMain', 'START', { rollbackExperimentId: 'fixed-lease' });
  assert.equal(idempotent.success, true); assert.equal(commands.length, 2);
  await assert.rejects(manager.applyExperiment('RpcSs', 'STOP'), /ALLOWLIST/); assert.equal(commands.length, 2);
});

test('agent attempts immediate restoration when post-change CIM verification fails', async () => {
  let state = 'Running', reads = 0;
  const manager = new WindowsServicesExperimentManager({
    platform: 'win32', createId: () => 'verify-failure',
    execute: async script => { state = script.includes('Stop-Service') ? 'Stopped' : 'Running'; },
  });
  (manager as any).listServices = async () => {
    reads++;
    if (reads === 2) throw new Error('TEST_CIM_READ_FAILED');
    return [windowsService(state)];
  };
  await assert.rejects(manager.applyExperiment('SysMain', 'STOP', { autoRollbackMs: 10_000 }), /TEST_CIM_READ_FAILED/);
  assert.equal(state, 'Running'); assert.equal(manager.getActiveExperiment(), null);
});
