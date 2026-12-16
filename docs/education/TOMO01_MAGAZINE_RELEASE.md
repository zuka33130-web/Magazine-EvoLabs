# EVO LABS · Tomo 01 — Release editorial A4

- **Edición pública:** 2026 · **integral-v4.0** · español rioplatense
- **Corte de fuentes:** 2026-12-12
- **Lema editorial:** **NO LO CREAS. COMPRUÉBALO.**
- **Alcance:** lector Magazine Tomo 01 de **196 páginas A4**, sistema de aprendizaje local v2, 26 pliegos, E1–E7, artefactos públicos y QA editorial. Tomo 02–12 y el recorrido Academy A–I no se reconstruyen.
- **Límite epistémico:** el progreso es un logro local auditable; no es certificación externa ni validación física automática de Windows/hardware (`physicalWindowsHardwareValidated: false`).

## 1. Entregables públicos y contratos

| Artefacto | Ruta | Contrato vigente |
|---|---|---|
| Lector interactivo | `src/components/magazine/EvoMagazineView.tsx` | 196 A4; continuo, individual y doble página; IDs estables; 46 equivalencias legacy; Mi ruta; impresión con datos |
| PDF editorial | `public/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.pdf` | 196 A4; texto/vectores; cuaderno en blanco; 196 marcadores; enlaces activos; estructura etiquetada |
| Manifiesto | `public/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.manifest.json` | `schema: 2`, `edition: integral-v4.0`, totales, bytes, SHA-256 y preflight |
| Checksum | `public/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.sha256` | Formato `sha256sum` del PDF publicado |
| Portada oficial | `public/covers/tomo-01-editorial.webp` | Derivado 840×1260 de P001, A4 completo sin recorte |
| Diseño maestro | `docs/education/TOMO01_FASE1_DISENO_MAESTRO.md` | Contrato A–M, 7 etapas, U01–U73, C01–C20, E1–E7 y mapa físico 196p |
| Blueprint histórico | `docs/education/TOMO01_EDITORIAL_BLUEPRINT.md` | Archivo trazable de `integral-v3.0` (140p), superado por Fase 1/v4 |
| Rutas canónicas | `src/data/tomo01Editorial.ts` | Fuente única para portada, PDF, nombre de archivo, manifiesto y total derivado |
| Referencias | `docs/education/TOMO01_REFERENCES.md` | 60 fuentes impresas cruzadas con el registro Academy |
| Licencias | `src/assets/images/tomo01/ATTRIBUTION.md` | 13 obras documentales: autor, fuente, licencia, derivado y resolución |

Las superficies activas consumen `src/data/tomo01Editorial.ts`:

- **Catálogo público:** portada 2:3, **Abrir Magazine A4** y **PDF A4 · 196 páginas**.
- **Portada e índice privados:** abren el lector y descargan el PDF canónico.
- **PDF público:** descarga directa preflightada, con campos de trabajo en blanco y sin autenticación.
- **Lector interactivo:** conserva el gate de cuenta verificada del shell privado y el destino `APP_SECTION: magazine`.
- **Imprimir con mis datos / pestaña limpia:** flujo separado del PDF público. La pestaña limpia transfiere borradores efímeros sólo entre pestañas del mismo origen mediante `BroadcastChannel`, sin red ni `localStorage`.

## 2. Arquitectura pedagógica y física de 196 páginas

La edición integra **7 etapas**, **15 módulos pedagógicos / 17 bloques físicos** (`00`, `01…15`, `90`), **73 unidades / 90 caras A–M**, **26 pliegos A/B / 52 caras**, **E1–E7 / 14 caras**, **20 competencias**, **253 conceptos** y **60 fuentes**.

| Páginas | Bloque físico | Contenido principal |
|---|---|---|
| 001–010 | 00 · Apertura | Tapa, manifiesto, orientación, soberanía de datos, sumario integral y rutas de entrada |
| 011–018 | 01 · Sistema & seguridad | 4 unidades y `EVO-L01 A/B` |
| 019–029 | 02 · Atlas & identidad | 5 unidades, `EVO-L02 A/B` y **E1** P028–029 |
| 030–036 | 03 · CPU | 4 unidades de arquitectura y ejecución |
| 037–045 | 04 · Memoria RAM | 5 unidades y `EVO-M01 A/B` |
| 046–053 | 05 · GPU & pipeline | 6 unidades de cómputo gráfico, VRAM y presentación |
| 054–061 | 06 · Plataforma | 4 unidades y `EVO-L13 A/B` |
| 062–068 | 07 · Almacenamiento | 5 unidades de medios, NAND, telemetría y espacio |
| 069–075 | 08 · Energía & calor | 5 unidades de PSU, potencia y cadena térmica |
| 076–087 | 09 · Windows | 5 unidades, `EVO-L05 A/B` y **E2** P086–087 |
| 088–095 | 10 · Medición & método | 4 unidades, `EVO-L09 A/B` P094–095 |
| 096–110 | 11 · Frames & respuesta | 4 unidades, `EVO-L17`, `EVO-L03`, `EVO-M04` y **E3** P109–110 |
| 111–132 | 12 · Subsistemas | 5 unidades, 7 pliegos A/B y **E4** P131–132 |
| 133–148 | 13 · Diagnóstico | 5 unidades, `EVO-L04`, `EVO-M07`, `EVO-L16`, `EVO-L18` y **E5** P147–148 |
| 149–174 | 14 · Optimización | 9 unidades, 6 pliegos A/B y **E6** P173–174 |
| 175–181 | 15 · Dominio | U71–U73 y **E7 / capstone** P180–181 |
| 182–196 | 90 · Aparato crítico | Pasaporte, índices, rutas por síntoma, fuentes I–IV, glosario I–II, créditos, colofón y contratapa |

