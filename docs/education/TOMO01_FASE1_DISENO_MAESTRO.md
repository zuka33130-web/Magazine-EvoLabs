# EVO LABS · Tomo 01 — FASE 1 · Diseño pedagógico y editorial maestro

**Documento para aprobación — no autoriza todavía Fase 2**
**Corte de diseño:** 2026-12-12 · **Idioma:** español rioplatense · **Lema:** **NO LO CREAS. COMPRUÉBALO.**

> **Nota de cierre:** este diseño quedó implementado y publicado como `integral-v4.0` (196 A4). La sección 0 y los tiempos futuros conservan el punto de partida histórico de Fase 1; el estado verificado de release está en `TOMO01_MAGAZINE_RELEASE.md`.

> Esta propuesta responde al Prompt Maestro de transformación educativa total. No es una ampliación cosmética del borrador de 140 páginas: redefine la arquitectura de aprendizaje, la secuencia de prerrequisitos, la práctica, la evaluación, las competencias y la bitácora. La paginación de **196 A4** es una consecuencia provisional y auditable de esa arquitectura, no una meta de volumen ni una signatura de imprenta.

## 0. Estado real del repositorio y límites de esta fase

- **Rama:** `arena/1eac5b5e-magazine-evolabs`; no se trabaja ni se publica en `main`.
- **Base Git comprometida:** `d7d05af6edd1cebbd3f7d451b5f4ecf94ee04f0f` (edición pública de 46 páginas).
- **Artefactos públicos:** permanecen intactos en su versión de 46 páginas. PDF baseline: 4.870.407 bytes, SHA-256 `1b995aaa08c6569771232f9c098affeed401b1ba6b6b1a98a5cba726a2688c15`. El proceso de publicación que había quedado en segundo plano fue detenido antes de sustituir los cuatro archivos públicos; sus hashes fueron verificados nuevamente.
- **Trabajo local previo:** existe una expansión no comprometida de 140 páginas, con 60 fuentes, 26 pliegos A/B, 29 SVG y 13 fotografías atribuidas. Superó gates técnicos de layout/PDF en QA, pero **no constituye el diseño pedagógico aquí propuesto ni una release aprobada**. Se conserva como insumo reutilizable; no se borra ni se publica.
- **En esta Fase 1 sólo se produce diseño y planificación.** No se alteran el currículo ejecutable, componentes, laboratorios, stores ni públicos para implementar esta nueva arquitectura.
- **Alcance excluido:** Tomos 02–12, pagos, Firebase, comercio y sistemas generales. Academy sólo se toca si una dependencia estrictamente necesaria exige un enlace/contrato ya existente, sin rediseñar su recorrido.
- **Preservación:** ningún archivo, protocolo, fotografía, diagrama, fuente o funcionalidad se retira silenciosamente. Todo contenido fusionado conserva ID alias y trazabilidad. Cualquier retiro real requerirá archivo previo y autorización expresa.

---

## 1. Decisión ejecutiva de diseño

La propuesta convierte el Tomo en un **sistema de aprendizaje en espiral, basado en práctica y evidencia**, con:

| Elemento | Propuesta |
|---|---|
| Progresión | **7 etapas**: Fundamentos → Funcionamiento → Medición → Análisis → Diagnóstico → Optimización → Dominio técnico |
| Organización | **15 módulos**, **73 unidades de aprendizaje** (56 de 1 página y 17 de 2 páginas) |
| Ciclo obligatorio | Aprender → Comprender → Visualizar → Practicar → Comprobar → Afianzar → Avanzar |
| Laboratorios | **26 pliegos A/B preservados y rediseñados**: 10 guiados, 10 de investigación y 6 desafíos técnicos |
| Evaluación | **73 microcomprobaciones**, **6 evaluaciones integradoras de etapa**, **1 capstone final** y **26 rúbricas prácticas** |
| Competencias | **20 competencias** agrupadas en Explorador, Analista, Técnico y Especialista |
| Progreso | Estados separados: no iniciado, leído, practicado, evaluado, demostrado y necesita refuerzo |
| Bitácora | Historial local revisionado, configuración, prácticas, evaluaciones, evidencias, notas, descubrimientos y conclusiones |
| Navegación | Por página, unidad, concepto, prerrequisito, competencia, herramienta y síntoma |
| Edición A4 derivada | **196 páginas**, con el mismo conocimiento esencial en lector virtual y PDF |
| Rigurosidad | Sin benchmarks inventados; datasets didácticos rotulados; telemetría ≠ instrumento físico; validación física Windows no declarada |

### 1.1 De dónde salen las 196 páginas

| Bloque | Cálculo | Páginas |
|---|---:|---:|
| Portada + orientación inicial | 1 + 9 | 10 |
| Aperturas de módulo | 15 × 1 | 15 |
| Unidades de aprendizaje | 56 × 1 + 17 × 2 | 90 |
| Pliegos de laboratorio/mito | 26 × 2 | 52 |
| Evaluaciones de etapa | 7 × 2 (la séptima es el capstone) | 14 |
| Aparato crítico, índices y créditos | 14 | 14 |
| Contraportada | 1 | 1 |
| **Total derivado** | | **196** |

No habrá páginas de relleno para “llegar” a 196. Si durante Fase 2 una unidad demuestra necesitar más aire o dos unidades pueden integrarse sin violar carga cognitiva, la matriz derivará otro total y se documentará el motivo. **No se resolverá espacio recortando contenido ni achicando fuentes.**

---

## 2. Diagnóstico pedagógico y funcional del material actual

### 2.1 Fortalezas que se conservan

1. Identidad editorial EVO, lema, tipografías locales y contraste oscuro/claro.
2. Lector continuo, individual y doble página; impresión con datos separada del PDF público vacío.
3. IDs canónicos `?p=<id>`, trazabilidad de las 46 páginas legacy y exportación offline autocontenida.
4. Rigor de seguridad en numerosos comandos: sólo lectura / evidencia local / cambio reversible, privilegios y guardrails.
5. Distinción entre fuente, cálculo derivado, escenario ilustrativo, medición del lector y recomendación EVO.
6. 26 protocolos A/B con 16 campos técnicos, 60 referencias cruzadas, 29 diagramas SVG y 13 fotografías reales con licencias.
7. Pipeline de QA DOM/impresión/móvil/offline/PDF y publicación transaccional.

Estas fortalezas son una base técnica valiosa; el problema principal está en **cómo se secuencia y se demuestra el aprendizaje**.

### 2.2 Brechas encontradas y respuesta de diseño

| # | Evidencia en el material local | Riesgo para el lector | Corrección propuesta |
|---|---|---|---|
| B01 | Bloques de 4–6 páginas teóricas antes de un pliego: Fundamentos P012–P019, CPU P023–P027, GPU P043–P050 | Acumulación antes de experimentar | 73 unidades con práctica y comprobación dentro de la unidad o de su spread; ningún tramo conceptual queda sin acción |
| B02 | P012 mezcla binario, signo, complemento a dos, hexadecimal, ALU, flags, enteros, FP32 y RGBA; CPU encadena pipeline, ROB, SIMD, TLB, cachés, SMT, híbridas, boost y CPU-bound | Abrumamiento y falsa comprensión | Separar U02, U10–U13; una idea central y como máximo dos términos de soporte nuevos por unidad |
| B03 | `frametime`, GPU Busy y PresentMon aparecen en CPU P027 antes de su enseñanza formal en P110; ReBAR/SysMain/ventiladores exigen A/B antes de estadística P128 y `EVO-L09` P129 | Prácticas que exigen habilidades futuras | Funcionamiento descriptivo en Etapa 2; instrumentación/método en M10; rendimiento en M11; investigaciones causales desde M11/M12 |
| B04 | El método científico completo está al final, aunque se usa desde el inicio | El lector ejecuta recetas antes de entender validez | `L01` enseña captura basal sin inferencia; M10 enseña hipótesis, variables, ABBA y dispersión antes de laboratorios de investigación |
| B05 | `EVO-M01` trata slots como comparación de rendimiento antes de afianzar verificación física/documental | Atribución prematura y riesgo al manipular RAM | Reconvertir el núcleo guiado en manual + apagado + slots + SPD/canales; benchmark opcional sólo después de Etapa 3 |
| B06 | `EditorialBlock` no modela meta, prerrequisitos, demostración, comprobación, pistas, solución razonada, refuerzo o desafío | La plantilla no puede garantizar el ciclo pedagógico | Nuevo contrato `LearningUnit` con validación automática de campos y prerrequisitos |
| B07 | `Tomo01Lab` tiene nivel 1–4, pero no modalidad, competencia, ejemplo de salida rotulado, criterios de aprobación ni pistas | “Completar” no equivale a aprobar ni demostrar | Contrato ampliado: guiado / investigación / desafío, rúbrica común y evidencia específica |
| B08 | Glosario sólo al final (P132–P133); no hay ayuda contextual ni navegación por conceptos | Interrupciones y vocabulario frágil | Término desplegable en contexto, glosario breve por unidad, grafo de conceptos y remisiones impresas |
| B09 | No existen evaluaciones del aprendizaje ni banco de variantes | Scroll o clic puede parecer avance | 73 microchecks + 7 evaluaciones de etapa + rúbricas; reintentos ilimitados y feedback correctivo |
| B10 | `evidenceStore.ts` guarda pares clave→valor en `localStorage`; no hay historial, fecha, intentos, competencias ni revisiones | No se percibe evolución ni puede auditarse el proceso | Store local v2 en IndexedDB + eventos revisionados + adaptador no destructivo para datos v1 |
| B11 | El cajón actual lista campos; no distingue leído/practicado/evaluado/demostrado ni “qué sigue” | Progreso opaco | Panel de ruta, competencias, evidencias, historial, refuerzo y próxima mejor acción |
| B12 | La ruta inicial promete “90 min + práctica” para recorrer Bloques 01–07 | Expectativa irreal y sensación de fracaso | Estimaciones honestas por unidad (8–15 min de estudio + práctica) y por laboratorio; metas de sesión de 20–30 min |
| B13 | `pad()` genera anchors físicos de dos dígitos para P01–P99 mientras hashes `01…46` también representan legacy | Posible colisión entre folio físico nuevo y legacy | DOM/impresión/offline nuevos: `#magazine-page-001…196`; hashes de 1–2 dígitos quedan reservados a legacy; `?p=` siempre manda |
| B14 | CSV escapa comillas/comas, pero no neutraliza fórmulas al abrir en planillas | Riesgo si una evidencia empieza con `=`, `+`, `-`, `@` | Exportación CSV con defensa contra formula injection y tests |
| B15 | Algunas cajas fotográficas del borrador usan derivados de 960 px con 130–171 PPP efectivos | Calidad de impresión grande limitada | Regenerar desde másters originales de alta resolución cuando existan, reencuadrar o reemplazar con licencia; nunca upscale |

