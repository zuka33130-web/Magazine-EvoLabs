import type { EditorialBlock, Tomo01PageDefinition } from './types';

const Y = '#FFE600';
const C = '#5DE4FF';
const G = '#84F28F';
const R = '#FF8C6B';

const read = (title: string, code: string, explanation: string): EditorialBlock => ({
  type: 'command', span: 12,
  command: { title, code, explanation, privilege: 'Usuario estándar', mode: 'Solo lectura' },
});

const page = (definition: Omit<Tomo01PageDefinition, 'accent'> & { accent?: string }): Tomo01PageDefinition => ({ accent: Y, ...definition });

export const TOMO01_PAGES: Tomo01PageDefinition[] = [
  page({ number: 1, navTitle: 'Portada · Conocé tu PC', section: 'APERTURA', eyebrow: 'EDICIÓN COLECCIONABLE · TOMO 01 · 2026', title: 'CONOCÉ TU PC', kind: 'cover', theme: 'dark', subtitle: 'Del mito a la medición', lead: 'NO LO CREAS. COMPRUÉBALO.' }),

  page({
    number: 2, navTitle: 'Manifiesto · No lo creas', section: 'APERTURA', eyebrow: 'MANIFIESTO EVO', title: 'Tu PC no necesita fe. Necesita evidencia.', subtitle: 'Una publicación para leer con una consola abierta y una bitácora al lado.', kind: 'manifesto', theme: 'dark', layout: 'editorial', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'prose', span: 7, dropCap: true, paragraphs: [
        'La cultura PC repite recetas como si todos los equipos fueran iguales. Pero una notebook con memoria soldada, una Mini PC limitada por potencia y una torre ATX con cuatro ranuras no comparten el mismo cuello de botella, ni el mismo margen térmico, ni las mismas opciones de reparación.',
        'Este tomo no promete transformar una plataforma con un toggle. Enseña a identificar qué dato proviene de una especificación, cuál es un cálculo, cuál es un ejemplo para entender y cuál salió de tu propia medición. La frase “se siente más rápido” puede ser una observación útil; nunca reemplaza una escena comparable y una unidad.',
      ] },
      { type: 'callout', span: 5, tone: 'yellow', label: 'PROMESA EDITORIAL', title: 'NO LO CREAS. COMPRUÉBALO.', text: 'Ningún laboratorio trae un resultado prefijado. Si las corridas se superponen, eso es variación. Si B rompe algo, eso es regresión. Si faltan controles, queda INCONCLUSO.' },
      { type: 'cards', span: 12, items: [
        { meta: '01 · SOBERANÍA', title: 'Tu dato, tu máquina', text: 'Los comandos de consulta muestran su privilegio y alcance. La bitácora vive en tu navegador y se exporta sin cuenta ni servidor.' },
        { meta: '02 · PROPORCIÓN', title: 'Una variable, un reclamo', text: 'No atribuimos FPS a GB liberados ni a un conteo de procesos. Cada intervención responde a una métrica y a una hipótesis concreta.' },
        { meta: '03 · RETORNO', title: 'Antes de tocar, volver', text: 'Todo cambio incluye condición A, controles, guardrails y reversión. Punto de restauración no equivale a backup de tus archivos.' },
      ] },
      { type: 'photo', span: 12, asset: 'laptop', caption: 'Una notebook real expone la premisa del tomo: batería, heatpipe, blower, placa, SO-DIMM y M.2 comparten un volumen finito; no es una torre reducida.', fit: 'cover', position: 'center 44%', ratio: '21 / 7' },
      { type: 'notebook', span: 12, title: 'Una ruta conectada con EVO Academy', text: 'La revista es el mapa impreso/digital. Academy ofrece módulos interactivos y simulaciones declaradas; la validación física sólo se acredita cuando existe evidencia real admisible.' },
    ],
  }),

  page({
    number: 3, navTitle: 'Pacto · Dos velocidades', section: 'APERTURA', eyebrow: 'PACTO CON EL LECTOR', title: 'Leé en 20 minutos. Investigá durante semanas.', subtitle: 'Una ruta de orientación y una ruta de laboratorio sobre el mismo sistema.', kind: 'article', theme: 'light', accent: C, layout: 'technical', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'table', span: 7, title: 'Una ruta, dos profundidades', headers: ['Si tenés…', 'Recorrido', 'Salida verificable'], rows: [
        ['20 minutos', 'Pág. 3 → 7 → 40', 'Síntoma acotado y primera hipótesis'],
        ['Una tarde', 'Pág. 5 → 12 → 29 → 43', 'Baseline + una variable comparada'],
        ['Un fin de semana', '8 mitos + dossier 27–38', 'Matriz de cambios y reversión'],
        ['Ruta completa', '46 páginas + Academy', 'Expediente propio, no receta copiada'],
      ] },
      { type: 'callout', span: 5, tone: 'blue', label: 'ANTES DE EMPEZAR', title: 'Declará qué querés resolver', text: '“Mi PC va lenta” no es medible. “Al entrar a una zona nueva aparecen pausas >100 ms tras cerrar Chrome” sí permite elegir instrumento y controles.' },
      { type: 'steps', span: 12, title: 'Cuatro reglas que no se negocian', items: [
        { title: 'Proporcionalidad', text: 'No abrís UEFI para un problema de una app que sólo ocurre desconectado del cargador. Empezá por el instrumento menos invasivo.' },
        { title: 'No falsos ceros', text: 'Un campo vacío o ConfiguredClockSpeed=0 es UNKNOWN. No se convierte en “0 MHz”, “0 GB libres” ni “salud perfecta”.' },
        { title: 'Separación de fuentes', text: 'CIM/SMBIOS declara datos del firmware; UEFI configura; HWiNFO muestrea sensores; PresentMon observa presentación; LDAT mide extremo a extremo.' },
        { title: 'Plataforma explícita', text: 'Intel híbrido, AMD CCD/X3D, iGPU/dGPU, DDR4/DDR5, HDD/SATA/NVMe y 8/16/32 GB pueden invertir una conclusión.' },
      ] },
      { type: 'fields', span: 12, title: 'Definí tu caso antes de elegir herramienta', description: 'Esta entrada alimenta tu bitácora local y la Prueba cero.', columns: 2, fields: [
        { id: 'intake.symptom', label: 'Síntoma observable + timestamp', placeholder: 'Qué ocurre, cuándo y durante cuánto' },
        { id: 'intake.scene', label: 'Escena / app / build', placeholder: 'Ruta repetible, no “uso normal”' },
        { id: 'intake.metric', label: 'Métrica primaria + unidad', placeholder: 'P99 ms · s hasta interactivo · GiB' },
        { id: 'intake.repro', label: 'Frecuencia de reproducción', placeholder: '3/3 · intermitente · desconocida' },
      ] },
      { type: 'callout', span: 12, tone: 'red', label: 'LÍMITE DE SEGURIDAD', text: 'No deshabilites actualizaciones de seguridad, Defender, BitLocker ni servicios críticos para “medir FPS”. Un benchmark no justifica perder protección o datos.' },
    ],
  }),

  page({
    number: 4, navTitle: 'Método EVO · Evidencia', section: 'APERTURA', eyebrow: 'MÉTODO · CADENA DE CUSTODIA', title: 'De una sospecha a una conclusión defendible.', subtitle: 'Siete pasos; ningún atajo convierte correlación en causa.', kind: 'article', theme: 'dark', accent: G, layout: 'editorial', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'method', caption: 'El bucle se reinicia si cambia el driver, el ambiente, la escena o el hardware.' },
      { type: 'prose', span: 6, title: 'La dispersión también es información', paragraphs: [
        'Un solo número esconde si el equipo fue estable. Registramos mediana, mínimo–máximo y la serie original. El coeficiente de variación puede orientar en métricas positivas, pero no sustituye mirar la distribución ni funciona igual alrededor de una media cero.',
        'Seis corridas cruzadas son un punto de partida práctico para este tomo, no una ley estadística. Si la escena varía mucho, hacen falta más repeticiones o una duración mayor; si el efecto es diminuto y sin utilidad práctica, medir mejor no lo vuelve importante.',
      ] },
      { type: 'cards', span: 6, items: [
        { meta: 'A1 B1 B2 A2 A3 B3', title: 'Cruzá el orden', text: 'Alternar condiciones ayuda a detectar calentamiento progresivo, reloj ambiental o caché que sesgaría un bloque AAA/BBB.', tone: 'green' },
        { meta: 'SEGUNDA SESIÓN', title: 'Replicá', text: 'Una mejora sólida sobrevive a otro arranque y otra ventana. Si sólo aparece una vez, clasificá antes de recomendar.', tone: 'blue' },
        { meta: 'GUARDRAILS', title: 'Medí el costo', text: 'Temperatura, potencia, ruido, estabilidad y funciones forman parte del resultado, no una nota al pie opcional.', tone: 'yellow' },
      ] },
      { type: 'fields', span: 12, title: 'Pre-registro mínimo del experimento', columns: 2, fields: [
        { id: 'method.hypothesis', label: 'Si cambio X, entonces…', placeholder: 'Hipótesis falsable' },
        { id: 'method.variable', label: 'Única variable / condición B', placeholder: 'Qué cambia y qué queda igual' },
        { id: 'method.threshold', label: 'Efecto útil / no-inferioridad', placeholder: 'Definir antes de medir' },
        { id: 'method.guardrail', label: 'Guardrail que invalida el éxito', placeholder: 'Temp · errores · ruido · función' },
      ] },
      { type: 'callout', span: 12, tone: 'green', label: 'CRITERIO DE NO INFERIORIDAD', title: 'Definí antes qué pérdida aceptás', text: 'Ejemplo de protocolo, no umbral universal: para reducir ruido podés aceptar una caída de score menor que la dispersión observada en A, siempre que no aparezca throttling ni errores. Escribí ese criterio antes de ver B.' },
    ],
  }),

  page({ number: 5, navTitle: 'EVO‑L01 · Prueba cero', section: 'MÉTODO', eyebrow: 'LABORATORIO FUNDACIONAL · 01', title: 'Prueba cero', kind: 'lab', theme: 'light', accent: G, layout: 'worksheet', labId: 'EVO-L01' }),

  page({
    number: 6, navTitle: 'Sistema EVO · Soberanía', section: 'APERTURA', eyebrow: 'CÓMO LEER ESTE TOMO', title: 'Un archivo vivo. Sin telemetría escondida.', subtitle: 'Papel, navegador y Academy cumplen funciones distintas.', kind: 'article', theme: 'dark', accent: C, layout: 'grid', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'cards', span: 12, items: [
        { meta: 'CAPA 01 · REVISTA', title: 'Pensar y anotar', text: '46 páginas A4 para lectura secuencial, consulta aleatoria y registro manual. El PDF editorial conserva enlaces y diagramas vectoriales.' },
        { meta: 'CAPA 02 · NAVEGADOR', title: 'Escribir y calcular', text: 'Los campos guardan tus valores localmente. La matriz calcula medianas y rangos; jamás inventa telemetría ni decide causalidad por vos.' },
        { meta: 'CAPA 03 · WINDOWS', title: 'Observar y comprobar', text: 'PowerShell, UEFI, PresentMon, HWiNFO, WPR/WPA y herramientas de laboratorio corren en tu equipo, fuera del sandbox web.' },
      ] },
      { type: 'table', span: 7, title: 'Leyenda epistémica', headers: ['Etiqueta', 'Qué significa', 'Qué no significa'], rows: [
        ['NORMA / FUENTE', 'Definición o capacidad documentada', 'Que tu SKU la implemente'],
        ['CÁLCULO DERIVADO', 'Aritmética explícita con supuestos', 'Benchmark ni throughput sostenido'],
        ['ESCENARIO ILUSTRATIVO', 'Ejemplo construido para razonar', 'Captura de una PC real'],
        ['MEDICIÓN DEL LECTOR', 'Dato que completás con protocolo', 'Acreditación automática'],
        ['RECOMENDACIÓN EVO', 'Criterio operativo prudente', 'Resultado garantizado'],
      ], compact: true },
      { type: 'callout', span: 5, tone: 'blue', label: 'PRIVACIDAD', title: 'Exportá antes de limpiar', text: 'La bitácora usa localStorage del origen actual. Borrar datos del sitio o cambiar de navegador puede vaciarla. Descargá JSON/CSV desde el botón Bitácora.' },
      { type: 'steps', span: 12, title: 'Flujo de custodia recomendado', items: [
        { title: 'Guardá el original', text: 'CSV/JSON/captura sin editar, con fecha y build.' },
        { title: 'Completá la revista', text: 'Valores normalizados y unidad explícita.' },
        { title: 'Exportá tu bitácora', text: 'JSON para archivo completo; CSV para planilla.' },
        { title: 'Generá tu A4', text: 'PDF editorial limpio o impresión con tus datos.' },
      ] },
      { type: 'notebook', span: 12, title: 'Tu bitácora acompaña las 46 páginas', text: 'Podés abrirla en cualquier momento, exportarla e imprimir el tomo con los campos que hayas completado.' },
    ],
  }),

  page({ number: 7, navTitle: 'Índice · 46 páginas', section: 'APERTURA', eyebrow: 'SUMARIO COMPLETO', title: 'Mapa del tomo', subtitle: 'Siete capítulos · ocho expedientes de mito · nueve laboratorios · un dossier reversible.', kind: 'index', theme: 'light', accent: Y, layout: 'technical' }),

  page({
    number: 8, navTitle: 'Topología · El mapa real', section: 'FUNDAMENTOS', eyebrow: 'ANATOMÍA · ANTES DE ABRIR LA CONSOLA', title: 'Las piezas no flotan: están conectadas por rutas concretas.', subtitle: 'Socket, chipset, memoria y PCIe cambian de nombre y de límite según la plataforma.', kind: 'article', theme: 'dark', accent: C, layout: 'grid', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'photo', span: 5, asset: 'laptop', caption: 'Interior de Framework Laptop 13 AMD (2023): placa, SO‑DIMM, M.2 y refrigeración integradas. No representa toda notebook.', fit: 'contain', ratio: '4 / 3' },
      { type: 'prose', span: 7, title: 'La caja dice poco; el mapa dice más', paragraphs: [
        'Un CPU Ryzen o Core no garantiza por sí solo cuántos carriles llegan a cada ranura M.2, qué switch comparte ancho de banda ni si la GPU externa usa x16 o menos. CPU, chipset, switch/bridge y firmware forman una topología específica de placa.',
        'En una notebook o Mini PC, el diseño térmico y el presupuesto de potencia pueden pesar más que la cifra máxima del folleto. En una torre, una ranura físicamente x16 puede estar cableada x8 o x4, o compartir líneas con almacenamiento. El manual de la revisión exacta es una fuente primaria.',
      ] },
      { type: 'diagram', span: 12, diagram: 'topology', caption: 'Mapa conceptual: verificá si cada enlace nace del CPU o del chipset en tu motherboard/equipo.' },
      { type: 'callout', span: 7, tone: 'yellow', label: 'NO CONFUNDIR', title: 'Generación ≠ tasa efectiva', text: 'PCIe 4.0 x4 describe una capacidad de enlace. GPU‑Z/HWiNFO pueden mostrar estado idle reducido; verificá ancho y generación bajo carga y con bifurcación/ranuras pobladas.' },
      { type: 'photo', span: 5, asset: 'socket', caption: 'Detalle editorial del socket AM5 LGA abierto: los contactos están en el socket. Fuente completa sin recorte en el crédito.', fit: 'cover', position: 'center 53%', ratio: '16 / 10' },
    ],
  }),

  page({ number: 9, navTitle: 'EVO‑M01 · Slots de RAM', section: 'MITOS', eyebrow: 'EXPEDIENTE DE MITO · 01 / 08', title: 'Slots de RAM', kind: 'lab', theme: 'light', accent: Y, layout: 'worksheet', labId: 'EVO-M01' }),

  page({
    number: 10, navTitle: 'Capítulo I · Identidad', section: 'CAPÍTULO I', eyebrow: 'CAPÍTULO 01 · INVENTARIO', title: '¿Qué PC tenés realmente?', kind: 'chapter', theme: 'dark', accent: Y,
    chapter: {
      number: '01', question: '¿Lo que compraste coincide con lo que el firmware, el bus y la carga dicen que está activo?', visual: 'ram',
      stats: [
        { label: 'CAPACIDAD', value: 'GiB ≠ GB', note: '2³⁰ bytes vs 10⁹ bytes' },
        { label: 'TASA', value: 'MT/s', note: 'No equivale a reloj MHz' },
        { label: 'CANAL', value: 'Activo', note: 'No se deduce por sumar módulos' },
      ],
      paragraphs: ['Una etiqueta comercial resume una intención; un inventario riguroso separa capacidad, configuración y comportamiento bajo carga.', 'El objetivo no es coleccionar capturas: es construir una identidad suficiente para elegir pruebas válidas.'],
    },
  }),

  page({
    number: 11, navTitle: 'Cap. I · Trampas comerciales', section: 'CAPÍTULO I', eyebrow: '01 · LECTURA CRÍTICA DE ESPECIFICACIONES', title: 'Cuatro cifras que parecen completas y no lo son.', subtitle: 'VRAM, NVMe, fuente y RAM requieren contexto antes de comparar.', kind: 'article', theme: 'light', accent: R, layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'cards', span: 12, items: [
        { meta: '01 · “8 GB VRAM”', title: 'Capacidad no es bus ni ancho de banda', text: 'Más VRAM evita ciertos desbordes; no implica saturación PCIe. GPU‑Z/HWiNFO muestran uso del controlador, que también reserva memoria según política.' },
        { meta: '02 · “HASTA 7.000 MB/s”', title: 'Pico secuencial no es tu juego', text: 'Depende de generación/lanes, controlador, temperatura, caché SLC, tamaño y QD. 4K aleatorio y latencia responden a otra parte del patrón.' },
        { meta: '03 · “850 W 80 PLUS”', title: 'Potencia y eficiencia son preguntas distintas', text: '80 PLUS certifica puntos de eficiencia bajo condiciones definidas; no garantiza por sí solo calidad de raíles, transitorios, protecciones ni duración.' },
      ] },
      { type: 'table', span: 7, title: 'RAM: traducir sin inventar', headers: ['Dato', 'Lectura correcta', 'Falta comprobar'], rows: [
        ['2 × 16 GB', 'Dos módulos; 32 GiB si Capacity lo confirma', 'Ranks, canales activos, topología'],
        ['DDR5‑5600', '5600 MT/s nominales del perfil', 'MT/s configurados y estabilidad'],
        ['CL36', 'Latencia CAS en ciclos', 'tRCD/tRP/tRFC y subsistema'],
        ['On‑die ECC', 'Corrige errores internos del chip', 'No equivale a ECC de extremo a extremo'],
      ] },
      { type: 'formula', span: 5, title: 'Techo teórico de DDR5‑5600', expression: '5600 MT/s × 8 B = 44,8 GB/s por canal de 64 bits', explanation: 'Cálculo derivado sin overhead. Un DIMM DDR5 divide ese canal en dos subcanales de 32 bits de datos; dos canales de placa dan 89,6 GB/s teóricos si están activos. No es una medición AIDA.' },
      { type: 'photo', span: 12, asset: 'nvme', caption: 'M.2 2280 describe formato; NVMe describe protocolo; PCIe 4.0 x4 describe enlace. La tasa sostenida exige medir este modelo, su temperatura y el patrón de acceso.', fit: 'contain', ratio: '21 / 6' },
      { type: 'callout', span: 12, tone: 'red', label: 'QLC Y TLC NO SON PORCENTAJES UNIVERSALES', title: 'Preguntá por el patrón, no por una etiqueta aislada', text: 'NAND QLC/TLC, DRAMless con HMB, caché pSLC y controlador cambian la respuesta sostenida. Consultá review del modelo exacto y medí tu patrón; no asignes un % fijo de “caída QLC” a todos los discos.' },
    ],
  }),

  page({ number: 12, navTitle: 'EVO‑L02 · Inventario CIM', section: 'CAPÍTULO I', eyebrow: 'LABORATORIO DE INVENTARIO · 02', title: 'Inventario CIM', kind: 'lab', theme: 'light', accent: C, layout: 'worksheet', labId: 'EVO-L02' }),

  page({ number: 13, navTitle: 'EVO‑M02 · Núcleos MSConfig', section: 'MITOS', eyebrow: 'EXPEDIENTE DE MITO · 02 / 08', title: 'Núcleos en MSConfig', kind: 'lab', theme: 'light', accent: Y, layout: 'worksheet', labId: 'EVO-M02' }),

  page({
    number: 14, navTitle: 'Cap. I · Ficha forense', section: 'CAPÍTULO I', eyebrow: 'PLANILLA DE TRABAJO · IDENTIDAD DEL EQUIPO', title: 'Tu PC en una página, sin supuestos.', subtitle: 'Completá desde CIM + UEFI/manual + herramienta bajo carga. Cada celda indica su origen.', kind: 'article', theme: 'light', accent: G, layout: 'worksheet', evidence: 'MEDICIÓN DEL LECTOR',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'ram-channels', caption: 'DDR4 y DDR5 no dibujan igual sus canales; confirmá el modo activo con herramienta específica.' },
      { type: 'fields', span: 12, title: 'Identidad declarada y verificada', description: 'Usá UNKNOWN cuando el proveedor no informe el campo. Guardado local.', columns: 3, fields: [
        { id: 'ficha.model', label: 'Marca / modelo / revisión', placeholder: 'Exacto, no “PC gamer”' },
        { id: 'ficha.form', label: 'Form factor / chasis', placeholder: 'ATX · ITX · Mini PC · notebook' },
        { id: 'ficha.cpu', label: 'CPU / SKU', placeholder: 'Según CIM + caja' },
        { id: 'ficha.gpu', label: 'GPU / driver', placeholder: 'iGPU y dGPU por separado' },
        { id: 'ficha.bios', label: 'BIOS / UEFI + fecha', placeholder: 'Versión instalada' },
        { id: 'ficha.os', label: 'Windows / build', placeholder: 'winver + CIM' },
        { id: 'ficha.ram', label: 'RAM instalada (GiB)', placeholder: 'Suma Capacity / 2³⁰' },
        { id: 'ficha.channels', label: 'Canales / modo activo', placeholder: 'Dual · Flex · UNKNOWN' },
        { id: 'ficha.mts', label: 'MT/s + perfil', placeholder: 'JEDEC / XMP / EXPO' },
        { id: 'ficha.storage', label: 'Disco / bus / enlace', placeholder: 'Modelo · NVMe/SATA · Gen x lanes' },
        { id: 'ficha.free', label: 'Espacio libre (GiB)', placeholder: 'Misma unidad A/B' },
        { id: 'ficha.unknown', label: 'Campos UNKNOWN y plan', placeholder: 'Qué falta y cómo confirmarlo', wide: true },
      ] },
      { type: 'photo-grid', span: 12, title: 'Referencias físicas, no equivalencias universales', assets: [
        { id: 'ram', caption: 'SO‑DIMM DDR5‑5600 de 16 GB para notebook; verificá si el equipo admite módulos.' },
        { id: 'nvme', caption: 'SSD M.2 2280 PCIe 4.0 x4 de 1 TB: formato físico y protocolo no son sinónimos.' },
      ] },
      { type: 'callout', span: 12, tone: 'green', label: 'CIERRE DEL CAPÍTULO I', title: 'Ahora tu baseline tiene nombre y límites', text: 'Si completaste sólo la mitad, no rellenes el resto “a ojo”. La lista UNKNOWN se convierte en el plan de investigación del capítulo siguiente.' },
    ],
  }),

  page({
    number: 15, navTitle: 'Capítulo II · Recorrido del dato', section: 'CAPÍTULO II', eyebrow: 'CAPÍTULO 02 · INTERCONEXIÓN', title: 'Cómo trabajan juntos cuando nada “sobra”.', kind: 'chapter', theme: 'dark', accent: C,
    chapter: {
      number: '02', question: '¿El cuello está en capacidad, ancho de banda, latencia, cola o enlace?', visual: 'data-journey',
      stats: [
        { label: 'NVMe', value: 'DMA', note: 'Dispositivo ↔ RAM' },
        { label: 'CPU / GPU', value: 'Protocolos', note: 'No un carril único' },
        { label: 'UNIDADES', value: 'ns · µs · ms', note: 'Órdenes distintos' },
      ],
      paragraphs: ['Un NVMe rápido no acelera una CPU esperando una rama mal predicha; mucha RAM no corrige un shader compilándose.', 'Seguir el recorrido del dato evita comprar una pieza para un límite que vive en otra.'],
    },
  }),

  page({
    number: 16, navTitle: 'Cap. II · Latencia y ancho de banda', section: 'CAPÍTULO II', eyebrow: '02 · JERARQUÍA DE ACCESO', title: 'Mover mucho no es lo mismo que responder rápido.', subtitle: 'Ancho de banda mide tasa; latencia mide espera; capacidad evita presión. Se necesitan los tres ejes.', kind: 'article', theme: 'dark', accent: C, layout: 'editorial', evidence: 'ESCENARIO ILUSTRATIVO',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'data-journey', caption: 'DMA evita que el CPU copie cada byte manualmente; el software y el IOMMU siguen interviniendo.' },
      { type: 'diagram', span: 7, diagram: 'latency-hierarchy', caption: 'Órdenes de magnitud para comparar escalas, no valores de una plataforma concreta.' },
      { type: 'prose', span: 5, title: 'Por qué no existe un “cuello de botella %”', paragraphs: [
        'La utilización cambia por frame y por etapa. Un juego puede estar limitado por un hilo de simulación, luego por GPU, luego por streaming o shaders. Un promedio de toda la sesión mezcla esos mundos.',
        'Medí en la escena problemática: per‑thread CPU, GPU busy, memoria dedicada/compartida, E/S y frametime en la misma ventana. El componente con menor % no es automáticamente culpable ni inocente.',
      ] },
      { type: 'table', span: 12, title: 'Capacidad de transporte: ejemplos derivados', headers: ['Enlace / memoria', 'Cálculo ideal', 'Qué falta descontar'], rows: [
        ['DDR4‑3200 · 2 canales', '3200 × 8 B × 2 = 51,2 GB/s', 'Refresh, controlador, patrón, timings'],
        ['PCIe 3.0 x4 · 128b/130b', '≈3,94 GB/s por dirección', 'TLP/DLLP, payload, lectura/escritura'],
        ['PCIe 4.0 x4 · 128b/130b', '≈7,88 GB/s por dirección', 'No equivale a benchmark del SSD'],
        ['SATA III · 6 Gb/s · 8b/10b', '600 MB/s antes de protocolo', 'Comandos, cola, medio y controlador'],
      ], compact: true },
    ],
  }),

  page({ number: 17, navTitle: 'EVO‑M03 · ReBAR / SAM', section: 'MITOS', eyebrow: 'EXPEDIENTE DE MITO · 03 / 08', title: 'Resizable BAR / SAM', kind: 'lab', theme: 'light', accent: Y, layout: 'worksheet', labId: 'EVO-M03' }),

  page({
    number: 18, navTitle: 'Capítulo III · Cuando FPS mienten', section: 'CAPÍTULO III', eyebrow: 'CAPÍTULO 03 · TIEMPO POR CUADRO', title: 'El promedio resume. La experiencia ocurre frame a frame.', kind: 'chapter', theme: 'dark', accent: Y,
    chapter: {
      number: '03', question: '¿Dos equipos con el mismo FPS promedio entregan la misma cadencia y respuesta?', visual: 'frametime',
      stats: [
        { label: 'FPS PROMEDIO', value: 'N / Δt', note: 'Una razón global' },
        { label: 'FRAMETIME', value: 'ms', note: 'Duración de cada cuadro' },
        { label: 'P99', value: 'Peor 1%', note: 'No es 1% low de FPS' },
      ],
      paragraphs: ['El promedio puede esconder pausas breves y dolorosas. Una curva de frametime las muestra sin borrarlas.', 'Pero “plano” tampoco es garantía absoluta: pacing de presentación, input y display completan la cadena.'],
    },
  }),

  page({ number: 19, navTitle: 'EVO‑L03 · Cola de render', section: 'CAPÍTULO III', eyebrow: 'LABORATORIO GRÁFICO · 03', title: 'Cola de render', kind: 'lab', theme: 'light', accent: C, layout: 'worksheet', labId: 'EVO-L03' }),

  page({ number: 20, navTitle: 'EVO‑M04 · V‑Sync y FPS', section: 'MITOS', eyebrow: 'EXPEDIENTE DE MITO · 04 / 08', title: 'V‑Sync & FPS ilimitados', kind: 'lab', theme: 'light', accent: Y, layout: 'worksheet', labId: 'EVO-M04' }),

  page({
    number: 21, navTitle: 'Capítulo IV · Encontrá el límite', section: 'CAPÍTULO IV', eyebrow: 'CAPÍTULO 04 · POTENCIA Y CALOR', title: 'El boost es una negociación, no un número fijo.', kind: 'chapter', theme: 'dark', accent: R,
    chapter: {
      number: '04', question: '¿Qué pared toca primero tu silicio: temperatura, potencia, corriente, tensión o calidad del chasis?', visual: 'cooler',
      stats: [
        { label: 'PARED 01', value: 'Térmica', note: 'Junction / hotspot / VRM' },
        { label: 'PARED 02', value: 'Potencia', note: 'PBP/PPT y tau/plataforma' },
        { label: 'PARED 03', value: 'Corriente', note: 'TDC/EDC o límites OEM' },
      ],
      paragraphs: ['TDP/PBP orienta el diseño; no es un wattímetro permanente ni significa lo mismo en todos los fabricantes.', 'Una curva de ventilación puede quitar una pared y dejar al descubierto la siguiente.'],
    },
  }),

  page({
    number: 22, navTitle: 'Cap. IV · Los tres muros', section: 'CAPÍTULO IV', eyebrow: '04 · RÉGIMEN, NO PICO', title: 'Diez segundos de boost no explican media hora de juego.', subtitle: 'Temperatura, energía y corriente interactúan con el tiempo y con la refrigeración del gabinete.', kind: 'article', theme: 'light', accent: R, layout: 'grid', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 7, diagram: 'power-limits', caption: 'Esquema conceptual Intel/AMD/OEM: nombres y límites exactos dependen de SKU, BIOS y modo.' },
      { type: 'photo', span: 5, asset: 'cooler', caption: 'AMD Wraith Spire incluido con Ryzen 5 1600. Ejemplo histórico de disipador boxed; no es una referencia AM5 actual.', ratio: '16 / 10' },
      { type: 'diagram', span: 12, diagram: 'thermal-chain', caption: 'La cadena falla en su eslabón más débil: pasta, montaje, curva, filtros o recirculación.' },
      { type: 'table', span: 7, title: 'Síntoma → pared candidata → comprobación', headers: ['Señal bajo carga', 'Hipótesis', 'Dato que la separa'], rows: [
        ['Temp llega al límite y clock cae', 'Térmica', 'Thermal Throttling + RPM + ambiente'],
        ['Temp con margen, package power plano', 'Límite de potencia', 'PL1/PPT flag + corriente + modo OEM'],
        ['Transitorios breves, media estable', 'Corriente / VRM', 'EDC/TDC, VRM temp, oscilación'],
        ['Clock sube, FPS no', 'Otro subsistema', 'GPU busy, per‑thread, E/S, frametime'],
      ], compact: true },
      { type: 'callout', span: 5, tone: 'red', label: 'UNDERVOLT / CURVE OPTIMIZER', title: 'No es estabilidad por pasar un benchmark', text: 'Exige prueba por carga y estados, WHEA, idle y reinicios. Empieza conservador y revierte ante errores. Nunca lo mezcles con la prueba de curva acústica de pág. 23.' },
    ],
  }),

  page({ number: 23, navTitle: 'EVO‑M05 · Ventiladores', section: 'MITOS', eyebrow: 'EXPEDIENTE DE MITO · 05 / 08', title: 'Ventiladores al 100%', kind: 'lab', theme: 'light', accent: R, layout: 'worksheet', labId: 'EVO-M05' }),

  page({
    number: 24, navTitle: 'Capítulo V · Windows y hardware', section: 'CAPÍTULO V', eyebrow: 'CAPÍTULO 05 · SISTEMA OPERATIVO', title: 'Windows no vive fuera del hardware.', kind: 'chapter', theme: 'dark', accent: G,
    chapter: {
      number: '05', question: '¿Cuándo un servicio, driver o plan cambia tu experiencia y cuándo sólo cambia una lista?', visual: 'isr-dpc',
      stats: [
        { label: 'RING 3', value: 'Apps', note: 'Procesos y servicios' },
        { label: 'RING 0', value: 'Kernel', note: 'Drivers, ISR y DPC' },
        { label: 'POLÍTICA', value: 'Scheduler', note: 'Potencia, memoria, E/S' },
      ],
      paragraphs: ['El conteo de procesos no es una unidad de velocidad. Un proceso dormido no pesa como un driver ejecutándose en cada milisegundo.', 'El dossier empieza por observar y termina sólo cuando la función sigue intacta.'],
    },
  }),

  page({
    number: 25, navTitle: 'EVO‑L04 · ISR / DPC', section: 'CAPÍTULO V', eyebrow: 'LABORATORIO DE LATENCIA · 04', title: 'ISR / DPC', kind: 'lab', theme: 'light', accent: G, layout: 'worksheet', labId: 'EVO-L04' }),

  page({ number: 26, navTitle: 'EVO‑M06 · Debloaters', section: 'MITOS', eyebrow: 'EXPEDIENTE DE MITO · 06 / 08', title: 'Debloaters e ISO recortadas', kind: 'lab', theme: 'light', accent: R, layout: 'worksheet', labId: 'EVO-M06' }),

  page({ number: 27, navTitle: 'EVO‑L05 · Checkpoint basal', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER · LABORATORIO 05', title: 'Checkpoint basal', kind: 'lab', theme: 'light', accent: C, layout: 'worksheet', labId: 'EVO-L05' }),

  page({
    number: 28, navTitle: 'Dossier 02 · Puertas del arranque', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER 02 · FIRMWARE → USUARIO', title: '“Arranca lento” puede significar cuatro problemas distintos.', subtitle: 'Separá POST, transición UEFI→Windows, logon y estabilización posterior.', kind: 'article', theme: 'dark', accent: C, layout: 'grid', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'boot-map', caption: 'Último tiempo BIOS mide una fracción firmware reportada; no incluye tu espera de PIN ni apps de inicio.' },
      { type: 'table', span: 7, title: 'Dónde mirar según la fase', headers: ['Fase', 'Instrumento', 'Acción prudente'], rows: [
        ['POST / entrenamiento RAM', 'LED debug, UEFI, manual', 'No culpes apps de usuario'],
        ['UEFI / boot manager', 'Orden de arranque, Fast Boot', 'Cambiar sólo si el manual lo explica'],
        ['Winlogon / credenciales', 'Event Viewer / WPR Boot', 'Red, perfiles, políticas'],
        ['Escritorio utilizable', 'Cronómetro + E/S/CPU', 'Autoinicio, sync, indexación'],
      ] },
      { type: 'cards', span: 5, items: [
        { meta: 'FAST STARTUP', title: 'Apagado híbrido ≠ Reiniciar', text: 'Fast Startup hiberna kernel/sesión de sistema al apagar; Reiniciar hace ciclo completo. Para A/B usá siempre el mismo método.', tone: 'blue' },
        { meta: 'FAST BOOT UEFI', title: 'No es el mismo ajuste', text: 'El Fast Boot del firmware reduce chequeos POST y puede dificultar entrar a UEFI. No confundir con Windows Fast Startup.', tone: 'yellow' },
      ] },
      { type: 'fields', span: 12, title: 'Separá las fases en tu propia bitácora', columns: 3, fields: [
        { id: 'boot.method', label: 'Método de ciclo', placeholder: 'Reiniciar / apagado híbrido' },
        { id: 'boot.biosA', label: 'Último tiempo BIOS A (s)', placeholder: 'Sólo fracción firmware' },
        { id: 'boot.logonA1', label: 'Logon→responsive A1 (s)', placeholder: 'Definir app de referencia' },
        { id: 'boot.logonA2', label: 'Logon→responsive A2 (s)', placeholder: 'Mismo método' },
        { id: 'boot.logonA3', label: 'Logon→responsive A3 (s)', placeholder: 'Conservar dispersión' },
        { id: 'boot.phase', label: 'Fase dominante observada', placeholder: 'POST · logon · E/S · UNKNOWN' },
      ] },
      read('Leer último arranque y eventos de apagado/inicio', `Get-CimInstance Win32_OperatingSystem | Select-Object LastBootUpTime\nGet-WinEvent -FilterHashtable @{LogName='System'; Id=6005,6006} -MaxEvents 6 |\n  Select-Object TimeCreated, Id, Message`, '6005/6006 marcan inicio/parada del Event Log, no todo el tiempo de escritorio utilizable. LastBootUpTime tampoco es duración. Algunos entornos restringen lectura de logs; documentá el acceso.'),
    ],
  }),

  page({ number: 29, navTitle: 'EVO‑L06 · Apps de inicio', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER · LABORATORIO 06', title: 'Apps de inicio', kind: 'lab', theme: 'light', accent: Y, layout: 'worksheet', labId: 'EVO-L06' }),

  page({
    number: 30, navTitle: 'Dossier 04 · Operación 100 programas', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER 04 · CONTEO ≠ RENDIMIENTO', title: 'Cien procesos no dicen si tu PC está ocupada.', subtitle: 'Windows separa servicios para aislamiento, permisos y recuperación; la carga se mide por recurso y tiempo.', kind: 'article', theme: 'dark', accent: Y, layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'prose', span: 6, dropCap: true, title: 'La pregunta correcta', paragraphs: [
        '“¿Cuántos procesos tengo?” carece de contexto. Un equipo de 32 GB idle y uno de 8 GB haciendo pagefile thrashing pueden mostrar conteos parecidos. Lo relevante es qué CPU, working set, commit, E/S y GPU demanda cada carga durante la ventana del síntoma.',
        'Un solo Get-Process es una foto: CPU acumula segundos desde que arrancó el proceso, no porcentaje actual. Para porcentaje se necesita delta de tiempo de procesador / (intervalo × procesadores lógicos) o contadores bien muestreados.',
      ] },
      { type: 'cards', span: 6, items: [
        { meta: 'CPU', title: 'Segundos ≠ %', text: 'Un proceso abierto ayer puede acumular muchos segundos y estar dormido ahora.', tone: 'yellow' },
        { meta: 'MEMORIA', title: 'Working set ≠ commit', text: 'Memoria privada, compartida, standby y disponible responden preguntas distintas.', tone: 'blue' },
        { meta: 'DISCO', title: 'Tiempo activo ≠ MB/s', text: 'Un HDD puede estar 100% activo con operaciones pequeñas y baja tasa.', tone: 'green' },
      ] },
      { type: 'table', span: 12, title: 'Diagnóstico por contención real', headers: ['Observación simultánea', 'Recurso presionado', 'Siguiente prueba'], rows: [
        ['RAM disponible baja + Pages Input/s + disco', 'Memoria física', 'Cerrar carga real / ampliar RAM según plataforma'],
        ['Un hilo al límite + otros ociosos', 'CPU single‑thread', 'Per‑thread + frametime + scheduler'],
        ['Disco 100% + cola/latencia alta', 'Almacenamiento', 'Resource Monitor / WPA por proceso'],
        ['Todo idle y aun así hay tirones', 'No hay contención global', 'Shaders, driver/DPC, red, VRR/presentación'],
      ] },
      { type: 'formula', span: 12, title: 'De segundos acumulados a utilización de ventana', expression: '% CPU = Δ CPU_s ÷ (intervalo_s × procesadores_lógicos) × 100', explanation: 'Ejemplo derivado: 1,5 s de CPU en una ventana de 3 s con 8 procesadores lógicos = 6,25% del total del equipo; puede ser 50% de un solo logical processor. Nombrá siempre el denominador.' },
      read('Fotografía de procesos — interpretar sus límites', `Get-Process | Sort-Object CPU -Descending |\n  Select-Object -First 12 ProcessName, Id,\n    @{N='CPU_s_acumulados';E={[math]::Round($_.CPU,1)}},\n    @{N='WorkingSet_MiB';E={[math]::Round($_.WorkingSet64 / 1MB,1)}}`, 'CPU es tiempo total acumulado, no % instantáneo. WorkingSet64 no equivale a RAM “robada”. Usá esta salida como inventario y una serie temporal para decidir.'),
    ],
  }),

  page({
    number: 31, navTitle: 'Dossier 05 · Segundo plano', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER 05 · BANDEJA Y OVERLAYS', title: 'Un icono chico puede tener una carga grande. O ninguna.', subtitle: 'Minimizar, cerrar ventana y salir del proceso no son lo mismo.', kind: 'article', theme: 'light', accent: C, layout: 'technical', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'table', span: 12, title: 'Capas de una app residente', headers: ['Componente', 'Ejemplo de efecto', 'Cómo medirlo'], rows: [
        ['Overlay / hook gráfico', 'Captura, FPS counter, chat in‑game', 'A/B con un overlay por vez + PresentMon'],
        ['Motor / renderizador web', 'Lanzadores con UI y videos', 'GPU engine + CPU por proceso'],
        ['Sincronización / indexación', 'Nube, galería, launcher', 'E/S + red + timestamps'],
        ['Agente de periférico', 'RGB, macros, audio espacial', 'Funcionalidad tras cerrar + WHEA/USB'],
        ['Actualizador', 'Descarga e instalación', 'Red/disco sólo durante evento'],
      ] },
      { type: 'steps', span: 7, title: 'Protocolo de aislamiento', items: [
        { title: 'Salí desde el menú de la bandeja', text: 'Cerrar la ventana puede dejar el proceso. Anotá qué apps ofrecen “Ejecutar al minimizar”.' },
        { title: 'Medí 10 minutos comparables', text: 'Misma escena, sin descargas; registrá CPU/GPU/E/S de la app y del juego.' },
        { title: 'Probá funcionalidad', text: 'Headset, macros, captura, guardado en nube y anti‑cheat pueden depender del agente.' },
      ] },
      { type: 'callout', span: 5, tone: 'yellow', label: 'ANTI‑CHEAT Y CAPTURA', title: 'Compatibilidad antes que pureza', text: 'Cerrar overlays puede resolver una incompatibilidad, pero deshabilitar anti‑cheat o seguridad no es un “tweak” válido. Seguí la lista de soporte del juego.' },
      { type: 'fields', span: 12, title: 'Registro de bandeja', description: 'Una fila mental por app; exportable desde Bitácora.', columns: 3, fields: [
        { id: 'tray.app', label: 'App / versión', placeholder: 'Nombre exacto' },
        { id: 'tray.symptom', label: 'Síntoma correlacionado', placeholder: 'Overlay · E/S · GPU · ninguno' },
        { id: 'tray.delta', label: 'Delta A/B + dispersión', placeholder: 'Valor + unidad' },
        { id: 'tray.function', label: 'Función afectada al salir', placeholder: 'Ninguna / describir' },
        { id: 'tray.decision', label: 'Decisión reversible', placeholder: 'Salir bajo demanda / mantener' },
        { id: 'tray.evidence', label: 'Archivo / captura', placeholder: 'Ruta local' },
      ] },
    ],
  }),

  page({
    number: 32, navTitle: 'Dossier 06 · Servicios', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER 06 · CRITERIO REAL', title: 'Un servicio no se juzga por su nombre intimidante.', subtitle: 'Editor, función, trigger, dependencias y privilegio importan más que una lista de “safe to disable”.', kind: 'article', theme: 'light', accent: R, layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'table', span: 12, title: 'Taxonomía operativa (no lista para copiar a ciegas)', headers: ['Familia', 'Política prudente', 'Riesgo de desactivar'], rows: [
        ['Actualización y seguridad', 'Mantener automático/política del fabricante', 'Exposición, pérdida de parches y definiciones'],
        ['Red, RPC, RPCSS, eventos, audio', 'No tocar como optimización', 'Arranque, conectividad, sonido y dependencias'],
        ['Impresión / escáner / fax', 'Condicional al uso y dispositivos', 'Cola, drivers y escaneo dejan de responder'],
        ['Bluetooth / Xbox / biometría', 'Condicional a tu hardware y apps', 'Mandos, periféricos, login o juegos'],
        ['Servicio de terceros', 'Auditar editor y actualizar app', 'Licencias, sync, periféricos o soporte'],
      ], compact: true },
      { type: 'cards', span: 7, items: [
        { meta: 'AUTOMATIC (DELAYED)', title: 'Difiere, no elimina', text: 'Reduce contención temprana, pero sigue iniciando. No cuenta como servicio eliminado.' },
        { meta: 'MANUAL / TRIGGER START', title: 'Dormido hasta un evento', text: 'Puede activarse por dispositivo, red o solicitud. “Manual” no significa roto ni prohibido.' },
        { meta: 'DISABLED', title: 'Último recurso diagnóstico', text: 'Sólo con función comprendida, snapshot y reversión probada; evitar servicios de seguridad.' },
      ] },
      { type: 'callout', span: 5, tone: 'red', label: 'ERROR COMÚN', title: 'Confundir RPC con DPC', text: 'RPC (Remote Procedure Call) comunica componentes. DPC (Deferred Procedure Call) ejecuta trabajo diferido en kernel. Un error de servicio RPC no mide latencia de juego.' },
      { type: 'fields', span: 12, title: 'Ficha de un servicio antes de tocar', columns: 3, fields: [
        { id: 'service.name', label: 'Nombre + editor / ruta', placeholder: 'Win32_Service + firma' },
        { id: 'service.original', label: 'State + StartMode original', placeholder: 'Valor para revertir' },
        { id: 'service.function', label: 'Función + prueba tras cambio', placeholder: 'Qué debe seguir funcionando' },
      ] },
      { type: 'command', span: 12, command: { privilege: 'Usuario estándar', mode: 'Escribe sólo evidencia local', title: 'Exportar servicios con editor y dependencias', code: `Get-CimInstance Win32_Service |\n  Select-Object Name, DisplayName, State, StartMode, StartName, PathName |\n  Sort-Object StartMode, Name | Export-Csv -NoTypeInformation -Encoding UTF8 '.\\services-before.csv'`, explanation: 'El comando lee y además crea un CSV en el directorio actual (única escritura). Revisá PathName/editor; no ejecutes sc config sobre una fila sin entender dependencias.' } },
    ],
  }),

  page({ number: 33, navTitle: 'EVO‑L07 · Ensayo SysMain', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER · LABORATORIO 07', title: 'Ensayo A/B SysMain', kind: 'lab', theme: 'light', accent: C, layout: 'worksheet', labId: 'EVO-L07' }),

  page({
    number: 34, navTitle: 'Dossier 08 · Tareas programadas', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER 08 · EVENTOS Y DISPARADORES', title: 'Lo que se ejecuta “solo” suele tener un trigger.', subtitle: 'Exportá, entendé la acción y deshabilitá temporalmente; borrar destruye el mapa de retorno.', kind: 'article', theme: 'light', accent: Y, layout: 'grid', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'prose', span: 5, title: 'Una tarea es un contrato', paragraphs: [
        'El Programador de tareas combina desencadenador (horario, logon, evento, idle), acción (binario/argumentos), condiciones (AC, red) y principal (cuenta/privilegio). Mirar sólo el nombre “Updater” no alcanza.',
        'Windows y los fabricantes mantienen tareas de telemetría según configuración, mantenimiento, defensa, certificados y actualización. No recomendamos una purga global: el costo puede aparecer semanas después.',
      ] },
      { type: 'steps', span: 7, title: 'Aislamiento reversible', items: [
        { title: 'Filtrá terceros y exportá XML', text: 'Task Scheduler → Export. Guardá también estado Enabled/Disabled y última ejecución.' },
        { title: 'Inspeccioná Actions y Principal', text: 'Verificá ruta firmada y argumentos; una ruta en Temp/AppData merece investigación, no ejecución.' },
        { title: 'Deshabilitá una, no la carpeta', text: 'Clic derecho → Disable sólo para una tarea no crítica identificada; registrá timestamp.' },
        { title: 'Reproducí el evento', text: 'Si el trigger era actualización semanal, una prueba de FPS de cinco minutos no valida impacto funcional.' },
      ] },
      read('Inventario de tareas fuera del árbol Microsoft', `Get-ScheduledTask | Where-Object { $_.TaskPath -notlike '\\Microsoft\\*' } |\n  ForEach-Object {\n    $info = $_ | Get-ScheduledTaskInfo\n    [pscustomobject]@{ Ruta=$_.TaskPath; Nombre=$_.TaskName; Estado=$_.State; Ultima=$info.LastRunTime; Resultado=$info.LastTaskResult }\n  } | Format-Table -AutoSize`, 'No requiere cambiar nada. Algunas tareas protegidas pueden no enumerarse para tu usuario. Última=01/01/0001 o resultado 267009 puede indicar que aún no corrió, según versión: no lo trates como error fatal.'),
      { type: 'fields', span: 12, title: 'Registro de una tarea aislada', columns: 3, fields: [
        { id: 'task.path', label: 'TaskPath + TaskName', placeholder: 'Ruta exacta exportada' },
        { id: 'task.trigger', label: 'Trigger + acción firmada', placeholder: 'Cuándo y qué ejecuta' },
        { id: 'task.result', label: 'Estado original + retorno', placeholder: 'Enabled/Disabled + XML' },
      ] },
      { type: 'callout', span: 12, tone: 'green', label: 'RETORNO', title: 'Enable devuelve la tarea; Import restaura el XML', text: 'Si estaba Enabled, clic derecho → Enable. Si se borró por accidente, Action → Import Task con el XML exportado, revisando cuenta y permisos.' },
    ],
  }),

  page({
    number: 35, navTitle: 'Dossier 09 · Temporales', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER 09 · HIGIENE SIN MAGIA', title: 'Liberar espacio es una métrica. No una promesa de FPS.', subtitle: 'Temporales y cachés tienen dueños; borrar mientras se usan puede fallar o forzar regeneración.', kind: 'article', theme: 'light', accent: G, layout: 'technical', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'table', span: 7, title: 'Qué limpiar y con qué expectativa', headers: ['Categoría', 'Métrica válida', 'Precaución'], rows: [
        ['Configuración → Almacenamiento', 'GiB libres tras vaciar papelera', 'Revisar Descargas antes de marcar'],
        ['TEMP del usuario', 'Archivos temporales eliminables', 'Omitir en uso; no forzar borrado'],
        ['Caché de shaders', 'Regeneración declarada', 'Primer run puede tartamudear'],
        ['Prefetch', 'No es cuota de limpieza', 'No borrar para “acelerar”: Windows lo gestiona'],
        ['Puntos de restauración', 'Espacio asignado', 'Se pierde retorno previo'],
      ] },
      { type: 'prose', span: 5, title: 'El mito de Prefetch', paragraphs: [
        'Prefetch ayuda a Windows a anticipar accesos de inicio/carga. Vaciar la carpeta no “resetea el rendimiento”: elimina información que el sistema puede reconstruir y ensucia el experimento.',
        'Si el disco tiene poco espacio, liberar almacenamiento puede restaurar margen para updates, pagefile o caché. El beneficio proviene de quitar esa presión, no de una cantidad mágica de GB.',
      ] },
      { type: 'steps', span: 12, title: 'Secuencia segura', items: [
        { title: 'Medí antes en GiB', text: 'Get-Volume C y categorías de Configuración → Sistema → Almacenamiento.' },
        { title: 'Cerrá apps y revisá casillas', text: 'Especial atención a Descargas, papelera y archivos que todavía necesitás.' },
        { title: 'Usá la herramienta del sistema', text: 'Archivos temporales / Sensor de almacenamiento con retención conservadora.' },
        { title: 'Medí después y funcionalidad', text: 'Documentá GiB recuperados; si medís carga fría, declará qué cachés se regeneraron.' },
      ] },
      { type: 'fields', span: 12, title: 'Resultado de higiene — sin traducirlo a FPS', columns: 3, fields: [
        { id: 'temp.freeA', label: 'C: libre antes (GiB)', placeholder: 'Get-Volume A' },
        { id: 'temp.freeB', label: 'C: libre después (GiB)', placeholder: 'Get-Volume B' },
        { id: 'temp.categories', label: 'Categorías / cachés regenerados', placeholder: 'Declarar cold run si aplica' },
      ] },
      read('Medir espacio libre y tamaño visible de TEMP', `$temp = [System.IO.Path]::GetTempPath()\nGet-Volume -DriveLetter C | Select-Object DriveLetter,\n  @{N='Free_GiB';E={[math]::Round($_.SizeRemaining/1GB,2)}}\nGet-ChildItem -LiteralPath $temp -File -Recurse -Force -ErrorAction SilentlyContinue |\n  Measure-Object Length -Sum | Select-Object Count,\n    @{N='Temp_visible_MiB';E={[math]::Round($_.Sum/1MB,1)}}`, 'Sólo lectura. TEMP visible no equivale a todo lo recuperable: omite carpetas/protegidos y archivos que Windows administra. No uses Remove-Item -Force como sustituto de Storage Sense.'),
    ],
  }),

  page({
    number: 36, navTitle: 'Dossier 10 · WinSxS y DISM', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER 10 · ALMACÉN DE COMPONENTES', title: 'WinSxS no es una carpeta basura.', subtitle: 'Hard links, componentes reemplazados y rollback de actualizaciones conviven ahí.', kind: 'article', theme: 'dark', accent: R, layout: 'grid', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'prose', span: 6, title: 'Por qué Explorer puede “mentir” con el tamaño', paragraphs: [
        'WinSxS usa vínculos físicos y contiene componentes necesarios para servicio, activación de características y reparación. Sumar cada vínculo como archivo independiente sobreestima ocupación real. DISM analiza qué parte es compartida, cuánto es reclaimable y si conviene limpiar.',
        'StartComponentCleanup elimina versiones reemplazadas tras el período de gracia del servicio. Reduce espacio, pero puede impedir desinstalar actualizaciones reemplazadas. La variante ResetBase hace permanentes las actualizaciones instaladas: no la uses como higiene rutinaria.',
      ] },
      { type: 'callout', span: 6, tone: 'red', label: 'PROHIBIDO', title: 'No borres WinSxS con Explorer ni scripts', text: 'Usá Configuración → Almacenamiento, Liberador de espacio o DISM documentado. “Cleanup seguro al 100%” no existe si ignorás rollback y estado de updates.' },
      { type: 'steps', span: 12, title: 'Decisión con análisis previo', items: [
        { title: 'Analizá como administrador', text: 'Ejecutá AnalyzeComponentStore y guardá salida: tamaño real, compartido, backups, caché y recomendación.' },
        { title: 'Esperá estabilidad de updates', text: 'No limpies justo antes de una actualización problemática ni si necesitás desinstalar una reciente.' },
        { title: 'Elegí alcance mínimo', text: 'Primero herramienta gráfica; si DISM recomienda cleanup, documentá que estás aceptando perder rollback de componentes reemplazados.' },
        { title: 'Verificá espacio y servicio', text: 'Medí GiB libres y probá Windows Update/activación de una característica si forma parte de tu flujo.' },
      ] },
      { type: 'command', span: 12, command: {
        title: 'Analizar WinSxS — NO ejecuta limpieza', privilege: 'Administrador', mode: 'Solo lectura',
        code: `Dism.exe /Online /Cleanup-Image /AnalyzeComponentStore`,
        explanation: 'Eleva sólo porque DISM consulta el almacén del sistema. No borra nada. La limpieza posterior, si está recomendada, es una acción distinta: Dism.exe /Online /Cleanup-Image /StartComponentCleanup, con reversión limitada para updates reemplazados.',
      } },
      { type: 'fields', span: 12, title: 'Lectura de AnalyzeComponentStore', description: 'Copiá valores de tu salida; no uses cifras de otra instalación.', columns: 2, fields: [
        { id: 'dism.actual', label: 'Actual Size / Shared with Windows', placeholder: 'Valores + unidad de DISM' },
        { id: 'dism.reclaimable', label: 'Backups / Cache / Reclaimable', placeholder: 'Valores + fecha de análisis' },
        { id: 'dism.recommended', label: 'Component Store Cleanup Recommended', placeholder: 'Yes / No · textual' },
        { id: 'dism.rollback', label: 'Rollback de updates requerido / decisión', placeholder: 'Conservar / aceptar pérdida' },
      ] },
      { type: 'callout', span: 12, tone: 'yellow', label: 'SFC / DISM RESTOREHEALTH', title: 'Reparación no es deshacer cualquier tweak', text: 'RestoreHealth repara el almacén de componentes con una fuente válida; SFC repara archivos protegidos. No revierten de forma garantizada claves de registro, servicios, controladores o paquetes eliminados por un debloater.' },
    ],
  }),

  page({
    number: 37, navTitle: 'Dossier 11 · Micro‑tweaks', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER 11 · EFECTO PEQUEÑO, CONTEXTO GRANDE', title: 'Tres ajustes famosos, tres respuestas condicionales.', subtitle: 'MenuShowDelay, Game Mode y aceleración GPU por hardware no comparten mecanismo ni veredicto.', kind: 'article', theme: 'light', accent: Y, layout: 'technical', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'table', span: 12, title: 'Matriz de expectativa realista', headers: ['Ajuste', 'Qué cambia', 'Cuándo probar', 'Métrica / retorno'], rows: [
        ['MenuShowDelay', 'Demora al abrir submenús; sensación de UI', 'Si buscás respuesta visual inmediata', 'ms / exportar valor original; no FPS'],
        ['Game Mode', 'Política de recursos/actualizaciones para juego', 'Default ON; A/B si hay conflicto', 'P99 + background; botón ON/OFF'],
        ['HAGS', 'Programación GPU en hardware/driver', 'GPU/WDDM/juego compatibles', 'P99, consumo, estabilidad; toggle + reinicio'],
        ['Efectos visuales', 'Animación/composición de interfaz', 'Equipos con iGPU/UI limitada', 'latencia UI, no “estándar → inmediata”'],
      ], compact: true },
      { type: 'prose', span: 6, title: 'Percepción ≠ throughput', paragraphs: [
        'Bajar MenuShowDelay puede hacer que un menú parezca más ágil, pero cambia una espera deliberada de interfaz, no el tiempo de ejecución de un motor. Un valor muy bajo también puede disparar submenús al pasar el mouse accidentalmente.',
        'Game Mode suele ser una base razonable, no un turbo universal. En CPUs híbridas coexisten planificador Windows, Thread Director/CPPC, modo OEM y driver. Si una versión concreta regresa, medí y reportá build+juego; no concluyas que siempre falla.',
      ] },
      { type: 'callout', span: 6, tone: 'blue', label: 'HAGS', title: 'No todo equipo lo expone', text: 'Configuración → Pantalla → Gráficos → Configuración gráfica predeterminada. Si el switch no aparece, es NO APLICA. Requiere reinicio y el efecto puede ser positivo, neutro o negativo por driver/carga.' },
      read('Leer valores actuales antes de cualquier cambio', `Get-ItemProperty 'HKCU:\\Control Panel\\Desktop' -Name MenuShowDelay |\n  Select-Object MenuShowDelay\nGet-ItemProperty 'HKCU:\\Software\\Microsoft\\GameBar' -ErrorAction SilentlyContinue |\n  Select-Object AutoGameModeEnabled, AllowAutoGameMode\nGet-CimInstance Win32_VideoController | Select-Object Name, DriverVersion`, 'Solo lectura; claves ausentes significan que Windows usa política predeterminada o que cambió la ubicación: no las crees sin necesidad. Exportá con reg export antes de editar registro.'),
      { type: 'fields', span: 12, title: 'Micro‑A/B: un ajuste, una métrica honesta', columns: 3, fields: [
        { id: 'micro.name', label: 'Ajuste + build/driver', placeholder: 'Sólo uno' },
        { id: 'micro.original', label: 'Valor A exportado', placeholder: 'Para reversión exacta' },
        { id: 'micro.valueB', label: 'Valor B + reinicio', placeholder: 'Sí/No según ajuste' },
        { id: 'micro.metric', label: 'Métrica que sí corresponde', placeholder: 'ms menú · P99 · UI' },
        { id: 'micro.delta', label: 'Mediana A → B + rango', placeholder: 'Valor + unidad' },
        { id: 'micro.verdict', label: 'Decisión / regresión', placeholder: 'Mantener · revertir · inconcluso' },
      ] },
      { type: 'callout', span: 12, tone: 'green', label: 'REGLA DE MICRO‑AJUSTES', title: 'Uno por sesión y una métrica honesta', text: 'Si cambiás menú, Game Mode y HAGS juntos, podés anotar el paquete, pero no sabrás cuál causó el delta. Guardá valor original y reinicio cuando corresponda.' },
    ],
  }),

  page({ number: 38, navTitle: 'EVO‑L08 · Checkpoint final B', section: 'DOSSIER WINDOWS', eyebrow: 'DOSSIER · LABORATORIO 08', title: 'Checkpoint final B', kind: 'lab', theme: 'light', accent: G, layout: 'worksheet', labId: 'EVO-L08' }),

  page({
    number: 39, navTitle: 'Capítulo VI · Método deductivo', section: 'CAPÍTULO VI', eyebrow: 'CAPÍTULO 06 · DIAGNÓSTICO', title: 'No cambies cinco cosas para encontrar una causa.', kind: 'chapter', theme: 'dark', accent: C,
    chapter: {
      number: '06', question: '¿Podés acotar el fallo por capa antes de reinstalar Windows o comprar hardware?', visual: 'diagnostic-tree',
      stats: [
        { label: 'CAPA 01', value: 'Entorno', note: 'AC, red, ambiente, periféricos' },
        { label: 'CAPA 02', value: 'Software', note: 'Build, driver, shaders, servicios' },
        { label: 'CAPA 03', value: 'Hardware', note: 'Potencia, térmica, memoria, E/S' },
      ],
      paragraphs: ['Un buen diagnóstico elimina hipótesis con pruebas baratas antes de intervenciones costosas.', 'La meta no es adivinar rápido: es reducir el espacio de causas sin destruir evidencia.'],
    },
  }),

  page({
    number: 40, navTitle: 'Cap. VI · Árbol forense', section: 'CAPÍTULO VI', eyebrow: '06 · AISLAMIENTO POR CAPAS', title: 'Seguí el síntoma. No sigas el tutorial más vistoso.', subtitle: 'Un árbol de decisión orientativo: cada rama necesita su propia confirmación.', kind: 'article', theme: 'dark', accent: G, layout: 'grid', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'diagnostic-tree', caption: 'Si el síntoma desaparece al cambiar una condición, repetí y comprobá si vuelve al restaurarla.' },
      { type: 'table', span: 7, title: 'Pruebas de aislamiento de bajo riesgo', headers: ['Si ocurre…', 'Probá primero', 'No saltes a…'], rows: [
        ['Sólo en batería', 'Modo OEM/plan + límite potencia', 'Desactivar servicios'],
        ['Al entrar a zonas nuevas', 'Repetir ruta warm + E/S + shaders', 'Comprar más RAM por reflejo'],
        ['Con USB/Wi‑Fi específico', 'Otro puerto/red + driver + DPC', 'Borrar WinSxS'],
        ['Sólo con mucha memoria usada', 'Commit, working set, page faults', 'Vaciar Prefetch'],
        ['Tras cambio de driver', 'Versión anterior + cold/warm cache', 'DDU como ritual mensual'],
      ], compact: true },
      { type: 'prose', span: 5, title: 'Bitácora forense mínima', paragraphs: [
        'Hora exacta, duración, carga, cambios recientes, temperatura/AC, apps abiertas y si el fallo sobrevive a un reinicio completo. Guardá el archivo antes de “limpiar logs”: esos eventos pueden ser la única pista.',
        'WHEA Logger, LiveKernelEvent, disk/stornvme, Display y Application Error apuntan a capas distintas. Un Event ID orienta; no es un diagnóstico completo sin contexto.',
      ] },
      read('Consultar eventos críticos recientes sin borrarlos', `Get-WinEvent -FilterHashtable @{LogName='System'; Level=1,2; StartTime=(Get-Date).AddDays(-2)} -ErrorAction SilentlyContinue |\n  Select-Object -First 20 TimeCreated, ProviderName, Id, LevelDisplayName`, 'Sólo lectura y ventana explícita de 48 h. Filtra críticos/errores; no prueba causa raíz ni incluye todos los logs de aplicación. Exportá el evento completo antes de abrir una incidencia.'),
    ],
  }),

  page({ number: 41, navTitle: 'EVO‑M07 · DDU', section: 'MITOS', eyebrow: 'EXPEDIENTE DE MITO · 07 / 08', title: 'DDU en cada actualización', kind: 'lab', theme: 'light', accent: Y, layout: 'worksheet', labId: 'EVO-M07' }),

  page({
    number: 42, navTitle: 'Capítulo VII · Método científico', section: 'CAPÍTULO VII', eyebrow: 'CAPÍTULO 07 · SÍNTESIS', title: 'La mejor captura es la que otro puede refutar.', kind: 'chapter', theme: 'dark', accent: Y,
    chapter: {
      number: '07', question: '¿Tu conclusión seguiría en pie si alguien repite la escena sin saber cuál condición esperás que gane?', visual: 'ab-evidence',
      stats: [
        { label: 'DISEÑO', value: '1 variable', note: 'Hipótesis falsable' },
        { label: 'ANÁLISIS', value: 'Distribución', note: 'Mediana + rango + serie' },
        { label: 'VEREDICTO', value: 'Con alcance', note: 'Equipo + build + escena' },
      ],
      paragraphs: ['El método científico no exige un laboratorio millonario; exige honestidad sobre lo que el instrumento mide.', 'Cuando la evidencia no alcanza, “inconcluso” protege más que un titular rotundo.'],
    },
  }),

  page({ number: 43, navTitle: 'EVO‑L09 · Ensayo A/B', section: 'CAPÍTULO VII', eyebrow: 'LABORATORIO DE MÉTODO · 09', title: 'Ensayo A/B', kind: 'lab', theme: 'light', accent: G, layout: 'worksheet', labId: 'EVO-L09' }),

  page({ number: 44, navTitle: 'EVO‑M08 · Máximo rendimiento', section: 'MITOS', eyebrow: 'EXPEDIENTE DE MITO · 08 / 08', title: 'Plan Máximo Rendimiento', kind: 'lab', theme: 'light', accent: Y, layout: 'worksheet', labId: 'EVO-M08' }),

  page({ number: 45, navTitle: 'Fuentes & licencias', section: 'CIERRE', eyebrow: 'APARATO CRÍTICO · CORTE EDITORIAL 12 DIC 2026', title: 'Fuentes primarias, procedencia y créditos.', subtitle: '32 referencias resuelven los IDs citados en el tomo. Las fotografías tienen licencia y modificación declaradas.', kind: 'sources', theme: 'light', accent: C, layout: 'technical', evidence: 'NORMA / FUENTE' }),

  page({ number: 46, navTitle: 'Contratapa · Comprobá', section: 'CIERRE', eyebrow: 'EVO LABS · TOMO 01 · FIN', title: 'Ahora el próximo resultado es tuyo.', kind: 'back', theme: 'dark', accent: Y }),
];

export const TOMO01_PAGE_COUNT = 46;

export function validateTomo01Matrix() {
  const numbers = TOMO01_PAGES.map((p) => p.number);
  if (TOMO01_PAGES.length !== TOMO01_PAGE_COUNT || numbers.some((n, i) => n !== i + 1)) {
    throw new Error('La matriz editorial Tomo 01 debe contener exactamente las páginas 1–46 en orden.');
  }
  return true;
}
