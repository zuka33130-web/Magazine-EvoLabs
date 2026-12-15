/** Smoke E2E de una Preview real, sin auth/OWNER/Firestore fixtures. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const rawBase = process.env.EVO_PREVIEW_URL || process.argv[2] || 'http://127.0.0.1:8080';
const base = new URL(rawBase);
assert.ok(['http:', 'https:'].includes(base.protocol), 'EVO_PREVIEW_URL debe usar http(s)');
assert.ok(!base.username && !base.password, 'No se permiten credenciales en EVO_PREVIEW_URL');
base.hash = '';
base.search = '';
const baseText = base.toString().replace(/\/$/, '');
const outDir = path.resolve(process.env.EVO_PREVIEW_OUTPUT || 'artifacts/preview-smoke');
fs.mkdirSync(outDir, { recursive: true });

const report = {
  schemaVersion: 'EVO_PUBLIC_PREVIEW_SMOKE_V1',
  generatedAtUtc: new Date().toISOString(),
  baseUrl: baseText,
  transport: base.protocol === 'https:' ? 'HTTPS' : 'HTTP_LOOPBACK_OR_LAN',
  fixture: 'NONE · real anonymous browser session',
  physicalWindowsHardwareValidated: false,
  checks: [],
  failures: [],
  pageErrors: [],
  sameOriginHttpErrors: [],
  unexpectedConsoleErrors: [],
  externalConsoleWarnings: [],
  screenshots: [],
};

const writeEarlyReport = () => {
  report.finishedAtUtc = new Date().toISOString();
  report.summary = { total: report.checks.length, passed: report.checks.filter(item => item.status === 'PASS').length, failed: report.failures.length };
  fs.writeFileSync(path.join(outDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
};

// A public edge 403 is infrastructure rejection, not an application regression. Fail before spending
// 17 browser/API checks and emit the same machine-readable report consumed by GitHub Checks.
if (base.protocol === 'https:') {
  try {
    const preflight = await fetch(`${baseText}/api/health`, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
    if (preflight.status === 403) {
      const detail = `EDGE_HTTP_403: el edge público rechazó /api/health antes de llegar a la app (host=${base.host}, server=${preflight.headers.get('server') || 'UNKNOWN'}, content-type=${preflight.headers.get('content-type') || 'UNKNOWN'}). Verificá acceso público del sandbox/túnel; no se relajan CORS ni allowedHosts.`;
      report.edgePreflight = { code: 'EDGE_HTTP_403', status: 403, host: base.host, reachedApplication: false };
      report.checks.push({ name: 'EDGE_HTTP_403 · preflight HTTPS /api/health', status: 'FAIL', durationMs: 0, detail });
      report.failures.push({ name: 'EDGE_HTTP_403', detail });
      writeEarlyReport();
      console.error(`PREVIEW_BROWSER_SMOKE_FAIL 0/1 ${detail} report=${path.join(outDir, 'report.json')}`);
      process.exit(1);
    }
    report.edgePreflight = { code: 'EDGE_REACHED_APPLICATION', status: preflight.status, host: base.host };
  } catch (error) {
    if (error?.cause?.code === 'EDGE_HTTP_403') throw error;
    // DNS/TLS/timeouts are reported by the normal health check with its sanitized stack.
    report.edgePreflight = { code: 'EDGE_PREFLIGHT_TRANSPORT_ERROR', host: base.host };
  }
}

const sanitize = value => String(value)
  .replace(/([?&](?:key|token|access_token|auth|signature)=)[^&\s]+/gi, '$1[REDACTED]')
  .slice(0, 600);
const check = async (name, fn) => {
  const started = Date.now();
  try {
    const detail = await fn();
    report.checks.push({ name, status: 'PASS', durationMs: Date.now() - started, ...(detail ? { detail } : {}) });
    console.log(`PASS ${name}${detail ? ` · ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : ''}`);
  } catch (error) {
    const detail = sanitize(error?.stack || error);
    report.checks.push({ name, status: 'FAIL', durationMs: Date.now() - started, detail });
    report.failures.push({ name, detail });
    console.error(`FAIL ${name}: ${detail}`);
  }
};
const apiJson = async (route, init) => {
  const response = await fetch(`${baseText}${route}`, { ...init, signal: AbortSignal.timeout(25000) });
  const text = await response.text();
  assert.match(response.headers.get('content-type') || '', /application\/json/, `${route} debe responder JSON`);
  return { response, body: JSON.parse(text) };
};
let health;

await check('HTTPS/HTTP API: health no sensible y procedencia física no certificada', async () => {
  const { response, body } = await apiJson('/api/health');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.equal(body.status, 'ok');
  assert.equal(body.physicalWindowsHardwareValidated, false);
  for (const value of Object.values(body.capabilities || {})) assert.equal(typeof value, 'boolean');
  health = body;
  return { status: response.status, capabilities: body.capabilities };
});
await check('API pública: Reserva VERIFIED, telemetría histórica 410 y JSON 404', async () => {
  const archive = await apiJson('/api/education/archive-reserve');
  assert.equal(archive.response.status, 200);
  assert.equal(archive.body.status, 'VERIFIED');
  assert.equal(archive.body.browserMutationsEnabled, false);
  assert.ok(archive.body.entryCount > 0);
  const scan = await apiJson('/api/telemetry/live-scan');
  assert.equal(scan.response.status, 410);
  assert.deepEqual([scan.body.code, scan.body.hardware, scan.body.machine], ['LOCAL_AGENT_REQUIRED', null, null]);
  const missing = await apiJson('/api/not-a-route');
  assert.equal(missing.response.status, 404);
  assert.equal(missing.body.error, 'API_ROUTE_NOT_FOUND');
  return { reserveEntries: archive.body.entryCount };
});
await check('API comercio sin credenciales: checkout exige Bearer y webhook falla cerrado', async () => {
  const checkout = await apiJson('/api/checkout/create', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  assert.equal(checkout.response.status, 401);
  const webhook = await apiJson('/api/webhook/mercadopago', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
  if (!health?.capabilities?.mercadoPagoWebhook) {
    assert.equal(webhook.response.status, 503);
    assert.equal(webhook.body.error, 'WEBHOOK_SECRET_NOT_CONFIGURED');
  } else {
    assert.ok(webhook.response.status >= 400 && webhook.response.status < 500, 'payload vacío jamás debe aprobar webhook');
  }
});
await check('Servidor SPA: índice, script compilado y deep-link /aprender', async () => {
  const index = await fetch(`${baseText}/`, { signal: AbortSignal.timeout(25000) });
  const html = await index.text();
  assert.equal(index.status, 200);
  assert.match(html, /<div id="root"><\/div>/);
  const scriptPath = html.match(/<script[^>]+src="([^"]+)"/)?.[1];
  assert.ok(scriptPath);
  const script = await fetch(new URL(scriptPath, baseText), { signal: AbortSignal.timeout(25000) });
  assert.equal(script.status, 200);
  assert.ok(Number(script.headers.get('content-length') || 0) > 1000);
  const deep = await fetch(`${baseText}/aprender`, { signal: AbortSignal.timeout(25000) });
  assert.equal(deep.status, 200);
  assert.match(deep.headers.get('content-type') || '', /text\/html/);
});

const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const context = await browser.newContext({ viewport: { width: 1440, height: 950 }, locale: 'es-AR' });
const page = await context.newPage();
page.setDefaultTimeout(15000);
page.setDefaultNavigationTimeout(45000);
page.on('pageerror', error => report.pageErrors.push(sanitize(error.message)));
page.on('response', response => {
  if (response.url().startsWith(baseText) && response.status() >= 400) {
    report.sameOriginHttpErrors.push({ status: response.status(), url: sanitize(response.url()) });
  }
});
page.on('console', message => {
  if (message.type() !== 'error') return;
  const text = sanitize(message.text());
  if (/ERR_CONNECTION|ERR_NETWORK|Failed to load resource|Could not reach Cloud Firestore|Firestore client is offline|net::/i.test(text)) {
    if (!report.externalConsoleWarnings.includes(text)) report.externalConsoleWarnings.push(text);
  } else if (!report.unexpectedConsoleErrors.includes(text)) {
    report.unexpectedConsoleErrors.push(text);
  }
});
const visibleRole = (role, name, exact = true) => page.getByRole(role, { name, exact }).and(page.locator(':visible')).first();
const prepare = async (route = '/', viewport = { width: 1440, height: 950 }) => {
  await page.setViewportSize(viewport);
  await page.goto(`${baseText}${route}`, { waitUntil: 'domcontentloaded' });
  await page.locator('#root *').first().waitFor();
  await page.evaluate(() => document.fonts?.ready);
};
const screenshot = async name => {
  const file = path.join(outDir, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  report.screenshots.push(path.relative(outDir, file));
};
const noOverflow = async () => {
  const dimensions = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
  assert.ok(dimensions.scroll <= dimensions.client + 2, `overflow horizontal ${dimensions.scroll}>${dimensions.client}`);
};
const openToolCard = async title => {
  const heading = page.getByRole('heading', { name: title, exact: true }).and(page.locator(':visible'));
  const card = heading.locator('xpath=ancestor::*[.//button[contains(.,"USAR HERRAMIENTA")]][1]');
  const trigger = card.getByRole('button', { name: 'USAR HERRAMIENTA', exact: true });
  await trigger.click();
  return trigger;
};

try {
  await check('Portada real: primer ingreso, cifra canónica y captura desktop', async () => {
    await prepare('/');
    assert.match(await page.title(), /EVO LABS/i);
    await visibleRole('heading', /NO LO CREAS\.\s*COMPROBALO\./i).waitFor();
    await page.getByText('33 herramientas', { exact: true }).waitFor();
    await noOverflow();
    await screenshot('01-landing-desktop');
  });

  await check('Acceso técnico: diálogo nombrado, foco, trampa Tab, Escape y restauración', async () => {
    await prepare('/');
    const trigger = await visibleRole('button', 'ENTRAR');
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: 'ACCESO TÉCNICO', exact: true });
    await dialog.waitFor();
    await page.waitForTimeout(80);
    assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Cerrar ventana');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await dialog.evaluate(el => el.contains(document.activeElement)), true);
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Cerrar ventana');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await page.waitForTimeout(80);
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
    assert.notEqual(await page.evaluate(() => document.body.style.overflow), 'hidden');
  });

  await check('Catálogo: 12 tomos, filtro HARDWARE, ficha pedagógica e índice accesibles', async () => {
    await prepare('/');
    await visibleRole('button', 'Explorar EVO').click();
    await visibleRole('heading', 'LOS 12 TOMOS DE EVO LABS').waitFor();
    assert.match(page.url(), /public=catalogo/);
    const dossiers = () => page.getByRole('button', { name: 'VER FICHA PEDAGÓGICA', exact: true }).and(page.locator(':visible'));
    assert.equal(await dossiers().count(), 12);
    await visibleRole('button', 'HARDWARE').click();
    assert.ok(await dossiers().count() > 0 && await dossiers().count() < 12);
    await visibleRole('button', /^TODOS\s*\(12\)$/).click();
    const trigger = dossiers().first();
    await trigger.click();
    const dialog = page.getByRole('dialog', { name: /Ficha pedagógica/ });
    await dialog.waitFor();
    await dialog.getByText('SUBTÍTULO & PROPÓSITO', { exact: true }).waitFor();
    assert.match(await dialog.innerText(), /CONOCÉ TU PC/);
    await screenshot('02-tomo01-dossier');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
  });

  await check('Laboratorios: filtro, detalle inline con ARIA y gate de acceso sin doble modal', async () => {
    await prepare('/?public=laboratorios');
    await visibleRole('button', 'Simuladores').click();
    assert.ok(await page.locator('[data-lab-id]:visible').count() > 0);
    await visibleRole('button', 'Todas').click();
    const detail = visibleRole('button', 'Ver detalle');
    const detailId = await detail.getAttribute('aria-controls');
    assert.ok(detailId);
    await detail.click();
    const detailToggle = page.locator(`button[aria-controls="${detailId}"]`);
    assert.equal(await detailToggle.getAttribute('aria-expanded'), 'true');
    await page.locator(`#${detailId}:visible`).waitFor();
    await detailToggle.click();
    await visibleRole('button', 'Abrir laboratorio').click();
    const auth = page.getByRole('dialog', { name: 'ACCESO TÉCNICO', exact: true });
    await auth.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 1);
    await page.keyboard.press('Escape');
  });

  await check('Herramientas: 33 autónomas, búsqueda, vacío/recuperación, categoría y acordeón', async () => {
    await prepare('/?public=herramientas');
    const useButtons = () => page.getByRole('button', { name: 'USAR HERRAMIENTA', exact: true }).and(page.locator(':visible'));
    assert.equal(await useButtons().count(), 33);
    const search = page.getByPlaceholder('Buscar herramienta por nombre, función o concepto...');
    await search.fill('memoria');
    await visibleRole('heading', 'REVISÁ TU MEMORIA RAM').waitFor();
    assert.ok(await useButtons().count() < 33);
    await search.fill('zz-no-existe-evo');
    await page.getByText(/No se encontraron herramientas/).waitFor();
    await visibleRole('button', 'VER LAS 33 HERRAMIENTAS').click();
    assert.equal(await useButtons().count(), 33);
    const detail = visibleRole('button', 'Ver detalles');
    const id = await detail.getAttribute('aria-controls');
    await detail.click();
    assert.equal(await page.locator(`button[aria-controls="${id}"]`).getAttribute('aria-expanded'), 'true');
    await page.locator(`#${id}:visible`).waitFor();
    await visibleRole('button', /^MEDICIÓN\(6\)$/).click();
    assert.equal(await useButtons().count(), 6);
  });

  await check('Herramienta pública RAM: DDR5/DDR4, tCL/tCK, PHY, topología y un solo diálogo', async () => {
    await prepare('/?public=herramientas');
    const trigger = await openToolCard('REVISÁ TU MEMORIA RAM');
    const dialog = page.getByRole('dialog', { name: 'Calculador teórico de latencia RAM' });
    await dialog.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 1);
    assert.equal(await page.getByRole('dialog', { name: 'ACCESO TÉCNICO' }).count(), 0);
    let text = await dialog.innerText();
    assert.match(text, /10ns/);
    assert.match(text, /96GB\/s/);
    await dialog.getByRole('button', { name: /DDR4-3200 CL16/ }).click();
    text = await dialog.innerText();
    assert.match(text, /10ns/);
    assert.match(text, /0\.625ns \/ ciclo/);
    assert.match(text, /51\.2GB\/s/);
    await dialog.getByRole('button', { name: /single CHANNEL/i }).click();
    assert.match(await dialog.innerText(), /25\.6GB\/s/);
    await screenshot('03-ram-calculator');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'detached' });
    await page.waitForTimeout(80);
    assert.equal(await trigger.evaluate(el => el === document.activeElement), true);
  });

  await check('Arquitecto PC: Machine AM5 COMPLETE, precios UNKNOWN≠$0 y pila de submodales', async () => {
    await prepare('/?public=herramientas');
    await openToolCard('ARQUITECTO DE ARMADO DE PC');
    const architect = page.getByRole('dialog', { name: 'Arquitecto de armado de PC' });
    await architect.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 1);
    assert.match(await architect.innerText(), /MISSING_REQUIRED/);
    await architect.getByRole('button', { name: 'PRESET AM5', exact: true }).click();
    const text = await architect.innerText();
    assert.match(text, /COMPLETITUD DEL ENSAMBLE VIRTUAL:\s*COMPLETE/);
    assert.match(text, /VALOR TOTAL EQUIPO\s*UNKNOWN/);
    assert.match(text, /A COMPRAR REAL\s*UNKNOWN/);
    assert.match(text, /PRESUPUESTO RESTANTE\s*UNKNOWN/);
    assert.doesNotMatch(text, /VALOR TOTAL EQUIPO\s*\$0/);
    assert.equal(await architect.getByRole('button', { name: /GUARDAR E INICIAR LAB VIRTUAL/ }).isDisabled(), false);
    await architect.getByRole('button', { name: 'ARS', exact: true }).click();
    await architect.getByText(/Conversión didáctica con factor fijo/).waitFor();
    await architect.getByRole('button', { name: 'USD', exact: true }).click();
    const graphTrigger = architect.getByRole('button', { name: 'GRAFO DE COMPATIBILIDAD', exact: true });
    await graphTrigger.click();
    const graph = page.getByRole('dialog', { name: 'Matriz global de compatibilidad' });
    await graph.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 2);
    await page.waitForTimeout(80);
    assert.equal(await graph.evaluate(el => el.contains(document.activeElement)), true);
    await screenshot('04-pc-architect-graph');
    await page.keyboard.press('Escape');
    await graph.waitFor({ state: 'detached' });
    assert.equal(await page.getByRole('dialog').count(), 1);
    await page.waitForTimeout(80);
    assert.equal(await graphTrigger.evaluate(el => el === document.activeElement), true);
    await page.keyboard.press('Escape');
    await architect.waitFor({ state: 'detached' });
  });

  await check('Gate privado conservado: decodificador BSOD solicita acceso y no lo ejecuta como fixture', async () => {
    await prepare('/?public=herramientas');
    await openToolCard('ANALIZAR UN PANTALLAZO AZUL');
    const auth = page.getByRole('dialog', { name: 'ACCESO TÉCNICO', exact: true });
    await auth.waitFor();
    assert.equal(await page.getByRole('dialog').count(), 1);
    await page.keyboard.press('Escape');
  });

  await check('Planes: ruta pública, opciones visibles y retorno gratuito al catálogo', async () => {
    await prepare('/');
    await visibleRole('button', 'PLANES').click();
    await visibleRole('heading', '¿CÓMO QUERÉS ENTRAR A EVO?').waitFor();
    assert.match(page.url(), /public=planes/);
    assert.ok(await page.getByRole('button', { name: '[ ELEGIR PLAN ]', exact: true }).and(page.locator(':visible')).count() >= 3);
    await visibleRole('button', 'EXPLORAR Y ELEGIR TOMO →').click();
    await visibleRole('heading', 'LOS 12 TOMOS DE EVO LABS').waitFor();
  });

  await check('Deep-links recargables: catálogo, laboratorios, herramientas y planes', async () => {
    for (const [route, heading] of [
      ['/?public=catalogo', 'LOS 12 TOMOS DE EVO LABS'],
      ['/?public=laboratorios', 'No lo creas. Comprobalo.'],
      ['/?public=herramientas', 'HERRAMIENTAS EVO LABS'],
      ['/?public=planes', '¿CÓMO QUERÉS ENTRAR A EVO?'],
    ]) {
      await prepare(route);
      await visibleRole('heading', heading).waitFor();
      await noOverflow();
    }
  });

  await check('Responsive móvil 390 px: menú accesible, navegación y ausencia de overflow', async () => {
    const mobile = { width: 390, height: 844 };
    await prepare('/', mobile);
    await noOverflow();
    await screenshot('05-landing-mobile');
    await visibleRole('button', 'Abrir menú').click();
    const drawer = page.getByRole('dialog', { name: 'Navegación pública EVO Labs' });
    await drawer.waitFor();
    await drawer.getByRole('button', { name: /HERRAMIENTAS/ }).click();
    await visibleRole('heading', 'HERRAMIENTAS EVO LABS').waitFor();
    await noOverflow();
    await openToolCard('REVISÁ TU MEMORIA RAM');
    const ram = page.getByRole('dialog', { name: 'Calculador teórico de latencia RAM' });
    await ram.waitFor();
    await noOverflow();
    await screenshot('06-ram-mobile');
    await page.keyboard.press('Escape');
    for (const route of ['/?public=catalogo', '/?public=laboratorios', '/?public=planes']) {
      await prepare(route, mobile);
      await noOverflow();
    }
  });

  await check('Responsive tablet 768 px: cinco superficies sin overflow horizontal', async () => {
    for (const route of ['/', '/?public=catalogo', '/?public=laboratorios', '/?public=herramientas', '/?public=planes']) {
      await prepare(route, { width: 768, height: 1024 });
      await noOverflow();
    }
  });

  await check('Estabilidad del navegador: cero pageErrors, recursos propios rotos o errores inesperados', async () => {
    assert.deepEqual(report.pageErrors, []);
    assert.deepEqual(report.sameOriginHttpErrors, []);
    assert.deepEqual(report.unexpectedConsoleErrors, []);
    return { externalNetworkWarnings: report.externalConsoleWarnings.length };
  });
} finally {
  await browser.close();
  report.finishedAtUtc = new Date().toISOString();
  report.summary = {
    total: report.checks.length,
    passed: report.checks.filter(item => item.status === 'PASS').length,
    failed: report.failures.length,
  };
  fs.writeFileSync(path.join(outDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`);
  console.log(`PREVIEW_BROWSER_SMOKE_${report.failures.length ? 'FAIL' : 'OK'} ${report.summary.passed}/${report.summary.total} report=${path.join(outDir, 'report.json')}`);
}
if (report.failures.length) process.exitCode = 1;
