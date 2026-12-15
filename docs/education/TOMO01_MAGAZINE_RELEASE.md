# EVO LABS · Tomo 01 — Release editorial A4

- **Edición:** 2026 · v2.0 · español rioplatense
- **Corte de fuentes de la edición:** 2026-12-12
- **Lema editorial:** **NO LO CREAS. COMPRUÉBALO.**
- **Alcance:** lector Magazine Tomo 01, artefactos públicos, bitácora local, exportaciones y QA editorial. No reconstruye Tomo 02–12 ni modifica el recorrido curricular Academy A–I.

## 1. Entregables públicos

| Artefacto | Ruta | Contrato |
|---|---|---|
| Lector interactivo | `src/components/magazine/EvoMagazineView.tsx` | 46 páginas A4; continuo, individual y doble página; deep links; bitácora; impresión con datos |
| PDF editorial | `public/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.pdf` | 46 A4; texto/vectores; planilla en blanco; 46 marcadores; enlaces activos; estructura etiquetada |
| Manifiesto de release | `public/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.manifest.json` | Bytes, SHA-256 de PDF y portada, corte, preflight y alcance físico |
| Checksum | `public/downloads/EVO_TOMO_01_CONOCE_TU_PC_A4.sha256` | Formato `sha256sum` del PDF entregado |
| Portada oficial | `public/covers/tomo-01-editorial.webp` | Derivado 840×1260 de P01, página A4 completa encajada sin recorte |
| Contrato de rutas | `src/data/tomo01Editorial.ts` | Fuente única para portada, PDF, nombre de archivo y manifiesto |
| Registro ampliado | `docs/education/TOMO01_REFERENCES.md` | Fuentes Academy + índice cruzado de los 32 IDs impresos |
| Licencias | `src/assets/images/tomo01/ATTRIBUTION.md` | Autor, obra, licencia, fuente canónica y modificaciones |

Las superficies activas consumen `src/data/tomo01Editorial.ts` y ofrecen acciones distintas:

- **Catálogo público** (`PublicShell` → `EvoPublicTomosCatalog` → `EvoTomeCardExpanded`): Tomo 01 muestra la portada editorial 2:3, **Abrir Magazine A4** y **PDF A4 · 46 páginas**. Los tomos 02–12 conservan su arte y acciones.
- **Portada e índice privados** (`MagazineCover.tsx` y `EditorialIndex.tsx`): abren el lector A4 y descargan el mismo PDF canónico; titulares y bajada describen la edición completa *Conocé tu PC · De cero a laboratorio*.
- **PDF editorial:** descarga directa la edición preflightada, siempre con la bitácora en blanco; no requiere autenticación.
- **Lector interactivo:** conserva el gate de plataforma de cuenta verificada. Desde el catálogo, `APP_SECTION: magazine` preserva el destino A4 tras ese gate; «Ingresar al tomo» sigue abriendo la portada de Tomo 01.
- **Imprimir con mis datos:** dentro del lector, abre el diálogo del navegador con los valores actuales. Configuración recomendada: A4 vertical, escala 100%, márgenes «ninguno» y gráficos de fondo activados.

## 2. Arquitectura de las 46 páginas

| Páginas | Sección | Contenido |
|---|---|---|
| 01 | Portada | *Conocé tu PC: de cero a laboratorio* |
| 02–07 | Apertura y método | Manifiesto, pacto de lectura, método EVO, `EVO-L01`, soberanía local y sumario |
| 08–14 | Fundamentos y Cap. I | Topología, RAM, identidad, trampas comerciales, CIM, MSConfig y ficha forense |
| 15–17 | Cap. II | Recorrido del dato, latencia/ancho de banda y ReBAR/SAM |
| 18–20 | Cap. III | Frametime, cola de render, FPS ilimitados y V-Sync |
| 21–23 | Cap. IV | Boost, muros sostenidos, potencia/temperatura y ventiladores |
| 24–26 | Cap. V | Windows/hardware, ISR/DPC y debloaters |
| 27–38 | Dossier Windows reversible | Checkpoints, arranque, autoinicio, procesos, segundo plano, servicios, SysMain, tareas, temporales, WinSxS y micro-tweaks |
| 39–41 | Cap. VI | Método deductivo, árbol forense y DDU |
| 42–44 | Cap. VII | Método científico, ensayo A/B y planes de energía |
| 45 | Aparato crítico | 32 fuentes primarias, siete créditos fotográficos y colofón |
| 46 | Contratapa | Cierre y acciones de evidencia |

