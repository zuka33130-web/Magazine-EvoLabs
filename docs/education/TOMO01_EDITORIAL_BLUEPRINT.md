# EVO LABS · Tomo 01 — Arquitectura de la edición integral

**Corte editorial:** 2026-12-12 · **Estado:** archivo histórico de `integral-v3.0` (140 A4), superado por el diseño Fase 1 y la release pública `integral-v4.0` (196 A4) · **Alcance:** trazabilidad de la expansión intermedia de Tomo 01.

> Para el contrato vigente consultá `TOMO01_FASE1_DISENO_MAESTRO.md`; para artefactos, hashes y certificación actual, `TOMO01_MAGAZINE_RELEASE.md`. Las cifras 140/12/29 de este documento describen exclusivamente v3.

## 1. Decisión de extensión

Las 46 páginas de la edición anterior se conservan como material base trazable (`legacyPage`), pero no constituyen el límite del programa. La matriz curricular deriva **140 páginas A4** de las necesidades de aprendizaje; no se añaden blancos ni pliegos para alcanzar una signatura de imprenta.

- **12 capítulos/portadillas** distribuidos en **11 bloques formativos** (Fundamentos incluye dos capítulos: identidad y recorrido del dato).
- **26 protocolos progresivos**: 18 laboratorios (`EVO-L01`…`EVO-L18`) y 8 expedientes de mito (`EVO-M01`…`EVO-M08`).
- Cada protocolo ocupa un **pliego A/B de dos páginas**: A = marco, conceptos, herramientas/límites, requisitos, hipótesis, baseline y controles; B = pasos, comando completo, interpretación, errores, reversión, evidencia, validación y registro metrológico. En total, **52 páginas de laboratorio** con contrato explícito 16/16.
- **76 páginas restantes** de apertura, teoría aplicada, planillas, glosario, índices, fuentes, licencias y tapas.
- **60 referencias impresas** oficiales/normativas, con cruce al registro Academy; las herramientas incluyen su URL canónica y condiciones de uso en el cuerpo del manual.
- **29 diagramas SVG originales** y **13 fotografías documentales** reales con autor, fuente, licencia y modificaciones declaradas.

La fuente ejecutable de paginación es `src/components/magazine/tomo01/curriculum.ts`. Los totales de portada, lector, sumario, contrato público, PDF, bookmarks y QA se derivan de esa matriz.

## 2. Matriz de brechas y respuesta curricular

| Bloque | Brecha de la edición de 46 páginas | Respuesta en la edición integral | Evidencia / aplicación |
|---|---|---|---|
| 00 · Apertura | Rutas antiguas atadas a folios; herramientas dispersas | Rutas por tiempo y plataforma, pacto, método, Prueba cero y bitácora | `EVO-L01`, ficha de síntoma y entorno |
| 01 · Fundamentos | Faltaban binario, SI/IEC, capas de ejecución y lectura guiada de specs | Máquina de estados, bits/bytes, unidades, hardware→firmware→driver→OS→app, topología, DMA, latencia/capacidad/ancho de banda y ficha forense | Conversiones con supuestos; `EVO-L02` CIM vs UEFI/manual/sensor |
| 02 · CPU | Sólo núcleos/MSConfig y límites generales | Pipeline OoO, registros/ALU, ISA/IPC/cachés/TLB, SMT, P/E-core + Thread Director, CCX/CCD/CPPC, base/boost/sostenido y CPU-bound | `EVO-M02`; nuevo `EVO-L10` de régimen y experimento de resolución |
| 03 · RAM | Topología de slots y fórmula de canal sin ranks/timings/estabilidad | DDR3/4/5 y form factors, MT/s vs MHz, CAS ns, canal/rank/bank/subcanal, XMP/EXPO/JEDEC, entrenamiento, UMA/iGPU y errores | `EVO-M01`; nuevo `EVO-L11` de configuración y estabilidad |
| 04 · GPU | Cola/ReBAR sin arquitectura ni pipeline completo | iGPU/dGPU, bloques del die/PCB, raster/shaders, VRAM/bus/ancho de banda, PCIe activo, DX/Vulkan/WDDM, resolución/escala/upscaling/frame generation | `EVO-M03`; nuevo `EVO-L12` de residencia, enlace y escalado |
| 05 · Motherboard | Socket y topología genérica sin VRM/UEFI/manual | VRM multiphase, socket/chipset, UEFI/POST, lanes CPU/PCH/bifurcación, M.2/SATA/USB/red/audio/headers y lectura de revisión/manual/QVL | Nuevo `EVO-L13`: auditoría de compatibilidad y mapa de lanes |
| 06 · Almacenamiento | Tabla breve y SysMain; faltaba física NAND y metodología I/O | HDD/SATA/NVMe, FTL/controlador/DRAM/HMB/pSLC, IOPS/latencia/QD/tamaño de bloque, SMART/TBW/TRIM/térmica, GPT/NTFS/espacio | Nuevo `EVO-L14`: DiskSpd en archivo temporal, nunca raw disk |
| 07 · Energía y refrigeración | Tres muros y dos mitos sin PSU/flujo de aire | AC/DC, eficiencia vs regulación/ripple/protecciones, consumo nominal vs real, VRM, heatpipes/TIM/fans/presión/sensores, chasis/notebook/Mini PC | `EVO-M05`, `EVO-M08`; nuevo `EVO-L15` de primera pared sostenida |
| 08 · Windows | Dossier reversible sólido; faltaban fundamentos y memoria virtual | Kernel/procesos/hilos/servicios/DWM, commit/working set/standby/pagefile, drivers/registro/eventos/WHEA, scheduler, Update y PowerShell/toolbox | `EVO-L04…L08`, `EVO-M06`; nuevo `EVO-L16` de presión de memoria + eventos |
| 09 · Gaming | Frametime/cola/V-Sync sin protocolo estadístico completo | Promedio/min/max, percentiles, 1% y 0.1% lows, input/present/system latency, CPU/GPU-bound, shaders/streaming, régimen y benchmark reproducible | `EVO-L03`, `EVO-M04`; nuevo `EVO-L17` con análisis de CSV propios |
| 10 · Diagnóstico y optimización | Árbol y DDU; faltaban playbooks por recursos y criterio de abstención | Triaje por capas, conflictos/clean boot, matriz síntoma→prueba, playbooks 8 GB/HDD→iGPU→híbrido/Mini PC y cuándo **no** optimizar | `EVO-M07`; nuevo `EVO-L18` de paquete forense sin cambios |
| 11 · Método y síntesis | Buen A/B descriptivo; faltaba integración y auditoría por pares | Diseño experimental, dispersión/tamaño práctico/confusores, `EVO-L09`, proyecto integrador, rúbrica y fórmulas/glosario | `EVO-L09` + dossier final reproducible |

