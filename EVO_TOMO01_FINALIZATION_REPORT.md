# Tomo 01 · Informe de cierre del Mandato Maestro

**Rama:** `arena/1eac5b5e-magazine-evolabs`
**Base publicada previa a este cierre:** `6b056e780958207d5ae98b5150a0dad291d01773`
**Alcance:** Academy Tomo 01 A–I, evidencia V2, herramientas enlazadas, consumidores de progreso y frontera Tomo 01 → Tomo 02. Los capítulos clásicos se conservan como consulta; no se reconstruyen los otros once tomos.

## 1. Veredicto y alcance de la aprobación

El recorrido Tomo 01 queda cerrado como **software educativo recomputado y verificable**, con una única proyección de progreso basada en evidencia V2. El cierre exige y replaya:

- **18 lecciones completas:** estudio registrado + check PASSED + aplicación práctica PASSED (30/35/35 puntos, corte ≥80).
- **9 experimentos paramétricos A–I PASSED:** protocolo, parámetros por brazo, réplicas, dispersión, observación, hipótesis, decisión, rollback, siguiente evidencia y alcance.
- **Examen integral V2:** banco de 45 ítems, 18 decisiones por intento estratificado (incluidas secuencias), seed y replay; alcance `COMPREHENSION_ONLY`.
- **Pasaporte Técnico V2 listo:** procedencia explícita, `UNKNOWN` justificado y ausencia de defaults presentados como hechos físicos.
- **Capstone V2 VERIFIED:** cadena enlazada por ID + hash de los nueve experimentos y del examen vigente, lectura de Lab I, secuencia causal, alternativas/falsación, decisión reversible, recuperación y rúbrica completa.
- **12/12 competencias demostradas en alcance SIMULATED** antes de emitir el handoff y habilitar Tomo 02.

**Límite no negociable:** `SIMULATION_VALIDATED` no equivale a medición, estabilización ni reparación de hardware. Linux/Chromium y fixtures sintéticos no certifican Windows físico, CIM/WMI del equipo del usuario, sensores, Ring 0, ETW, PresentMon, CapFrameX ni LDAT. `physicalWindowsHardwareValidated` permanece `false` hasta ejecutar el protocolo nativo en una PC Windows identificada.

## 2. Resultado implementado en el cierre

### 2.1 Lecciones que exigen transferencia, no sólo lectura

`Tomo01LessonAppliedPanel.tsx`, `lessonAppliedDefinitions.ts` y `lessonAppliedEngine.ts` incorporan una aplicación específica por lección. Un check aprobado deja la lección en progreso hasta superar también su aplicación; los errores generan refuerzo estructurado y permiten recuperación sin borrar el historial. BEGINNER conserva secuencia estricta; Intermedio permite autonomía de navegación **sin reducir gates ni umbrales**.

### 2.2 Nueve bancos experimentales realmente paramétricos

`labExperimentDefinitions.ts`, `labExperimentEngine.ts`, `realLabAdapter.ts` y `Tomo01LabRunner.tsx` sustituyen la práctica basada en respuestas memorizadas por mesas A–I con presets causales, parámetros editables, condiciones y métricas diferenciadas:

- `ABAB`: `A → B → B2 → A2`.
- `MULTI_ARM` (Lab I): `A → B → C → A2`.
- Corte ≥80 **y** todos los criterios críticos correctos; un porcentaje alto no tapa una conclusión inválida.
- Draft persistente con prefijo de actividad, definición/seed, brazos, respuestas y `runHash`; la recarga continúa en el siguiente brazo.
- Lab H con confusor declarado puede obtener método 100 y aun así terminar `INCONCLUSIVE_CONFOUNDER`, sin acreditar práctica.
- `REAL_INVENTORY` está restringido a Lab G y exige sesión, identidad física elegible, snapshot/hash y parámetros completos. Sin agente la acción queda deshabilitada fail-closed; el resultado simulado nunca se promociona a REAL.

### 2.3 Replay, saneamiento y revocación en cascada

`evidenceReplay.ts`, `journeyEngine.ts`, `EvoLearningProvider.tsx` y `learningRepository.ts` separan elegibilidad histórica de elegibilidad vigente, revalidan artefactos y elevan la retención a `MAX_EVIDENCE=240`. Payloads malformados o truncados se rechazan fail-closed; no se rellenan con defaults acreditativos.