Las aperturas 01–15 están en P011, P019, P030, P037, P046, P054, P062, P069, P076, P088, P096, P111, P133, P149 y P175.

### Unidades A–M y progresión

Cada unidad conserva el contrato semántico A–M con seis ritmos editoriales: objetivo y prerrequisitos no bloqueantes, explicación desde cero, ejemplo, visualización, profundización técnica, demostración modelada, práctica H, comprobación I con variantes/pistas/solución razonada y transferencia J–M.

- **E1–E6:** automático ≥80 %, tarea práctica y rúbrica ≥6/8.
- **E7:** automático ≥80 %, rúbrica ≥15/18 con **cada criterio ≥2**, práctica completa, réplica S1/S2 diferenciada y auditoría cruzada con hash/SHA-256 + archivo con extensión + localizador concreto.
- **Competencias C01–C20:** se derivan de unidades evaluadas, pliegos demostrados y evaluaciones aprobadas; el soporte refleja el último intento y el repaso sigue 2/7/21 días.
- **Pliegos:** 18 secuencias ABBA (`A1–B1–B2–A2–A3–B3`) y 8 expedientes documentales. `INCONCLUSO` y `NO_APLICA` nunca demuestran; `MEJORA_REAL` exige réplica fechada y referenciada.

## 3. Lectura, enlaces y persistencia local

- **URL canónica:** `?p=<id-editorial-estable>`; `?mode=magazine&p=…` atraviesa el shell privado.
- **Compatibilidad exclusiva:** `?page=1…46` y hashes legacy sólo se consultan si no existe `p`. Un `p` inválido nunca cae a un alias legacy. Los 46 folios aparecen exactamente una vez en `legacyPages` y `TOMO01_LEGACY_PAGE_MAP`.
- **Anchors físicos:** `#magazine-page-NNN` para stack, impresión y offline; no sustituyen al ID canónico web.
- **Modos:** Continua, Individual y Doble desde 1680 px. Los pares físicos son par–impar: L09 muestra 094–095; L10 A (impar) muestra 112–113.
- **Deep links instantáneos:** los saltos `auto` no heredan el smooth-scroll global; el scroll spy no reescribe `?p=` con folios intermedios.

**Mi ruta y bitácora v2** usa IndexedDB `evo.tomo01.learning.v2`, con fallback local o memoria explícita:

- Seis pestañas accesibles por teclado: Mi ruta, Competencias, Evidencias, Notas e historial, Respaldo y datasets, Campos v1.
- Perfil `schema: 2`, historial revisionado, prácticas, intentos, notas y evidencias con SHA-256/blob local; fusión no destructiva y reemplazo/borrado sólo tras confirmación.
- Exportaciones JSON v2 y CSV v2 UTF-8 BOM/CRLF con neutralización de fórmulas y coherencia JSON↔CSV. Campos v1 conserva su exportación histórica separada.
- HTML offline autocontenido y readonly con WebP/WOFF2 embebidos, 146 anchors de sumario y cero referencias de red.

## 4. Etiquetas epistemológicas y seguridad

Se distinguen **documentado/norma**, **cálculo derivado**, **escenario ilustrativo**, **medición del lector** y **recomendación EVO**. Los datasets didácticos no son benchmarks del PC del lector.

No se prometen porcentajes universales ni se presenta telemetría como instrumento físico calibrado. Los comandos declaran privilegio, escritura/lectura, alcance y reversión; DiskSpd nunca apunta a disco raw y no se recomienda deshabilitar seguridad ni borrar componentes del sistema.

## 5. Sistema visual y activos

