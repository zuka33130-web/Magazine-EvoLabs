# Tomo 01 — Fase Cero: investigación y auditoría integral

**Fecha de corte:** 2026-12-14 · **Rama:** `arena/1eac5b5e-magazine-evolabs` · **Alcance:** Tomo 01 y todos sus consumidores. Los otros once tomos no se reconstruyen.

## 1. Veredicto de partida

El Tomo 01 anterior **no era una maqueta vacía**: contiene siete lectores extensos, estaciones, casos, exportaciones, un banco de 30 preguntas, DataCore, Local Agent, un Workspace Machine First y un motor educativo V1. Tampoco era un modelo curricular completo para principiante absoluto. Coexistían dos verdades de progreso y tres representaciones de PC; el currículo formal no describía gran parte del contenido real y varias afirmaciones editoriales eran absolutas o imposibles de acreditar.

La transformación conserva el material útil como **edición clásica de consulta**, crea un único recorrido A–I sobre EVO Education V2 y prohíbe que flags históricos, aperturas o archivos importados acrediten dominio.

## 2. Inventario funcional y decisiones

Leyenda: **FUNCIONAL** (cumple contrato verificable), **PARCIAL** (opera con brechas acotadas), **SIMULADO** (modelo legítimo, no medición física), **DESCONECTADO** (sin puente al recorrido), **OBSOLETO** (contrato inseguro/ambiguo), **DUPLICADO** (solapa responsabilidad), **INCOMPLETO** (faltan requisitos), **AUSENTE** (no existe).

