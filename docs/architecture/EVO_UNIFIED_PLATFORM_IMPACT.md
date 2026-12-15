# EVO Labs — mapa de impacto y contratos de la plataforma unificada

**Estado:** documento vivo de arquitectura. Las secciones 1–8 registran la auditoría inicial sobre `e4110a27bb564073d0a28576ab82005611a6fdcb`; la sección 9 registra la implementación y sus límites verificados.
**Rama de trabajo:** `arena/1eac5b5e-magazine-evolabs`.
**Base `main`:** `753aef5c112459a74867e4d165d6ef9c1360632a`.
**Regla de alcance inicial:** conservar DataCore, Local Agent, MachineAdapter, constructor, compatibilidad, motores Digital Twin/LoadSolver/Thermal/PSU/Bottleneck, modelo causal y los 11 pasos didácticos; `main` permanece intacto. El endurecimiento de pagos/autenticación ya incorporado en la rama pertenece al trabajo transversal posterior y no altera estos límites.

## 1. Inventario comprobado

| Catálogo / superficie | Cantidad auditada | Tratamiento |
| --- | ---: | --- |
| `CANONICAL_LABS` | 88 (79 disponibles, 9 `EN DESARROLLO`) | Resolver por `target` hacia un límite de montaje común; los 9 anunciados siguen explícitamente no disponibles. |
| Destinos de laboratorios | chapter 6, boot 1, windows 7, xray 4, hotswap 5, core 6, modal 3, embedded 39, campus 8, sin destino 9 | Un registro de capacidades por límite + cobertura de cada ID de catálogo. |
| `EVO_MASTER_TOOLS_CATALOG` | 34 | Cada `tool.id` debe resolver a una superficie registrada; no se duplica navegación. |
| Protocolos `Tomo02Windows50LabReader` | 50 | Sólo lectura / comandos voluntarios copiables; no ejecutan ni afirman telemetría. |
| Framework Tomo 05/06/07/09/10 | 5 raíces, 30 sublaboratorios | `EvoLabFramework` es el límite único y conserva sus 11 pasos. |
| Tomo 02 sectores legacy | 40 sectores + sector 00 | Contenedores editoriales/misiones/tests; los bancos interactivos se registran en su contenedor. |
| Archivos candidatos `*Lab*View*HUD*Monitor*Simulator*Viewer*` | 197 | No equivalen a 197 motores: se clasifican en operativos, didácticos, sólo lectura, contenedores y comercio excluido. |

## 2. Límites de montaje reales (no selectores duplicados)

1. **`EvoDataProvider` → `EvoOperatingProvider`** en `src/App.tsx`: única instancia de contexto para toda la aplicación privada. Compone DataCore; no crea otra fuente de datos.
2. **Rutas privadas en `AppContent`:** `boot-lab`, `lab-core`, `windows-matrix-lab`, `windows-xray-lab`, `hotswap-lab`, herramientas independientes, capítulos con estaciones y tomos con bancos. Una banda contextual global se activa mediante el registro de la ruta; las páginas puramente editoriales no reciben controles operativos ficticios.
3. **`EvoWorldMap` / `EvoPracticeLabView`:** adapta los 88 IDs canónicos al mismo registro. Conserva `EvoLabConsole` y las ocho zonas del campus.
4. **`EvoLabFramework`:** límite común para los 30 sublaboratorios de Tomo 05/06/07/09/10. Recibe contexto, capacidades y semilla; conserva Misión → … → Expediente.
5. **Modales operativos compartidos:** `EvoDigitalTwinViewerModal`, `EvoPcBuildArchitect`, `EvoLatencyCalculator` y observabilidad consumen el contexto ya montado; no abren otro provider.
6. **Capacidades legacy con selector propio:** `WindowsServicesTelemetryLab` y la estación de servicios de `EvoWindowsXRayLab` pasan a leer `SIMULATED | REAL` del contexto. Se retira sólo su selector de entorno duplicado; se conservan catálogo, escenarios y navegación interna. `EvoOperatingModeSelector` (`esencial/pericial`) es profundidad visual, no entorno físico/virtual, y se conserva con esa distinción.
7. **Superficies de sólo lectura:** `Tomo02Windows50LabReader`, catálogos, cards y dossiers muestran procedencia/capacidad de referencia cuando corresponde; no simulan ejecución física.

La matriz ejecutable asociada deberá comprobar: cada herramienta y laboratorio disponible tiene límite; cada límite declara capacidades; no existen selectores `SIMULATED/REAL` locales; y los archivos candidatos están clasificados.

## 3. Contratos TypeScript a introducir

Ubicación prevista: `src/evoLab/` (núcleo pequeño, sin dependencias nuevas), exportado desde DataCore para consumidores existentes.