### 2.3 Regla de honestidad técnica y pedagógica

- La revisión de Fase 2 será línea por línea; el hecho de que una página ya exista no la vuelve correcta.
- Toda cifra tendrá clase epistémica y fuente/cálculo. Un ejemplo numérico nunca se presentará como medición de hardware.
- Los casos de falla tendrán **doble vía**: datos/trazas didácticas con procedencia o rótulo `ESCENARIO ILUSTRATIVO`, y réplica opcional en la PC del lector. Nadie necesita romper su computadora para aprender diagnóstico.
- La competencia local acredita que el lector completó evidencia y criterios en su bitácora; **no es certificación profesional externa ni validación física de su PC**. El manifiesto conservará `physicalWindowsHardwareValidated: false`.

---

## 3. Contrato pedagógico de cada unidad

### 3.1 Estructura A–M sin plantilla visual repetitiva

| Elemento | Función | Revista virtual | PDF A4 |
|---|---|---|---|
| A. Qué vas a aprender | Meta observable en una oración | Encabezado + botón “ver criterio” | Encabezado y criterio visible |
| B. Qué necesitás antes | Prerrequisitos mínimos | Chips enlazados + chequeo de repaso | Cinta con IDs/unidades |
| C. Desde cero | Explicación llana, sin infantilizar | Primer bloque breve | Columna inicial |
| D. Ejemplo reconocible | Situación cotidiana o de PC real | Caso concreto | Recuadro editorial |
| E. Visualizar | Foto, SVG, comparación o animación reducible | SVG accesible/ampliación | SVG vectorial + lectura secuencial |
| F. Funcionamiento técnico | Mecanismo real, vocabulario y límite | Profundización progresiva | Texto técnico completo esencial |
| G. Demostración | Modelado de un paso o cálculo | Ejemplo interactivo/comando explicado | Ejemplo resuelto rotulado |
| H. Práctica guiada | Acción pequeña y segura | Campos/simulación/PC + persistencia | Planilla/cálculo/observación |
| I. Comprobación | 2–4 ítems de recuperación y aplicación | Feedback + 3 pistas + reintento con variante | Preguntas + pistas graduadas + solución razonada en orden de lectura |
| J. Afianzamiento | Situación distinta del ejemplo | Tarjeta de transferencia + repaso espaciado local | Mini-caso de transferencia |
| K. Desafío opcional | Mayor autonomía, nunca obligatorio para seguir | Enlace a reto/dataset | Caja opcional con criterio |
| L. Habilidad adquirida | “Ahora podés…” verificable | Guarda evidencia y actualiza estado | Frase + casilla de evidencia |
| M. Conexión siguiente | Por qué la próxima unidad depende de ésta | “Siguiente mejor paso” | Pie de secuencia |

### 3.2 Reglas anti-abrumamiento verificables

1. **Una idea central por unidad**; como máximo dos términos auxiliares nuevos. Si excede, se divide.
2. Práctica antes de acumular otra página conceptual; laboratorio completo cuando haya causalidad, riesgo o integración.
3. Sesiones sugeridas de **20–30 minutos**: 1–2 unidades o una cara de laboratorio. Las estimaciones se muestran por separado para lectura y práctica.
4. Ningún contenido se bloquea. Si faltan prerrequisitos, se muestra **ruta de preparación** y advertencia de seguridad, no un candado.
5. Tres pistas progresivas: **representar → recordar relación/regla → primer paso**; después, solución explicada. Reintentos sin penalización ni vidas/rachas.
6. Usar pistas no impide aprender ni queda oculto: el historial distingue `independiente`, `con pistas` y `repaso`. Para `demostrado` se exige una transferencia/evidencia válida, no memorizar opciones.
7. Repaso sugerido local a los **2, 7 y 21 días** después de practicar/evaluar, configurable y sin notificaciones externas. “Necesita refuerzo” es una recomendación, no un castigo.
8. Vocabulario con glosa en el punto de uso, pronunciación/sigla cuando aporta y enlace al concepto; no exige saltar al final del libro.
9. Quien ya sabe puede hacer el **chequeo de entrada**, saltar a demostración técnica o abrir el desafío; la ruta rápida no elimina criterios de competencia.

### 3.3 Ejemplo de storyboard — U03 · Unidades sin trampas (P014–P015)

- **Meta:** convertir bytes SI/IEC y bits/s↔bytes/s indicando supuestos, sin atribuir diferencias de unidad a una falla.
- **Antes:** U02; operaciones básicas con calculadora o PowerShell.
- **Desde cero:** “MB y MiB no son dos nombres para lo mismo, como kilómetro y milla no lo son”.
- **Situación real:** un SSD rotulado 1 TB muestra aproximadamente 931 GiB antes de considerar particiones/formato.
- **Visual:** dos reglas alineadas, decimal `10³` y binaria `2¹⁰`; colores acompañados por símbolo y fórmula.
- **Técnico:** prefijos BIPM/IEC, bits vs bytes, overhead de protocolo, redondeo al final.
- **Demostración:** `10¹² ÷ 2³⁰ = 931,32 GiB` (`CÁLCULO DERIVADO`, no capacidad usable garantizada).
- **Práctica:** convertir tres especificaciones a bytes y justificar por qué 10 Gb/s no asegura 1,25 GB/s de archivos.
- **Comprobación:** identificar unidad incorrecta, completar una conversión y elegir la conclusión defendible.
- **Pistas:** 1) escribí la unidad destino; 2) usá `2³⁰` para GiB; 3) planteá `bytes ÷ 1.073.741.824`.
- **Afianzamiento:** explicar la misma diferencia en RAM y en almacenamiento sin decir “Windows roba GB”.
- **Desafío:** estimar tiempo ideal de copia y enumerar cuatro motivos por los que el sostenido difiere.
- **Habilidad/siguiente:** leer especificaciones sin mezclar escalas → U04 ubica qué capa reporta cada número.

---

## 4. Mapa de progresión y niveles

| Etapa | Módulos y páginas | Pregunta central | Capacidad de salida | Evaluación / hito |
|---|---|---|---|---|
| **1 · Fundamentos** | M01–M02 · P011–P029 | ¿Qué tengo delante y cómo lo nombro sin adivinar? | Trabaja seguro, usa unidades, identifica piezas/capas y crea baseline/inventario | E1 → **EXPLORADOR** si C01–C05 están demostradas |
| **2 · Funcionamiento** | M03–M09 · P030–P087 | ¿Cómo ejecutan, transportan, almacenan y coordinan? | Explica CPU, RAM, GPU, placa, storage, energía/calor y Windows; sabe volver atrás | E2 valida comprensión funcional; todavía no otorga nivel por lectura |
| **3 · Medición** | M10–M11 · P088–P110 | ¿Cómo obtengo datos válidos y comparables? | Instrumenta, controla variables, repite, analiza frames y reporta límites | E3 → **ANALISTA** con E2+E3 y C06–C11 |
| **4 · Análisis** | M12 · P111–P132 | ¿Qué mecanismo explica la serie bajo carga? | Distingue CPU/RAM/GPU/storage/energía/térmica y primera pared | E4 · evidencia de investigación y desafíos |
| **5 · Diagnóstico** | M13 · P133–P148 | ¿Qué hipótesis descarta cada prueba? | Diagnostica por capas, correlaciona eventos y documenta sin cambiar el sistema | E5 · progreso hacia **TÉCNICO** |
| **6 · Optimización** | M14 · P149–P174 | ¿Vale la pena cambiar y puedo revertir sin daño? | Optimiza una variable/paquete con guardrails, compatibilidad y recuperación | E6 → **TÉCNICO** con E4–E6 y C12–C17 |
| **7 · Dominio técnico** | M15 · P175–P181 | ¿Puedo diseñar y defender mi propio procedimiento? | Resuelve un caso integral, audita reproducibilidad y transfiere el método | E7 capstone → **ESPECIALISTA** con C18–C20 |

**Relación etapas/niveles:** son ejes distintos. Las etapas ordenan el currículo; los niveles reconocen competencias demostradas. Nadie sube de nivel por tiempo, páginas vistas o clics.

---

## 5. Índice completo propuesto y mapa físico

### 5.1 Apertura · P001–P010

| Página | Contenido |
|---|---|
| 001 | Portada · *Conocé tu PC: de cero a laboratorio* |
| 002 | Manifiesto · *No lo creas. Compruébalo.* Qué significa evidencia y qué no promete el tomo |
| 003 | Pacto de lectura + chequeo de entrada no punitivo y elección de ruta: cero / repaso / rescate por síntoma |
| 004 | Cómo se aprende en EVO · ciclo de 7 acciones, anatomía de unidad y metas de sesión |
| 005 | Seguridad, electricidad, datos, privacidad y reversión · qué nunca abrir/desactivar |
| 006 | Pasaporte de competencias · 4 niveles, 20 competencias y estados transparentes |
| 007 | Tu bitácora privada · carpeta de evidencias, nombres, hashes, historial, backup/restauración |
| 008 | Índice I · Etapas 1–4, módulos, unidades y mapa visual de dependencias |
| 009 | Índice II · Etapas 5–7, laboratorios por modalidad y evaluaciones |
| 010 | Rutas por plataforma y accesibilidad · Windows 10/11, desktop/notebook/Mini PC, iGPU/dGPU, ayudas |

### 5.2 Módulos y laboratorios por capítulo