## 3. Paginación derivada

| Rango físico | Unidad | Contenido |
|---|---|---|
| 001–010 | Apertura | Tapa, manifiesto, pacto, sumario I–II, rutas por plataforma, método, `L01 A/B`, bitácora |
| 011–021 | Bloque 01 · Fundamentos | Capítulos 01–02, 7 páginas teóricas/planilla y `L02 A/B` |
| 022–031 | Bloque 02 · CPU | Capítulo 03, 5 desarrollos, `M02 A/B`, `L10 A/B` |
| 032–041 | Bloque 03 · RAM | Capítulo 04, 5 desarrollos, `M01 A/B`, `L11 A/B` |
| 042–052 | Bloque 04 · GPU | Capítulo 05, 6 desarrollos, `M03 A/B`, `L12 A/B` |
| 053–060 | Bloque 05 · Motherboard | Capítulo 06, 5 desarrollos/manual y `L13 A/B` |
| 061–068 | Bloque 06 · Almacenamiento | Capítulo 07, 5 desarrollos y `L14 A/B` |
| 069–080 | Bloque 07 · Energía y refrigeración | Capítulo 08, 5 desarrollos, `M05 A/B`, `M08 A/B`, `L15 A/B` |
| 081–108 | Bloque 08 · Windows | Capítulo 09, dossier ampliado, 8 protocolos en pliegos A/B |
| 109–118 | Bloque 09 · Gaming | Capítulo 10, 3 desarrollos, `L03 A/B`, `M04 A/B`, `L17 A/B` |
| 119–126 | Bloque 10 · Diagnóstico | Capítulo 11, 3 desarrollos/playbooks, `M07 A/B`, `L18 A/B` |
| 127–133 | Bloque 11 · Método y síntesis | Capítulo 12, metrología, `L09 A/B`, proyecto integrador, glosario I–II |
| 134–140 | Aparato crítico y cierre | Índice de labs/comandos, fuentes I–IV, créditos/licencias y contratapa |

## 4. Conservación y trazabilidad de las 46 páginas

Las definiciones originales se copian sin pérdida en `content/base-pages.ts` y se montan mediante su `legacyPage`. Los 17 folios de protocolo originales se convierten en la cara A de su pliego; la cara B conserva los campos restantes y la misma clave de evidencia. Las 46 posiciones originales quedan representadas exactamente una vez en `TOMO01_LEGACY_PAGE_MAP`.

