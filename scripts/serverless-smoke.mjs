/** HTTP smoke real del adaptador serverless, sin credenciales comerciales ni mocks de Express. */
import assert from 'node:assert/strict';
import http from 'node:http';

process.env.NODE_ENV = 'production';
delete process.env.MERCADOPAGO_WEBHOOK_SECRET;

const { default: handler } = await import('../api/index.ts');
const server = http.createServer((req, res) => { void handler(req, res); });
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', resolve);
});

try {
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const base = `http://127.0.0.1:${address.port}`;

  const healthResponse = await fetch(`${base}/api/health`);
  const health = await healthResponse.json();
  assert.equal(healthResponse.status, 200);
  assert.equal(healthResponse.headers.get('cache-control'), 'no-store');
  assert.equal(health.status, 'ok');
  assert.equal(health.physicalWindowsHardwareValidated, false);
  assert.deepEqual(health.capabilities, {
    mercadoPagoCheckout: false,
    mercadoPagoWebhook: false,
    firebaseAdminCredentials: false,
  });

  const checkout = await fetch(`${base}/api/checkout/create`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  });
  assert.equal(checkout.status, 401);

  const webhook = await fetch(`${base}/api/webhook/mercadopago`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  });
  assert.equal(webhook.status, 503);
  assert.equal((await webhook.json()).error, 'WEBHOOK_SECRET_NOT_CONFIGURED');

  const scan = await fetch(`${base}/api/telemetry/live-scan`);
  assert.equal(scan.status, 410);
  assert.equal((await scan.json()).code, 'LOCAL_AGENT_REQUIRED');

  const archive = await fetch(`${base}/api/education/archive-reserve`);
  assert.equal(archive.status, 200);
  assert.equal((await archive.json()).status, 'VERIFIED');

  const missing = await fetch(`${base}/api/not-a-route`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error, 'API_ROUTE_NOT_FOUND');

  for (const route of ['/', '/?public=catalogo', '/aprender']) {
    const response = await fetch(`${base}${route}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type') || '', /text\/html/);
    assert.match(await response.text(), /<div id="root"><\/div>/);
  }

  console.log('SERVERLESS_SMOKE_OK health, static SPA/deep-links, archive, checkout auth guard, webhook/telemetry fail-closed, JSON 404');
} finally {
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
}