| Subsistema / archivo(s) | Estado inicial | Evidencia auditada | Decisión en el modelo A–I |
|---|---|---|---|
| `Chapter01View.tsx` | FUNCIONAL / PARCIAL | 2.757 líneas, 8 secciones y Pasaporte; cubre componentes antes de bits, unidades y modelo de sistema; C1 puede marcarse entero desde el check. | Conservar como lector clásico; el recorrido nuevo comienza en A y enlaza las estaciones útiles. |
| `Chapter02View.tsx`–`Chapter07View.tsx` | FUNCIONAL / PARCIAL | Estaciones de flujo, fluidez, límites, Windows, diagnóstico y A/B; completitud mezcla artefacto y flags. | Conservar contenido y exportaciones; dejan de ser una segunda vía de certificación. |
| `tomo01Chapters.ts` | PARCIAL | 7 capítulos, sin minutos válidos; salto de identificación comercial a frametimes, térmica y kernel. | Sustituir en el currículo activo por 9 módulos A–I y continuidad explícita. |
| `tomeDetailedCurriculum.ts['01']` | OBSOLETO / PARCIAL | Promete “latencia absoluta”, equipos “sin cuellos” y acreditación; equipara tCL con latencia total. | Reescribir resultados medibles y límites; diferenciar comprensión, simulación y validación física. |
| `tomo01Progress.ts` | OBSOLETO | Acepta `evo_c01_completed="true"`, estados sueltos, un caso C6 o existencia de informe C7; examen acepta flags. | Mantener sólo lectura histórica etiquetada; gates activos derivan de evidencia V2 y replay. |
| `chapterPrerequisites.ts` | OBSOLETO / PARCIAL | Lee flags y strings de localStorage; un string vacío no equivale a competencia. | Prerrequisitos calculados por `EvoLearningEngine`; las estaciones pendientes quedan como contexto histórico. |
| `EvoChapterCheckSection.tsx` | PARCIAL | Dos preguntas con explicación; al acertar llama cierre de capítulo sin ligar evidencia recomputable al motor. | Conservar para edición clásica como formativo; checks A–I emiten evidencia con replay y recuperación. |
| `tomo01ExamData.ts` + `EvoTomeExamEngine` | PARCIAL | 30 ítems / 15 por intento, buenas explicaciones por opción; banco sin versión, selección no estratificada y afirmaciones absolutas. | Banco versionado, 45 ítems A–I, selección estratificada reproducible, revisión técnica y recuperación por módulo. |
| `assessmentEngine.ts` | PARCIAL | Replay con seed correcto; `LEGACY_SCORE_RECORD` aún puede producir `PASSED`. | Los intentos Tomo 01 legacy quedan visibles pero `INCONCLUSIVE` para acreditación V2. |
| `curriculumBlueprint.ts` | INCOMPLETO | Seis unidades derivan una sola lección de metadatos; 12 labs se amontonan en unidad 07. | Pack desacoplado A–I: lecciones profundas, prácticas en su módulo, grafo y referencias. |
| `learningEngine.ts` | PARCIAL / BLOQUEANTE | Exige proyecto para cada competencia, pero el proyecto V1 cubre sólo memoria/térmica/método: topología y ensamblaje no pueden dominar. | Capstone integral con todas las competencias y evidencias exigidas; estado único de 7 valores. |
| `learningRepository.ts` / `EvoLearningProvider` | PARCIAL | Válida enums/actividades; no migra a V2, no conserva posición/perfil pedagógico y 240 evidencias pueden desplazar requisitos antiguos. | Migración V1→V2 sin borrar origen, cuarentena, posición/historial y retención que protege evidencia acreditativa. |
| `EvoLessonView.tsx` | INCOMPLETO | Explicación, detalle, aplicación y registro honesto de estudio; sin terminología, diagramas, casos, comparaciones, errores, referencias o check propio. | Renderer editorial reutilizable con todos esos bloques y continuidad. |
| `EvoEducationExperience.tsx` / Workspace | FUNCIONAL / PARCIAL | Ciclo vertical de memoria/térmica, grafo, especializaciones y journal operan; no hay inicio ni panel específico A–I. | Integrar Academy Tomo 01 con siguiente acción, ruta, panel, Workspace, evidencias y transición. |
| `practiceEngine.ts` | FUNCIONAL / PARCIAL | RAM A/B y cadena causal de clon son deterministas y bien acotadas; no cubren CPU/GPU/storage/CIM/identificación. | Conservar ciclo vertical y añadir banco curricular de 9 laboratorios con replay (uno por módulo A–I). |
| `EvoLabFramework` | FUNCIONAL / PARCIAL | 11 pasos y estadística/procedencia sólidas; puente emite `COMPLETED`, no `PASSED` (correcto para artefacto no rúbrica completa). | No duplicarlo: reusar sus principios y herramientas existentes; los nuevos labs sí publican rúbrica verificable. |
| Labs catálogo Tomo 01 (12) | SIMULADO / DESCONECTADO / DUPLICADO PARCIAL | HotSwap, CPU, gaming, builder, twin, live-bench, PCB y capítulos 02/03/04/06/07; no todos emiten evidencia curricular y hay solapes de superficie. | Mantener como exploración; 9 labs curriculares reutilizan cálculos/superficies y cierran con criterio. No se añaden herramientas clones. |
| `hardwareRecordStorage.ts` V1 | FUNCIONAL / INCOMPLETO | Separa físico e importado y aplica frescura de 5 min; pierde placa/BIOS/periféricos/configuración y hace desaparecer inventario durable. | Mantener V1 para binding vivo; añadir Pasaporte Técnico V2 durable con frescura separada de telemetría. |
| `UserPcSpec` + `evo_c01_specs` | FUNCIONAL / PARCIAL | Formulario manual útil; texto plano y mapa de evidencia separado. | Migrar como `USER_ENTERED`, sin promover origen. |
| `evoTechnicalIdentityEngine.ts` y lectores `evo_pc_passport_v1` | OBSOLETO / PARCIAL | Persisten claves históricas y defaults (`16GB`, `Captura Local`, provenance legacy). | No usar defaults como hechos; adaptar a procedencia canónica/UNKNOWN en superficies del Tomo 01. |
| DataCore / normalizadores | FUNCIONAL | Contratos de procedencia, frescura, linaje y replay probados; Linux devuelve UNKNOWN y no fabrica máquina. | Reutilizar como fuente AGENT_REPORTED; no crear un segundo DataCore. |
| EVO Local Agent 1.3.0 | FUNCIONAL EN CÓDIGO / VALIDACIÓN FÍSICA AUSENTE | Pairing real y endpoints auth probados; inventario CIM sólo se certifica en Windows físico. Ring0/ETW/PresentMon/LDAT no implementados. | Modo REAL sólo con sesión e identidad elegibles; `physicalWindowsHardwareValidated=false` hasta evidencia nativa. |
| Browser APIs | PARCIAL | Pantalla CSS/DPR y capacidades del navegador son observables; no exponen build Windows, VRAM física, canales RAM ni Hz fiables. | `BROWSER_REPORTED` sólo para lo efectivamente observado; resto UNKNOWN. |
| Tutor EVO global | FUNCIONAL / PARCIAL | Contexto por ubicación e historial; no es un tutor de contenido A–I ni evaluador. | Tutor contextual determinista por lección/lab/bloqueo; se declara basado en reglas, no IA generativa. |
| Tomo 02 Pasaporte | PARCIAL | Hereda especificaciones del Tomo 01 con representaciones distintas. | Adaptador V2→lector Tomo 02; transición habilitada sólo con Tomo 01 aprobado. |
| Archivo y Reserva | FUNCIONAL | 42 entradas iniciales verificadas; faltaba baseline de contratos Tomo 01. | Lote `2026-12-14-tomo01-professional-baseline-v1` (27 archivos) con SHA-256 y extracción segura. |