- **`OperatingEnvironmentMode = 'SIMULATED' | 'REAL'`**: `REAL` sólo es seleccionable para la máquina física vinculada y agente Windows emparejado. Un clon o build siempre opera en `SIMULATED`.
- **`OperationalMachineRef`**: `machineId`, `kind` (`PHYSICAL | VIRTUAL | CLONE`), `originMachineId`, `originSnapshotId`, `originSnapshotHash`, `originCapturedAtUtc`, `displayName`.
- **`MachineWorkspaceRecord`**: borrador `Machine` editable + snapshot de origen separado, profundo e inmutable por contrato/hash. Guardar/resetear/editar un clon nunca indexa ni escribe el ID físico original.
- **`OperatingSession`**: `sessionId` de DataCore/agente, `workspaceSessionId`, UTC de inicio, machineId, mode, engineId/version, seed y scenarioId.
- **`SimulationScenario`**: carga primaria/secundarias/background reutilizando `WorkloadStack`, intensidad, ambiente declarado, procesos/servicios/drivers virtuales y fallos aislados. Ningún fallo virtual llega al cliente del agente.
- **`SurfaceCapability`**: `SIMULATION_ONLY | REAL_READ_ONLY | SIMULATION_AND_REAL_READ | SIMULATION_AND_REAL_EXECUTION | DIDACTIC_REFERENCE | READ_ONLY`, operaciones reales soportadas/no soportadas, motivo y restauración requerida.
- **`RestorationPolicy`**: `MANUAL | AUTOMATIC | PERSISTENT`, lease, snapshot exacto previo, verificación y recuperación.
- **`ExperimentRecord`**: entorno, máquina/origen, motor/semilla, escenario, baseline/after, validez y restauración.

### Procedencia de telemetría

`TelemetryProvenance = 'SIMULATED' | 'AGENT_REPORTED' | 'BROWSER_REPORTED' | 'USER_ENTERED' | 'DERIVED' | 'UNKNOWN'`.

Cada `TelemetrySample<T>` incluye: `metricId`, `value: T | null`, `unit`, `observedAtUtc`, `sessionId`, `agentSessionId?`, `sequence`, `machineId`, `scenarioId`, `engineVersion`, `provenance`, `validity`, `source`, `method`, `derivedFrom[]` y `error`. Un valor desconocido es `null + UNKNOWN`, nunca `0`. Para datos físicos se conserva además el método (`CIM`, contador, etc.) para no confundir inventario reportado con medición directa.

Adaptación sin romper contratos previos: `MEASURED/SYSTEM_REPORTED/DETECTED` del agente → `AGENT_REPORTED`; `CALCULATED/DERIVED` → `DERIVED`; datos de navegador → `BROWSER_REPORTED`; salidas del modelo → `SIMULATED`; `ESTIMATED` no se presenta como medición física. No se mezclan muestras de distinta máquina/modo/sesión en una misma serie.

## 4. Contaminaciones y defectos confirmados

| Ubicación | Hallazgo | Corrección coordinada |
| --- | --- | --- |
| `EvoUniversalPcBuilder` + `EvoLabCore.handleUpdateMachine` | Un build iniciado desde una PC detectada conserva `initialMachine.id`; guardar reemplaza ese ID en `evo_lab_core_saved_machines_v1`. | Toda edición de origen físico crea `CLONE` con UUID nuevo y snapshot/hash; repositorio rechaza escrituras del clon sobre el origen. |
| `EvoUniversalPcBuilder` | Convierte ausencias en B760, DDR4, PCIe 4, 4 slots, 6/12 CPU, 65 W, 16 GB/3200/dual, SATA 500 GB, PSU 650 W, cooler 180 W, BIOS/red/audio/monitor genéricos; acepta `UNKNOWN` como modelo cargado. | Constructores de specs UNKNOWN-safe, parsers que devuelven `null`, preservación de subobjetos detectados no editados y procedencia `USER_ENTERED/SIMULATED` explícita. |
| `EvoTelemetryHUD` | Seis generadores `Math.random()` independientes; GPU existe en estado pero no se muestra; actualmente importado sin montar en WorldMap. | Montaje real en el límite operativo; consume el adaptador único de telemetría del contexto. En REAL, DPC/jitter/GPU/PCIe/temperatura sin sensor quedan `UNKNOWN`. |
| `EvoInteractiveDigitalTwin` + visor | Ryzen 5600X/16 GB/RTX 3060/B550/650 W y métricas “verificadas” fijos; recuperación vuelve a esa PC; fallo RAM fija 8 GB DDR4. | Inicializar desde la máquina seleccionada + frame central + baseline inmutable; distinguir especificación conocida de UNKNOWN y evidencia causal simulada. |
| `EvoDigitalTwinEngine` / `LoadSolver` | Algunos UNKNOWN devuelven 0, buses LAN/PCIe/VRAM/GPU clocks usan constantes; confianza FPS puede ser HIGH sólo por `isDetected`. | Endurecer capacidades conocidas y nulls; toda simulación queda `SIMULATED` y confianza de modelo, nunca evidencia física. |
| `WindowsServicesTelemetryLab` | Estado inicial local, fallback `UNKNOWN → RUNNING`, rollback directo sin lease y `autoRollbackMs` ausente. | Usar únicamente respuesta CIM y lease del agente/DataCore; estado desconocido bloquea mutación; rollback por `experimentId`. |
| `EvoLabFramework` | `HIGH` automático con 3 muestras REAL o SIMULATED; no comprueba varianza en REAL. | Función de evaluación compartida: evidencia física exige muestras/sesión/continuidad/estabilidad; simulación reporta consistencia/repetibilidad del modelo, nunca confianza física HIGH. |
| Agente `windowsServices.ts` / `index.ts` | Lease e idempotencia sólo en memoria; journal se escribe después de mutar (no existe); shutdown no llama a `restoreActiveExperiment`; acción sin lease deja cambio persistente sin política. | Store transaccional write-ahead + fsync/rename, cola/exclusión, recovery al arrancar, reintentos, historial, shutdown async y política explícita para acciones directas. |
| `evidenceLab.ts` | Ventanas no conservan IDs de sesión/agente/entorno ni cobertura por métrica; cambio de sesión no se registra como discontinuidad; A/B puede comparar máquinas/entornos distintos. | Metadatos de ventana y validez de comparabilidad; simulación compatible por separado; informe físico excluye `SIMULATED`. |