### Protocolos (14/14 campos explícitos)

`EVO-L01` P05 · `EVO-M01` P09 · `EVO-L02` P12 · `EVO-M02` P13 · `EVO-M03` P17 · `EVO-L03` P19 · `EVO-M04` P20 · `EVO-M05` P23 · `EVO-L04` P25 · `EVO-M06` P26 · `EVO-L05` P27 · `EVO-L06` P29 · `EVO-L07` P33 · `EVO-L08` P38 · `EVO-M07` P41 · `EVO-L09` P43 · `EVO-M08` P44.

Cada ficha contiene: ID/alcance, objetivo, hipótesis falsable, requisitos, baseline, controles, pasos, comando explicado, resultado esperado, interpretación, errores frecuentes, reversión, evidencia a conservar y regla de conclusión con guardrail. A ello se suma la matriz A1–B1–B2–A2–A3–B3, mediana, rango, delta descriptivo, clasificación manual y réplica.

## 3. Lectura, enlaces y persistencia

- `?mode=magazine&page=20`, `?page=20` dentro del lector o `#magazine-page-20`: apertura profunda; el acceso directo al shell privado requiere sesión verificada.
- `initialPage`: integración React controlada.
- Modos **Continua**, **Individual** y **Doble** (último habilitado desde 1680 px; tapa y contratapa se muestran solas).
- Scroll-spy por línea de lectura, compatible con páginas móviles fluidas de distinta altura.
- Flechas de teclado fuera de campos editables; selector exacto de página; índice interno.
- `?print=true` o `?pdf=true`: prepara impresión con datos; dentro de iframe ofrece pestaña limpia.
- Los IDs del DOM se montan una sola vez también en modo individual.

La bitácora usa exclusivamente el origen actual:

- Prefijo: `evo.tomo01.magazine.v1.`
- Sincronización: `evo:tomo01-evidence-change` y evento `storage`.
- Apertura del cajón: `evo:tomo01-open-notebook`.
- Exportación JSON y CSV CRLF con escaping de comillas/comas y UTF-8.
- HTML offline autocontenido, de sólo lectura, con imágenes WebP y fuentes WOFF2 embebidas; sin Google Fonts ni llamadas a assets del sitio.

**Límite:** guardar campos o obtener un delta no acredita hardware físico. JSON y manifiesto declaran `physicalWindowsHardwareValidated: false`.

## 4. Etiquetas epistemológicas y seguridad

- **Documentado / norma o fuente:** capacidad o definición respaldada por documento primario; no certifica la unidad del lector.
- **Cálculo derivado:** fórmula reproducible con entradas y unidades visibles; no es medición.
- **Escenario ilustrativo:** datos didácticos deterministas; no son un benchmark.
- **Medición del lector:** valores que la persona registra y debe poder respaldar con archivos originales.

La edición no promete porcentajes universales. Mantiene explícitos, entre otros, estos límites: CIM/SMBIOS no prueba canales ni salud; DDR5 usa dos subcanales por DIMM; SMART no predice una fecha de fallo; `AdapterRAM` no certifica VRAM moderna; frametime, 1% low y latencia no son sinónimos; RPC de usuario no equivale a DPC de kernel; DISM/SFC no deshacen cualquier tweak. No se recomienda deshabilitar seguridad ni borrar Prefetch o WinSxS.

Los comandos se identifican como sólo lectura, escritura local de evidencia o cambio que exige elevación/reversión. Fueron revisados editorialmente; **no se declara ejecución sobre una flota física Windows**.

## 5. Pipeline PDF reproducible

