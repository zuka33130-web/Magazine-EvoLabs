# EVO LABS

**NO LO CREAS. COMPROBALO.** Plataforma educativa, técnica y experimental sobre computadoras, Windows, hardware, redes y diagnóstico: **Inicio · Aprender · Practicar · Analizar mi PC · Herramientas · Mi EVO**.

El repositorio contiene una sola aplicación React/TypeScript con Vite y Express, los 12 tomos, laboratorios, currículo/exámenes, EVO DataCore y **EVO Local Agent 1.3.0** para inventario y telemetría física en Windows.

## Requisitos

- **Node.js 22** y npm 10+.
- Windows 10/11 para captura CIM/WMI física mediante EVO Local Agent. Linux y macOS pueden ejecutar la web, el build, los tests sintéticos y Chromium; no acreditan hardware Windows.
- Chromium de Playwright para las suites de navegador: `npx playwright install --with-deps chromium` (`--with-deps` requiere Linux con `sudo`; en Windows/macOS basta `npx playwright install chromium`).

## Desarrollo local

```bash
npm ci
npm run dev
```

Abrí `http://localhost:3000`. `server.ts` aloja las rutas `/api` y monta Vite en modo middleware; escucha en `0.0.0.0` para previews remotos. El frontend nunca debe llamar a otro servicio del preview mediante `localhost` desde el navegador. La única excepción de loopback es el agente que corre **en la misma PC del usuario**.

Para detener/limpiar artefactos y reconstruir:

```bash
npm run clean
npm run build
```

`build`, `clean` y `start` son scripts Node multiplataforma: no dependen de Bash, `rm`, `cp` ni asignaciones `VAR=valor` de POSIX.

## Telemetría física en Windows

1. En la PC Windows a medir, ejecutá `START-EVO-AGENT.cmd` desde la raíz del repositorio.
2. En **Analizar mi PC**, elegí la superficie de detección, Live Telemetry o Evidencia.
3. Ingresá el código local de seis dígitos que muestra la consola del agente. Vence a los cinco minutos y es de un solo uso.
4. La captura comienza solo cuando el usuario la solicita. No hay detección automática oculta ni fallback al hardware del servidor web.

También se puede iniciar desde la raíz con `node --import tsx evo-agent/src/index.ts`. El agente se limita a loopback (`127.0.0.1`), valida producto/protocolo/versión/origen/token y mantiene un journal durable para experimentos de servicios con rollback.

**Regla de evidencia:** el endpoint web legado `/api/telemetry/live-scan` responde `410 LOCAL_AGENT_REQUIRED`, con `hardware: null` y `machine: null`. El servidor nunca consulta `os.cpus()`, PowerShell ni CIM para hacer pasar su propio host por la PC del visitante.

### Aceptación nativa Windows

En una PC Windows 10/11, sin iniciar otro agente manualmente, ejecutá `npm run evo:verify` para validar el agente nativo. Para la aceptación de una **PC física identificada**, el operador debe ejecutar explícitamente `npm run evo:verify -- --physical-host`.

```bash
npm ci
npm run build
npm run evo:verify -- --physical-host
``` La suite levanta un agente loopback efímero, hace pairing real, valida inventario CIM→DataCore, espera un delta de CPU posterior a `WARMUP`, recomputa linajes, comprueba frescura/orden del store y lee `Win32_Service` + journal V2 **sin detener ni iniciar servicios**.

Escribe `artifacts/windows-native-acceptance.json` (ignorado por Git; ruta configurable con `EVO_WINDOWS_ACCEPTANCE_REPORT`). `windowsNativeAgentValidated: true` exige cero fallos; `physicalWindowsHardwareValidated: true` además exige `--physical-host` y ninguna firma CIM de VM conocida. Sin el flag, con cualquier fallo o ante una VM conocida, el flag físico queda `false`. La ausencia de firma virtual no es prueba forense: el flag registra la atestación del operador sobre ese host. Esta puerta certifica CIM/contadores/contratos del agente en ese host; **no** sustituye validación con drivers de sensores Ring-0, ETW, PresentMon, CapFrameX o LDAT ni correlación con bancos externos.

## Producción

```bash
npm ci
npm run build
# Configurar las variables de servidor del entorno de despliegue.
npm start
```

