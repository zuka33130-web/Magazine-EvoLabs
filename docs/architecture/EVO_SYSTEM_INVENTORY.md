# EVO LABS — Inventario técnico reproducible

Generado: 2026-12-14T23:42:56.344Z · Esquema: `EVO_SYSTEM_INVENTORY_V1`

## Estado Git

- Rama: `arena/1eac5b5e-magazine-evolabs` · HEAD: `405e9a13b3b4650c4b2fdcb5ccb0928a3fd1144a` · main: `753aef5c112459a74867e4d165d6ef9c1360632a`
- HEAD de la rama remota actual: `405e9a13b3b4650c4b2fdcb5ccb0928a3fd1144a`
- Cambios de working tree al generar: **21** (incluye trabajo posterior sin commit; HEAD no es el inventario funcional completo).

## Totales

| Recurso | Cantidad |
|---|---:|
| repositoryFilesExcludingGeneratedAndArchive | 1014 |
| frontendSourceModules | 852 |
| reachableFrontendModules | 800 |
| runtimeReachableSourceModules | 804 |
| tomos | 12 |
| schoolLevels | 9 |
| pedagogicalProfiles | 12 |
| detailedCurricula | 12 |
| examBanks | 13 |
| canonicalLabs | 88 |
| availableLabs | 79 |
| labGuides | 8 |
| masterTools | 34 |
| capabilityBoundaries | 33 |
| tomo02MagazineHeadlines | 200 |
| tomo02Magazine40Articles | 40 |
| legacyTomo02Mappings | 27 |
| publicAssets | 15 |
| documents | 17 |
| testAndVerificationScripts | 45 |
| agentSourceModules | 11 |

## Reconciliación con Git / checkout limpio

- Selección reproducible: `git ls-files -co --exclude-standard -z`; un paquete fuente sin `.git` usa el walker determinista equivalente y debe satisfacer la misma ecuación. El método efectivo queda registrado en el JSON, sin convertir esa diferencia ambiental en drift funcional.
- Ecuación: **1086 archivos seleccionados = 1014 activos + 70 Reserva + 2 inventarios generados + 0 otras rutas excluidas**.
- Estado: **PASS** · archivos activos de la selección ausentes del walker: **0**.

## Matriz de tomos

| Tomo | Reader | Magazine | Currículo | Examen | Labs activos / desarrollo | Herramientas rotas |
|---|---|---|---|---:|---:|---:|
| 01 · Conocé tu PC | FULL_READER | AVAILABLE | Sí | AVAILABLE (45) | 12 / 0 | 0 |
| 02 · La Biblia Negra de Windows | FULL_READER | AVAILABLE | Sí | AVAILABLE (30) | 14 / 0 | 0 |
| 03 · Reparación de PC | FULL_READER | AVAILABLE | Sí | AVAILABLE (30) | 1 / 0 | 0 |
| 04 · Reparación de Notebooks | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 0 / 1 | 0 |
| 05 · Redes | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 6 / 0 | 0 |
| 06 · Ciberseguridad | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 6 / 0 | 0 |
| 07 · Gaming Pro / Rendimiento | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 11 / 0 | 0 |
| 08 · Arranque y Diagnóstico | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 1 / 0 | 0 |
| 09 · Programación desde Cero | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 6 / 0 | 0 |
| 10 · Prompt e IA Avanzada | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 6 / 0 | 0 |
| 11 · Electrónica Aplicada a la Informática | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 3 / 4 | 0 |
| 12 · Ingeniería y Creación de Videojuegos | FULL_READER | AVAILABLE | Sí | AVAILABLE (15) | 3 / 4 | 0 |

## Auditoría de conexión

- Labs disponibles sin superficie: **0**
- Tools sin binding: **0**
- Bindings inválidos: **0**
- Imports internos sin resolver: **0**
- Módulos fuente sin camino estático desde los entrypoints `main.tsx` / `server.ts`: **48** (revisar consumidores antes de archivar; plantillas/tests/entrypoints separados pueden ser legítimos).
- Grupos de duplicados exactos SHA-256: **0**.

## Hallazgos evaluados y decisiones

- **finding-authoring-seed · MEDIUM · RESOLVED · src/authoring/{factory,canonicalAdapter,validator}.ts** — Legacy seed replaced by canonical projection; verified Tomo 04=Reparación de Notebooks, notebook skill binding and zero MEASURED/SYSTEM_REPORTED authoring evidence. **Decisión:** Factory projects Curriculum V1, isolates TEMPLATE_EXAMPLE fixtures and rejects unsupported provenance; do not emit provenance upgrades.
- **finding-exam-mastery-label · MEDIUM · CONTAINED · src/components/exam** — Legacy SOLID_MASTERY label can be misread as competency mastery. **Decisión:** Preserve attempt history, project every attempt as COMPREHENSION_ONLY, and calculate competency mastery in EvoLearningEngine.
- **finding-diagnostic-test · HIGH · RESOLVED_ARCHIVED · archive/manifest.json#diagnostic-test.ts** — Disconnected ad-hoc script wrote to a real Firestore collection. **Decisión:** Retired from active root in EVO_ARCHIVE_RESERVE_V1 with SHA-256; never execute against production.
- **finding-legacy-browser-runner · MEDIUM · RESOLVED_ARCHIVED · archive/manifest.json#test-runner.mjs** — Legacy runner cleared localStorage and depended on obsolete selectors/localhost. **Decisión:** Retired from active root; current Playwright harnesses use isolated browser contexts and relative preview URLs.
- **finding-extracted-lockfile · LOW · RESOLVED_ARCHIVED · archive/manifest.json#temp_zip_extracted/package-lock.json** — Orphaned extraction lockfile differed from canonical dependency snapshot. **Decisión:** Preserved with checksum outside active install roots.

## Trazabilidad completa

El detalle por tomo, laboratorio, herramienta, target, capacidad, consumidor, hash duplicado e import roto está en `EVO_SYSTEM_INVENTORY.json`. Regenerar con `npm run evo:inventory`.
