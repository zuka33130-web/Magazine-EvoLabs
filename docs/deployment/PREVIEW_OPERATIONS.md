# EVO LABS — Operación y redeploy de Preview

> Alcance estricto: ramas `arena/**` y despliegues **Preview**. Este procedimiento no publica `main`, no hace merge ni promueve una Preview a producción.

## 1. Topología desplegable

- **Frontend:** Vite → `dist/` (y espejo portable `build/`).
- **Node tradicional (Arena/contenedor/VM):** `scripts/start-production.mjs` → `startServer()` → `createApp()` en `server.ts`, escuchando en `0.0.0.0:$PORT`.
- **Serverless (Vercel Preview):** `api/index.ts` reutiliza exactamente `createApp()`. `vercel.json` ejecuta `npm ci && npm run build`, enruta a `/api` e incluye `{archive,dist}/**` en la función.
- **Estado no sensible:** `GET /api/health` informa capacidades configuradas mediante booleanos y mantiene `physicalWindowsHardwareValidated:false`. Nunca expone tokens.

## 2. Variables y comportamiento fail-closed

Configurar secretos únicamente en el entorno **Preview** del proveedor. Nunca usar prefijo `VITE_` para secretos ni commitear `.env*`.

| Variable | Obligatoria para | Si falta |
|---|---|---|
| `PORT` | Node tradicional | Default `3000`; en Arena usar `8080` |
| `PUBLIC_BASE_URL` | URLs absolutas de checkout/webhook | Checkout real no debe desplegarse como operativo |
| `MERCADOPAGO_ACCESS_TOKEN` | Crear preferencia/consultar pago | Checkout real no operativo |
| `MERCADOPAGO_WEBHOOK_SECRET` | Verificación HMAC de webhooks | Producción/Preview responde `503 WEBHOOK_SECRET_NOT_CONFIGURED` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Verificar ID tokens y persistir órdenes en Admin | Auth/persistencia servidor no operativa; no se inventa fallback |

La configuración pública Firebase del navegador vive en `firebase-applet-config.json`. Para aislar datos de Preview debe apuntar a un proyecto Firebase de Preview; compartir Auth/Firestore con producción es una decisión explícita del operador, no aislamiento.

## 3. Preview pública en Arena

```bash
npm ci
npm run build
PORT=8080 NODE_ENV=production npm start
```

El proceso debe escuchar `0.0.0.0:8080`; no `localhost` solamente. La URL pública la asigna Arena con el patrón `https://8080-<sandbox-id>.e2b.app` y depende de la vida del sandbox: **no es una URL permanente**.

Comprobación local (no prueba acceso público):

```bash
curl -fsS http://127.0.0.1:8080/api/health
```

Comprobación pública real desde GitHub Actions (runner fuera del sandbox):

Actualizar `url` en `docs/deployment/preview-target.json`, commitear y pushear ese cambio en la rama Arena. El workflow `evo-preview-url.yml` se dispara por ese `push` sin necesitar que el workflow exista en `main`:

```bash
git add docs/deployment/preview-target.json
git commit -m 'chore: verify Arena preview URL'
git push origin arena/1eac5b5e-magazine-evolabs
gh run list --workflow=evo-preview-url.yml --limit 1
gh run watch --exit-status
```

El workflow ejecuta Chromium real anónimo, API, deep-links, herramientas públicas, accesibilidad de diálogos y viewports 390/768/1440 px. Publica `report.json` y capturas como artefacto durante 14 días.

## 4. Vercel Preview (cuando la cuenta esté conectada)

1. Conectar GitHub/Vercel con permisos del operador; Arena no almacena ni solicita tokens en chat.
2. Importar `zuka33130-web/Magazine-EvoLabs` y seleccionar **solo** la rama Arena como Preview.
3. Conservar `vercel.json`: Framework Vite, Install `npm ci`, Build `npm run build`, Output `dist`.
4. Cargar las variables de la tabla en **Preview**, nunca en Production. Para pagos reales usar credenciales de prueba y un webhook que apunte a la URL Preview.
5. Autorizar el dominio `https://<preview>.vercel.app` en Firebase Auth del proyecto elegido.
6. Desplegar sin `--prod` (`vercel` desde la rama Arena o Deploy Hook exclusivo de Preview).
7. Ejecutar contra la URL resultante:

```bash
EVO_PREVIEW_URL='https://<preview>.vercel.app' npm run evo:preview:smoke
```

Si no hay conector/credenciales Vercel, el repositorio queda preparado pero no se afirma un despliegue Vercel no ejecutado.

## 5. Verificación habitual y CI

```bash
npm run lint
npm run evo:agent:typecheck
npm run build
npm run evo:production:smoke
npm run evo:serverless:smoke
npm run evo:integrity
npm run evo:inventory:check
```

- `evo-quality.yml`: 14 gates en pushes a `main`/`arena/**` y PRs. Un push a la rama Arena no modifica `main`; los gates de `main` protegen el contrato compartido.
- `evo-preview-url.yml`: validación HTTPS externa bajo demanda para cualquier Preview.
- Chromium local opcional: definir `CHROMIUM_PATH=/ruta/a/chromium` si no se usa el navegador instalado por Playwright. Reporte local: `artifacts/preview-smoke/` (ignorado por Git).

## 6. Qué está operativo y qué no debe afirmarse

- **Sin cuenta:** portada, catálogo 12 tomos, fichas/currículos, catálogo de laboratorios y detalles, 33 utilidades autónomas en catálogo, calculadora teórica RAM y Arquitecto de Armado PC, planes y navegación responsive. `diag-boot-seq` permanece como Boot Lab de Tomo 08, no como utilidad autónoma duplicada.
- **Con cuenta y entitlement:** Campus, lectores, laboratorios y herramientas según contrato. Requiere Firebase Auth autorizado para el dominio y una cuenta verificada; no se simula OWNER en la Preview pública.
- **Comercio:** UI de planes disponible; cobro/webhook/grants reales sólo con credenciales válidas y prueba extremo a extremo con cuenta de prueba.
- **Hardware físico:** la ruta web histórica responde `410 LOCAL_AGENT_REQUIRED`. Lecturas reales requieren Windows 10/11 cliente + EVO Local Agent emparejado. `physicalWindowsHardwareValidated=false` hasta ejecutar aceptación física separada.
- **Arquitecto de PC:** configuración `SIMULATED`/`USER_ENTERED`; precios ausentes permanecen `UNKNOWN`, nunca `$0`. La conversión de moneda es didáctica fija, no cotización viva.

## 7. Redeploy, mantenimiento y rollback de Preview

1. Trabajar y commitear sólo en la rama Arena; ejecutar `git fetch origin` y reconciliar sin perder trabajo antes de push.
2. Pasar los 14 gates y publicar con `git push origin arena/1eac5b5e-magazine-evolabs`.
3. Arena: reconstruir (`npm run build`) y reiniciar el proceso `npm start` del puerto 8080. Vercel: crear un nuevo Preview deployment del commit.
4. Ejecutar `evo-preview-url.yml` contra la nueva URL y revisar el artefacto antes de entregarla.
5. Para revertir una Preview defectuosa, redeplegar el último commit sano de la misma rama o crear un `git revert` en Arena. No usar force-push, no resetear `main` y no borrar Archivo/Reserva.
6. Antes de retirar o reemplazar contenido, registrar un batch recuperable en `archive/manifest.json` mediante las herramientas de Archivo/Reserva y verificar `npm run evo:archive:verify`.

## 8. Límites conocidos

- La URL `e2b.app` expira con el sandbox; para una URL persistente se requiere conectar Vercel u otro proveedor.
- El chunk principal supera el umbral orientativo de Vite (500 kB); es una deuda de performance/chunking, no un fallo de build.
- Sin credenciales reales no se certifican cobros, persistencia Admin ni una sesión privada contra servicios externos.
- Linux/Chromium acredita contratos y simulaciones, nunca hardware físico Windows, Ring0, ETW, PresentMon o sensores reales.