## 3. Brechas editoriales corregidas con fuentes

- **CIM/WMI no es una sonda eléctrica infalible.** Expone objetos de proveedores; muchas clases trasladan SMBIOS/firmware o registro. Microsoft advierte que la información depende de lo que haya configurado el fabricante. `Win32_VideoController.AdapterRAM` es `uint32` y no sirve para afirmar VRAM moderna; `Win32_DiskDrive.MediaType` no distingue de forma fiable HDD/SSD.
- **Cero puede significar desconocido.** `Win32_PhysicalMemory.ConfiguredClockSpeed=0` está documentado como desconocido: jamás se enseña como “0 MHz reales”.
- **MT/s, MHz y tCL.** `tCL = CL × 2000 / MT/s` es una latencia CAS teórica, no latencia total de memoria. El ancho de banda teórico exige tasa, bytes por canal y canales efectivos; cantidad de módulos no prueba canales activos. DDR5 incorpora dos subcanales de 32 bits de datos por DIMM (40 con ECC), lo que no autoriza a llamar “dual channel de placa” a cualquier DIMM individual.
- **TDP/PBP no es consumo instantáneo universal.** Intel diferencia Processor Base Power y Maximum Turbo Power; los límites dependen de SKU y plataforma. No se usa TDP como lectura de wattímetro ni garantía térmica.
- **Almacenamiento.** GB decimal y GiB binario no son intercambiables; interfaz, controlador, NAND, cola, tamaño de bloque y carga determinan resultados. IOPS × bytes por operación deriva throughput sólo bajo supuestos coherentes. SMART informa salud/reportes, no fecha garantizada de fallo.
- **Firmware y buses.** UEFI 2.11 y ACPI 6.6 son las especificaciones citadas; Secure Boot “capable” no equivale a “enabled”. PCIe negocia generación y ancho entre extremos; PCIe 8.0 fue anunciado en 2025, no se presenta como especificación final publicada al corte.
- **GPU y presentación.** WDDM puede usar memoria local o del sistema; VRAM dedicada y memoria compartida no se suman como si fueran equivalentes. Frametime promedio no describe pacing; percentiles exigen definir muestra y método. VRR depende de cadena compatible y no se promete “latencia cero”.
- **Metrología.** No existe una espera de “3 minutos” ni “3 pasadas” universalmente suficiente. Se exige protocolo declarado, estabilización observada, réplicas, dispersión, variable controlada y conclusión INCONCLUSO cuando corresponda.

## 4. Arquitectura objetivo implementable