## 5. Arquitectura de simulación a reutilizar

**No se crea un motor cuantitativo alternativo.** Se añade una fachada versionada `EvoUnifiedSimulationEngine` que orquesta los motores existentes:

1. `EvoSystemLoadSolver`: demanda/capacidad CPU, GPU, VRAM, RAM, almacenamiento y red del `WorkloadStack`.
2. `ThermalSimulationEngine`: paso diferencial térmico, refrigeración y throttling.
3. `PSUStressModel` + `DynamicBottleneckEngine`: potencia, margen y limitador por componente.
4. `EvoDigitalTwinEngine`: frame y eventos; se corrigen sus supuestos UNKNOWN.
5. `EvoInteractiveDigitalTwin`: grafo causal de 12 nodos, inicializado desde el mismo frame/máquina y capaz de recuperar su baseline exacto.
6. PRNG con semilla (hash estable + Mulberry32) para variación pequeña y acotada del modelo; misma máquina + escenario + semilla + versión produce la misma secuencia. Reloj/UTC inyectados; `Math.random()` queda prohibido en el motor.

**Supuestos y límites documentados en cada resultado:** índices de carga no equivalen a benchmarks del modelo exacto; TDP no es potencia instantánea medida; reloj base/boost y límites térmicos genéricos se declaran como supuestos; PCIe/VRAM sin topología no reciben ancho de banda inventado; temperatura ambiente es `USER_ENTERED` o supuesto de escenario; DPC/jitter simulados no diagnostican drivers físicos; sensores ausentes en REAL permanecen UNKNOWN.

## 6. Restauración real y compatibilidad A/B

- **ANTES de mutar:** leer CIM, exigir `Running|Stopped` conocido, capturar snapshot completo (incluido `StartMode`), persistir intención `PREPARED` con UUID y política; jamás modificar `StartMode`.
- **MANUAL:** lease persistente sin temporizador automático, restauración explícita obligatoria y recuperación al reiniciar.
- **AUTOMATIC:** lease persistente con expiración acotada, timer y reintentos con backoff.
- **PERSISTENT:** lease durable sobrevive al proceso y se recupera al arrancar; expiración monotónica/UTC explícita.
- Acción directa sin `rollbackExperimentId` exige política segura; por compatibilidad se convierte en lease `AUTOMATIC` acotado o `PERSISTENT`, nunca en cambio abandonado. Restaurar estado desconocido está prohibido.
- Escritura atómica, recuperación tras crash entre comando y verificación, idempotencia de completados, exclusión de un único experimento, verificación CIM posterior, conservación/reintento ante fallo y shutdown normal con espera acotada.
- A/B conserva `sessionId` y `agentSessionId`, entorno, machineId, escenario, secuencia, cobertura válida por métrica y discontinuidades. Cambios de sesión/agente/máquina/motor/semilla/escenario, huecos o cobertura insuficiente impiden afirmar comparabilidad. Las series simuladas usan las mismas reglas estructurales, pero su informe se titula consistencia del modelo y queda excluido de evidencia física.

## 7. Plan de pruebas y evidencia honesta