| Módulo | Páginas | Unidades | Laboratorios / evaluación |
|---|---|---|---|
| **M01 · Fundamentos del sistema y práctica segura** | 011–018 | U01–U04 | `L01` guiado |
| **M02 · Atlas físico, topología e identidad verificable** | 019–029 | U05–U09 | `L02` guiado + **E1 Explorador** |
| **M03 · CPU: del ciclo al trabajo útil** | 030–036 | U10–U13 | Microprácticas de simulación y observación; `M02/L10` se ubican cuando existan sus prerrequisitos |
| **M04 · RAM: capacidad, organización y estabilidad** | 037–045 | U14–U18 | `M01` guiado documental/físico |
| **M05 · GPU: transformar datos en imágenes** | 046–053 | U19–U24 | Microprácticas de pipeline, VRAM y etiquetado FPS; investigación en M11/M12 |
| **M06 · Motherboard, firmware y compatibilidad** | 054–061 | U25–U28 | `L13` guiado |
| **M07 · Almacenamiento: del medio al archivo** | 062–068 | U29–U33 | Microprácticas seguras; `L14` tras instrumentación/método |
| **M08 · Energía y refrigeración en régimen** | 069–075 | U34–U38 | Microprácticas de observación; investigación en M12/M14 |
| **M09 · Windows por dentro y retorno seguro** | 076–087 | U39–U43 | `L05` guiado + **E2 Funcionamiento** |
| **M10 · Instrumentación y método científico** | 088–095 | U44–U47 | `L09` guiado |
| **M11 · Rendimiento, frames y latencia** | 096–110 | U48–U51 | `L17`, `L03` guiados; `M04` investigación + **E3 Analista** |
| **M12 · Análisis de subsistemas bajo carga** | 111–132 | U52–U56 | `L10`, `L12`, `M03`, `L14`, `M05`; desafíos `L11/L15` + **E4** |
| **M13 · Diagnóstico diferencial y casos reales** | 133–148 | U57–U61 | `M07`, `L16`; desafíos `L04/L18` + **E5 Técnico I** |
| **M14 · Optimización reversible, mantenimiento y upgrades** | 149–174 | U62–U70 | `L06` guiado; `M02/L07/M08` investigación; `M06/L08` desafíos + **E6 Técnico II** |
| **M15 · Dominio técnico y proyecto integrador** | 175–181 | U71–U73 | **E7 Capstone Especialista + defensa** |

### 5.3 Secuencia de las 73 unidades: práctica, comprobación y competencia

Cada fila resume el contrato; todas incluyen además ejemplo, visual, explicación técnica, tres pistas, solución razonada, desafío opcional y conexión siguiente.

#### Etapa 1 · Fundamentos

| Unidad / pp. | Meta y práctica inmediata | Comprobación y transferencia | Comp. |
|---|---|---|---|
| **U01 · 012** · PC como sistema, síntoma y seguridad | Distinguir pieza, síntoma y causa; inspección visual sin energizar/abrir y ficha de síntoma | Clasificar afirmaciones seguras/causales; reescribir “anda mal” como observación | C01 |
| **U02 · 013** · Bits, bytes, binario y hexadecimal | Representar nibbles/bytes y convertir `0b/0x/decimal` con tarjetas | Explicar por qué `0x10 ≠ 10`; interpretar un patrón de 8 bits | C02 |
| **U03 · 014–015** · Unidades SI/IEC, tasas y tiempos | Convertir TB/GiB, Gb/s/GB/s y ms/µs/ns con supuestos | Detectar denominador/unidad errónea; nuevo caso de copia de archivos | C02 |
| **U04 · 016** · Hardware→firmware→driver→SO→app | Ubicar cuatro observaciones en la pila de capas | Elegir la capa inferior que debe comprobarse primero | C04 |
| **U05 · 020** · Atlas CPU, RAM y GPU | Señalar piezas y funciones en fotos reales de desktop/notebook | Identificación sin etiquetas visibles; comparar iGPU/dGPU a alto nivel | C03 |
| **U06 · 021** · Placa, storage, PSU, refrigeración y formatos | Reconocer conectores externos y diferencias desktop/notebook/Mini PC | Decidir qué puede inspeccionarse sin desarmar | C03 · C01 |
| **U07 · 022–023** · Topología y recorrido del dato | Dibujar el viaje de abrir un archivo/juego entre CPU, RAM, GPU y disco | Ordenar el recorrido y detectar una flecha imposible | C04 |
| **U08 · 024** · Latencia vs ancho de banda | Resolver “camión vs auto” con segundos y MB/s | Elegir qué métrica responde a espera o volumen | C02 · C04 |
| **U09 · 025** · Specs, manual, identidad y límites CIM | Completar ficha forense: modelo, part number, revisión, `UNKNOWN` y fuente | Separar “reportado” de “verificado”; validar una ficha comercial ambigua | C03 · C05 |

#### Etapa 2 · Funcionamiento

| Unidad / pp. | Meta y práctica inmediata | Comprobación y transferencia | Comp. |
|---|---|---|---|
| **U10 · 031–032** · Instrucciones, registros, ALU y pipeline | Simular 6 instrucciones, operandos, dependencia y retiro | Predecir dónde espera una instrucción; nuevo caso de salto | C06 |
| **U11 · 033** · Cachés L1/L2/L3 y localidad | Comparar recorrido secuencial vs saltos sobre una grilla de datos | Identificar localidad espacial/temporal y por qué más MiB no siempre gana | C06 |
| **U12 · 034** · IPC, frecuencia e instrucciones/s | Calcular dos escenarios `Hz × IPC` con carga homogénea | Detectar una comparación IPC inválida entre apps | C06 |
| **U13 · 035–036** · Núcleos, SMT, P/E-core, CCX/CCD, CPPC | Mapear la topología reportada de la propia CPU sin cambiar afinidad | Distinguir hilo lógico/clase de núcleo; explicar `16 hilos ≠ 16 núcleos` | C06 |
| **U14 · 038** · DDR4/DDR5, formatos y SPD | Comparar muescas, UDIMM/SO-DIMM/soldada y etiqueta SPD | Seleccionar módulo físicamente compatible y qué falta verificar | C06 · C03 |
| **U15 · 039** · MT/s, MHz, CAS y timings | Calcular `tCL(ns)` y leer una cadena de timings sin reducirla a un número | Comparar dos kits con tasa y CAS distintos | C06 · C02 |
| **U16 · 040–041** · Canales, subcanales, ranks y bancos | Poblar un diagrama de placa con 1/2/4 DIMM y diferenciar DDR5 | Corregir “un DDR5 = dual channel completo”; nuevo mapa de notebook | C06 |
| **U17 · 044** · JEDEC, XMP/EXPO, training y estabilidad | Leer SPD vs perfil y simular decisión de activar/no activar con backup | Distinguir velocidad garantizada de OC; interpretar training prolongado | C06 · C01 |
| **U18 · 045** · Capacidad, UMA, iGPU y paginación inicial | Estimar working set de tres cargas y reserva compartida | Decidir cuándo más GB no acelera y qué observar después | C06 · C08 |
| **U19 · 047** · iGPU/dGPU, bloques, shaders y SIMT | Asignar tareas a bloques de GPU y simular divergencia con tarjetas | Explicar por qué “cores” no se comparan 1:1 entre marcas | C07 |
| **U20 · 048–049** · Pipeline gráfico y presupuesto de frame | Seguir un triángulo y ubicar draw calls, raster, shading y present | Asociar cuatro cambios de escena con la etapa que presionan | C07 |
| **U21 · 050** · VRAM, bus, ancho de banda y residencia | Calcular BW teórico y distinguir instalada/asignada/residente | Analizar “7,8 de 8 GB” sin recomendar compra automática | C07 |
| **U22 · 051** · PCIe activo y Resizable BAR | Leer Gen/xN bajo carga en un ejemplo y verificar cadena ReBAR | Separar techo de enlace, tráfico demandado y ventana BAR | C07 |
| **U23 · 052** · DirectX/Vulkan, drivers y shaders | Comparar frío/caliente en una línea temporal didáctica | No mezclar primera compilación con benchmark estable | C07 |
| **U24 · 053** · Upscaling, frame generation y contadores | Rotular correctamente renderizados/presentados/base y versión | Detectar un titular “180 FPS” incompleto; evaluar artefactos en movimiento | C07 |
| **U25 · 055** · Socket, chipset y VRM | Calcular corriente/pérdida ilustrativa y localizar dominios en placa | Explicar por qué “cantidad de fases” no basta | C07 |
| **U26 · 056** · UEFI, POST, BIOS/CMOS y firmware | Ordenar arranque temprano y completar checklist previo a BIOS update | Decidir si un fallo es anterior a Windows; qué borra/no borra Clear CMOS | C07 · C01 |
| **U27 · 057–058** · Lanes, bifurcación y uplink chipset | Poblar slots/M.2 en un esquema y calcular demanda concurrente | Encontrar una compartición oculta en el manual ilustrativo | C07 |
| **U28 · 059** · I/O, revisión, manual y QVL | Auditar CPU/placa/RAM/M.2/cooler contra documentos oficiales | Resolver tres incompatibilidades de compra antes de comprar | C03 · C17 |
| **U29 · 063** · HDD, SATA SSD y NVMe | Reconocer plato/cabeza, interfaz SATA y M.2/PCIe sin confundir formato/protocolo | Clasificar seis dispositivos por medio, bus y conector | C07 |
| **U30 · 064** · NAND, controlador, FTL, DRAM/HMB y pSLC | Simular escritura/mapeo y salida de caché en tarjetas | Explicar caída sostenida sin decir “SSD defectuoso” | C07 |
| **U31 · 065–066** · IOPS, latencia, QD y tamaño de bloque | Convertir una carga a IOPS/MB/s y comparar QD1 vs QD32 ilustrativas | Elegir patrón relevante para arranque/archivos/juego | C07 · C02 |
| **U32 · 067** · SMART, TRIM, TBW y temperatura | Leer atributos normalizados/crudos con manual del modelo y registrar ΔT | Evitar fecha de fallo por SMART o borrado seguro mal aplicado | C07 · C01 |
| **U33 · 068** · GPT, particiones, NTFS y espacio libre | Conciliar bytes del dispositivo, particiones, volumen y archivos | Diagnosticar “espacio que falta” sin formatear | C07 |
| **U34 · 070–071** · PSU: AC/DC, eficiencia y protecciones | Calcular pérdida a dos cargas y leer etiqueta/conectores externos | Separar 80 PLUS de ripple/regulación/protecciones; nunca abrir PSU | C08 · C01 |
| **U35 · 072** · Potencia nominal, reportada y de pared | Construir cadena pared→PSU→VRM→CPU/GPU y ubicar cada instrumento | Detectar una comparación de watts entre puntos distintos | C08 |
| **U36 · 073** · Boost, PL1/PL2, PPT, corriente y muros | Explorar una curva temporal y señalar primer límite candidato | Distinguir ahorro normal de reducción bajo demanda | C08 |
| **U37 · 074** · Calor, TIM, heatpipes, sensores y throttling | Calcular `Tj≈Ta+P×ΣRθ` como modelo y seguir la ruta térmica real | Explicar por qué tocar/sensor único no certifica temperatura | C08 |
| **U38 · 075** · Airflow, presión, curvas y formatos | Dibujar entradas/salidas/obstrucciones en desktop, notebook y Mini PC | Elegir modificación no invasiva y variable a observar | C08 |
| **U39 · 077–078** · User/kernel, procesos, hilos y DWM | Clasificar componentes y seguir una llamada app→kernel→driver | Explicar por qué admin ≠ kernel y 100 procesos ≠ diagnóstico | C08 |
| **U40 · 079** · Task Manager, Device Manager y servicios | Localizar el mismo recurso en tres vistas sin cambiar nada | Elegir vista correcta y declarar qué no prueba | C08 · C09 |
| **U41 · 080–081** · Commit, working set, standby y pagefile | Resolver escenarios de presión con RAM/commit/límite visibles | Distinguir memoria disponible, caché útil y paginación | C08 |
| **U42 · 082** · Drivers, Registro, eventos y WHEA | Leer proveedor/evento/hora/payload y exportar evidencia mínima | Evitar “Event ID = pieza rota”; decidir cuándo mirar Driver Store | C08 · C15 |
| **U43 · 083** · Scheduler, prioridades y arranque | Ordenar fases POST→boot→logon y observar prioridades sin `Realtime` | Detectar una acción que perjudica DWM/audio/input | C08 · C01 |