`npm run build` genera `dist/` y su espejo de compatibilidad `build/`. `npm start` exige que exista alguno de esos builds, inicia Express con `NODE_ENV=production` y termina con el código del proceso hijo. Para cambiar el puerto, configurá `PORT` en el entorno del proceso.

Sin credenciales de comercio, la aplicación estática y las rutas no comerciales pueden servirse, pero checkout/webhook fallan cerrados (`503`); no se simulan pagos. En producción, configurar siempre `MERCADOPAGO_WEBHOOK_SECRET`.

### Variables de entorno

Copiá `.env.example` solo como plantilla local. **Nunca** uses el prefijo `VITE_` para secretos: Vite expone esas variables al navegador.

| Variable | Alcance | Uso |
|---|---|---|
| `PORT` | Servidor | Puerto HTTP; por defecto `3000`. |
| `PUBLIC_BASE_URL` | Servidor | URL pública HTTPS usada para retornos/notificaciones de checkout. |
| `MERCADOPAGO_ACCESS_TOKEN` | **Secreto de servidor** | Creación/consulta de pagos. |
| `MERCADOPAGO_WEBHOOK_SECRET` | **Secreto de servidor** | Verificación HMAC del webhook; obligatorio en producción. |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | **Secreto de servidor** | Credencial Admin para persistencia de órdenes. |
| `VITE_EVO_AGENT_URL` | Cliente, no secreto | Opcional: solo `http://127.0.0.1:<puerto>` o `http://localhost:<puerto>`. |
| `VITE_EVO_AGENT_PORT` | Cliente, no secreto | Puerto loopback inicial (1024–65535). |
| `VITE_EVO_AGENT_PORTS` | Cliente, no secreto | Hasta ocho puertos loopback separados por coma. |
| `DISABLE_HMR` | Desarrollo | `true` desactiva HMR/watch en entornos de edición automatizada. |

`GEMINI_API_KEY` no es requerida por el runtime actual; no se inyecta al bundle.

## Pruebas y comandos principales

```bash
npm run lint                    # TypeScript web + servidor
npm run evo:agent:typecheck     # TypeScript estricto del agente
npm run evo:production:smoke    # Express real sobre el build, sin credenciales
npm run evo:serverless:smoke    # Adaptador api/index.ts por HTTP real
npm run evo:preview:smoke       # Chromium anónimo contra EVO_PREVIEW_URL
npm run evo:data-core           # 79 pruebas: DataCore, replay, EOE, pasaporte y agente V2
npm run evo:education           # Currículo, Authoring, exámenes y Tomo 03
npm run evo:evidence            # Ventanas A–D, journal y servicios
npm run evo:payments            # Contratos de pago/webhook con fixtures
npm run evo:verify              # HTTP reales; 39 checks Linux + aceptación nativa Windows
npm run evo:integrity           # Reserva + suites unitarias/contratos + evo:verify
npm run evo:regression          # Sintaxis, estructura y Magazine
npm run evo:browser             # Hardware + EOE + servicios en Chromium real
npm run evo:inventory           # Regenera docs/architecture/EVO_SYSTEM_INVENTORY.*
npm run evo:inventory:check     # Drift + reconciliación Git o paquete fuente sin .git
```

Las pruebas con `TEST_*`, HTTP interceptado o `platform: 'win32'` sintético verifican **contratos, state machines y UI**, no una captura física. No relajar validadores para aceptar fixtures antiguos: actualizar la evidencia sintética mediante `scripts/observabilityEvidenceFixture.ts`.

## Preview pública y despliegue

La guía operativa de Arena/Vercel Preview, variables, redeploy y rollback está en [`docs/deployment/PREVIEW_OPERATIONS.md`](docs/deployment/PREVIEW_OPERATIONS.md). Nunca promuevas estos pasos a producción ni a `main`.

## GitHub Actions: 14 controles

El workflow [`.github/workflows/evo-quality.yml`](.github/workflows/evo-quality.yml) corre en pushes a `main`/`arena/**`, pull requests y ejecución manual. La validación HTTPS externa bajo demanda vive en [`evo-preview-url.yml`](.github/workflows/evo-preview-url.yml). Todas las dependencias se instalan con `npm ci`; no se ejecutan deploys ni se requieren secretos para estos controles.