Alterar una evidencia persistida revoca su validez y todas las proyecciones dependientes: Academy, Capstone, competencias, Tomo 02, Home, Completion, Mi EVO y Dossier. Un intento Capstone V2 previamente entregado no desaparece: permanece íntegro como `SUBMITTED · PENDING_VALIDATION`, muestra el enlace inválido y exige rehacer/recuperar la evidencia. Drafts/submissions corruptos (por ejemplo `causalSequence=null`) se descartan o restauran de forma defensiva sin promover evidencia ni romper la UI.

### 2.4 Capstone V2 y frontera Tomo 02

`capstoneV2Engine.ts` y `Tomo01CapstoneRunner.tsx` implementan el esquema `EVO_TOMO01_CAPSTONE_V2` y rúbrica 20/10/10/10/15/15/10/10. La recomendación se deriva de los brazos enlazados de Lab I, no de texto libre ni palabras clave.

Tomo 02 se habilita únicamente con el handoff V2 vigente. Rol privilegiado, flags clásicos, acceso directo por URL o un examen aprobado aislado no lo eluden. Tras el handoff legítimo, tanto la portada como el deep-link editorial `module:tomo-02` → unidad 03 → capítulo abren `tomo02-module-reader[data-chapter-id="m03"]`. Los siete capítulos clásicos siguen disponibles como consulta, sin funcionar como segunda certificación.

### 2.5 Herramientas canónicas y aliases

- `EvoFrametimeAnalyzer.tsx` analiza series CSV/JSON declaradas por el usuario, valida N exacto y formato, etiqueta `USER_REPORTED` y calcula P99 nearest-rank y `1% Low = k × 1000 / Σ(k mayores frametimes)`, con `k = ceil(0.01 × N)`. CSV roto queda fail-closed y móvil 390×844 no desborda.
- `EvoLatencyCalculator.tsx` conserva `ramToolDraft` y diferencia tCL teórico de latencia total. Su resultado es `DERIVED`, con `scorePct=null` y `accreditsPractice=false`.
- `evoToolRouter.ts` y `App.tsx` resuelven `hw-01…hw-06` y `med-frametime-analyzer` a IDs canónicos y ejecutan una sola vez el intake `?tool=`. `trans-hw-01` se mantiene únicamente como caso negativo inexistente.

### 2.6 Una sola verdad para los consumidores

WorldMap, Tutor contextual, Adaptive Path, SkillGraph, Evidence Timeline, Mi EVO, Technical Passport V2 y Dossier consumen la proyección V2 viva. La pantalla posterior al examen distingue comprensión de cierre Academy y enumera los requisitos restantes; ningún consumidor fabrica `MEASURED`, memoria instalada ni telemetría por defecto.

## 3. Evidencia reproducible

Los resúmenes versionados contienen únicamente resultados de fixtures sintéticos, sin datos personales ni afirmaciones de hardware físico:

- `docs/education/verification/tomo01-academy-browser-summary.json`: **21/21 checks**, 18 lecciones, 9 experimentos, 18 ítems de examen (3 secuencias), 2 herramientas, Sector 00 y handoff/lector Tomo 02 `m03`; 0 `pageerror`.
- `docs/education/verification/education-browser-summary.json`: **11/11 deep-links**, gate negativo Tomo 02 sin handoff, navegación Education ↔ 12 tomos, modal único de herramienta, template sin evidencia y responsive.

Las capturas, bundles temporales y exportaciones E2E se generan fuera de Git (`/tmp/evo-tomo01-release` y directorio temporal de Education browser) para no inflar el repositorio. Los comandos regeneran esos artefactos.