#### Etapas 3 y 4 · Medición y análisis

| Unidad / pp. | Meta y práctica inmediata | Comprobación y transferencia | Comp. |
|---|---|---|---|
| **U44 · 089** · Instrumentos, licencias y límites | Comparar CIM, contadores, HWiNFO, PresentMon, wattímetro/cámara; gratis/freeware/open source | Elegir instrumento y redactar “no certifica…” | C09 |
| **U45 · 090–091** · Hipótesis, variables y guardrails | Convertir tres quejas en preguntas falsables con una variable y retorno | Rechazar hipótesis no falsable o experimento multivariable | C10 |
| **U46 · 092** · Baseline, warm-up, sincronía y ABBA | Diseñar una hoja temporal A1–B1–B2–A2–A3–B3 | Detectar deriva térmica y timestamps incompatibles | C10 |
| **U47 · 093** · Mediana, rango, dispersión y efecto práctico | Calcular a mano/PowerShell con n par/impar y rangos superpuestos | No confundir “mejor mediana” con mejora demostrada | C10 · C11 |
| **U48 · 097–098** · FPS, frametime y percentiles | Transformar una serie corta y ubicar p99, 1 %/0,1 % con convención explícita | Detectar promedio igual con experiencia distinta | C11 |
| **U49 · 101–102** · Latencia, cola, V-Sync y VRR | Etiquetar click→input→sim→render→present→fotón y tres escenarios | Elegir configuración según rango VRR/CPU/GPU sin receta universal | C11 |
| **U50 · 105** · CPU/GPU-bound, stutter y régimen | Interpretar cuatro paneles sincronizados CPU/GPU/disco/shader | Nombrar mecanismo + escena + ventana, no “bottleneck” absoluto | C11 |
| **U51 · 106** · Benchmark reproducible y reporte | Completar tarjeta de escena/build/preset/duración/descartes previos | Auditar un benchmark con cherry-picking y caché mezclada | C09 · C11 |
| **U52 · 112** · CPU: hilo crítico y resolución | Predecir resultado de bajar píxeles antes de ejecutar `L10` | Separar CPU busy, wait y límite externo | C12 |
| **U53 · 115** · RAM: perfil, topología y estabilidad | Diseñar matriz segura JEDEC/perfil sin voltaje manual | Distinguir ausencia de errores en 10 min de estabilidad demostrada | C12 |
| **U54 · 118** · GPU: residencia, enlace y escalado | Formular tres hipótesis separables con textura/resolución/enlace | No atribuir a PCIe lo que explica residencia o ALU | C12 |
| **U55 · 123** · Storage: patrón antes que récord | Preparar archivo temporal, duración, QD/bloque y guardrails térmicos | Seleccionar prueba representativa y detectar benchmark destructivo | C13 · C01 |
| **U56 · 126** · Potencia/térmica: primera pared | Anotar orden temporal de flags, clocks, ΔT y RPM | Diferenciar primera pared de consecuencia posterior | C13 |

#### Etapas 5, 6 y 7 · Diagnóstico, optimización y dominio

| Unidad / pp. | Meta y práctica inmediata | Comprobación y transferencia | Comp. |
|---|---|---|---|
| **U57 · 134** · Árbol forense y prueba discriminante | Elegir la próxima prueba por información ganada, riesgo y costo | Justificar por qué no conviene cambiar tres piezas a la vez | C14 |
| **U58 · 135** · Matriz síntoma→prueba y playbooks | Resolver casos 8 GB/HDD, iGPU, híbrida y Mini PC con plantilla común | Adaptar por plataforma sin copiar receta de desktop | C14 |
| **U59 · 136** · Drivers, DDU selectivo e ISR/DPC | Analizar coincidencia síntoma/ETW y decidir update/rollback/DDU | Correlación temporal no se convierte en atribución sin control | C15 |
| **U60 · 141** · Memoria, eventos y clean boot | Alinear hard faults, commit, WHEA y arranque en una línea temporal | Priorizar dos hipótesis y una prueba reversible | C15 |
| **U61 · 144** · Casos ambiguos y abstención | Decidir capturar, escalar, recuperar datos o no optimizar | Reconocer evidencia insuficiente y redactar alcance | C14 · C18 |
| **U62 · 150** · Qué es optimizar | Completar ficha beneficio/costo/riesgo/reversión antes de un tweak | Rechazar “optimización” sin métrica o con pérdida funcional | C16 |
| **U63 · 153** · Autoinicio y segundo plano | Clasificar apps por función/impacto y probar desactivación reversible | Distinguir desactivar, desinstalar y romper dependencia | C16 |
| **U64 · 156** · Servicios, Trigger Start y SysMain | Inventariar estado/dependencias y planear ensayo de una variable | No usar conteo de servicios como proxy de FPS | C16 |
| **U65 · 159** · Tareas programadas | Exportar y leer autor/trigger/acción de tareas elegidas | Detectar tarea legítima y revertir sin Autoruns indiscriminado | C16 |
| **U66 · 160** · Temporales y espacio libre | Medir categorías antes de limpiar con herramientas Windows | Evitar borrado ciego/Prefetch y medir beneficio real | C16 |
| **U67 · 161** · WinSxS, DISM/SFC y mantenimiento | Interpretar análisis del component store y alcance de reparación | Explicar qué no revierten DISM/SFC y cuándo no limpiar | C16 |
| **U68 · 162** · Planes de energía y rendimiento/watt | Formular A/B con AC/batería, clocks, térmica y carga | Detectar mejora transitoria con mayor consumo sostenido | C16 |
| **U69 · 165–166** · Micro-tweaks, debloaters e ISO en VM | Auditar diff/hash/superficie funcional en VM descartable | Identificar riesgo en Update/Defender/Store/red antes de “ganar FPS” | C16 · C01 |
| **U70 · 169–170** · Paquete integral, upgrade y recuperación | Priorizar un plan de mejora compatible con presupuesto CPU/RAM/PSU/case/calor y rollback | Defender cuándo actualizar componente, mantener o abstenerse | C17 · C16 |
| **U71 · 176** · Plan del caso integral | Diseñar pregunta, riesgos, prerrequisitos, protocolo y calendario propio | Auditoría previa del plan contra rúbrica | C18 |
| **U72 · 177–178** · Ejecución, réplica y expediente | Ejecutar en segunda sesión y empaquetar originales, hashes, entorno y decisiones | Otra persona puede repetir sin explicaciones orales ocultas | C18 · C19 |
| **U73 · 179** · Defensa, auditoría y transferencia | Responder objeciones, revisar otro caso y adaptar método a un problema nuevo | Sostener conclusión, alternativa viva, límites y próxima prueba | C19 · C20 |

---

## 6. Laboratorios como centro de la experiencia

### 6.1 Tres modalidades y andamiaje

| Modalidad | Qué recibe el lector | Qué debe demostrar | Cantidad |
|---|---|---|---:|
| **Guiado** | Pasos modelados, explicación por operación, salida esperada, ejemplo rotulado, checklist y reversión practicada | Ejecuta con seguridad, obtiene un registro válido y explica qué significa/no significa | **10** |
| **Investigación** | Pregunta, herramientas, dataset/caso y controles mínimos; menos pasos prefijados | Obtiene datos, formula interpretación, responde preguntas y defiende límites | **10** |
| **Desafío técnico** | Caso ambiguo, restricciones y rúbrica; pistas opcionales | Diseña prueba, descarta alternativas, protege función/datos y justifica conclusión | **6** |

La autonomía aumenta, pero **una operación nueva o delicada vuelve a modo guiado** aunque ocurra tarde (por ejemplo DiskSpd o autoinicio). Modalidad y dificultad no son lo mismo.

### 6.2 Contrato obligatorio ampliado de los 26 pliegos

Además de los 16 campos actuales, cada laboratorio incorporará de forma validada:

- `modality`, `competencyIds`, `requiredUnits`, `estimatedMinutes`, `riskLevel` y `platformNotes`.
- Herramienta principal + alternativa gratuita/open source cuando exista; costo/licencia y URL canónica.
- Pasos como objetos: acción, propósito, qué debería observar, error reversible y momento de guardar evidencia.
- `illustrativeExample` con rótulo visible (`ESCENARIO ILUSTRATIVO` o fuente real), nunca presentado como resultado del lector.
- Criterios de aprobación medibles, pistas 1–3, errores frecuentes y ejercicio de recuperación/reversión.
- Doble vía para síntomas que el equipo del lector quizá no tenga: **caso suministrado** para aprender análisis y **réplica en PC propia** opcional. La bitácora etiqueta el origen de la evidencia.
- Registro A1–B3 cuando corresponda, originales sin editar, hash local, guardrails funcionales y regla para concluir o abstenerse.

### 6.3 Mapa definitivo de los 26 pliegos

| Orden / páginas | Protocolo y modalidad | Preparación | Aprobación y evidencia distintiva | Comp. |
|---|---|---|---|---|
| 01 · **017–018** | `EVO-L01` · **Guiado** · Prueba cero | U01–U04 | Carpeta/JSON basal, 3 capturas comparables, síntoma y ambiente; cero tweaks | C05 |
| 02 · **026–027** | `EVO-L02` · **Guiado** · Inventario CIM contrastado | U05–U09 | Salida original + UEFI/manual/foto; cada discrepancia marcada, `UNKNOWN` honesto | C05 · C03 |
| 03 · **042–043** | `EVO-M01` · **Guiado** · Slots de RAM | U14–U16 | Manual + apagado + mapa A2/B2 + SPD/canales; benchmark queda opcional post-E3 | C06 |
| 04 · **060–061** | `EVO-L13` · **Guiado** · Compatibilidad y lanes | U25–U28 | Diagrama poblado, revisión PCB/BIOS, QVL y puertos compartidos citados por página del manual | C03 · C07 |
| 05 · **084–085** | `EVO-L05` · **Guiado** · Checkpoint y recuperación | U39–U43 | Punto/copia verificados, exportación mínima sin secretos y simulación de retorno documentada | C01 |
| 06 · **094–095** | `EVO-L09` · **Guiado** · Primer A/B | U44–U47 | Secuencia ABBA, N≥3, mediana/rango, umbral previo y conclusión con rangos | C10 |
| 07 · **099–100** | `EVO-L17` · **Guiado** · CSV de frames | U45–U48 | Primero dataset de práctica, luego CSV propio opcional; convención percentile y unidad visibles | C11 |
| 08 · **103–104** | `EVO-L03` · **Guiado** · Cola de render | U48–U49, L17 | GPU Busy/present separados; escena fija; no confunde cola con click-to-photon | C11 |
| 09 · **107–108** | `EVO-M04` · **Investigación** · FPS/V-Sync/VRR | U49–U51, L03 | Tres escenarios CPU/GPU/VRR, pacing y potencia; conclusión por objetivo de uso | C11 |
| 10 · **113–114** | `EVO-L10` · **Investigación** · CPU en régimen | U36, U46–U51, U52 | Resolución controlada, hilo crítico/wait/reloj/ΔT y segunda sesión | C12 |
| 11 · **116–117** | `EVO-L11` · **Desafío** · Estabilidad RAM | U16–U18, L09, U53 | Perfil/topología documentados, prueba suficiente para el alcance, cero voltaje manual y retorno JEDEC | C12 |
| 12 · **119–120** | `EVO-L12` · **Investigación** · VRAM/PCIe/escalado | U21–U24, L09, U54 | Tres pruebas separables, shaders calientes etiquetados, residencia + enlace bajo carga | C12 |
| 13 · **121–122** | `EVO-M03` · **Investigación** · ReBAR/SAM | L12 | Cadena compatible + perfil del título + A/B propio; acepta neutro/regresivo | C12 · C10 |
| 14 · **124–125** | `EVO-L14` · **Guiado** · DiskSpd seguro | U29–U32, U44–U47, U55 | Archivo temporal verificado, nunca raw disk, QD/bloque/duración y curva térmica | C13 · C09 |
| 15 · **127–128** | `EVO-L15` · **Desafío** · Primera pared | U35–U38, L09, U56 | Ventanas fría/transitoria/sostenida, orden de límites y réplica sin subir límites | C13 |
| 16 · **129–130** | `EVO-M05` · **Investigación** · Ventiladores 100 % | U37–U38, L15 | Curva con histéresis, ΔT sobre ambiente, RPM/ruido relativo y frametime; sin pérdida térmica | C13 |
| 17 · **137–138** | `EVO-L04` · **Desafío** · ISR/DPC | U39–U43, L09, U57–U59 | Traza/caso + timestamp del glitch; una pieza/driver por iteración; reversión y función intactas | C15 |
| 18 · **139–140** | `EVO-M07` · **Investigación** · DDU selectivo | U23, U42, U57–U59 | Árbol de decisión update/rollback/DDU; installer/hash/red/perfiles y retorno preparados | C15 · C14 |
| 19 · **142–143** | `EVO-L16` · **Investigación** · Memoria + eventos | U41–U42, L09, U60 | Serie de commit/hard faults + eventos alineados; alternativa de causa y guardrail funcional | C15 |
| 20 · **145–146** | `EVO-L18` · **Desafío** · Paquete forense | U57–U61 | Captura sin modificar, minimización de datos personales, manifiesto/hash y próximas dos pruebas | C14 |
| 21 · **151–152** | `EVO-M02` · **Investigación** · Núcleos/MSConfig | U13, U43, L09, U62 | BCD original/exportado, scheduler/topología y retorno; núcleos lógicos no se inventan | C16 |
| 22 · **154–155** | `EVO-L06` · **Guiado** · Autoinicio | U43, L05, U63 | Antes/después logon-to-responsive y batería funcional; reactivación comprobada | C16 |
| 23 · **157–158** | `EVO-L07` · **Investigación** · SysMain A/B | U41, U64, L06, L09 | Estado/exportación/dependencias, frío vs caliente separado, I/O/RAM/carga y retorno | C16 |
| 24 · **163–164** | `EVO-M08` · **Investigación** · Plan de energía | U35–U38, U43, U68, L09 | Misma carga/AC, rendimiento por watt y ventana sostenida; plan previo restaurado | C16 |
| 25 · **167–168** | `EVO-M06` · **Desafío** · Debloater en VM | U64–U69, L09 | VM oficial + snapshot + hash/diff; Update/Defender/Store/Xbox/red/audio pasan batería funcional | C16 · C01 |
| 26 · **171–172** | `EVO-L08` · **Desafío** · Auditoría paquete A→B | L05–L07, U62–U70 | Diferencia atribuible al paquete, guardrails multi-subsistema y decisión mantener/revertir | C16 · C10 |

---

## 7. Sistema de competencias y niveles

### 7.1 Registro común de una competencia

Cada competencia tendrá en contenido y en la bitácora: **ID, nombre, descripción, conocimientos previos, actividad práctica, criterios de aprobación, evidencias requeridas, estado, fecha de primera demostración, fecha de última réplica, origen de evidencia y nivel de ayuda**.

### 7.2 Matriz de 20 competencias

| ID y nivel | Descripción / conocimientos previos | Actividad práctica | Criterios de aprobación | Evidencia mínima |
|---|---|---|---|---|
| **C01 · EXPLORADOR** — Seguridad y reversión | Protege datos, electricidad y función. Previo: U01/U05/U06 | Checklist + `L05` | Identifica riesgos críticos, prepara retorno y ejecuta/simula recuperación sin pasos inseguros | Checklist firmado + registro de retorno |
| **C02 · EXPLORADOR** — Lenguaje y unidades | Convierte representación, SI/IEC, tasa y tiempo. Previo: U02–U03/U08 | Prácticas U02/U03/U08 + E1 | ≥80 % y cero mezcla de unidades crítica; fórmula y redondeo visibles | Respuestas + cálculos |
| **C03 · EXPLORADOR** — Identificación documental | Reconoce hardware, formato, modelo/revisión/manual. Previo: U05–U09 | Atlas + ficha U09 + `L02/L13` | Cada afirmación enlaza foto/manual/salida; campos ausentes quedan `UNKNOWN` | Ficha + fuentes/fragmentos |
| **C04 · EXPLORADOR** — Capas y recorrido | Explica pila y topología sin saltar causas. Previo: U04/U07–U08 | Mapas U04/U07 + E1 | Orden correcto y primera prueba en la capa adecuada | Diagrama anotado + explicación |
| **C05 · EXPLORADOR** — Baseline e inventario | Congela entorno sin alterarlo ni sobreinterpretar. Previo: C01–C04 en práctica | `L01 + L02` | Tres capturas comparables, entorno completo, salida original y límites CIM | JSON/CSV + nota de alcance |
| **C06 · ANALISTA** — Ejecución CPU y RAM | Explica pipeline/cachés/IPC/topología y organización RAM. Previo: E1, U10–U18 | Simulaciones + `M01` + E2 | Resuelve mecanismos y cálculos, diferencia capacidad/tasa/estabilidad | Microchecks + mapa RAM |
| **C07 · ANALISTA** — GPU, plataforma e I/O | Explica pipeline gráfico, VRAM/PCIe/API, placa y storage. Previo: U19–U33 | Prácticas M05–M07 + `L13` + E2 | Separa formato/protocolo, capacidad/BW y techo/demanda | Diagramas + ejercicios |
| **C08 · ANALISTA** — Energía, térmica y Windows | Explica presupuestos físicos y coordinación del SO. Previo: U34–U43 | Modelos U34–U38 + mapas Windows + E2 | Relaciona capa/métrica/mecanismo sin telemetría absoluta | Casos resueltos + mapa SO |
| **C09 · ANALISTA** — Instrumentación válida | Selecciona herramienta y declara límites. Previo: C06–C08, U40/U44/U51 | Matriz de instrumentos + auditoría benchmark | Herramienta adecuada, costo/licencia, unidad, ventana y “no certifica” | Ficha metrológica |
| **C10 · ANALISTA** — Experimento A/B | Formula hipótesis y controla confusores/repetición. Previo: U45–U47 | `L09` + diseño usado en E3 | Variable única, ABBA, N≥3, umbral previo, rangos y retorno | CSV original + plan previo |
| **C11 · ANALISTA** — Frames y latencia | Interpreta distribución, pacing y cadena de respuesta. Previo: U48–U51, C09–C10 | `L17 + L03 + M04` + E3 | Convenciones explícitas, escena fija, conclusión por escenario y límites de sensor | CSV + reporte auditable |
| **C12 · TÉCNICO** — Régimen CPU/RAM/GPU | Analiza mecanismos bajo carga. Previo: Analista, U52–U54 | `L10 + L11 + L12 + M03` | Hipótesis separables, réplica, ningún cambio peligroso, alternativa descartada | Logs + comparación + conclusión |
| **C13 · TÉCNICO** — Storage/potencia/calor | Analiza I/O representativo y primera pared. Previo: Analista, U55–U56 | `L14 + L15 + M05` + E4 | Archivo seguro, régimen sostenido, orden temporal de límites y guardrails | CSV/log + curva anotada |
| **C14 · TÉCNICO** — Diagnóstico diferencial | Prioriza pruebas por información/riesgo. Previo: Analista, U57–U61 | Casos U57–U61 + `L18` + E5 | Árbol coherente, paquete sin cambios, dos hipótesis y abstención cuando corresponde | Expediente forense |
| **C15 · TÉCNICO** — Correlación Windows | Integra tiempo, memoria, drivers y eventos. Previo: C14 iniciada, U59–U60 | `L04 + M07 + L16` | Coincidencia temporal + prueba controlada; Event ID no se usa como veredicto | Trazas/eventos + decisión |
| **C16 · TÉCNICO** — Optimización reversible | Cambia con justificación y protege funciones. Previo: C10, C14–C15, U62–U69 | `M02/L06/L07/M08/M06/L08` | Beneficio práctico o reversión justificada; cero regresión en batería funcional | Baseline/diff/CSV + checklist |
| **C17 · TÉCNICO** — Upgrade y mantenimiento | Decide actualizar, mantener o recuperar con compatibilidad total. Previo: C03/C07/C08, U70 | Plan U70 + E6 | Socket/BIOS/RAM/lanes/PSU/conectores/case/calor/datos presupuestados | Matriz de compatibilidad + plan |
| **C18 · ESPECIALISTA** — Investigación autónoma | Diseña y ejecuta procedimiento propio en caso integral. Previo: Técnico, U71–U72 | Capstone E7 | Plan previo, ejecución y segunda sesión reproducibles; conclusiones proporcionales | Expediente completo |
| **C19 · ESPECIALISTA** — Auditoría de evidencia | Detecta fallas de validez propias y ajenas. Previo: U72–U73 | Revisión cruzada + defensa E7 | Verifica hashes, entorno, exclusiones, confusores y réplica sin reescribir originales | Informe de auditoría |
| **C20 · ESPECIALISTA** — Defensa y transferencia | Comunica y adapta el método. Previo: C18–C19 | Defensa + caso nuevo U73/E7 | Responde objeciones, explicita límites y diseña siguiente prueba en otro contexto | Defensa escrita/grabación local opcional + transferencia |

