/** HTTP fixtures only: verifies client taxonomy/discovery, never physical hardware. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { EvoAgentClient } from '../src/components/evoLabCore/services/evoAgentClient';
import {
  isCompatibleAgentVersion,
  parseLoopbackEndpoint,
  resolveAgentConfiguration,
} from '../src/components/evoLabCore/services/agentConnection';

class MemoryStorage {
  private data = new Map<string, string>();
  getItem(key: string) { return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.data.set(key, String(value)); }
  removeItem(key: string) { this.data.delete(key); }
  clear() { this.data.clear(); }
  values() { return [...this.data.values()]; }
}
function health(port: number, overrides: Record<string, unknown> = {}) {
  return {
    status: 'OK', agent: 'EVO_LOCAL_AGENT', version: '1.3.0', protocol: 'EVO_LOCAL_AGENT_V1',
    platform: 'win32', isWindows: true, pid: 10, uptimeSeconds: 1, address: '127.0.0.1', port,
    pairingRequired: true, tokenStatus: 'ABSENT', serviceJournal: 'EVO_AGENT_SERVICE_JOURNAL_V2',
    timestamp: new Date().toISOString(), ...overrides,
  };
}
async function withFetch(
  handler: (url: URL, init?: RequestInit) => Promise<Response> | Response,
  run: (storage: MemoryStorage) => Promise<void>
): Promise<void> {
  const originalFetch = globalThis.fetch;
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = new MemoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  EvoAgentClient.setAgentPort(null);
  globalThis.fetch = (async (input: any, init?: any) => handler(new URL(String(input)), init)) as typeof fetch;
  try { await run(storage); }
  finally {
    globalThis.fetch = originalFetch;
    EvoAgentClient.setAgentPort(null);
    EvoAgentClient.resetSessionToken();
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete (globalThis as any).localStorage;
  }
}

test('agent configuration is loopback-only and version compatibility is explicit', () => {
  assert.deepEqual(parseLoopbackEndpoint('http://localhost:43922'), { endpoint: 'http://127.0.0.1:43922', port: 43922 });
  assert.deepEqual(parseLoopbackEndpoint('https://127.0.0.1:43921'), null);
  assert.deepEqual(parseLoopbackEndpoint('http://example.com:43921'), null);
  assert.deepEqual(parseLoopbackEndpoint('http://127.0.0.1:80'), null);
  assert.match(resolveAgentConfiguration({ VITE_EVO_AGENT_PORT: 'abc' }).error || '', /INVALID_CONFIGURATION/);
  const resolved = resolveAgentConfiguration({ VITE_EVO_AGENT_PORT: '43930', VITE_EVO_AGENT_PORTS: '43931,43932' }, 43929);
  assert.deepEqual(resolved.candidates.slice(0, 3), ['http://127.0.0.1:43929', 'http://127.0.0.1:43930', 'http://127.0.0.1:43931']);
  assert.equal(isCompatibleAgentVersion('1.2.0'), true);
  assert.equal(isCompatibleAgentVersion('1.4.0-beta.1'), true);
  assert.equal(isCompatibleAgentVersion('1.1.9'), false);
  assert.equal(isCompatibleAgentVersion('2.0.0'), false);
});

test('client discovers a compatible agent on an alternate port, pairs in memory and sends optimistic CIM expectations', async () => {
  let paired = false;
  let mutationBody: any = null;
  const token = 'a'.repeat(64);
  await withFetch((url, init) => {
    if (url.port === '43924') {
      if (url.pathname === '/health') {
        const supplied = (init?.headers as any)?.['X-Evo-Agent-Token'];
        return Response.json(health(43924, { pairingRequired: !paired, tokenStatus: paired ? 'VALID' : supplied ? 'INVALID' : 'ABSENT' }));
      }
      if (url.pathname === '/v1/pair') { paired = true; return Response.json({ sessionToken: token, expiresAt: new Date(Date.now() + 10000).toISOString() }); }
      if (url.pathname === '/v1/services/experiment') {
        mutationBody = JSON.parse(String(init?.body));
        return Response.json({ success: true, action: 'STOP', serviceName: 'SysMain', before: null, after: null, timestamp: new Date().toISOString(), message: 'TEST', provenance: 'AGENT_REPORTED', safety: 'TEST', experimentId: 'exp-alt', autoRollbackAtUtc: new Date(Date.now() + 30000).toISOString() });
      }
    }
    if (url.pathname === '/health') return Response.json({ service: 'another-product', port: Number(url.port) });
    return new Response('not found', { status: 404 });
  }, async storage => {
    const diagnostic = await EvoAgentClient.diagnoseConnection(100);
    assert.equal(diagnostic.state, 'PAIRING_REQUIRED');
    assert.equal(diagnostic.port, 43924);
    assert.equal(diagnostic.alternatePort, true);
    assert.equal(diagnostic.discovered, true);
    assert.equal(EvoAgentClient.AGENT_BASE_URL, 'http://127.0.0.1:43924');
    await EvoAgentClient.pair('123456');
    assert.equal(EvoAgentClient.getLastConnectionDiagnostic()?.state, 'CONNECTED');
    await EvoAgentClient.applyServiceExperiment('SysMain', 'STOP', {
      autoRollbackMs: 30_000, clientTransactionId: 'tx_client_alt_001', expectedInitialState: 'Running', expectedInitialStartMode: 'Auto',
    });
    assert.equal(mutationBody.expectedInitialState, 'Running');
    assert.equal(mutationBody.expectedInitialStartMode, 'Auto');
    assert.equal(mutationBody.requestOrigin, undefined, 'browser body cannot spoof request origin');
    assert.ok(storage.values().every(value => !value.includes(token)), 'bearer token is never persisted');
  });
});

test('client distinguishes timeout, unreachable, occupied port, forbidden origin and incompatible version', async () => {
  await withFetch((_url, init) => new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener('abort', () => reject(new DOMException('timeout', 'AbortError')), { once: true });
  }), async () => {
    const result = await EvoAgentClient.diagnoseConnection(20);
    assert.equal(result.state, 'AGENT_TIMEOUT');
    assert.equal(result.attemptedEndpoints.length, 5);
  });
  await withFetch(() => { throw new TypeError('Failed to fetch'); }, async () => {
    const result = await EvoAgentClient.diagnoseConnection(50);
    assert.equal(result.state, 'AGENT_NOT_FOUND');
    assert.match(result.message, /no prueba si el proceso existe/);
    assert.equal(await EvoAgentClient.pingAgent(50), null);
    assert.equal(EvoAgentClient.getLastConnectionDiagnostic()?.state, 'AGENT_NOT_FOUND');
  });
  await withFetch(url => url.port === '43921' ? Response.json({ other: true }) : Promise.reject(new TypeError('closed')), async () => {
    assert.equal((await EvoAgentClient.diagnoseConnection(50)).state, 'PORT_OCCUPIED');
  });
  await withFetch(url => url.port === '43921' ? Response.json({ error: 'FORBIDDEN_ORIGIN' }, { status: 403 }) : Promise.reject(new TypeError('closed')), async () => {
    assert.equal((await EvoAgentClient.diagnoseConnection(50)).state, 'ORIGIN_BLOCKED');
  });
  await withFetch(url => url.port === '43921' ? Response.json(health(43921, { version: '2.0.0' })) : Promise.reject(new TypeError('closed')), async () => {
    assert.equal((await EvoAgentClient.diagnoseConnection(50)).state, 'INCOMPATIBLE_VERSION');
  });
});

test('client exposes invalid token, degraded journal and strict capture failures without converting them to empty inventories', async () => {
  let revoked = false;
  const token = 'b'.repeat(64);
  await withFetch((url, init) => {
    if (url.pathname === '/health') {
      const supplied = (init?.headers as any)?.['X-Evo-Agent-Token'];
      return Response.json(health(43921, revoked
        ? { status: 'DEGRADED', recoveryState: 'BLOCKED', serviceJournal: 'UNVERIFIED', serviceJournalError: 'TEST_CORRUPT_JOURNAL', pairingRequired: true }
        : { pairingRequired: !supplied, tokenStatus: supplied ? 'VALID' : 'ABSENT' }));
    }
    if (url.pathname === '/v1/pair') return Response.json({ sessionToken: token });
    if (url.pathname === '/v1/services') return Response.json({ error: 'CIM_TIMEOUT', message: 'TEST_CIM_READ_FAILED' }, { status: 503 });
    return new Response('{}');
  }, async () => {
    await EvoAgentClient.pair('123456');
    await assert.rejects(EvoAgentClient.fetchWindowsServicesStrict(), /CAPTURE_FAILED: TEST_CIM_READ_FAILED/);
    revoked = true;
    EvoAgentClient.resetSessionToken(); // isolate journal health from the separate invalid-token case
    const degraded = await EvoAgentClient.diagnoseConnection(100);
    assert.equal(degraded.state, 'SERVICE_JOURNAL_UNVERIFIED');
    assert.match(degraded.message, /TEST_CORRUPT_JOURNAL/);
  });

  let valid = false;
  await withFetch((url, init) => {
    if (url.pathname === '/health') return Response.json(health(43921, { pairingRequired: !valid, tokenStatus: (init?.headers as any)?.['X-Evo-Agent-Token'] && !valid ? 'INVALID' : valid ? 'VALID' : 'ABSENT' }));
    if (url.pathname === '/v1/pair') { valid = true; return Response.json({ sessionToken: token }); }
    return new Response('{}');
  }, async () => {
    await EvoAgentClient.pair('123456');
    valid = false;
    const invalid = await EvoAgentClient.diagnoseConnection(100);
    assert.equal(invalid.state, 'TOKEN_INVALID');
    await assert.rejects(EvoAgentClient.ensureHandshake(100), /PAIRING_REQUIRED/);
  });
});

test('uncertain mutation transport keeps its transaction ID for WAL reconciliation', async () => {
  await withFetch((url) => {
    if (url.pathname === '/health') return Response.json(health(43921));
    if (url.pathname === '/v1/pair') return Response.json({ sessionToken: 'c'.repeat(64) });
    if (url.pathname === '/v1/services/experiment') throw new DOMException('timeout', 'TimeoutError');
    return new Response('{}');
  }, async () => {
    await EvoAgentClient.pair('123456');
    await assert.rejects(
      EvoAgentClient.applyServiceExperiment('SysMain', 'STOP', { autoRollbackMs: 30_000, clientTransactionId: 'tx_uncertain_001' }),
      /AGENT_RESPONSE_UNCERTAIN.*tx_uncertain_001/
    );
  });
});