1. Unitarias: clonación/reset/hash/sin contaminación, constructor UNKNOWN, compatibilidad, PRNG/reproducibilidad/semilla distinta, cargas/térmica/PSU/fallos/aislamiento/recuperación, procedencia/unidades/UTC/nulls, capacidades/cobertura.
2. Integración: DataCore→contexto→HUD/Twin/framework; A/B físico sintético y simulado; journal antes/después de mutar, crash/restart, exclusión, idempotencia, timer/manual/persistente, StartMode intacto y shutdown.
3. Regresión existente: DataCore, hardware, observabilidad, evidencia, pagos, Tomo 02/magazine/estructura y `verify-all`.
4. Estático/build: `tsc` web y agente, `vite build`, `git diff --check`, prohibición de `Math.random()` en telemetría/motor y matriz exhaustiva de catálogos/archivos.
5. Navegador Chromium desktop 1440 y mobile 390 con fixtures declarados: crear build, importar→clonar→editar/reset/persistir, HUD REAL/SIMULATED, Twin/fallos/baseline, framework 11 pasos, navegación y ausencia de overflow.
6. **Puerta física preparada, ejecución pendiente:** `npm run evo:verify -- --physical-host` en una PC Windows física identificada ejecuta pairing real, CIM→DataCore, deltas post-`WARMUP`, linaje, store temporal y lectura no mutante de Servicios/journal V2; emite `artifacts/windows-native-acceptance.json`. El flag de agente nativo exige cero fallos y el físico además la atestación explícita del operador + ausencia de firmas CIM de VM conocidas (screening, no prueba forense). Un mock `platform: 'win32'` valida máquina de estados/protocolo, nunca certifica Windows ni sensores físicos. ETW, PresentMon, CapFrameX, LDAT y sensores Ring-0 requieren protocolos externos adicionales.

## 8. Riesgos y decisiones de conservación

- No se eliminan calculadoras, visualizadores ni casos aunque sean didácticos y no consuman hardware de PC: se declaran `DIDACTIC_REFERENCE`/`SIMULATION_ONLY` y se explica que su dominio (código, IA, electrónica, redes conceptuales) no equivale a telemetría del host.
- No se habilita ejecución física genérica: sólo los cuatro servicios allowlisted existentes con restauración verificable. Comandos editoriales continúan siendo copia voluntaria.
- Las estructuras guardadas previas se migran de forma aditiva; datos inválidos se descartan sin completar con defaults. Los cambios quedan sin commit/push hasta autorización expresa del usuario.


---

## 9. Implementación vigente y contratos endurecidos

### 9.1 Agente local 1.3.0 y recuperación transaccional V2

- `EOE_AGENT_VERSION = '1.3.0'` y `evo-agent/package.json = 1.3.0`.
- Protocolo vigente `EVO_AGENT_SERVICE_JOURNAL_V2`; por compatibilidad de recuperación se conserva la ruta `%LOCALAPPDATA%/EvoLabs/agent/service-journal-v1.json` y se migran envelopes V1 válidos. V2 añade esquema explícito, validación de colección/historial, lock interproceso con recuperación sólo de PID muerto, escritura atómica + fsync de archivo/directorio, fase PREPARED previa, lease de **5.000–180.000 ms** y `clientTransactionId` conforme a `/^[A-Za-z0-9_-]{8,128}$/`.
- La recuperación valida JSON y estructura completa: entradas corruptas, duplicadas o huérfanas no se filtran ni se sobrescriben. El agente queda `UNVERIFIED`; GET de servicios conserva diagnóstico read-only en Windows y toda mutación POST se bloquea con **409 `SERVICE_JOURNAL_RECOVERY_BLOCKED`**. La guarda de recuperación se evalúa antes de cualquier vía de mutación.
- Browser WAL (`evo.serviceTransactions.v1`) + propietario de pestaña (`evo.serviceTransactionOwner.v1`): reconcilia el mismo TX/lease, difiere una pestaña viva y no declara restauración `StartMode` cuando el baseline es `UNKNOWN`. Un `storage`/`refresh()` ya no borra el error visible de `reconcile()`.
- Existe prueba del **proceso HTTP real** con emparejamiento real y journal dañado en almacenamiento temporal: comprueba 409 y bytes intactos sin invocar PowerShell. Esto valida el contrato de proceso/ruta, **no** una captura CIM de Windows.

### 9.2 Identidad física vs declaración del usuario

- El pasaporte versionado separa `PHYSICAL` (envelope + identidad estable de agente) de `USER_RECORD` (`USER_ENTERED`, incluido CIM importado sin identidad acreditada).
- Claves separadas: `evo_physical_hardware_passport_v1` y `evo_imported_hardware_record_v1`; los formularios legacy (`evo_c01_specs`, `evo_user_pc_specs`) migran por esquema y nunca se promueven a PHYSICAL por parecer un pasaporte.
- `MachineAdapter`/DataCore hacen downgrade recursivo a `USER_ENTERED` cuando falta acreditación; una declaración no desplaza un registro PHYSICAL válido ni acredita canales, tCL, iGPU, topología P/E o sensores.
- La frontera temporal es común a storage, `App`, mapa, modal y `MachineAdapter`: un pasaporte `PHYSICAL_AGENT` exige `capturedAt` UTC, identidad/procedencia coherentes, elegibilidad y verificación, ausencia de `STALE`/expiración, skew futuro ≤120 s y edad ≤300 s. El fallback permitido es únicamente un `USER_RECORD` explícito.
- `fromAgentPayload()` aplica por defecto `Date.now()` (o reloj inyectado válido) y no sustituye un timestamp físico ausente por recepción. `loadExistingMachine(nowMs?)` devuelve blank `UNKNOWN` si la captura almacenada ya no es utilizable, sin borrar sus bytes para recuperación explícita.
- Sandbox/Single Truth/MasterLab mantienen separados registro del host y escenario virtual. Los presets nunca se describen como detección del host.