### 7.3 Reglas de otorgamiento

- **EXPLORADOR:** E1 aprobada + C01–C05 `demostradas`.
- **ANALISTA:** conserva Explorador + E2 y E3 + C06–C11 `demostradas`.
- **TÉCNICO:** conserva Analista + E4, E5 y E6 + C12–C17 `demostradas`.
- **ESPECIALISTA:** conserva Técnico + capstone E7 + C18–C20 `demostradas`.
- Una competencia puede caducar sugeridamente como `repaso recomendado` si cambia build/driver/equipo o falla una réplica; el historial nunca borra el logro anterior.
- El nivel se muestra como **“demostrado en esta bitácora local”**, con fecha y evidencias inspectables. No hay insignias infantiles, puntos por scroll ni rankings.

---

## 8. Evaluaciones, feedback y refuerzo

### 8.1 Instrumentos

1. **73 microcomprobaciones** integradas: 2–4 ítems de 1–3 minutos. Recuperación sin apuntes, cálculo, lectura visual, predicción de salida, elección de próxima prueba y detección de conclusión inválida.
2. **6 evaluaciones integradoras (E1–E6)** de dos páginas: escenario + datos + tarea aplicada + rúbrica + clave razonada al final de la evaluación.
3. **26 rúbricas prácticas**: preparación/seguridad, ejecución válida, evidencia cruda, interpretación/límites, reversión/réplica. Escala 0–2 por dimensión; aprobación con **≥8/10**, todos los criterios críticos en 2 y cero guardrail violado.
4. **Capstone E7 (P180–P181):** seis criterios 0–3 (pregunta, diseño, ejecución, evidencia, conclusión/límites, defensa/transferencia); mínimo **15/18**, ningún criterio <2, réplica independiente y auditoría cruzada.

**Total:** 106 puntos de verificación (73 microchecks + 6 evaluaciones + 1 capstone + 26 rúbricas), además de las actividades formativas no calificadas.

### 8.2 Cómo se orienta un error

- Feedback específico: qué confusión produjo la respuesta, por qué la alternativa elegida parece plausible y qué evidencia la descarta.
- Acción inmediata: `Repasar F · U41 (2 min)`, `Ver de nuevo la línea temporal` o `Probar variante con N par`.
- Pistas antes de solución; segundo intento con variante equivalente, no repetición ciega de la misma opción.
- Datasets de evaluación rotulados `ESCENARIO ILUSTRATIVO` o con procedencia verificable; nunca “mediciones EVO” ficticias.
- Banco determinista versionado: las respuestas y soluciones se prueban automáticamente; no se generan preguntas técnicas mediante IA en tiempo de lectura.

### 8.3 Las siete evaluaciones

| Evaluación | Caso integrador | Evidencia de aprobación |
|---|---|---|
| **E1 · 028–029** | PC desconocida con ficha comercial ambigua y síntoma vago | Unidades correctas, atlas/capas, baseline e inventario sin afirmar causa |
| **E2 · 086–087** | Tres escenarios de funcionamiento: hilo esperando RAM, VRAM/UMA y presión Windows | Explicación mecanística + próxima observación, sin tweak |
| **E3 · 109–110** | Dos capturas de juego con mismo promedio y distinta experiencia | CSV/percentiles/latencia/ABBA y reporte reproducible |
| **E4 · 131–132** | Rendimiento que converge tras cinco minutos bajo carga | Primera pared vs consecuencia, confusores y réplica |
| **E5 · 147–148** | Reinicio/audio cortado/eventos coincidentes en un caso con datos incompletos | Árbol diferencial, captura segura, alternativa viva y criterio de abstención |
| **E6 · 173–174** | Equipo de 8 GB/HDD o notebook compacta con pedido de “más FPS ya” | Plan reversible/upgrade compatible, batería funcional y decisión defendida |
| **E7 · 180–181** | Problema integral elegido entre catálogo de casos o PC propia | Expediente + réplica + auditoría + defensa y transferencia |

---

## 9. Experiencia digital, progreso y navegación por conceptos

### 9.1 Toolbar y panel educativo

La barra existente conserva Continua / Individual / Doble, PDF e impresión. Añade sin saturar:

- Nivel actual + **próxima competencia demostrable** (no `% de páginas leídas` como indicador principal).
- Botón **Mi ruta** con panel de 7 pestañas: `Hoy`, `Unidades`, `Prácticas`, `Evaluaciones`, `Competencias`, `Evidencias`, `Historial`; ajustes/backup en un octavo acceso discreto.
- Tarjeta de continuación: “Te quedó pendiente explicar el rango solapado en L09 → repasar U47 o reintentar variante”.
- Progreso de etapa con conteos separados: `8/9 leídas · 7/9 practicadas · 6/9 evaluadas · 3/4 competencias demostradas`.

### 9.2 Navegación por conceptos

Cada unidad, diagrama, laboratorio, término y evaluación tendrá `conceptIds`. El navegador permitirá:

- Buscar por término (“pagefile”, “1 % low”), tarea (“medir VRAM”), herramienta (“PresentMon”), competencia o síntoma (“audio cortado”).
- Ver **prerrequisitos → unidad actual → aplicaciones → laboratorio → evaluación**.
- Abrir una glosa contextual sin abandonar la página; en móvil usa botón/disclosure accesible, no hover.
- Filtrar “me falta reforzar”, “sin hardware adicional”, “sólo lectura”, “notebook/iGPU”, “20 minutos”.
- URLs canónicas por ID estable y anchors internos a conceptos; PDF con remisiones `U41 · P080` e índice de conceptos.

### 9.3 Modelo conceptual de estados (diseño, todavía no implementado)

```text
UnitProgress: not-started → read → practiced → evaluated → needs-review
CompetencyRecord: not-started → in-progress → demonstrated-local → review-recommended
Attempt: { id, activityId, variantId, startedAt, submittedAt, score, supportLevel, responses, feedback }
EvidenceRef: { id, ownerId, kind, sourceScope, fileName?, sha256?, capturedAt, notes, redactions }
NotebookEvent: { revision, timestamp, actor:"reader"|"system", entityId, type, payload }
```

Reglas:

- `read` nunca otorga competencia.
- `evaluated` exige aprobar conocimiento; `demonstrated` exige actividad práctica + evidencia + rúbrica + guardrails + transferencia.
- El lector puede editar, pero cada cambio crea revisión/evento; originales de evidencia no se sobrescriben.
- Toda cifra automática conserva fórmula, entradas y versión del cálculo.

---

## 10. Bitácora personal e infraestructura local

### 10.1 Qué podrá registrar y revisar

- **Configuración del equipo:** snapshots fechados de modelo, BIOS, build, drivers, RAM, almacenamiento, energía y ambiente; comparación entre fechas.
- **Resultados y corridas:** A/B, unidad, métrica, archivos originales, exclusiones justificadas y gráficos derivados.
- **Aprendizaje:** concepto comprendido, explicación en palabras propias, dificultad, error frecuente, pista que destrabó y descubrimiento.
- **Competencias y evaluaciones:** intentos, criterios, evidencia, fecha de demostración y próxima réplica.
- **Observaciones y conclusiones:** hipótesis viva/descartada, decisión mantener/revertir/abstenerse y alcance.
- **Notas libres vinculadas** a unidad/laboratorio/concepto, con etiquetas y búsqueda; línea temporal de evolución.

Plantillas breves: “Antes creía… / Ahora puedo explicar… / La evidencia que lo sostiene… / Todavía no puedo concluir…”.