1. **Motor reutilizable, contenido separado:** contratos/renderer/motores en `src/education/**`; pack Tomo 01 en `src/education/tomo01/**`. Los otros tomos siguen con sus adaptadores actuales.
2. **Currículo A–I:** A fundamentos y representación; B sistema y CPU; C RAM; D GPU/presentación; E almacenamiento; F placa/UEFI/PCIe; G Windows/CIM/WMI/PowerShell; H metrología/diagnóstico; I integración/Pasaporte/proyecto.
3. **Método visible:** COMPRENDER → EXPLORAR → PRACTICAR → EXPERIMENTAR → OBSERVAR/DIAGNOSTICAR → RESOLVER → EVALUAR → DOMINAR/PROGRESAR.
4. **Siete estados, no porcentaje cosmético:** `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, `PENDING_VALIDATION`, `COMPETENCY_DEMONSTRATED`, `PASSED`, `REINFORCEMENT_REQUIRED`.
5. **Perfiles sin rebaja de evidencia:** principiante (secuencial y andamiaje completo), intermedio (teoría bajo demanda, mismas comprobaciones) y práctico (énfasis en bancos/casos, mismos gates). Cambiar perfil nunca acredita ni borra evidencia.
6. **Cierre vigente:** 18 estudios + 18 checks + 18 aplicaciones PASSED + 9 experimentos paramétricos PASSED + examen integral replayable + Capstone V2 enlazado y Pasaporte. La aprobación simulada se etiqueta como tal; no equivale a validación física Windows.

## 5. Recuperación y no destrucción

- Snapshot previo: `archive/reserve/2026-12-14-tomo01-professional-baseline-v1/payload/**`.
- Verificación: `npm run evo:archive:verify`.
- Extracción sin pisar activos: `node scripts/evo-archive-reserve.mjs extract 2026-12-14-tomo01-professional-baseline-v1 /tmp/evo-tomo01-baseline --execute`.
- Las claves legacy se leen para migración/cuarentena; no se eliminan automáticamente. Los siete capítulos clásicos y sus exportaciones permanecen navegables.

## 6. Reconciliación de Fase 1 y consumidores de progreso

- La estimación inicial de ocho prácticas quedó superada por la matriz definitiva **A–I: 9 módulos, 18 lecciones con estudio/check/aplicación y 9 experimentos paramétricos**, además del examen v2, Pasaporte V2 y capstone. No existen dos conteos activos: cualquier “8 labs” del copy inicial es histórico.
- **Tutor contextual A–I:** `tutorGuidance.ts` deriva la orientación de la actividad seleccionada, el contrato de lección/lab, el bloqueo y la recuperación. Es determinista, no envía respuestas a IA, no revela soluciones y no modifica evidencia. Los tours del lector clásico se etiquetan como historial y no como vía Academy.
- **Mi EVO / SkillGraph / Evidence Timeline / Adaptive Path:** consumen la proyección viva de `EvoLearningProvider`. Los flags C01–C07 ya no elevan competencias V2 ni fabrican procedencias `MEASURED`/`SYSTEM_REPORTED`. `DEMONSTRATED_SIMULATED` se presenta separado de `VALIDATED_REAL`.
- **Expediente técnico V2:** proyecta las 12 competencias y los 9 labs desde evidencia con replay; conserva `scorePct=null` cuando no hay intento, no supone 16 GB RAM ni 24 puntos de telemetría y emite sólo una constancia local recomputada (`LOCAL_USER_CONTROLLED`), nunca un certificado oficial de servidor.
- La frontera de hardware físico Windows sigue cerrada hasta validación nativa: `physicalWindowsHardwareValidated=false` en el entorno Preview.

## 7. Cierre verificado del Mandato Maestro

La auditoría deja de ser sólo un plan: las decisiones anteriores están implementadas y sometidas a pruebas unitarias, replay, manipulación de persistencia y recorridos Chromium por UI. El detalle ejecutivo y los comandos están en `EVO_TOMO01_FINALIZATION_REPORT.md`; los resultados sintéticos mínimos se conservan en `docs/education/verification/`.

| Brecha inicial | Cierre vigente | Verificación principal |
|---|---|---|
| Lección completa por estudio/check sin transferencia obligatoria | 18 aplicaciones prácticas con motor, refuerzo y gate propio; una lección exige estudio + check + aplicación | `evo-tomo01-v2.test.ts` + Academy E2E: fallo 70% → refuerzo → PASSED y persistencia |
| Nueve labs dependientes de respuestas conocidas o mismos parámetros en todos los brazos | Bancos A–I paramétricos con presets causales, `ABAB`/`MULTI_ARM`, réplicas, dispersión, rollback y drafts | Suite V2 22/22 + ejecución UI de los 9 bancos y recuperación de draft |
| `INCONCLUSIVE` o método alto podía confundirse con acreditación | Confusor H produce `INCONCLUSIVE_CONFOUNDER`, `accreditsPractice=false`; criterios críticos no se compensan con score | Prueba H/I y Lab A con 85% pero crítico FAILED |
| REAL genérico o promovible desde simulación | Binding REAL sólo en G, con sesión/identidad/snapshot/hash/parámetros; sin agente queda cerrado | Suite V2 + Academy E2E; 12 SIMULATED / 0 REAL en el recorrido Preview |
| Capstone V1 no cubría la cadena completa ni sobrevivía bien a revocación | Capstone V2 enlaza A–I + examen por ID/hash; revocado queda `PENDING_VALIDATION`; drafts corruptos se sanearon | Tamper de Lab I, reload, Intermedio autónomo y restauración de `causalSequence=null` |
| Herramientas desconectadas, IDs `hw-*` sin intake y estadística ambigua | Router canónico + aliases, analizador frametime fail-closed y RAM DERIVED persistente no acreditativa | Academy E2E `tools=2`, CSV 120 filas, JSON/móvil y aliases en `evo-education.test.ts` |
| Acceso Tomo 02 por navegación/flags/rol sin handoff | Gate de render y navegación basado en `tomo01Progress.tomo02Unlocked`; lector real `m03` sólo tras handoff legítimo | Education E2E negativo `HANDOFF_GATE_DENIED` + Academy E2E positivo portada y `m03` |
| Consumidores y copy con conteos/estados históricos | Tutor, Adaptive Path, WorldMap, Completion, Dossier y Mi EVO proyectan V2 y distinguen examen de cierre | Academy 21/21 checks; Education browser 11/11 deep-links |

**Estado de aceptación:** cerrado para software educativo y handoff simulado verificable; **no** certificado para hardware físico Windows. La Reserva permanece en **69/69 hashes válidos (42 + 27)**: este tramo no retira archivos y, conforme a `Preserve before retirement`, no duplica activos vigentes en un lote artificial. El inventario se regenera desde `GIT_LS_FILES` con los archivos nuevos ya indexados y debe permanecer sin drift en CI.