1. `npm run build` genera CSS global de producción.
2. `scripts/evo-tomo01-magazine-check.mjs` compila un harness esbuild del lector real y abre Chromium.
3. Audita las 46 páginas: overflow X/Y, límites de header/footer, `<pre>`, imágenes, 14/14 campos, texto SVG dentro de viewBox y dentro de cada nodo.
4. Ejercita navegación, individual/doble, cálculo, persistencia, JSON, CSV con escaping, móvil 390 px y HTML offline abierto por `file://` sin red.
5. Abre **un contexto Chromium nuevo y vacío** para el PDF público; exige que todos los campos estén vacíos y espera `document.fonts.ready` + `img.decode()`.
6. Chromium imprime A4 con fondos, tags y outline.
7. Con `--publish-pdf`, `scripts/evo-tomo01-pdf-preflight.py` procesa primero un candidato en QA. Sólo si pasa se copia a `public/downloads` y se emiten manifiesto/checksum.

El preflight PyMuPDF:

- Conserva texto, vectores, 87 enlaces, tags, MediaBox y recursos ICC/`SMask`.
- Sustituye los 390 marcadores automáticos por 46 marcadores curados, uno por página y agrupados como P07.
- Recomprime únicamente los streams fotográficos RGB a JPEG calidad 90, 4:2:2, sin rasterizar texto ni SVG.
- Exige 46 A4, texto idéntico al original, 17 IDs de protocolo, cero caracteres U+FFFD, planilla P43 en blanco, cero fotos sólidas y cero intrusiones en el pie.
- Distingue los numerales 01–07 de aperturas como sangrado decorativo intencional; cualquier otro texto fuera de MediaBox falla.
- Rasteriza las 46 páginas a 144 dpi y compara contra Chromium a 96 dpi; tolerancia máxima de diferencia media: 1,5/255 por página.

## 6. Comandos de verificación

```bash
npx tsc --noEmit --pretty false
npm run evo:tomo01:magazine
npm run evo:tomo01             # Academy V2 + contratos/integridad Magazine
npm run build

# Requiere Playwright/Chromium y un Python con pymupdf + Pillow para publicar.
node scripts/evo-tomo01-magazine-check.mjs
EVO_PDF_PYTHON=/ruta/al/python CHROMIUM_PATH=/ruta/al/chromium \
  node scripts/evo-tomo01-magazine-check.mjs --publish-pdf
```

En Linux, si el Chromium suministrado usa bibliotecas en una ruta no estándar, anteponer el `LD_LIBRARY_PATH` correspondiente. `EVO_TOMO01_QA_OUT` permite cambiar el directorio de artefactos; por defecto es `/.arena/tomo01-editorial-qa/`, ignorado por Git.

## 7. Resultado de release verificado

- TypeScript: **0 errores**.
- `npm run evo:tomo01`: **28/28 PASS** (22 contratos Academy V2 + 6 contratos Magazine/integración pública).
- Build de producción: **PASS**; permanecen sólo advertencias preexistentes de chunks grandes/imports compartidos fuera de este alcance.
- Smoke del bundle de producción en portal público: portada WebP 840×1260 decodificada, Tomo 02 intacto, descarga única con bytes/SHA-256 idénticos al manifiesto, 0 requests locales fallidos y 390/390 px sin overflow.
- Smoke E2E del shell con fixture OWNER/Firestore offline (sin certificación física): catálogo → Magazine A4, deep link P20, lector → portada, portada → índice e índice → lector; 46 páginas en cada montaje, 0 `pageerror`, 0 requests locales fallidos y 0 overflow a 1440/390 px.
- Gate Chromium: **0 fallos, 0 errores de consola, 0 requests fallidos, 0 incidencias desktop en 46/46**.
- Móvil 390×844: `documentWidth = 390`, páginas fluidas sin recorte.
- Offline: 46 páginas renderizadas, 14 WebP y 37 WOFF2 embebidos, 0 referencias externas de assets.
- PDF público: **4.870.407 bytes**, **−74,14%** frente al Chromium limpio de esa corrida; diferencia visual máxima **1,28/255**.
- SHA-256 publicado: `1b995aaa08c6569771232f9c098affeed401b1ba6b6b1a98a5cba726a2688c15` (el manifiesto de release es la referencia autoritativa si se regenera).

Las capturas antiguas `Page*.tsx` / `DossierP*.tsx` permanecen fuera del lector activo por compatibilidad de archivo; la matriz viva es `src/components/magazine/tomo01/content.ts`.