| Control | Resultado de la validación final |
|---|---|
| `npm run lint` + `npm run evo:agent:typecheck` | PASS |
| `npm run build` | PASS; `dist/` y espejo `build/` regenerados |
| `npm run evo:production:smoke` / `evo:serverless:smoke` | PASS |
| `npm run evo:archive:verify` | PASS; 69/69 SHA-256 en 2 lotes históricos |
| `npm run evo:regression` | PASS; estructural 84/84 + 1 SKIP histórico previsto; Magazine 1061 verificaciones |
| `npm run evo:education` | **63/63 PASS** (Education 19 + Tomo 01 V2 22 + Tomo 03 22) |
| `npm run evo:data-core` | **83/83 PASS** |
| `npm run evo:evidence` | **17/17 PASS** |
| `npm run evo:payments` | **10/10 PASS** |
| `npm run evo:verify` | **39/39 PASS** |
| `npm run evo:browser` | Hardware **12/12**, observability/EOE y services **5/5** PASS |
| `npm run evo:education:browser` | PASS; 11 deep-links / 6 comprobaciones |
| `npm run evo:tomo01:browser` | PASS; 21 comprobaciones de recorrido completo |
| `npm run evo:inventory:check` | PASS; 1026 archivos, 861 fuente, 809 alcanzables, 48 desconectados explícitos, 0 imports sin resolver, 0 duplicados |
| `git diff --check` | PASS |

## 4. Reproducción

```sh
npm ci
npm run lint
npm run evo:agent:typecheck
npm run build
npm run evo:production:smoke
npm run evo:serverless:smoke
npm run evo:archive:verify
npm run evo:regression
npm run evo:education
npm run evo:data-core
npm run evo:evidence
npm run evo:payments
npm run evo:verify
npx playwright install --with-deps chromium
npm run evo:browser
npm run evo:education:browser
npm run evo:tomo01:browser
npm run evo:inventory:check
```

En el sandbox aislado, Chromium usa `CHROMIUM_PATH=/tmp/chromium` y `LD_LIBRARY_PATH=/tmp/al2023/lib`; esas rutas son específicas del entorno y no forman parte de la aplicación. El workflow `.github/workflows/evo-quality.yml` ejecuta los mismos **14 controles** en Ubuntu limpio con Node 22 y Playwright estándar.

## 5. No destrucción, Reserva e inventario

- Baseline previo al Mandato preservado en `archive/reserve/2026-12-14-tomo01-professional-baseline-v1/` (27 payloads); el lote fundacional conserva otras 42 entradas.
- Los **69 hashes históricos permanecen byte a byte intactos**. Este cierre no retira nuevos activos: por la política `Preserve before retirement`, no se añade un lote artificial que duplique código vigente. Los archivos nuevos quedan protegidos por Git y por los gates de integridad.
- Migraciones y claves legacy se conservan como origen histórico/cuarentena; no se borran datos automáticamente.
- `docs/architecture/EVO_SYSTEM_INVENTORY.{json,md}` se regenera con `GIT_LS_FILES` incluyendo los archivos nuevos antes del check estable. Los nodos desconectados reportados son inventario explícito, no imports rotos ni certificación oculta.

## 6. Riesgos y límites que permanecen abiertos

1. **Validación física Windows:** pendiente por naturaleza del entorno Linux; requiere equipo identificado, agente emparejado y protocolo instrumental declarado.
2. **Backend local y constancias:** la evidencia es local y controlada por el usuario (`LOCAL_USER_CONTROLLED`); los hashes detectan manipulación respecto del contrato/artefacto, pero no constituyen firma de una autoridad remota ni certificado oficial de servidor.
3. **Modelos didácticos:** CPU/GPU/RAM/almacenamiento/térmica usan modelos deterministas con supuestos visibles; no sustituyen benchmarks del equipo concreto.
4. **Build:** Vite mantiene avisos no bloqueantes de tamaño de chunks y de imports estáticos/dinámicos ya conocidos; no se ocultan como errores ni se presentan como certificación de rendimiento web.
5. **Alcance editorial:** Tomo 02–12 conservan sus contratos y recorridos existentes; este cierre verifica su navegación y la frontera Tomo 01 → 02, no una reconstrucción curricular de esos tomos.

## 7. Referencias y trazabilidad

- Auditoría y decisiones: `docs/education/TOMO01_PHASE0_AUDIT.md`.
- Fuentes técnicas: `docs/education/TOMO01_REFERENCES.md`.
- Inventario ejecutable: `docs/architecture/EVO_SYSTEM_INVENTORY.md`.
- Suites específicas: `scripts/evo-tomo01-v2.test.ts`, `scripts/evo-tomo01-academy-browser.mts`, `scripts/evo-education.test.ts` y `scripts/evo-education-browser.mjs`.
- Checkpoints previos: `e4110a27`, `1c33c6f`, `b6c0c34`, `9052e7b`, `dffdccd`, `405e9a1`, `6b056e7`. El commit que introduce este informe es el cierre final del mandato.