- **P01–P07 originales:** apertura, método, `L01`, bitácora y primera página del sumario.
- **P08/P10–P12/P14–P16:** Bloque 01; **P09:** Bloque 03; **P13:** Bloque 02; **P17:** Bloque 04.
- **P18–P20:** Bloque 09; **P21–P23/P44:** Bloque 07; **P24–P38:** Bloque 08.
- **P39–P41:** Bloque 10; **P42–P43:** Bloque 11; **P45–P46:** aparato crítico y contratapa.

Los textos que remiten a otra página se reescriben desde los nuevos destinos; no se aplica reemplazo numérico sobre comandos, unidades ni identificadores de campos.

## 5. Navegación y persistencia

- IDs permanentes de laboratorio y prefijo `evo.tomo01.magazine.v1.` sin migración destructiva.
- URL canónica nueva: `?p=<id-editorial-estable>`; el folio físico queda como salida de impresión.
- Compatibilidad: `?page=1…46` y `#magazine-page-01…46` se interpretan como folios **legacy** sólo cuando no existe `p`; se redirigen al inicio del contenido equivalente. Un `p` inválido nunca consulta fallback legacy.
- **Web vs offline:** el lector web escribe `?p=<id>` canónico al navegar; los enlaces internos del stack físico y del HTML autocontenido `file://` usan `#magazine-page-NNN` (tres dígitos) para desplazarse a la página A4, porque una query canónica no es navegación portable dentro de un archivo local.
- Sumario: dos páginas jerárquicas por bloques; cada protocolo figura como rango A–B. Existe además un índice específico de protocolos, comandos, privilegios y reversión.
- PDF: una entrada de bookmark por página física, agrupada por bloques, generada desde la misma matriz; planilla pública en blanco y versión “con mis datos” separada.

## 6. Sistema visual AAA

- **Modos editoriales:** portada técnica, apertura/manifiesto, portadilla de bloque, artículo de precisión, atlas documental, hoja de cálculo/fórmula, pliego de laboratorio y aparato crítico.
- **Color funcional:** amarillo EVO para método/decisión; azul eléctrico para datos/enlaces; verde para validación segura; coral para límites/riesgo. Nunca como único canal semántico: siempre acompañado por rótulo.
- **Tipografía:** Epilogue para titulares, Plus Jakarta Sans para lectura y JetBrains Mono para unidades/código; jerarquía mínima legible en A4 y reflow móvil sin miniaturizar la página.
- **Fotografía:** cada pieza identifica una geometría o tecnología concreta (CPU/heatspreader, DDR4/DDR5 SO-DIMM, PCB GPU, socket AM5, HDD, NVMe, PSU, heatpipe, formatos de equipo). Las imágenes históricas se rotulan como tales y no certifican arquitecturas actuales. Los 13 créditos y derivados están en `ATTRIBUTION.md`/`image-manifest.json`; no se hace upscaling ni se promete 300 PPP global: las cajas grandes de menor densidad medida quedan en 130–171 PPP y se documentan en la release.
- **Retícula A4 verificada:** caja pantalla 794×1123 px con outline interno no destructivo; impresión 210×297 mm. En pliegos A, las filas 01–08 usan `minmax(min-content, 1fr)` con `flex: 1 1 0%` para distribuir el aire sin inflar la medición intrínseca; móvil vuelve a flujo natural de una columna.
- **Diagramas:** todo valor numérico se marca como norma, cálculo derivado o escenario/modelo; ejes y unidades visibles; descripción accesible, leyenda impresa y markers SVG aislados con `useId`.

## 7. Criterios de aceptación y honestidad

1. Cobertura positiva de los 11 bloques, 46 páginas base trazadas, 26 protocolos 16/16 y referencias resueltas.
2. Cero benchmarks inventados; cálculos reproducibles y telemetría física pendiente identificada como tal.
3. TypeScript, build, contratos, integraciones previas y regresiones en verde.
4. Auditoría DOM y revisión visual de las 140 páginas en escritorio y del PDF renderizado; móvil 390 px, single/spread/deep links, exportaciones JSON/CSV/offline e impresión.
5. PDF A4 etiquetado, 140 bookmarks, enlaces conservados, texto extraíble, cero intrusiones/cortes, exactamente 12 sangrados de portadilla 01–12 validados contra secuencia/bloque externos y **26 caras B públicas vacías** antes de sustituir el artefacto anterior.
6. Publicación conjunta de PDF + portada + manifiesto + SHA-256 sólo con gate `failureCount:0` y preflight `PASS`; después, test del artefacto público y verificación de bytes/hash sobre los archivos efectivamente entregados.
7. `physicalWindowsHardwareValidated: false`: el entorno Linux/Chromium valida software y geometría, no certifica sensores, electricidad, estabilidad RAM/OC ni ejecución física de los comandos en cada plataforma Windows.