### 9.3 Memoria, PCIe, térmica y PSU

- **tCL teórico:** `src/utils/ramLatencyUtils.ts` es la fuente compartida para HotSwap, `EvoLatencyCalculator` y LiveBench: `tCL = CL × 2000 / MT/s`, `tCK = 2000 / MT/s`; entradas inválidas devuelven `null + UNKNOWN`. tCL no depende de la topología; omitir canales conserva tCL pero deja ancho PHY `null`, nunca asume dual-channel. `src/utils/ramBandwidth.ts` unifica el techo DDR decimal en GB/s y Gb/s para Twin/Solver/LiveBench (por ejemplo, 3200 MT/s × 2 = 51,2 GB/s = 409,6 Gb/s). Las bandas `<10`, `10–13,5` y `>13,5 ns` son referencias didácticas neutras, no semáforos de salud, latencia total, 1% low ni cuello de botella. DDR MT/s no se etiqueta como MHz de reloj.
- **PCIe:** `src/utils/pcieBandwidth.ts` concentra PHY decimal sin redondeo intermedio: Gen1/2 8b/10b; Gen3–5 128b/130b; Gen6 64 GT/s PHY no equivale a payload FLIT neto. `knownPcieBandwidthGbps()` conserva compatibilidad con Digital Twin y `knownPcieBandwidthGBps()` alimenta HotSwap. Un preset x8/x4 genérico no declara bifurcación M.2 ni contención.
- **TIM/térmica:** ni HotSwap ni UltimateSandbox infieren meses, pump-out, reología o años de vida. UltimateSandbox usa un índice acotado `coolingStressPct` estrictamente `SIMULATED`, con estado físico de pasta/sensores `UNKNOWN`; restablecer sólo cambia React. El comparador térmico declara su serie fija `SIMULATED`. `ThermalCausalityEngine` ya no resta W comerciales del cooler al TDP, no deduce asfixia por “H510/solid/quiet”, no promete deltas de °C ni puntúa salud/BGA/VRM: entrega preguntas y protocolos; un evento `CONFIRMED` exige resultado `MEASURED|CALIBRATED` con fuente y métricas, y aun así deja la causa física específica por aislar. Una muestra actual se marca `CURRENT_SAMPLE_ONLY`, nunca historial `AVAILABLE`.
- **PSU:** `PSUStressModel` conserva la potencia nominal declarada, pero carga DC, margen, eficiencia AC y transitorios quedan `null/UNKNOWN`; TDP/TGP, utilización y edad no los determinan. La suma de catálogo del Sandbox es una razón didáctica y jamás dispara un supuesto OPP/blackout ni dimensiona una fuente física.

### 9.4 Exports y framework de 11 pasos

- Single Truth (`EVO_SINGLE_TRUTH_RECORD_V1`) ofrece JSON individual, TXT y ZIP con JSON/TXT/`SHA256SUMS.txt`/`LEEME.txt`; los hashes se calculan sobre UTF-8 real y no incluyen scripts mutantes. HotSwap y MasterLab también firman el cuerpo/payload real, sin llamar “firma” a una certificación.
- `src/components/labs/framework/evidenceQuality.ts` calcula mediana (incluido N par), varianza muestral nullable y CV sin convertir inválidos a cero.
- `SIMULATED` reporta **consistencia del modelo**, no confianza física. `REAL HIGH` exige opt-in de superficie, máquina/sesión/agente, continuidad, validez, misma máquina/entorno, ≥5 muestras y CV ≤5%; de lo contrario queda MEDIUM/LOW o `UNVERIFIED_ORIGIN`.
- Los bancos Tomo 07 revisados ya no presentan series sintéticas como capturas PresentMon/ETW, no atribuyen DPC a RGB sin ETW y no convierten dual channel en una promesa universal de 1% low.

### 9.5 Superficies navegables añadidas a la verificación

