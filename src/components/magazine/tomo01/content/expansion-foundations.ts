import type { Tomo01PageDefinition } from '../types';
import { callout, cards, expansionPage, prose, table } from './helpers';

export const TOMO01_FOUNDATION_EXPANSION: Tomo01PageDefinition[] = [
  expansionPage('t01-learning-routes', {
    navTitle: 'Rutas de aprendizaje y requisitos', eyebrow: 'CÓMO USAR ESTE TOMO · TRES RECORRIDOS', title: 'Elegí una ruta. Conservá la misma regla de evidencia.', subtitle: 'Lectura lineal, rescate por síntoma o práctica de laboratorio.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      cards('Tres formas de entrar sin saltarte los controles', [
        { title: '01 · Alfabetización', meta: '90 MIN + PRÁCTICA', tone: 'yellow', text: 'Apertura → Bloques 01–07. Salida: ficha de identidad, mapa de rutas y vocabulario de unidades. Hacé L01 y L02; dejá OC y benchmarks para después.' },
        { title: '02 · Síntoma concreto', meta: '30–60 MIN', tone: 'blue', text: 'Bloques 08–10 → árbol de diagnóstico → protocolo del subsistema. Una sola variable, retorno escrito y captura antes/después.' },
        { title: '03 · Metrología', meta: 'PROYECTO', tone: 'green', text: 'Bloques 09 y 11 → L03/L10–L18 → proyecto integrador. Exige repeticiones, escena fija, distribución de frametimes y archivo crudo.' },
      ]),
      table('Qué necesitás y qué no', ['Ruta', 'Requisito mínimo', 'No hace falta'], [
        ['Windows 11', 'Cuenta con permisos para crear una carpeta local; PowerShell 5.1+', 'Instalar “optimizadores”, desactivar Defender o comprar sensores'],
        ['Notebook / Mini PC', 'Cargador original, superficie despejada y modo de energía anotado', 'Abrir la carcasa ni levantar límites térmicos'],
        ['Desktop / gaming', 'Escena repetible y PresentMon oficial si medís frames', 'Pantalla de 240 Hz, dGPU o herramientas de pago'],
        ['Hardware de laboratorio', 'Sólo para validación física: wattímetro, termopar, cámara rápida', 'Software de telemetría no reemplaza instrumentos calibrados'],
      ]),
      prose('Diseño universal de acceso', [
        'Cada diagrama tiene título, lectura secuencial y nodos accesibles; ninguna conclusión depende sólo del color. En pantalla podés ampliar, navegar por teclado y copiar comandos. En papel, los IDs de fuente y protocolo permiten llegar sin depender de un enlace activo.',
        'Los mínimos de instalación de Windows 11 no son una recomendación de memoria o almacenamiento para tu carga. Un equipo compatible puede quedar corto con edición, virtualización o juegos; un equipo modesto puede responder bien a documentos. El presupuesto se calcula desde la carga, no desde una etiqueta generacional.',
      ], 7),
      callout('yellow', 'CONVENCIÓN DE NAVEGACIÓN', 'ID estable, folio cambiante', 'La URL canónica usa ?p=t01-… o ?p=evo-l10-a. Los enlaces de la edición de 46 páginas siguen resolviendo a su contenido equivalente. Al citar el tomo, escribí también el ID y la versión.', 5),
    ],
  }),

  expansionPage('t01-b01-binary-logic', {
    navTitle: 'Bits, bytes y lógica', eyebrow: 'BLOQUE 01 · FUNDAMENTOS DE CÓMPUTO', title: 'Un bit es una distinción. Un sistema es miles de millones coordinadas.', subtitle: 'Estados, direcciones, enteros y operaciones: el puente entre electrónica y software.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      prose('Por qué binario y no “ceros mágicos”', [
        'Un circuito digital interpreta intervalos de tensión como dos símbolos, 0 y 1. Agrupados forman palabras: 8 bits = 1 byte en las plataformas que estudia este tomo. Con n bits existen 2ⁿ combinaciones. Ocho bits permiten 256 valores; como entero sin signo, de 0 a 255; con complemento a dos, de −128 a +127.',
        'La ALU ejecuta operaciones aritméticas y lógicas sobre registros. Una compuerta AND produce 1 sólo si ambas entradas son 1; OR si al menos una lo es; XOR si difieren. Sumas, comparaciones, máscaras de flags y desplazamientos se construyen con estas operaciones. El programa no “entiende” una foto: transforma representaciones numéricas.',
      ], 7),
      table('Lectura de una palabra', ['Representación', 'Qué significa', 'Error frecuente'], [
        ['0b1010 = 0x0A = 10', 'El mismo patrón de 4 bits en tres notaciones', 'Confundir el texto “10” con el número diez sin indicar base'],
        ['8 bits = 1 byte', 'Unidad mínima direccionable habitual', 'Llamar byte a una tasa de bits por segundo'],
        ['32 bits de dirección', '2³² bytes = 4 GiB de espacio teórico', 'Prometer 4 GiB completos para RAM en un sistema legacy'],
        ['64 bits de dirección', '2⁶⁴ espacio arquitectural teórico', 'Suponer que CPU/SO/placa implementan todas las líneas'],
      ], 5),
      { type: 'formula', span: 5, title: 'Capacidad direccionable', expression: 'bytes = 2ⁿ · ancho_de_unidad', explanation: 'Con direccionamiento por byte, n = 32 da 4.294.967.296 bytes = 4 GiB. La reserva de dispositivos puede reducir el mapa utilizable.' },
      callout('blue', 'PUNTAJE DE LECTURA', 'Hexadecimal es taquigrafía', 'Cada dígito hex representa exactamente 4 bits. 0xFF son ocho unos; 0x100 es el valor siguiente a 255. En offsets, máscaras y direcciones, hex hace visible la estructura binaria.', 7),
      table('Del tipo de dato al costo', ['Dato', 'Representación habitual', 'Consecuencia'], [
        ['Booleano', 'Un estado lógico; el lenguaje puede guardarlo en 1 byte o más', 'Tamaño lógico ≠ bytes ocupados en memoria'],
        ['Int32 / UInt32', '32 bits con o sin signo', 'Overflow silencioso o error si el rango se supera'],
        ['FP32', 'Signo, exponente y mantisa IEEE 754', 'Precisión finita y redondeo; no comparar por identidad ciega'],
        ['RGBA8', '4 canales de 8 bits = 4 bytes por píxel sin compresión', '3840×2160×4 ≈ 33.177.600 bytes por buffer crudo'],
      ]),
    ],
  }),

  expansionPage('t01-b01-units', {
    navTitle: 'Unidades sin trampas', eyebrow: 'BLOQUE 01 · METROLOGÍA BÁSICA', title: 'La unidad forma parte del número.', subtitle: 'Decimal, binario, tasa y tiempo: cuatro conversiones que evitan conclusiones falsas.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      table('Prefijos que no deben intercambiarse', ['Símbolo', 'Factor exacto', 'Uso correcto'], [
        ['kB / MB / GB / TB', '10³ / 10⁶ / 10⁹ / 10¹²', 'Capacidad comercial SI y tasas decimales declaradas'],
        ['KiB / MiB / GiB / TiB', '2¹⁰ / 2²⁰ / 2³⁰ / 2⁴⁰', 'Capacidades y espacios binarios expresados en IEC'],
        ['Mb/s · Gb/s', '10⁶ · 10⁹ bits por segundo', 'Redes y enlaces; dividir por 8 sólo da bytes brutos'],
        ['MT/s · GT/s', 'Millones/mil millones de transferencias', 'Memoria DDR y PHY serie; no equivalen automáticamente a MHz'],
        ['ms · µs · ns', '10⁻³ · 10⁻⁶ · 10⁻⁹ segundos', 'Frame, almacenamiento y memoria/caché respectivamente'],
      ]),
      { type: 'formula', span: 6, title: 'Por qué 1 TB se ve como ~931 GiB', expression: '10¹² bytes ÷ 2³⁰ = 931,32 GiB', explanation: 'No faltan 69 GB de disco. Cambió la escala de presentación. Restar formato y particiones es otro cálculo.' },
      { type: 'formula', span: 6, title: 'Transferencia ideal de DDR', expression: '6400 MT/s × 8 B = 51,2 GB/s por canal de 64 bits', explanation: 'Dos canales dan 102,4 GB/s teóricos. Protocolo, refresco, patrón y controlador reducen el útil. DDR5 subdivide cada canal DIMM en dos subcanales de 32 bits.' },
      prose('Tres preguntas antes de convertir', [
        '1) ¿Qué se transfiere: bits, bytes, transferencias o símbolos? 2) ¿La cifra es por dirección o bidireccional sumada? 3) ¿Incluye codificación y protocolo? Un enlace de 10 Gbps no entrega 1,25 GB/s de archivos garantizados: hay overhead, colas, cifrado, dispositivo y destino.',
        'El tiempo también cambia de escala: 16,67 ms por frame equivalen a 60 FPS sólo si la cadencia se mantiene. Diez frames de 10 ms y uno de 66,7 ms siguen sumando 166,7 ms en once frames, pero ese único pico domina la percepción. Guardá la serie temporal junto al promedio.',
      ], 7),
      callout('red', 'ERROR DE LABORATORIO', 'No mezcles GB con GiB en el denominador', 'Para comparar firmware, Windows y fabricante, convertí primero todos los valores a bytes. Redondeá al final y mostrá la fórmula. Una diferencia de unidades no es throttling ni pérdida de rendimiento.', 5),
    ],
  }),

  expansionPage('t01-b01-layers', {
    navTitle: 'Hardware, firmware, drivers y software', eyebrow: 'BLOQUE 01 · PILA DE ABSTRACCIÓN', title: 'Cuatro capas. Ninguna adivina a la otra.', subtitle: 'Dónde nace un dato y por qué “lo ve Windows” no significa “está sano”.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'steps', span: 6, title: 'De la energía a la aplicación', items: [
        { title: 'Hardware', text: 'Transistores, memorias, buses, controladores y sensores físicos. Tiene límites eléctricos y mecánicos.' },
        { title: 'Firmware / UEFI / ACPI', text: 'Inicializa, entrena memoria, descubre dispositivos y publica tablas. Puede contener defaults o bugs.' },
        { title: 'Kernel + drivers', text: 'Traduce recursos a interfaces del SO, programa dispositivos y media privilegios. Un mal driver altera toda la pila.' },
        { title: 'Runtime + aplicación', text: 'Pide memoria, CPU, GPU e I/O. Su patrón decide si las capacidades disponibles se convierten en trabajo útil.' },
      ] },
      prose('El mismo síntoma en distintas capas', [
        'Un disco que desaparece puede fallar por enlace/alimentación, firmware UEFI, controlador de almacenamiento, sistema de archivos o aplicación. El orden de prueba importa: primero preservar datos; después observar POST/UEFI, Administrador de discos, eventos y logs SMART, sin “reparar” todo a la vez.',
        'SMBIOS informa lo que firmware expone; CIM lo consulta; un monitor lo dibuja. Si un campo dice “To Be Filled By O.E.M.”, el dato es ausente o genérico, no una pieza misteriosa. Si un sensor muestra 0 °C o un reloj imposible, contrastá otra fuente antes de diagnosticar.',
      ], 6),
      table('Prueba discriminante por capa', ['Observación', 'Qué acota', 'Qué todavía no prueba'], [
        ['Aparece en UEFI', 'Entrenamiento/enlace básico visible para firmware', 'Estabilidad bajo carga ni integridad de datos'],
        ['Aparece como dispositivo Windows', 'Enumeración y driver cargados', 'Medio físico real ni latencia sana'],
        ['Pasa una lectura de archivo', 'Ruta de I/O funciona en ese instante', 'Celdas marginales, escritura sostenida o firmware marginal'],
        ['Falla en dos sistemas operativos', 'Reduce probabilidad de causa exclusiva de un SO', 'No distingue por sí solo placa, cable o componente'],
      ]),
      callout('yellow', 'REGLA DE ORO', 'Subí una capa sólo cuando la inferior responde', 'No ajustes el Registro para arreglar un cable intermitente. No cambies RAM por un Event ID sin contexto. Registrá qué capa observaste y qué alternativa sigue viva.', 12),
    ],
  }),

  expansionPage('t01-b02-opening', {
    navTitle: 'Cap. III · CPU: ejecutar no es sólo GHz', eyebrow: 'CAPÍTULO 03 · UNIDAD CENTRAL DE PROCESAMIENTO', title: 'GHz marca el pulso. La arquitectura decide cuánto trabajo cabe en él.',
    kind: 'chapter', theme: 'dark',
    chapter: {
      number: '03', question: '¿Qué limita a tu CPU cuando el uso no llega a 100 %?', visual: 'cpu',
      stats: [
        { label: 'ECUACIÓN ÚTIL', value: 'Hz × IPC', note: 'modelo de un núcleo, misma carga' },
        { label: 'PARALELISMO', value: 'ILP + TLP', note: 'dentro de instrucción y entre hilos' },
        { label: 'RÉGIMEN', value: 'P + T + I', note: 'potencia, temperatura y corriente' },
      ],
      paragraphs: [
        'Un procesador busca instrucciones, las decodifica, las ejecuta posiblemente fuera de orden y retira resultados respetando el modelo arquitectural. La frecuencia fija cuántos ciclos ocurren por segundo; IPC cuántas instrucciones retira en promedio por ciclo para esa mezcla. Ninguna de las dos cifras basta sola.',
        'Además conviven núcleos físicos, hilos lógicos SMT y, en ciertos SKU, clases de núcleos. El planificador distribuye trabajo según afinidad, prioridad, topología y retroalimentación. El porcentaje global puede ocultar un hilo saturado o tiempo de espera de memoria.',
      ],
    },
  }),

  expansionPage('t01-b02-cpu-pipeline', {
    navTitle: 'Pipeline, registros y ALU', eyebrow: 'BLOQUE 02 · MICROARQUITECTURA', title: 'Dentro del núcleo: una línea de montaje con predicciones.', subtitle: 'Más ancho y más profundo ayuda sólo si la instrucción correcta y sus datos llegan a tiempo.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'cpu-pipeline', caption: 'Modelo conceptual: un núcleo moderno combina predicción, ventana fuera de orden, ejecución y retiro en orden arquitectural.' },
      prose('Dónde se pierden ciclos', [
        'La búsqueda trae bytes desde la jerarquía de memoria guiada por el predictor de saltos. La decodificación los convierte en microoperaciones; el planificador interno espera operandos y puertos libres. Las unidades enteras, vectoriales y de carga/almacenamiento trabajan en paralelo. El retiro compromete resultados en orden para que excepciones y estado visible sean coherentes.',
        'Un salto mal predicho obliga a descartar trabajo especulativo; un fallo de caché deja operandos esperando; una dependencia serial impide aprovechar todos los puertos. Por eso “pipeline de N etapas” o “ancho de N” no produce un multiplicador universal de FPS.',
      ], 6),
      cards('Cuatro estructuras, cuatro preguntas', [
        { title: 'Registros', text: '¿El operando ya está disponible o depende de otra instrucción?' },
        { title: 'ROB / scheduler', text: '¿Hay ventana suficiente para encontrar trabajo independiente?' },
        { title: 'Puertos / ALU / SIMD', text: '¿La mezcla usa enteros, punto flotante, vectores o memoria?' },
        { title: 'Predictor / TLB', text: '¿Saltos y traducciones aciertan o pagan burbujas?' },
      ], 6),
      callout('blue', 'SEGURIDAD Y ARQUITECTURA', 'Ejecutar especulativamente no cambia el resultado visible permitido', 'La ejecución fuera de orden y especulativa es interna; el retiro preserva la semántica arquitectural. Mitigaciones de seguridad pueden variar el costo según CPU, SO y carga: medí tu versión, no extrapoles una cifra ajena.', 12),
    ],
  }),

  expansionPage('t01-b02-cache-ipc', {
    navTitle: 'Caché, latencia e IPC', eyebrow: 'BLOQUE 02 · JERARQUÍA Y LOCALIDAD', title: 'La CPU más rápida también espera.', subtitle: 'L1/L2/L3 no son “memoria extra”: son apuestas por reutilización espacial y temporal.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'diagram', span: 6, diagram: 'latency-hierarchy', caption: 'Órdenes de magnitud didácticos; cada microarquitectura y frecuencia cambia los ciclos.' },
      { type: 'formula', span: 6, title: 'Convertir ciclos en tiempo', expression: 'latencia (ns) = ciclos ÷ frecuencia (GHz)', explanation: 'Ejemplo derivado: 320 ciclos a 4 GHz = 80 ns. Si sube frecuencia con los mismos ciclos, baja el tiempo; un contador de ciclos no mide directamente ns sin el reloj efectivo.' },
      prose('Localidad espacial y temporal', [
        'Traer una línea de caché —habitualmente 64 bytes en x86— aprovecha datos vecinos: localidad espacial. Volver a usarla antes de expulsarla aprovecha localidad temporal. Un recorrido secuencial de un array suele ocultar latencia con prefetch; una lista enlazada aleatoria expone dependencias y fallos.',
        'L1 es pequeña y cercana; L2 da más capacidad con mayor latencia; L3 puede compartirse entre núcleos, aunque topologías con CCX/CCD o tiles segmentan su alcance. Cruzar dominios añade coherencia e interconexión. Más MiB de L3 no garantizan victoria si el working set ya cabía o el límite era la GPU.',
      ], 6),
      table('IPC comparable, IPC incomparable', ['Comparación', '¿Válida?', 'Condición'], [
        ['Misma app, mismo build, CPU A/B', 'Sí, con cautela', 'Misma escena, ISA/hilos, memoria, potencia y temperatura'],
        ['Juego distinto en la misma CPU', 'No como ranking CPU', 'Cambia mezcla de instrucciones y working set'],
        ['Benchmark sintético vs juego', 'Sólo describe su patrón', 'Un test vectorial no representa lógica ramificada'],
        ['GHz × IPC entre arquitecturas', 'Modelo parcial', 'Sólo instrucciones/s de una carga homogénea, sin memoria/escalado'],
      ], 6),
      callout('yellow', 'EJEMPLO DERIVADO', '4,0 GHz × 1,5 IPC = 6,0 G instrucciones/s', 'Otra CPU a 4,5 GHz × 1,2 IPC retira 5,4 G instrucciones/s en ese modelo. Es ilustración de la identidad, no benchmark ni predicción de FPS.', 12),
    ],
  }),

  expansionPage('t01-b02-smt-hybrid', {
    navTitle: 'Núcleos, SMT y diseño híbrido', eyebrow: 'BLOQUE 02 · TOPOLOGÍA DE EJECUCIÓN', title: 'Ocho núcleos y dieciséis hilos no significan dieciséis núcleos.', subtitle: 'Recursos duplicados, recursos compartidos y decisiones del planificador.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'smt-hybrid', caption: 'SMT añade estado arquitectural para otro hilo, no duplica todo el motor. P/E-cores son clases de núcleos, no “modo rápido/lento” de uno mismo.' },
      cards('Leé la topología sin simplificarla de más', [
        { title: 'SMT / Hyper‑Threading', meta: '2 HILOS ≠ 2× RENDIMIENTO', tone: 'yellow', text: 'Comparte cachés y puertos. Aprovecha burbujas cuando hay paralelismo; puede ayudar poco o variar latencia en cargas sensibles.' },
        { title: 'P-core / E-core', meta: 'INTEL · SKU DEPENDIENTE', tone: 'blue', text: 'Difieren en diseño y objetivos. Thread Director ofrece telemetría/clases al SO; no decide solo ni está en todos los Intel.' },
        { title: 'CCX / CCD / CPPC', meta: 'AMD · FAMILIA DEPENDIENTE', tone: 'green', text: 'Un CCD puede contener núcleos y caché compartida; cruzar CCD tiene otro costo. CPPC comunica capacidades/preferencias al SO.' },
      ]),
      prose('Por qué el SO importa', [
        'Un hilo con alta demanda de un solo núcleo, uno vectorial sostenido y uno de fondo no tienen las mismas necesidades. El planificador considera clases, afinidad, estacionamiento, energía y topología. Una versión antigua de Windows o firmware puede tomar decisiones peores, pero fijar afinidades al azar suele empeorar el equilibrio.',
        'Antes de afirmar “los E-cores causan stutter”, compará la misma build con trazas de planificación y una prueba reversible. Si desactivarlos mejora, cuantificá también throughput y consumo: encontraste una condición de tu carga, no una regla universal.',
      ], 7),
      callout('red', 'PRÁCTICA SEGURA', 'No uses “Realtime” ni afinidades permanentes como cura', 'Prioridad excesiva puede privar a DWM, audio, entrada o almacenamiento. Documentá versión de Windows, topología real y política de energía; revertí cualquier experimento con EVO‑L10.', 5),
    ],
  }),

  expansionPage('t01-b02-frequency-power', {
    navTitle: 'Base, boost y potencia sostenida', eyebrow: 'BLOQUE 02 · RÉGIMEN DINÁMICO', title: 'La frecuencia máxima es una posibilidad condicionada.', subtitle: 'PBP/TDP, PPT, corriente, térmica y carga explican por qué el boost cambia con los minutos.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'power-limits', caption: 'Límites de plataforma y térmicos negocian el punto de operación; el primer límite alcanzado puede cambiar durante el ensayo.' },
      table('Términos que responden preguntas distintas', ['Término', 'Describe', 'No significa'], [
        ['Base clock / PBP', 'Punto de referencia bajo condiciones del fabricante', 'Reloj mínimo o frecuencia observada todo el tiempo'],
        ['Max boost', 'Techo oportunista para SKU y condiciones válidas', 'Todos los núcleos sostenidos a esa frecuencia'],
        ['Intel PL1 / PL2 / Tau', 'Presupuestos de potencia sostenida/turbo y ventana', 'Watts exactos en la pared'],
        ['AMD TDP / PPT', 'Clase térmica / límite de potencia de socket en plataformas definidas', 'El mismo número para todas las placas o modo ECO/OC'],
        ['Effective clock', 'Actividad efectiva considerando estados/intervalos', 'Multiplicador nominal sin sleep/stall'],
      ]),
      prose('Cómo leer una caída de reloj', [
        'Si la frecuencia baja cuando termina la tarea, es ahorro normal. Si baja mientras la carga exige CPU y se acompaña de límite térmico, PPT/PL o corriente, encontraste una pared candidata. Si cae al cambiar de un hilo a todos, puede ser comportamiento previsto por presupuesto.',
        'La utilidad Task Manager resume actividad en una ventana y puede ponderar estados; no atribuye por sí sola el motivo. Registrá reloj por núcleo, temperatura del sensor correcto, potencia reportada y flags de límite con una herramienta compatible. El valor reportado por CPU no mide pérdidas del VRM ni toda la PC.',
      ], 7),
      callout('yellow', 'AHORA COMPROBALO', 'EVO‑L15 separa la primera pared de la segunda', 'Calentamiento, régimen y enfriamiento se observan en ventanas separadas. No subas límites para “arreglar” un cooler insuficiente: primero identificá el mecanismo.', 5),
    ],
  }),

  expansionPage('t01-b02-bottleneck', {
    navTitle: 'CPU-bound: el hilo detrás del promedio', eyebrow: 'BLOQUE 02 · DIAGNÓSTICO DE RENDIMIENTO', title: '“CPU al 40 %” puede convivir con un cuello de CPU.', subtitle: 'Un hilo crítico, latencia de memoria o presentación pueden gobernar el tiempo por frame.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'formula', span: 6, title: 'Modelo de tubería', expression: 'T_frame ≈ max(T_CPU, T_GPU) cuando hay solapamiento', explanation: 'Ejemplo: CPU 12 ms y GPU 8 ms → ritmo cercano a 12 ms (~83 FPS ideal). Si CPU y GPU serializan trabajo o esperan sync/I/O, el modelo simple deja de bastar.' },
      { type: 'diagram', span: 6, diagram: 'render-queue', caption: 'La cola amortigua variación, pero demasiada profundidad agrega espera entre simulación y presentación.' },
      prose('Prueba de resolución: qué demuestra y qué no', [
        'Bajar resolución reduce trabajo de píxeles de la GPU. Si el frametime casi no mejora y el hilo principal sigue igual, aumenta la evidencia de límite CPU o de simulación; no demuestra que “la RAM sea mala”. Escalado dinámico, ray tracing de geometría, draw calls y consumo de CPU también pueden cambiar.',
        'Un CPU-bound puede ser single-thread —un hilo al límite—, throughput —todos los núcleos útiles ocupados— o latencia —espera de caché/RAM/I/O con pocos ciclos útiles—. Mirá Busy/Wait time si la captura lo expone, reloj efectivo, GPU Busy y la distribución por hilos.',
      ], 6),
      table('Patrón observado', ['Serie A → B', 'Hipótesis prioritaria', 'Siguiente control'], [
        ['1080p→720p: GPU Busy cae; frame igual', 'Límite fuera de píxeles GPU', 'Revisar CPU wait, hilos, motor y límite de presentación'],
        ['Misma escena, FPS sube al bajar sombras RT', 'Carga GPU o BVH/VRAM según métricas', 'Aislar una opción gráfica, no el preset entero'],
        ['FPS estable, picos al entrar a zona', 'Streaming, shader compilation o I/O', 'Trazar CPU + disco + compilación, no culpar al promedio'],
      ], 6),
      callout('green', 'CRITERIO DEFENDIBLE', 'Nombrá el mecanismo y la ventana', '“Limitado por CPU en esta escena a 1080p, build X y 60 s” es reproducible. “Esta CPU hace bottleneck” sin juego, resolución ni configuración no lo es.', 12),
    ],
  }),

  expansionPage('t01-b03-opening', {
    navTitle: 'Cap. IV · Memoria RAM', eyebrow: 'CAPÍTULO 04 · MEMORIA DE TRABAJO', title: 'Capacidad evita esperar al disco. Organización decide cuánto aprovechás cada ciclo.',
    kind: 'chapter', theme: 'dark',
    chapter: {
      number: '04', question: '¿Cuánta RAM necesitás, a qué tasa y con qué estabilidad?', visual: 'ram-ddr4',
      stats: [
        { label: 'PRIMER EJE', value: 'CAPACIDAD', note: 'working set + margen' },
        { label: 'SEGUNDO EJE', value: 'MT/s + tCL', note: 'tasa y latencia absoluta' },
        { label: 'TERCER EJE', value: 'TOPOLOGÍA', note: 'canales, ranks y bancos' },
      ],
      paragraphs: [
        'La RAM conserva el working set activo: código, datos, texturas y buffers. Si falta, Windows recicla páginas y puede paginar; si sobra, comprar más capacidad no acelera automáticamente la misma carga.',
        'La fotografía es un DDR4 SO‑DIMM de notebook: su muesca, formato y electrónica no son intercambiables con DDR5 ni con UDIMM de escritorio. Leé placa, CPU y manual antes de comprar.',
      ],
    },
  }),

  expansionPage('t01-b03-generations', {
    navTitle: 'DDR3, DDR4, DDR5 y formatos', eyebrow: 'BLOQUE 03 · COMPATIBILIDAD FÍSICA Y ELÉCTRICA', title: 'La muesca evita un error mecánico. El manual evita los demás.', subtitle: 'DIMM, SO‑DIMM, soldada y CAMM: capacidad y compatibilidad no se deducen del sticker.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'photo', span: 6, asset: 'ram-ddr4', ratio: '16 / 9', caption: 'DDR4 SO‑DIMM real de 16 GB: cuatro paquetes visibles en esta cara; chips por cara no bastan para certificar ranks sin SPD/hoja de datos.' },
      table('Antes de mezclar módulos', ['Dimensión', 'Comprobación', 'Por qué importa'], [
        ['Generación', 'DDR3/DDR4/DDR5 soportada por CPU y placa', 'Ranuras y señalización no son compatibles entre generaciones'],
        ['Formato', 'UDIMM, SO‑DIMM, CAMM o memoria soldada', 'El tamaño físico y la posibilidad de ampliar cambian'],
        ['Topología', 'Capacidad/rank soportados, slots por canal y QVL', 'Cuatro DIMM o ranks densos pueden exigir menor MT/s'],
        ['Perfil', 'JEDEC SPD + XMP/EXPO disponibles', 'La velocidad de marketing puede requerir OC explícito'],
      ], 6),
      prose('Qué cambió en DDR5', [
        'Un DIMM DDR5 organiza dos subcanales independientes de 32 bits de datos (40 bits con ECC en el diseño correspondiente), usa BL16 y trae gestión de alimentación al módulo (PMIC). No significa que un solo DIMM equivalga mágicamente a toda la topología de dos DIMM: ancho total, ranks, canales del controlador y placa siguen importando.',
        'DDR5 incorpora corrección on-die dentro del chip para mejorar manufactura/yield. No detecta todos los errores del bus, controlador o plataforma. ECC de sistema extremo a extremo requiere soporte coordinado de CPU, placa y módulos.',
      ], 7),
      callout('red', 'INSTALACIÓN', 'Apagá, desconectá y descargá estática', 'No fuerces la muesca ni mezcles kits como si fueran uno validado. Si la placa tiene A2/B2 recomendados en el manual, usalos antes de sospechar de la CPU.', 5),
      table('Lectura del etiquetado', ['Ejemplo', 'Lectura correcta', 'Pendiente'], [
        ['PC4‑25600 / DDR4‑3200', 'Hasta ~25.600 MB/s teóricos por canal de 64 bits', 'tCL, voltaje, ranks y soporte a 3200 MT/s'],
        ['16 GB (2×8 GB)', 'Kit de dos módulos con capacidad total 16 GB', 'Si la placa realmente los opera en dos canales'],
        ['“6400” sin unidad', 'Dato incompleto', 'Exigir MT/s, timings, voltaje y perfil exacto'],
      ]),
    ],
  }),

  expansionPage('t01-b03-timings', {
    navTitle: 'MT/s, CAS y timings', eyebrow: 'BLOQUE 03 · TIEMPO Y TRANSFERENCIA', title: 'Un CL más bajo no siempre espera menos nanosegundos.', subtitle: 'La tasa mueve ráfagas; los tiempos gobiernan cuándo una fila y columna pueden responder.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'formula', span: 6, title: 'Latencia CAS de primer orden', expression: 'tCL (ns) = CL × 2000 ÷ MT/s', explanation: 'DDR transfiere en ambos flancos: reloj de comando = MT/s ÷ 2. Ejemplos: 3200 CL22 = 13,75 ns; 5600 CL46 ≈ 16,43 ns. Es sólo CAS, no latencia total.' },
      { type: 'diagram', span: 6, diagram: 'ram-organization', caption: 'Canal → rango → banco → fila/columna. Un banco abierto evita parte del trabajo; un conflicto añade precharge/activate.' },
      prose('Cuatro timings, cuatro etapas', [
        'tCL separa el comando de lectura de los primeros datos; tRCD entre activar una fila y acceder a columnas; tRP para precargar/cerrar la fila; tRAS mínimo de fila activa. tRFC y refresco también aparecen bajo carga. Una prueba de ancho de banda secuencial puede amar MT/s altos; una carga saltarina sensible a dependencias puede responder distinto.',
        'La “latencia verdadera” no sale de dividir CL por MHz comercial sin el factor 2, ni se reduce a CAS. Incluye controlador, cola, estado de bancos, interconexión, coherencia y frecuencia del fabric (por ejemplo UCLK/FCLK en ciertas plataformas AMD).',
      ], 6),
      table('Comparación honesta', ['Configuración', 'tCL derivado', 'Qué falta medir'], [
        ['DDR4‑3200 CL16', '10,00 ns', 'tRCD/tRP, subtimings, ranks, estabilidad y app'],
        ['DDR4‑3600 CL18', '10,00 ns', 'Modo controlador, voltaje y margen real'],
        ['DDR5‑6000 CL30', '10,00 ns', 'UCLK/FCLK, dos subcanales y training'],
        ['DDR5‑6400 CL32', '10,00 ns', 'IMC/placa, cuatro DIMM vs dos y carga objetivo'],
      ], 6),
      callout('yellow', 'CONCLUSIÓN POSIBLE', 'Mismo tCL no implica mismo rendimiento', 'Los cuatro ejemplos comparten sólo el producto CL×ciclo. Mayor MT/s cambia ancho de banda y otros ciclos; la aplicación decide qué pesa más.', 12),
    ],
  }),

  expansionPage('t01-b03-channels-ranks', {
    navTitle: 'Canales, ranks y bancos', eyebrow: 'BLOQUE 03 · ORGANIZACIÓN FÍSICA', title: 'Dos módulos no garantizan dos canales. Dos caras no garantizan dos ranks.', subtitle: 'La topología se confirma con ranura, controlador, SPD y hoja de datos.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'ram-channels', caption: 'La ranura física decide la ruta. “Dual channel” describe operación del controlador, no el color del slot ni la cantidad de chips.' },
      prose('Tres niveles de paralelismo', [
        'Canales independientes permiten solicitudes concurrentes y suman ancho si el patrón los aprovecha. Un rank es un conjunto de chips que responde a una selección común y aporta el ancho del canal/subcanal; dos ranks pueden permitir interleaving mientras uno refresca o prepara otra fila. Bancos y bank groups mantienen paralelismo dentro de cada dispositivo.',
        'Single-sided/double-sided describe montaje físico, no una prueba suficiente de 1R/2R: densidad y organización de chips cambian. Leé el part number del fabricante o SPD avanzado; Windows por sí solo no certifica todos estos detalles.',
      ], 6),
      table('Caso y diagnóstico', ['Configuración', 'Lectura', 'Acción prudente'], [
        ['1×16 GB en placa de dos canales', 'Capacidad suficiente no implica máximo ancho', 'Confirmar si carga es bandwidth-bound antes de ampliar'],
        ['2×8 GB en A1+B1', 'Pueden caer en el mismo canal según routing', 'Contrastar manual; suele recomendar A2+B2'],
        ['4 DIMM / ranks densos', 'Más carga eléctrica al controlador', 'No exigir el MT/s de un kit de dos sin validación'],
        ['Kit mezclado', 'El conjunto negocia denominador común o falla training', 'Guardar SPD, probar JEDEC y validar estabilidad'],
      ], 6),
      callout('blue', 'MEMORIA SOLDADA', 'La misma regla, sin ranura visible', 'En notebooks y Mini PC, LPDDR/DDR soldada puede operar con varios canales de paquetes. No abras para “verificar dual channel”: consultá manual/plataforma y medí el efecto.', 12),
    ],
  }),

  expansionPage('t01-b03-profiles-stability', {
    navTitle: 'JEDEC, XMP, EXPO y estabilidad', eyebrow: 'BLOQUE 03 · CONFIGURACIÓN Y VALIDACIÓN', title: 'El perfil que bootea todavía no es el perfil estable.', subtitle: 'Entrenamiento, estrés mixto, errores corregidos y retorno seguro.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      table('Qué estás activando realmente', ['Mecanismo', 'Qué contiene / hace', 'Límite de la promesa'], [
        ['SPD JEDEC', 'Perfiles estándar y datos de identidad/tiempos', 'Punto conservador de arranque; no optimiza tu carga'],
        ['Intel XMP 2.0 / 3.0', 'DDR4: 2 perfiles; DDR5: hasta 5 (3 fabricante + 2 reescribibles)', 'Overclock: validación depende de CPU, placa, BIOS y kit'],
        ['AMD EXPO', 'Perfil OC DDR5 para plataformas AM5 soportadas', 'Autocertificación del kit no garantiza cualquier combinación'],
        ['Memory Context Restore', 'Reutiliza entrenamiento cuando es válido', 'Puede ocultar/reintroducir inestabilidad; probar cold boots'],
      ]),
      { type: 'steps', span: 7, title: 'Protocolo de aceptación', items: [
        { title: 'Baseline JEDEC', text: 'Guardá perfil, BIOS, voltajes visibles y prueba de estrés sin errores. Exportá configuración si UEFI lo permite.' },
        { title: 'Un cambio', text: 'Activá un solo perfil. No subas voltaje “para ayudar” antes de saber si el perfil funciona.' },
        { title: 'Tres clases de prueba', text: 'Arranques fríos + test de memoria intensivo + carga real prolongada con WHEA/eventos vigilados.' },
        { title: 'Criterio de fallo', text: 'Cualquier error reproducible, corrupción o WHEA atribuible invalida esa configuración aunque “juegue bien”.' },
      ] },
      callout('red', 'RIESGO REAL', 'La RAM inestable corrompe silenciosamente trabajo', 'Un cierre de juego es visible; un bit alterado guardado en un documento puede no serlo. Antes de activar OC, respaldá lo importante. Revisá políticas de garantía del fabricante.', 5),
      prose('Diagnóstico por patrón', [
        'Si falla sólo tras varios minutos, sumá temperatura y margen de voltaje como hipótesis, sin asumirlas. Si falla en cold boot pero mejora tras reintentar, revisá entrenamiento/BIOS. Si Windows Memory Diagnostic no ve errores pero un test multihilo sí, no declaraste “RAM sana”: una herramienta cubre ciertos patrones.',
        'EVO‑L11 pide retorno explícito a JEDEC. “Estable” siempre significa bajo duración, temperatura, patrón y hardware declarados; no es una propiedad eterna del módulo.',
      ], 12),
    ],
  }),

  expansionPage('t01-b03-igpu-uma', {
    navTitle: 'RAM compartida e iGPU', eyebrow: 'BLOQUE 03 · ARQUITECTURA DE MEMORIA UNIFICADA', title: 'Sin VRAM dedicada, el ancho de RAM también dibuja.', subtitle: 'UMA, reserva de firmware, memoria compartida WDDM y presión real.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      prose('Un pool, varios consumidores', [
        'En una iGPU, el motor gráfico accede a memoria del sistema mediante el subsistema de memoria e IOMMU/GpuMmu. No hay un pool físico separado como en muchas dGPU, aunque firmware puede reservar una región para framebuffers o funciones específicas. WDDM distingue memoria local y compartida y administra presupuestos; “dedicated 512 MB” en un panel no es toda la memoria gráfica utilizable.',
        'CPU y iGPU compiten por capacidad y ancho de banda. Pasar de un canal a dos puede mejorar mucho una carga gráfica limitada por memoria; pasar de 16 a 32 GB ayuda si el working set desbordaba, no por duplicar capacidad en abstracto.',
      ], 7),
      { type: 'formula', span: 5, title: 'Presupuesto de textura cruda', expression: '3840×2160×4 B ≈ 31,64 MiB por superficie RGBA8', explanation: 'Sin mipmaps, compresión, depth ni copias. La VRAM no se calcula multiplicando esta cifra por un número fijo de buffers: cada motor difiere.' },
      table('Señal y lectura', ['Observación', 'Hipótesis', 'Control'], [
        ['Sube RAM compartida y aparecen hard faults', 'Working set total excede capacidad', 'Reducir texturas/carga y observar commit + disponible'],
        ['iGPU ocupada, canales 1→2 mejora mucho', 'Ancho de memoria candidato', 'Mantener mismo MT/s/timings y medir GPU Busy'],
        ['Reserva UEFI 512 MB→2 GB sin cambio', 'La reserva no era límite activo', 'No seguir subiéndola; mirar presupuesto real del motor'],
      ], 7),
      callout('green', 'RECOMENDACIÓN DE COMPRA', 'Para iGPU, priorizá topología compatible', 'Dos módulos idénticos en las ranuras correctas o memoria soldada multicanal suelen importar más que perseguir un perfil extremo inestable. Confirmá qué soporta el modelo exacto.', 5),
    ],
  }),
];
