/** Real Express production smoke without commerce credentials. */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
process.env.NODE_ENV = 'production';
process.env.PORT = '0';
delete process.env.MERCADOPAGO_WEBHOOK_SECRET;

const get = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(15000) });
const milestone = label => { if (process.env.CI) console.log(`[production-smoke] ${label}`); };

milestone('importing server');
const { startServer } = await import('../server.ts');
const server = await startServer();
try {
  milestone('server listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object' && address.port > 0);
  const base = `http://127.0.0.1:${address.port}`;
  const index = await get(`${base}/`);
  const html = await index.text();
  assert.equal(index.status, 200);
  assert.match(html, /<div id="root"><\/div>/);
  const asset = html.match(/<script[^>]+src="([^"]+)"/)?.[1];
  assert.ok(asset, 'built index references an application script');
  const script = await get(new URL(asset, base));
  const scriptBody = await script.arrayBuffer();
  assert.equal(script.status, 200);
  assert.ok(scriptBody.byteLength > 1000);
  milestone('index and compiled script consumed');

  const staticRoot = existsSync(path.resolve('dist')) ? path.resolve('dist') : path.resolve('build');
  const assetsDir = path.join(staticRoot, 'assets');
  const browserJs = readdirSync(assetsDir, { withFileTypes: true, recursive: true })
    .filter(entry => entry.isFile() && /\.(?:js|mjs|cjs)$/.test(entry.name))
    .map(entry => path.join(entry.parentPath, entry.name));
  assert.ok(browserJs.length > 0, 'production bundle contains JavaScript assets');
  for (const file of browserJs) {
    const code = readFileSync(file, 'utf8');
    assert.ok(!/@grpc\/grpc-js|grpc-js-xds|\bgetAuthContext\b|\brequireClientCertificate\b/.test(code), `browser bundle must not include the reviewed gRPC server surface (${path.relative(staticRoot, file)})`);
  }

  const scan = await get(`${base}/api/telemetry/live-scan`);
  const scanBody = await scan.json();
  assert.equal(scan.status, 410);
  assert.deepEqual([scanBody.code, scanBody.hardware, scanBody.machine], ['LOCAL_AGENT_REQUIRED', null, null]);

  const webhook = await get(`${base}/api/webhook/mercadopago`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  const webhookBody = await webhook.json();
  assert.equal(webhook.status, 503);
  assert.equal(webhookBody.error, 'WEBHOOK_SECRET_NOT_CONFIGURED');

  const missing = await get(`${base}/api/not-a-route`);
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error, 'API_ROUTE_NOT_FOUND');

  const spa = await get(`${base}/aprender`);
  const spaHtml = await spa.text();
  assert.equal(spa.status, 200);
  assert.match(spa.headers.get('content-type') || '', /text\/html/);
  assert.match(spaHtml, /<div id="root"><\/div>/);
  milestone('all API and SPA bodies consumed; closing HTTP server');
  console.log('PRODUCTION_SMOKE_OK static assets, SPA fallback, 410 hardware fail-closed, 503 missing webhook secret, JSON 404, gRPC server surface absent from browser bundle');
} finally {
  await new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}