### 10.2 Persistencia y privacidad

- **IndexedDB local** nuevo para perfil, progreso, intentos, competencias, historial y metadatos (`evo.tomo01.learning.v2`); APIs nativas del navegador, sin Firebase ni servicios externos.
- **Adaptador v1 no destructivo:** lee `evo.tomo01.magazine.v1.*`, muestra vista previa de importación y escribe una copia v2. No borra v1 automáticamente; rollback y reimportación idempotente.
- Evidencias: por defecto se guarda **referencia + SHA-256 calculado localmente + notas**, no se sube el archivo. Guardar blobs en IndexedDB será opcional, con indicador de cuota y borrado individual.
- Web Crypto para hashes; `BroadcastChannel` + evento compatible para sincronizar pestañas; fallback en memoria con aviso de exportación si el navegador bloquea almacenamiento.
- Minimización: advertencia y redacción previa de usuario, ruta, serial, IP/MAC o minidump. Ningún campo sensible se exige para aprobar.
- Exportación versionada JSON + CSV (UTF-8, CRLF, escaping y defensa contra fórmulas); paquete ZIP opcional con manifiesto usando el `jszip` ya presente. Importación con validación de esquema, tamaño y previsualización de fusión sin pisar historial.
- HTML offline autocontenido de sólo lectura: incluye páginas y snapshot de progreso/bitácora elegido; el PDF público siempre sale vacío. “Imprimir con mis datos” permanece como acción explícita separada.
- Prueba de privacidad automatizada: cero requests de red generados por leer, practicar, evaluar, guardar progreso o abrir bitácora.

---

## 11. Propuesta editorial y visual AAA

### 11.1 Lenguaje visual

- **Paleta funcional:** negro/grafito para arquitectura y autoridad; amarillo EVO para acción/decisión; azul eléctrico para datos/enlaces; verde para evidencia validada; coral para riesgo/límite. Papel cálido en hojas de trabajo. Todo estado incluye texto/icono/forma, nunca sólo color.
- **Tipografía:** Epilogue (titulares y cifras editoriales), Plus Jakarta Sans (lectura), JetBrains Mono (código/unidades). Cuerpo A4 objetivo 10,5–11,5 px CSS en caja de 96 dpi según densidad, con prueba física de legibilidad; móvil con reflow real y cuerpo mayor.
- **Ritmo:** alternar spreads oscuros de apertura/síntesis, páginas claras de práctica y dossiers de datos. Sin bloques largos de prosa sin propósito visual.

### 11.2 Ocho familias de composición, un mismo contrato semántico

1. **Tapa / manifiesto:** impacto visual y promesa de método.
2. **Apertura de etapa/módulo:** pregunta guía, mapa de dependencias, meta y evidencia final.
3. **Unidad de campo:** explicación llana + foto/SVG + práctica breve; variantes horizontal, vertical y spread.
4. **Atlas documental:** fotografía real con llamadas numeradas y “qué se puede / no se puede deducir”.
5. **Banco de datos:** series, fórmulas, calculadora o simulación visual.
6. **Pliego de laboratorio:** A = preparación/ejecución; B = análisis/registro/rúbrica; modalidad visible.
7. **Expediente mito / diagnóstico:** claim amarillo, evidencia azul, hipótesis rivales y veredicto condicionado.
8. **Evaluación y aparato crítico:** espacio real para escribir, rúbricas, índices y fuentes legibles.

El riel de 7 acciones (`Aprender…Avanzar`) será un indicador discreto de orientación, no siete cajas repetidas en cada página.

### 11.3 Fotografía documental

**Conservar y reubicar las 13 obras actuales:** desktop histórico, Framework 13, Mini PC, Ryzen 5600X, DDR4 y DDR5 SO-DIMM, GTX 780 PCB, AM5, HDD abierto, NVMe 980 PRO, PSU exterior, heatpipe y Wraith Spire. Cada una explicará una geometría concreta; las históricas conservarán rótulo temporal.

Mejoras previstas en Fase 2:

1. Regenerar Framework, desktop y DDR4 desde sus másters de alta resolución ya identificados (2869×2160, 3597×4154 y 3574×1773) en vez de vistas de 960 px; no upscaling.
2. Regenerar Wraith desde máster 2400×1800 si la caja lo requiere; reencuadrar PSU o reemplazarla por una vista de mayor resolución compatible.
3. Incorporar **hasta 5 piezas nuevas sólo si su licencia/origen quedan verificados**: UDIMM desktop DDR4/DDR5, SSD SATA real, motherboard completa para VRM/I/O/lanes, PSU ATX estándar exterior/etiqueta/conectores y una vista real útil de silicio/iGPU. Si falta una pieza documental legítima, se usará diagrama original rotulado, jamás una imagen generada haciéndose pasar por foto.
4. Mantener manifiesto de dimensiones/bytes/SHA, autor, licencia, modificaciones y PPP efectivo por caja. Objetivo para cajas grandes nuevas: ≥250 PPP cuando el original lo permita; limitaciones explícitas, sin promesa falsa de 300 PPP global.

### 11.4 Diagramación original

Se conservan y revisan los **29 SVG** actuales. Se proponen **11 nuevos** ligados a brechas concretas (**40 totales planificados**):

1. Sistema entrada→proceso→memoria→salida (U01).
2. Nibble binario↔hexadecimal manipulable (U02).
3. Reglas SI/IEC y bits/s↔bytes/s (U03).
4. Localidad secuencial vs pointer chase (U11).
5. Entrenamiento DDR y estados JEDEC/perfil (U17).
6. Cadena sensor→contador→log→estadístico→afirmación (U44).
7. Línea temporal ABBA, warm-up y deriva (U46).
8. Escala de fuerza de evidencia / correlación vs atribución (U45/U59).
9. Mapa de dependencias de las 20 competencias (P006).
10. Panel temporal multi-fuente síntoma/DPC/memoria/eventos (U59–U60).
11. Presupuesto integral de upgrade y recuperación (U70).

Todo SVG tendrá título, descripción, unidades, clase epistémica, markers aislados y validación de texto dentro de viewBox y nodo.

### 11.5 Accesibilidad y responsive

- Objetivo **WCAG 2.2 AA** en las nuevas interacciones: teclado completo, foco visible/restaurado, nombres accesibles, `aria-live` no ruidoso, reduced motion, contraste y objetivos táctiles ≥44 px en móvil.
- Móvil 390 px: una columna, glosarios/pistas con disclosures, tablas transformadas en tarjetas cuando mejore comprensión, código con scroll contenido y campos apilados.
- Impresión: disclosures esenciales expandidos o convertidos en bloques estáticos; URLs/IDs de fuente visibles; ningún conocimiento esencial existe sólo en hover o animación.

---

## 12. Trazabilidad: páginas existentes, reorganizadas y nuevas

### 12.1 Destino de los 46 folios legacy

Los 46 números legacy seguirán resolviendo una única vez cuando no exista `?p=`. Al fusionarse páginas, se preserva el ID antiguo como alias al destino canónico y fragmento.

| Legacy | Nuevo destino | Legacy | Nuevo destino |
|---:|---|---:|---|
| 01 | P001 portada | 24 | P076 apertura M09 Windows |
| 02 | P002 manifiesto | 25 | P137 `L04/A` |
| 03 | P003 pacto + chequeo entrada | 26 | P167 `M06/A` |
| 04 | P004 método/ciclo EVO | 27 | P084 `L05/A` |
| 05 | P017 `L01/A` | 28 | P083 U43 arranque (profundización U60) |
| 06 | P007 bitácora/soberanía | 29 | P154 `L06/A` |
| 07 | P008 índice I | 30 | P079 U40 procesos/vistas |
| 08 | P022 U07 topología | 31 | P153 U63 segundo plano |
| 09 | P042 `M01/A` | 32 | P156 U64 servicios |
| 10 | P019 apertura M02 identidad | 33 | P157 `L07/A` |
| 11 | P025 U09 especificaciones | 34 | P159 U65 tareas |
| 12 | P026 `L02/A` | 35 | P160 U66 temporales |
| 13 | P151 `M02/A` | 36 | P161 U67 WinSxS/DISM |
| 14 | P025 U09 ficha identidad + continuación `L02` | 37 | P165 U69 micro-tweaks |
| 15 | P022 U07 recorrido del dato | 38 | P171 `L08/A` |
| 16 | P024 U08 latencia/ancho | 39 | P133 apertura M13 diagnóstico |
| 17 | P121 `M03/A` | 40 | P134 U57 árbol forense |
| 18 | P096 apertura M11 frames | 41 | P139 `M07/A` |
| 19 | P103 `L03/A` | 42 | P088 apertura M10 método científico |
| 20 | P107 `M04/A` | 43 | P094 `L09/A` |
| 21 | P069 apertura M08 límites | 44 | P163 `M08/A` |
| 22 | P073 U36 tres muros | 45 | P190 fuentes I (índice completo desde P184) |
| 23 | P129 `M05/A` | 46 | P196 contraportada |

### 12.2 Reubicación del borrador local de 140 páginas

| Origen local | Reutilización en el nuevo diseño |
|---|---|
| P001–P010 · apertura | P001–P010 + M01/M02; `L01` pasa a P017–P018 tras preparación mínima |
| P011–P021 · fundamentos | U01–U09 y `L02`; binario/unidades/capas se convierten en unidades activas |
| P022–P031 · CPU | M03; boost→U36; CPU-bound→U50/U52; `L10`→M12; `M02`→M14 tras scheduler y método |
| P032–P041 · RAM | M04 + U41; `M01` se hace guiado documental; `L11`→M12 como desafío |
| P042–P052 · GPU | M05 + M06 U22/U27; `M03/L12`→M12; shaders/latencia conectan con U49–U50 |
| P053–P060 · motherboard | M06 + U70; `L13` conserva modalidad guiada |
| P061–P068 · almacenamiento | M07 + U44/U55; `L14`→M12 después de instrumentación/método |
| P069–P080 · energía/calor | M08 + M12 (`L15/M05`) + M14 (`M08`) |
| P081–P108 · Windows | M09 (funcionamiento/retorno), M13 (DPC/memoria/diagnóstico) y M14 (dossier reversible en 9 unidades) |
| P109–P118 · gaming | M11 + U50/U52; `L17` antecede a interpretación avanzada con dataset de práctica |
| P119–P126 · diagnóstico | M13 + M14; árbol y playbooks se convierten en casos evaluables |
| P127–P133 · método/capstone/glosario | Método y `L09` avanzan a M10; estadística aplicada queda en M10/M11; capstone→M15; glosario→P188–P189 + glosas |
| P134–P140 · aparato | P182–P196 con pasaporte, historial, índices, fuentes y créditos ampliados |