`npm run evo:hardware:browser` ejecuta Chromium desktop 1440/mobile 390 sobre componentes reales:
1. Single Truth: ingesta `USER_ENTERED`, nullables, JSON/TXT/ZIP y hashes verificados externamente.
2. HotSwap: DDR4-3200/DDR5-6000 exactos, CL impar y reporte con digest real.
3. Modal térmico: serie `SIMULATED`, cambio de escenario sólo UI y apertura/cierre.
4. Windows Boot: 31 etapas, inyección/cierre de falla, revertir y play/pausa. Se corrigió el overflow móvil del selector y la explicación PWR_OK/reset sin voltaje universal.
5. UltimateSandbox Deep Dive: presupuesto nominal sin blackout OPP, penalización térmica 0–100 + reset sólo UI, OSD `SIMULATED` y layout desktop/móvil.
6. Copilot Machine Bus Diagram: PSU/margen/series `UNKNOWN` sin coerción a 0, sin hotspot VRM `CPU + 3 °C`, sin DMI hardcodeado y layout desktop/móvil.
7. Optimization: protocolo `PROTOCOL_ONLY`, AFTER ausente, veredicto `INCONCLUSIVE` y reset estrictamente de UI.
8. Build + Workload: ingreso al lab virtual sin certificar encendido físico, PSU/BIOS tri-estado, cobertura de referencias, FPS y precio `UNKNOWN` (sin `$undefined`).
9. Discovery: cero solicitudes de red durante lookup, fecha original del snapshot, ausencia de sustitución 1 TB→2 TB y alta manual `USER_ENTERED`.
10. LiveBench: tCL/PHY con canales explícitos y `UNKNOWN`, sin convertir temperatura en RPM/dBA ni resolución en bottleneck/`ReBAR` recomendado.
11. Machine Workflow: captura síncrona de inventario (sin falso banco/timer de 600 ms), rating PSU sin certificación 80+ inventada, badge neutral y sin dictamen de silicio.
12. Technician Report: referencia determinista `BORRADOR-<caseId>`, síntoma `UNKNOWN` si no existe `symptomRaw`, campos realmente editables y ninguna intervención/validación precargada.

### 9.6 Límite de evidencia

Las suites Node y Chromium emplean fixtures `TEST`/escenarios `SIMULATED`; Chromium en sandbox no certifica drivers, CIM, sensores, PresentMon ni ETW. **Windows/CIM/Servicios reales siguen pendientes de ejecución controlada en Windows nativo.** No se emite conformidad PCI-SIG, peritaje, recomendación PSU ni diagnóstico causal del host desde modelos o inventario.

### 9.6.1 Normalización de evidencia legacy

`normalizeEvidenceRecordQuality` vuelve a calcular estadísticas y clasificación al leer/importar evidencia: un registro `REAL` previo sin `assessmentKind` —o con un badge `PHYSICAL_CONFIDENCE/HIGH` sin procedencia completa y opt-in— se degrada a `UNVERIFIED_ORIGIN/LOW`. `SIMULATED` sólo puede obtener `MODEL_CONSISTENCY`; el render ya no usa un fallback que confunda `undefined` con consistencia del modelo.

### 9.6.2 Protocolos, compatibilidad, cargas y catálogo local

- **Optimization:** no existe aplicación de ajustes ni comparación A/B fabricada. `OptimizationExperiment.mode = PROTOCOL_ONLY`; preparar/resetear sólo cambia estado React y el veredicto permanece `INCONCLUSIVE` hasta importar mediciones externas comparables. El ancho PHY configurado es `DERIVED`, no un benchmark; `beforeEvidence.confidencePct` es `null` porque una fórmula/lectura aislada no aporta un intervalo estadístico de mejora. `spdSpeedMts > configuredSpeedMts` no demuestra perfil XMP/EXPO ni estabilidad; registros importados/manuales incompletos no reciben protocolos OC.
- **Compatibilidad/Build:** BuildView usa `assembleMachineFromBuilder` (sin defaults legacy de cores/RAM/PSU ni iGPU por substring) y produce `SIMULATED` separado del origen físico. `isIgnitionAllowed` sólo habilita ingreso al laboratorio virtual cuando hay piezas mínimas y ningún conflicto explícito; la UI declara que **no certifica encendido físico**. `src/utils/nominalPowerBudget.ts` unifica la suma nominal (+75 W de convención) entre Build y Graph, con diferencia nullable que nunca se llama headroom ni prueba DC/transitorios/riel +12 V/OCP/OPP. Socket mecánico, anclaje de cooler, rating térmico y BIOS/CPU Support List son aristas separadas; socket coincidente no certifica BIOS. M.2 mecánico no implica NVMe: NVMe, M.2 SATA y SATA 2,5" exigen protocolo/soporte explícito. PCIe x16 Gen5 no prueba M.2 Gen5; ranuras heterogéneas/incompletas exigen asignación manual (`UNKNOWN`), y una generación M.2 explícitamente menor produce `WARNING` de enlace, no compatibilidad plena. ATX 24-pin y CPU/EPS deben estar declarados (PCIe 8-pin no cuenta como EPS). Un build parcial incorpora `chk-build-coverage=UNKNOWN` y nunca queda verde global por un único par compatible.
- **Workload:** `PASS | BELOW_REFERENCE | UNKNOWN` compara únicamente referencias editoriales declaradas; `referenceCoveragePct` es cobertura documental, no score de idoneidad. Se retiraron el índice GPU regex, los 2 GB ficticios de iGPU y los tiers de FPS. Las cargas de VMs/compilación/ofimática tienen FPS/VRAM no aplicables; dGPU y encoder hardware son requisitos explícitos, no umbrales de un índice.
- **Catálogo/Discovery:** `hardwareCatalogData.ts` se expone como `LOCAL_HARDWARE_SNAPSHOT`: fichas `LOCAL_SNAPSHOT / UNVERIFIED`, confianza `null`, lifecycle/replaceability `UNKNOWN` por defecto y sin precios comerciales no atribuidos; `catalogSnapshotAt` se separa de `lastVerifiedAt`. `normalizeModelName()` ya no inserta marcas por substrings (Ryzen 5 7600 no se convierte en Radeon) y una revisión ausente no equivale a `rev1`. El JSON de `localStorage` se valida y degrada: no puede auto-declararse `MANUFACTURER_VERIFIED`. `hardwareDiscovery.ts` es lookup offline del catálogo local, no crawler. No genera fechas “verificado hoy”, logs de TechPowerUp, URLs de Google, precios ni conectores por similitud. Una consulta sin identidad completa devuelve fallo cerrado o desambiguación. El alta manual crea campos `UNKNOWN`; cualquier edición se guarda como registro `COMMUNITY / USER_ENTERED` separado, sin sobrescribir el snapshot ni descartar cambios por deduplicación.
- **Checklists/manuales:** una observación marcada en Repair es `USER_ENTERED` con confianza `null`, no evidencia `MEASURED`. LiveBench ya no fabrica RPM, dBA ni diagnóstico CPU/GPU-bound a partir de sliders.