- **A4:** 794×1123 CSS px en pantalla y 210×297 mm en impresión; reserva preventiva de **3 px entre glifos y folio** medida con `Range`, además del preflight PDF.
- **Móvil:** reflow real a una columna a 390 px, no una miniatura A4 escalada.
- **SVG:** catálogo de **40 diagramas** (29 estructurales + 11 pedagógicos), 37 renderizados y 3 de respaldo (`method`, `ram-channels`, `topology`), con texto contenido, ausencia de colisiones y descripción accesible.
- **Fotografía:** 13 obras WebP con autor/licencia y derivados sin upscale artificial; la resolución efectiva se documenta sin prometer 300 PPP globales.

## 6. Pipeline PDF reproducible y transaccional

1. `npm run build` genera producción y mirrors `dist/` + `build/`.
2. `scripts/evo-tomo01-magazine-check.mjs` compila el lector real con esbuild y abre Chromium.
3. Audita 196 páginas desktop/print: bloques, `span`/`small`, glifos, header/footer, `<pre>`, imágenes/alt, 40 SVG, 26 protocolos/52 caras y 46 equivalencias con ID DOM destino.
4. Ejercita deep links, índice, spreads directos, L09 completo, E7 completo con variante numérica visible, reload, handoff entre pestañas, seis pestañas, evidencia SHA/blob con descarga idéntica, nota/historial, JSON/CSV v1/v2, offline y 196 páginas móviles.
5. Imprime en un **contexto Chromium nuevo y vacío**; exige cuaderno en blanco, fuentes e imágenes materializadas.
6. `scripts/evo-tomo01-pdf-preflight.py` optimiza un candidato y exige 196 A4/bookmarks, texto idéntico, outline físico `00,01…15,90`, enlaces internos válidos, cero U+FFFD/intrusiones y comparación visual de 196 páginas.
7. Sólo con **cero fallos**, `--publish-pdf` reemplaza conjuntamente PDF, portada, manifiesto y checksum con temporales + rename atómico + rollback. `--preflight` valida sin publicar.

## 7. Comandos de verificación

```bash
npx tsc --noEmit
npx tsx --test scripts/evo-tomo01-learning-v4.test.ts
npx tsx --test scripts/evo-tomo01-magazine.test.ts
npm run build

# Gate completo sin mutar públicos; las capturas repetidas son opcionales, nunca las auditorías
EVO_TOMO01_SKIP_SCREENSHOTS=1 node scripts/evo-tomo01-magazine-check.mjs --preflight

# Publicación conjunta únicamente con gate + preflight en cero fallos
EVO_TOMO01_SKIP_SCREENSHOTS=1 node scripts/evo-tomo01-magazine-check.mjs --publish-pdf
```

`EVO_PDF_PYTHON` y `CHROMIUM_PATH` permiten configurar herramientas. En Arena, `/tmp/chromium` usa `LD_LIBRARY_PATH=/tmp/al2023/lib` (configurado por el gate) y PDF usa `/tmp/evo-pdf-venv/bin/python`. QA queda en `.arena/tomo01-editorial-qa/`, fuera de Git.

## 8. Certificación de la publicación `integral-v4.0`

**Publicación final verificada:**

- TypeScript, build de producción, aprendizaje v4 **7/7**, release editorial **9/9**, `evo:tomo01` **31/31** y `evo:education` **70/70**: **PASS**.
- Gate final `--publish-pdf`: **`failureCount: 0`**, 196/196 desktop/print/móvil, 0 errores de consola y 0 requests fallidos.
- 46/46 aliases verificados contra cara destino, 37/37 SVG usados, 26 protocolos/52 caras, E7 **100 % + 15/18**, handoff/restauración, evidencia SHA/blob idéntica y exports/offline: **PASS**.
- PDF raw vacío: **44.982.570 bytes**. PDF público optimizado: **9.345.781 bytes (−79,22 %)**.
- SHA-256 PDF: `8955a8a4251be4f41ffa1f8aeb5ea500fa26a8e8449dd7440300f5d29d1cd4ff`.
- Portada pública: **120.852 bytes**, SHA-256 `e3b4952c907d5698388c1379e8b727a27fa816f623463fce933d410b2a00f752`.
- Preflight: **PASS**, 196 A4/tags/bookmarks, **2.320 links** (127 URI + 2.193 internos), 0 destinos inválidos, 0 páginas vacías, 0 intrusiones de folio, MAD visual máxima **1,28/255** y 0 páginas sobre tolerancia.

El manifiesto público es la referencia autoritativa de bytes y hashes. Las capturas legacy `Page*.tsx` / `DossierP*.tsx` y los cuatro `content/expansion-*.ts` de v3 permanecen como respaldo fuente fuera del bundle activo (registrados por `EVO_SYSTEM_INVENTORY`); la matriz viva es `curriculum.ts` + `content.ts` + `learning/`.