| # | Control | Comando |
|---:|---|---|
| 01 | TypeScript aplicación/API/currículo | `npm run lint` |
| 02 | TypeScript estricto del agente | `npm run evo:agent:typecheck` |
| 03 | Build portable y espejo `build/` | `npm run build` |
| 04 | Producción, SPA y fallos cerrados sin secretos | `npm run evo:production:smoke` |
| 05 | Archivo y Reserva SHA-256 | `npm run evo:archive:verify` |
| 06 | Regresión estructural/sintaxis/Magazine | `npm run evo:regression` |
| 07 | Educación, Authoring, exámenes y Tomo 03 | `npm run evo:education` |
| 08 | DataCore, procedencia, replay, agente V2 y adaptadores | `npm run evo:data-core` |
| 09 | Evidencia temporal A–D y servicios reversibles | `npm run evo:evidence` |
| 10 | Contratos de comercio y webhook | `npm run evo:payments` |
| 11 | Procesos HTTP reales, pairing/auth/plataforma | `npm run evo:verify` |
| 12 | Chromium: hardware, EOE/DataCore y servicios | `npm run evo:browser` |
| 13 | Inventario, imports, bindings, duplicados y drift | `npm run evo:inventory:check` |

Si falla Chromium, el workflow conserva durante siete días los artefactos TEST de EOE y servicios. Los fixtures nunca se suben como evidencia de una PC real.

**Dependencias:** `npm ci` puede mostrar 4 alertas high transitivas de Firestore cliente/gRPC. Su alcance (`NOT_APPLICABLE_CURRENT_USAGE`, no resueltas), la cadena Admin parcheada y los guards de backend/bundle están documentados en [`EVO_UNIFIED_PLATFORM_IMPACT.md` §9.6.5](docs/architecture/EVO_UNIFIED_PLATFORM_IMPACT.md#965-revisión-de-dependencias-npm-y-excepción-grpc-acotada). No aplicar `npm audit fix --force`.

## Contrato de procedencia

- Ausencia es `null` + `UNKNOWN`/causa; **nunca cero sustituto**. Un cero medido sí es válido.
- Toda muestra conserva fuente, unidad, validez, secuencia, sesión y UTC. `SOURCE_CAPTURE` no se reemplaza por la hora de recepción.
- Un valor `DERIVED` exige método, entradas y linaje recomputables; replay, regresión temporal y skew excesivo se rechazan o enmascaran sin mutar el historial aceptado.
- `USER_ENTERED`, `BROWSER_REPORTED`, `SIMULATED` y `TEMPLATE_EXAMPLE` no promueven elegibilidad física. Un campo hijo no puede elevar un sobre `UNKNOWN`.
- Procesos y servicios pertenecen a la misma máquina y ventana válida que su telemetría; un servicio detenido declara PID y working set activo como `null` (no aplicables), nunca como cero medido.
- Simulaciones y escenarios didácticos permanecen etiquetados y separados de Analizar mi PC.

**Estado de validación física:** `physicalWindowsHardwareValidated=false` en el entorno Linux de desarrollo/CI. La certificación física requiere una PC Windows identificada y el protocolo correspondiente; Chromium y fixtures no validan CIM real, sensores, ETW, PresentMon, CapFrameX ni LDAT.

## Mapa técnico

- `src/evoDataCore/` — contrato universal, normalizadores, watermarks, store y puentes a motores.
- `src/observability/` — series EOE, evidencia A–D y journal transaccional.
- `src/evoLab/` — pasaporte físico, workspaces y simulación etiquetada.
- `src/education/`, `src/authoring/` — currículo, evaluación y fábrica editorial.
- `evo-agent/` — agente loopback Windows, CIM/WMI, seguridad y leases de servicios.
- `server.ts`, `src/server/` — API Express; `/api` nunca cae silenciosamente al HTML de la SPA.
- `docs/architecture/EVO_SYSTEM_INVENTORY.md` y `.json` — inventario reproducible del sistema.
- `EVO_METHOD.md`, `EVO_RECOVERY_SOURCE_OF_TRUTH.md`, `EVO_UNIVERSE_OPERATING_SYSTEM.md` — reglas editoriales y de recuperación.