### 9.6.3 Baseline e informe técnico sin salud/peritaje fabricados

- `BaselineEngine` y `engineBridge.fieldToBaselineReading()` usan `confidencePct: null` hasta disponer de evaluación estadística; `isDetected` ya no fabrica clases `WMI Win32_*` ni porcentajes 70–100. La fuente conserva `field.source` o declara el límite del registro.
- La topología single-channel se presenta como hipótesis y techo PHY de 64 bits, no como reducción efectiva medida. Ratings de cooler y `AdapterRAM`/VRAM de iGPU no generan limitadores `COOLING_HEADROOM`/`IGPU_SHARED_VRAM`.
- `EvoMachineFirstWorkflow` captura inventario de forma síncrona, sin simular encendido ni medición en banco. Reemplaza el `READY` verde por alcance de cobertura/salud no evaluada y elimina certificación PSU y promesas de FPS/peritaje por defecto.
- `EvoTechnicianReportModal` es un borrador editable: separa `CONFIRMED` de `PROBABLE`, conserva procedencia/UNKNOWN, no precarga cliente, orden comercial, intervención, estrés, validación ni telemetría y exige revisión humana.

### 9.6.4 Factoría universal, derivaciones y store fail-closed

- `createDataField` exige para `DERIVED`/`CALCULATED` valor presente, método, entradas y linaje no vacío ni `UNKNOWN`; si falta evidencia devuelve `null`, `provenance: UNKNOWN`, `validity: ERROR` y código específico. Las cuatro heurísticas de clasificación GPU/almacenamiento y las métricas calculadas declaran su linaje real; un sobre `UNKNOWN` invalida los hijos.
- Un override `physicallyEligible: true` es sólo restrictivo: nunca promueve `USER_ENTERED`, `BROWSER_REPORTED`, simulación/plantilla, validez distinta de `VALID`, fuente `UNKNOWN` ni timestamps que no sean `SOURCE_CAPTURE`. Los timestamps creados localmente se etiquetan `RECEIVED_AT`.
- `evaluateIntegrityFromDataCore(hardware, nowMs?)` revalida pasaporte/ventana temporal; sólo cuenta campos `VALID`, `SOURCE_CAPTURE`, físicamente elegibles y no expirados. Un valor `STALE`/inelegible se retira como `UNKNOWN` y un snapshot envejecido devuelve `UNAVAILABLE`, `machine: null` y cobertura 0.
- `TelemetryStore` no renueva TTL con tiempo futuro tolerado, enmascara historia duplicada/fuera de orden/stale y no la devuelve como válida. `REAL` en `EvoOperatingProvider` exige agente Windows emparejado, máquina `PHYSICAL` vigente y coincidencia con `snapshot.hardware.canonicalMachine.id`; una máquina antigua almacenada no basta.
- El inventario selecciona archivos mediante `git ls-files -co --exclude-standard -z` (con fallback explícito sin `.git`) y verifica la ecuación **1019 versionables = 974 activos + 43 Reserva + 2 inventarios generados + 0 otras exclusiones**. Los artefactos ignorados no alteran un checkout limpio/CI.

### 9.6.5 Revisión de dependencias npm y excepción gRPC acotada