### 12.3 Aparato crítico · P182–P196

| Página(s) | Contenido |
|---|---|
| 182–183 | Pasaporte imprimible de competencias, historial de evidencias y calendario de repaso/réplicas |
| 184 | Índice de 26 protocolos por modalidad, riesgo, plataforma y competencia |
| 185 | Índice de comandos, privilegios, escritura y reversión en dos columnas |
| 186–187 | Índice de conceptos A–Z y rutas síntoma→concepto→prueba |
| 188–189 | Glosario técnico A–M / N–Z con remisiones a unidad de primera aparición |
| 190–193 | Fuentes I–IV: registro completo actualizado; hardware + metodología + aprendizaje/accesibilidad |
| 194 | Créditos de fotografías, obras derivadas y PPP/cajas |
| 195 | Créditos SVG, tipografías, licencias, colofón y control de cambios editorial |
| 196 | Contraportada · **NO LO CREAS. COMPRUÉBALO.** |

---

## 13. Arquitectura técnica y dependencias necesarias (Fase 2)

### 13.1 Módulos previstos dentro del alcance Tomo 01

| Pieza | Responsabilidad propuesta |
|---|---|
| `tomo01/learning/types.ts` | `LearningUnit`, `Concept`, `Assessment`, `Competency`, `LabModality`, estados y rúbricas |
| `tomo01/learning/units/*.ts` | 73 unidades con contenido esencial, actividad, check, pistas, variante, fuentes y trazabilidad |
| `tomo01/learning/concepts.ts` | Taxonomía, glosario, grafo DAG de prerrequisitos y alias |
| `tomo01/learning/competencies.ts` | 20 competencias, reglas de nivel y criterios verificables |
| `tomo01/learning/assessments.ts` | Banco versionado, claves razonadas, E1–E7 y rúbricas |
| `tomo01/learning/learningStore.ts` | IndexedDB, eventos revisionados, intentos, cuota/fallback y sincronización |
| `tomo01/evidenceStore.ts` | Se conserva como adaptador v1/exportador compatible; migración explícita no destructiva |
| `tomo01/UnitPrimitives.tsx` | Glosa, demo, práctica, check, pistas, solución, refuerzo y skill/next accesibles |
| `tomo01/LearningDrawer.tsx` | Ruta, progreso, evaluaciones, competencias, evidencias, historial y backup |
| `tomo01/ConceptNavigator.tsx` | Búsqueda/filtros/grafo y navegación por síntoma/herramienta |
| `curriculum.ts` / `content.ts` | Secuencia derivada de etapas→módulos→unidades/labs/evaluaciones; mapa de 140 IDs y 46 folios |
| `LabProtocol.tsx` | Modalidad, explicación por paso, ejemplo rotulado, criterios y rúbrica |
| `EvoMagazineView.tsx` | Integración acotada de ruta/progreso/nav; mantiene modos de lectura e impresión |
| `offlineExport.ts` | Stack completo + snapshot elegido, anchors `001…196`, cero dependencias externas |
| QA existente | Contratos pedagógicos/DAG, store/migración, interacciones, 196 A4 y preflight parametrizado |

### 13.2 Dependencias

- **Sin nuevas dependencias runtime para el núcleo:** React + IndexedDB + Web Crypto + Blob/URL + BroadcastChannel.
- `jszip` ya existe en el repositorio; sólo se utilizará para paquete opcional de evidencias.
- Tooling existente: TypeScript, esbuild, Playwright/Chromium, PyMuPDF/Pillow para preflight.
- No se incorporan cuentas, analítica, pagos, Firebase, llamadas a IA ni backend para progreso/bitácora.
- Antes de renderizar 196 páginas interactivas se medirá memoria/scroll en móvil. Cualquier `content-visibility` o carga diferida deberá desactivarse antes de imprimir/exportar y demostrar que no rompe anchors, búsqueda ni QA.

### 13.3 Fuentes y auditoría documental

- Conservar los 60 IDs actuales y revisar vigencia, URL, versión y alcance al corte editorial; NVMe ya figura como 2.4 en el borrador.
- Añadir fuentes primarias/reconocidas para aprendizaje (práctica de recuperación, ejemplos resueltos, carga cognitiva/espaciado), incertidumbre de medición y WCAG 2.2. Se incorporarán al registro sólo tras verificar ficha/DOI/URL; no se cuentan todavía como referencias validadas.
- Registro de decisión editorial para toda corrección técnica: afirmación anterior, problema, fuente, redacción nueva y páginas/unidades afectadas.

---

## 14. Plan de ejecución posterior a la aprobación

### Fase 2 · Implementación por capas verificables

1. **Congelar trazabilidad:** fixtures de los 46 folios y 140 IDs, respaldo baseline y catálogo de contenido origen→destino. Nada se elimina.
2. **Contratos y piloto vertical:** tipos + validador DAG + U03 (cálculo), U41 (técnica visual), `L01` (guiado), `L17` (dataset/CSV) y E3 (evaluación) para fijar el lenguaje común antes de producir las 73.
3. **Reescritura curricular:** M01–M15 con glosas, ejemplos, visuales, prácticas, variantes y conexiones; auditoría de carga conceptual por unidad.
4. **Laboratorios y evaluaciones:** 26 protocolos ampliados, datasets con procedencia/rótulo, E1–E7 y rúbricas.
5. **Progreso y bitácora v2:** IndexedDB, migración v1, historial, competencias, backup/importación y panel educativo.
6. **Sistema visual:** 8 familias, 40 SVG planificados, fotos de alta resolución/nuevas licencias, responsive e impresión.
7. **Integración A4/offline:** matriz derivada, bookmarks/enlaces/aliases, PDF vacío e impresión con datos.

### Fase 3 · Validación obligatoria

**Pedagogía automatizada + revisión humana**
- DAG sin ciclos ni referencias futuras obligatorias; cada laboratorio declara unidades ya disponibles.
- Las 73 unidades tienen A–M, actividad, 3 pistas, solución, refuerzo, desafío, competencia y fuente.
- Ningún término central aparece sin glosa/primera introducción; auditoría de densidad de conceptos nuevos.
- Trazabilidad 100 % de párrafos/tablas/comandos/imágenes de 46+140 páginas: usado, fusionado con alias o archivado con autorización.
- Revisión humana de continuidad por perfiles: principiante absoluto, intermedio y avanzado; prueba de lectura en voz alta de instrucciones y criterios.

**Rigor técnico**
- Fuentes cruzadas y comandos revisados; cálculos probados con casos par/impar, cero, negativos/unidades.
- Datasets con semilla/procedencia y rótulo; cero benchmarks atribuidos a hardware real sin archivo original.
- `physicalWindowsHardwareValidated: false` mientras no exista ejecución física documentada; sintaxis válida no equivale a prueba física.

**Software, privacidad y accesibilidad**
- TypeScript/build y suites existentes + contratos de aprendizaje, dominio de medianas/percentiles/rúbricas y niveles inmunes a clics.
- Migración v1 idempotente, rollback, corrupción de importación, cuota, multi-pestaña, CSV injection, XSS y cero requests de progreso.
- Playwright: hints/variantes/reintentos, pasaporte, historial, concept nav, single/spread/continuous, deep links y 46/140 aliases.
- Viewports 390/768/1440/1680/1920 px, teclado, foco, reduced motion, contraste y lector de pantalla por semántica.
- Cero overflow DOM incluyendo `span`, SVG y tablas; 0 errores consola/red; offline `file://` completo y readonly.

**PDF e imagen**
- Preflight parametrizado al total derivado (plan base 196): A4 exactos, tags, bookmark único por página, texto idéntico, enlaces internos/URI, cero U+FFFD/cortes/intrusiones y sangrados decorativos independientes validados.
- Todas las planillas y respuestas del lector vacías en PDF público; claves pedagógicas estáticas presentes sin datos personales.
- Render de todas las páginas, contact sheets + inspección a tamaño real de páginas densas; comparación visual MAD y PPP por caja fotográfica.
- Publicación transaccional sólo tras cero fallos, revisión visual y suite completa contra los públicos.

### Fase 4 · Informe de entrega

Incluirá diagnóstico cerrado, índice y total definitivo, mapa de 20 competencias, 73 unidades, 26 laboratorios por modalidad, 106 verificaciones, funcionalidades, inventario visual/fuentes, pruebas con resultados, límites físicos pendientes, archivos modificados y confirmación de alcance.

---

## 15. Criterios de aceptación de este diseño y decisiones para aprobar

La propuesta está diseñada para que el lector pueda comprobar en cada unidad **qué aprendió, qué hizo, con qué evidencia y qué le falta reforzar**, mientras el lector avanzado conserva mecanismos, herramientas y límites reales.

Para autorizar Fase 2 se solicita aprobación explícita de cuatro decisiones:

1. **Arquitectura y paginación derivada:** 7 etapas, 15 módulos, 73 unidades, 26 pliegos, 7 evaluaciones y mapa base de **196 A4** (ajustable sólo por necesidad pedagógica documentada, nunca por relleno).
2. **Regla de competencias:** niveles otorgados por evidencia + rúbrica + transferencia; distinción visible entre leído/practicado/evaluado/demostrado y carácter local no certificante.
3. **Persistencia privada:** IndexedDB local v2, historial revisionado, importación no destructiva de bitácora v1, evidencias locales por hash/blob opcional y sin nube/cuenta.
4. **Plan editorial y técnico:** reordenar método/medición antes de investigaciones, conservar IDs con aliases y anchors físicos de tres dígitos, ampliar a 40 SVG y mejorar/registrar fotografías reales sin upscaling.

**Estado de compuerta:** `FASE 1 LISTA PARA REVISIÓN · FASE 2 NO AUTORIZADA TODAVÍA`.