- `npm ci` limpio + `npm audit --json` reportan **4 high / 0 critical** (más un advisory low incluido en la misma vía). Las cuatro entradas high son una única raíz transitiva: `firebase@12.19.0` → `@firebase/firestore@4.17.2` → `@grpc/grpc-js@1.9.16` (`~1.9.0`). No se ejecutó `npm audit fix --force`.
- **Advisories:** [GHSA-m9gg-hp2v-232j / CVE-2026-101916](https://github.com/advisories/GHSA-m9gg-hp2v-232j) exige credenciales de **servidor** gRPC con `requireClientCertificate: false` y uso de `getAuthContext()` para autenticación/RBAC (en particular xDS); [GHSA-f596-whhp-79r4](https://github.com/advisories/GHSA-f596-whhp-79r4) afecta mensajes de handlers de servidor. Estado: **`NOT_APPLICABLE_CURRENT_USAGE`**, no `RESOLVED`. EVO no crea servidores gRPC, no usa xDS ni esas APIs; la variante browser de Firestore no importa gRPC-JS. El backend de pagos `firebase-admin` → `google-gax` ya resuelve **`@grpc/grpc-js@1.14.7`** (parcheado desde 1.14.5/1.13.6).
- **Por qué no hay upgrade/override forzado:** la corrección upstream actual (`firebase@13.5.0` → `@firebase/firestore@4.21.0` → gRPC `~1.14.7`) exige **Node `>=24.12.0`**, mientras la plataforma y CI están validadas en Node 22. No existe backport 12.x publicado y forzar gRPC 1.14.x violaría el rango `~1.9.0` del SDK cliente. Elevar runtime mayor sin validarlo sería más riesgoso que el alcance actual.
- **Controles permanentes:** `evo-payments.test.ts` resuelve el gRPC real de `google-gax`, exige versión parcheada y rechaza APIs de servidor gRPC en el backend; `production-smoke.mjs` recorre todos los chunks JS de producción y falla si aparece `@grpc/grpc-js`, xDS, `getAuthContext` o `requireClientCertificate`. Esto no silencia `npm audit`: cualquier cambio debe revisar sus 4 alertas.
- **Disparadores de revisión inmediata:** introducir un servidor gRPC/xDS o autenticación por certificado cliente; usar el SDK cliente Firestore en un proceso Node expuesto; adoptar Node ≥24.12 y validar Firebase 13.5+; o publicación de un backport Firebase 12.x/gRPC `~1.9.x`. Reevaluar antes de la certificación de despliegue.

### 9.7 Matriz de verificación de cierre (2026-12-12)

- Controles locales del workflow: **13/13 PASS** — TypeScript web y agente, build portable, smoke de producción, Reserva **42/1**, Magazine **1.061**, educación **40/40**, DataCore **79/79**, evidencia **17/17**, pagos **10/10**, HTTP **39/39**, Chromium e inventario `--check`.
- `npm run evo:integrity`: **124/124 pruebas TAP + 39/39 verify-all** en Linux (incluye plataforma 21/21 y provenance/frame reforzados).
- `npm run build` (heap 3072 MB): **PASS**; `git diff --check`: **PASS**. Persisten sólo warnings conocidos de chunks/importaciones mixtas.
- Chromium: `evo:hardware:browser` **12/12**, `evo:services:browser` **5/5**, `evo:observability:browser` **PASS**. QA de release: matriz **56/56**, interacción **14/14**, wide **36/36**; cero `pageErrors`, overflow horizontal y targets pequeños.
- Inventario: **824** módulos fuente, **774** alcanzables desde SPA, **46** desconectados clasificados, **0** imports sin resolver, **0** duplicados exactos; 88 labs (79 disponibles/9 en desarrollo), 34 tools, **0** bindings inválidos/sin límite. `finding-exam-mastery-label` permanece `CONTAINED` por decisión explícita.
- **Paquete fuente limpio sin `.git`:** 1.019 archivos copiados desde la selección versionable + `npm ci` (**417 paquetes**) → Reserva 42, typechecks, DataCore **79/79**, HTTP **39/39**, smoke e inventario `FILESYSTEM_FALLBACK` PASS. `dist/` y `build/` tienen **285/285 archivos byte-idénticos** al workspace. Retirar un archivo de Reserva o uno activo hace fallar `--check`; `/artifacts/` no altera el resultado.
- **Pendientes externos:** GitHub Actions tiene **0 runs**: el checkpoint remoto `e4110a27bb564073d0a28576ab82005611a6fdcb` (publicado externamente sobre `753aef5c`) aún no contenía `.github/workflows/evo-quality.yml`. Sus 62 paths son subconjunto del trabajo local (16 idénticos/46 continuados; 0 exclusivos remotos; 316 paths locales adicionales); antes de publicar hay que avanzar el HEAD local a ese checkpoint conservando los bytes actuales y commitear el delta con autorización expresa, nunca force-push. `physicalWindowsHardwareValidated=false` en este sandbox Linux. La rama nativa de `verify-all -- --physical-host` está implementada, pero sólo acredita el alcance físico tras ejecutarse con cero fallos en la PC Windows, atestación explícita y screening de VM negativo; sensores Ring-0, ETW, PresentMon, CapFrameX, LDAT y correlación externa siguen fuera de esa acreditación.
