import type { Tomo01PageDefinition } from '../types';
import { callout, cards, expansionPage, prose, table } from './helpers';

export const TOMO01_GRAPHICS_PLATFORM_EXPANSION: Tomo01PageDefinition[] = [
  expansionPage('t01-b04-opening', {
    navTitle: 'Cap. V · GPU: del dato al píxel', eyebrow: 'CAPÍTULO 05 · PROCESAMIENTO GRÁFICO', title: 'La GPU no “pone FPS”: transforma escenas bajo un presupuesto de tiempo.',
    kind: 'chapter', theme: 'dark',
    chapter: {
      number: '05', question: '¿Dónde se gasta cada milisegundo y cada byte de VRAM?', visual: 'gpu-pcb',
      stats: [
        { label: 'TRABAJO', value: 'SIMD / RT', note: 'cómputo, raster y ray tracing' },
        { label: 'MEMORIA', value: 'GB + GB/s', note: 'capacidad y ancho son ejes distintos' },
        { label: 'ENTREGA', value: 'GPU BUSY', note: 'renderizado ≠ presentado' },
      ],
      paragraphs: [
        'El PCB de la fotografía corresponde a una GTX 780 de 2013: se reconocen GPU, memoria alrededor del die, VRM y conectores. Sirve para localizar funciones físicas, no para inferir prestaciones de una arquitectura actual.',
        'Una iGPU integra cómputo gráfico en el paquete del procesador y comparte memoria del sistema. Una dGPU añade motor, controladores, memoria local y alimentación propios. Ambas ejecutan un pipeline definido por API, compilador, driver y aplicación.',
      ],
    },
  }),

  expansionPage('t01-b04-architecture', {
    navTitle: 'Arquitectura de una GPU', eyebrow: 'BLOQUE 04 · PARALELISMO MASIVO', title: 'Miles de unidades pequeñas, organizadas para trabajar juntas.', subtitle: 'SM/CU, warps/wavefronts, caché, ROP, aceleradores y por qué no se cuentan “núcleos” entre marcas.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'gpu-architecture', caption: 'Vista funcional independiente de proveedor: los nombres SM, CU y Xe-core no describen bloques idénticos.' },
      prose('Divergencia, ocupación y equilibrio', [
        'Los shaders agrupan hilos que ejecutan la misma instrucción sobre datos distintos (SIMT/SIMD). Si dentro de un warp/wavefront unos hilos toman un if y otros el else, ambos caminos pueden serializarse: divergencia. El compilador reordena y registra recursos; demasiados registros por hilo reducen cuántos grupos caben activos.',
        'Ocupación alta ayuda a ocultar latencia, pero no garantiza saturación útil. Un shader puede estar limitado por ancho de memoria, texturas, ALU, sincronización o raster. Contar CUDA cores, stream processors o Xe vector engines entre proveedores es comparar unidades distintas.',
      ], 6),
      table('Bloque y cuello posible', ['Unidad', 'Función', 'Síntoma de presión'], [
        ['Shader / ALU / tensor-matrix', 'Cálculo, IA, denoising y operaciones especializadas', 'Cómputo alto; mejora al reducir complejidad del shader'],
        ['TMU / sampler', 'Filtrado y muestreo de texturas', 'Costo con anisotropía y múltiples muestras'],
        ['ROP / raster / pixel backend', 'Rasterización, blending y salida de color/depth', 'Sensibilidad a resolución, MSAA y overdraw'],
        ['RT / BVH units', 'Intersección y traversal acelerado', 'Escalas con rayos/escena, no sólo con píxeles'],
        ['Video engine', 'Encode/decode dedicado', 'No equivale al 3D engine; verificar codec/bit depth'],
      ], 6),
      callout('blue', 'iGPU ≠ dGPU RECORTADA', 'Cambia todo el presupuesto físico', 'Memoria unificada, TDP compartido y área de silicio redefinen el equilibrio. Una dGPU de bajo consumo también puede depender de x4 eléctricos y VRAM estrecha: leé implementación, no sólo el nombre de gama.', 12),
    ],
  }),

  expansionPage('t01-b04-pipeline', {
    navTitle: 'Pipeline gráfico y rasterización', eyebrow: 'BLOQUE 04 · DE LA GEOMETRÍA A LA PANTALLA', title: 'Un triángulo recorre etapas; una pantalla sólo ve el resultado final.', subtitle: 'Draw call, vértices, raster, shading, depth, composición y presentación.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'graphics-pipeline', caption: 'Pipeline simplificado Direct3D/Vulkan: compute y ray tracing pueden alimentar recursos consumidos por el camino raster.' },
      cards('Cuatro maneras de gastar el mismo frame', [
        { title: 'CPU / submission', meta: 'MUCHOS OBJETOS', tone: 'yellow', text: 'Preparar escena, visibilidad, materiales y comandos. Más draw calls o estado cambiante pueden limitar antes que los píxeles.' },
        { title: 'Geometría', meta: 'VÉRTICES / TESSELLATION', tone: 'blue', text: 'Transformar y recortar triángulos. Mesh shaders cambian la organización, no eliminan el presupuesto.' },
        { title: 'Píxeles / overdraw', meta: 'RESOLUCIÓN / ALPHA', tone: 'green', text: 'Partículas transparentes dibujan capas sobre el mismo píxel; 1080p puede costar más que 1440p si el shader y overdraw crecen.' },
        { title: 'Ray tracing', meta: 'ESTRUCTURAS + RAYOS', tone: 'red', text: 'Construir/actualizar BVH, recorrer rayos y hacer denoising. RT no es “otra resolución”, añade trabajo y memoria.' },
      ]),
      prose('Depth, culling y sincronización', [
        'Early-Z puede descartar píxeles ocultos antes del shader si el material lo permite; alpha test, escritura de depth desde shader u orden desfavorable reducen esa ventaja. Frustum/occlusion culling evita enviar trabajo invisible, pero medirlo en CPU también cuesta.',
        'En APIs explícitas, barreras y layout de recursos deben ser correctos. Una barrera demasiado amplia serializa GPU; una ausente produce carreras/artefactos. El driver valida y compila, pero no convierte cualquier mal patrón en rendimiento gratuito.',
      ], 7),
      callout('yellow', 'MEDICIÓN', 'GPU Busy no es temperatura ni porcentaje Task Manager', 'GPU Busy estima cuándo la GPU trabajó para la aplicación dentro del intervalo. Separá tiempo de CPU, GPU y espera de presentación con PresentMon; un único “99 %” no localiza la etapa.', 5),
    ],
  }),

  expansionPage('t01-b04-vram-bandwidth', {
    navTitle: 'VRAM, bus y ancho de banda', eyebrow: 'BLOQUE 04 · CAPACIDAD CONTRA VELOCIDAD', title: 'Ocho GB pueden sobrar en una escena y quedar cortos en otra.', subtitle: 'Capacidad instalada, residencia, asignación, compresión y tasa útil.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'photo', span: 5, asset: 'gpu-pcb', ratio: '16 / 9', caption: 'GTX 780 histórica: los chips rodean al die para acortar rutas de memoria. La disposición no permite deducir bus ni capacidad sin part numbers.' },
      { type: 'formula', span: 7, title: 'Ancho teórico de memoria', expression: 'BW (GB/s) = bus_bits × tasa_Gbps_por_pin ÷ 8', explanation: '256 bits × 16 Gb/s ÷ 8 = 512 GB/s brutos. No es throughput sostenido: refresco, accesos, compresión, cachés y mezcla cambian el útil.' },
      prose('Instalada, asignada, dedicada en uso y residente', [
        'La VRAM instalada es física. El presupuesto que reporta el driver combina reglas WDDM, memoria local y, cuando corresponde, memoria compartida. Un juego puede reservar más de lo que toca por frame, o descartar/recargar recursos según su streaming. “Asignada” no equivale a working set activo.',
        'Cuando el conjunto realmente necesario excede memoria local, entran migraciones por PCIe, evicciones y esperas. El síntoma puede ser stutter, no sólo menos FPS promedio. En DX12 la aplicación administra heaps y residencia de forma mucho más explícita; en iGPU UMA no hay segundo pool físico que “llenar”.',
      ], 7),
      table('Prueba para aislar VRAM', ['Experimento', 'Resultado que apoya presión', 'Control necesario'], [
        ['Bajar sólo calidad de texturas', 'Desaparecen picos y baja residencia sin perder escala geométrica', 'Misma ruta, shaders calientes y resolución'],
        ['Bajar resolución', 'Menos superficies de render/RT; mejora moderada', 'No confundir con alivio de ALU/ROP'],
        ['Observar PCIe + memoria compartida', 'Transferencias coinciden con stutter', 'Correlación temporal, no una captura aislada'],
      ], 5),
      callout('red', 'MITO', '“El juego usa 7,8 de 8 GB: necesito 12 GB”', 'No necesariamente. La asignación puede ser oportunista. Buscá evicciones, faltas, tiempos y cambio al reducir recursos antes de convertir un contador en recomendación de compra.', 12),
    ],
  }),

  expansionPage('t01-b04-pcie-resbar', {
    navTitle: 'PCIe, enlaces y Resizable BAR', eyebrow: 'BLOQUE 04 · TRANSPORTE CPU ↔ GPU', title: 'x16 físico puede negociar x4 eléctrico. Y quizá no importe en tu carga.', subtitle: 'Generación, lanes, retimers, bifurcación, BAR y transferencias reales.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'diagram', span: 7, diagram: 'pcie-link-budget', caption: 'Cálculo unidireccional con codificación 128b/130b para PCIe 3.0–5.0; protocolo reduce el útil. PCIe 6.0/7.0 usa PAM4/FLIT y otro modelo.' },
      { type: 'formula', span: 5, title: 'Presupuesto PHY', expression: 'GB/s = GT/s × 128/130 ÷ 8 × lanes', explanation: 'Gen4 x16 ≈ 31,51 GB/s por dirección; Gen4 x4 ≈ 7,88 GB/s. La tasa negociada cambia con ahorro de energía en reposo.' },
      prose('Capacidad negociada vs tráfico demandado', [
        'Una GPU x16 en un slot conectado a x4 pierde techo, pero el impacto depende de cuánto transfiere durante el frame. Con assets residentes, puede ser pequeño; con streaming intenso, poca VRAM o compute host↔device, puede dominar. Revisá velocidad bajo carga y ancho eléctrico real, no sólo el largo del conector.',
        'Resizable BAR permite exponer una ventana mayor del framebuffer a la CPU; no aumenta VRAM ni ancho PCIe. Requiere cadena compatible —GPU/VBIOS, CPU, UEFI/placa y driver— y soporte por título. En algunos juegos puede ser neutro o regresivo: perfil del vendor y A/B propio.',
      ], 6),
      table('Antes de culpar al slot', ['Chequeo', 'Dato válido', 'Trampa'], [
        ['Enlace', 'Gen y xN activos bajo carga', 'Leer x1 en idle y diagnosticar cable/slot'],
        ['Compartición', 'Manual: slot/M.2 que resta lanes', 'Suponer que todos los x16 largos van directos a CPU'],
        ['Señal', 'Errores WHEA PCIe / reentrenamientos', 'Cambiar Gen5 a Gen4 sin registrar si los errores cesan'],
      ], 6),
      callout('green', 'PROTOCOLO', 'EVO‑L12 cruza tres ejes sin mezclarlos', 'Registrá VRAM/residencia, enlace bajo carga y escalado. Cada uno responde a otra pregunta; ninguno reemplaza una serie de frametimes.', 12),
    ],
  }),

  expansionPage('t01-b04-apis-drivers', {
    navTitle: 'DirectX, Vulkan y drivers', eyebrow: 'BLOQUE 04 · INTERFAZ Y TRADUCCIÓN', title: 'La API define un contrato. El driver lo materializa en tu GPU.', subtitle: 'Feature level, compilación de shaders, colas y actualizaciones con retorno.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      table('Tres piezas que suelen confundirse', ['Pieza', 'Responsabilidad', 'Cómo se prueba'], [
        ['Motor del juego', 'Escena, recursos, threading y elección de pases', 'Misma escena/build y backend disponible'],
        ['API + runtime', 'Objetos, comandos, sincronización y presentación', 'Feature level/extensiones y validation layer sólo en depuración'],
        ['Driver + shader compiler', 'JIT/AOT, caché, gestión WDDM y optimización', 'Versión exacta, caché caliente/fría y traza'],
      ]),
      prose('DirectX 11, DirectX 12 y Vulkan', [
        'DX11 abstrae más gestión en runtime/driver; DX12 y Vulkan exponen control explícito sobre memoria, barreras, colas y pipelines. Eso permite escalar mejor envío multihilo cuando el motor lo aprovecha, pero traslada responsabilidad a la aplicación. Elegir DX12 no garantiza más FPS ni menos stutter.',
        'La primera aparición de un efecto puede compilar un pipeline state object (PSO) y producir un pico. Precalentamiento del juego y caché de shaders cambian la segunda pasada. Si tu objetivo es comparar GPUs, separá primer recorrido frío y recorridos calientes; no mezcles ambos en un promedio sin etiqueta.',
      ], 6),
      { type: 'steps', span: 6, title: 'Driver: cambio reversible, no ritual', items: [
        { title: 'Registrá baseline', text: 'Proveedor, versión, fecha, procedencia y problema observable.' },
        { title: 'Descargá del fabricante', text: 'Windows Update puede ser válido; para features nuevas verificá release notes y SKU.' },
        { title: 'Conservá instalador previo', text: 'Sabé cómo volver y qué perfiles/cachés se modifican.' },
        { title: 'DDU es excepción', text: 'Modo seguro y limpieza profunda ante corrupción/conflicto justificado, no en cada update.' },
      ] },
      table('Store y paquetes', ['Síntoma', 'Hipótesis', 'Prueba'], [
        ['Dispositivo con código de error', 'Paquete faltante/incompatible o hardware', 'Detalles del dispositivo + eventos PnP, no “driver updater” genérico'],
        ['Sólo falla backend Vulkan', 'Compilador/runtime/extensión o app', 'Misma escena en otro backend + log del juego'],
        ['Cuelgue + recuperación de video', 'Timeout/TDR es síntoma, no causa', 'Eventos Display/WHEA, OC, temperatura y versión'],
      ]),
    ],
  }),

  expansionPage('t01-b04-scaling-framegen', {
    navTitle: 'Upscaling y frame generation', eyebrow: 'BLOQUE 04 · RECONSTRUCCIÓN TEMPORAL Y ESPACIAL', title: 'Más cuadros mostrados no siempre significan más simulación ni menos latencia.', subtitle: 'DLSS, FSR y XeSS: render interno, motion vectors, artefactos y cadencia.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'frame-generation', caption: 'Separá tres contadores: frames simulados, frames renderizados y frames presentados. La interpolación necesita vecinos y ocurre después del trabajo base.' },
      table('Tecnología y variable que conserva', ['Técnica', 'Qué cambia', 'Qué no promete'], [
        ['Native + TAA', 'Render a resolución objetivo y acumulación temporal', 'Ausencia de ghosting o aliasing en todo contenido'],
        ['DLSS / FSR / XeSS upscaling', 'Render interno menor + reconstrucción espacial/temporal', 'Calidad idéntica a nativo ni mismo resultado entre versiones'],
        ['Frame Generation', 'Inserta cuadros generados entre cuadros renderizados', 'Duplicar respuesta de entrada o simulación'],
        ['Reflex / Anti‑Lag / XeLL', 'Reduce cola o alinea presentación en cadena soportada', 'Latencia cero ni click‑to‑photon sin medición externa'],
      ]),
      prose('Cómo evaluar calidad y respuesta', [
        'Usá la misma escena en movimiento: bordes finos, partículas, HUD, desoclusiones y foliage. Compará modo Calidad/Balanceado/Rendimiento por nombre de versión; los factores y backends cambian. Un screenshot quieto esconde defectos temporales.',
        'Con FG, registrá FPS renderizados/base y FPS presentados si la herramienta los distingue, además de pacing. La entrada sigue vinculada a actualizaciones simuladas/renderizadas, aunque una presentación más fluida puede percibirse mejor. Una base demasiado baja amplifica artefactos y respuesta pobre.',
      ], 7),
      callout('yellow', 'ETIQUETA OBLIGATORIA', 'No escribas “180 FPS” sin decir de qué', 'Formato mínimo: “90 FPS renderizados / 180 presentados con FG; 1440p output; preset X; versión Y”. Si medís latencia, indicá sensor y punto de captura.', 5),
    ],
  }),

  expansionPage('t01-b05-opening', {
    navTitle: 'Cap. VI · Motherboard y firmware', eyebrow: 'CAPÍTULO 06 · LA PLATAFORMA QUE REPARTE RECURSOS', title: 'La motherboard no da FPS: decide qué puede conectarse, alimentarse y negociarse.',
    kind: 'chapter', theme: 'dark',
    chapter: {
      number: '06', question: '¿Qué rutas comparten CPU, chipset, RAM, GPU y almacenamiento?', visual: 'socket',
      stats: [
        { label: 'COMPATIBILIDAD', value: 'SOCKET + BIOS', note: 'revisión y CPU Support List' },
        { label: 'ALIMENTACIÓN', value: 'VRM + PCB', note: 'corriente, disipación y sensores' },
        { label: 'RUTAS', value: 'CPU + PCH', note: 'lanes compartidos por diseño' },
      ],
      paragraphs: [
        'El socket LGA de la foto muestra contactos en la placa: una astilla o pin doblado puede romper memoria, PCIe o encendido. Nunca toques el arreglo ni instales una CPU de otro zócalo aunque el paquete “parezca entrar”.',
        'El chipset extiende conectividad detrás de un enlace finito; el VRM convierte 12 V en los niveles que exige cada dominio; UEFI inicializa y expone políticas. El manual de la revisión exacta es el mapa canónico de estas decisiones.',
      ],
    },
  }),

  expansionPage('t01-b05-vrm-anatomy', {
    navTitle: 'VRM: convertir y sostener', eyebrow: 'BLOQUE 05 · ELECTRÓNICA DE PLATAFORMA', title: 'Doce volts entran. Fracciones de volt y decenas de amperes salen.', subtitle: 'PWM, fases, MOSFET/power stages, inductores, capacitores y disipador.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'diagram', span: 7, diagram: 'motherboard-vrm', caption: 'Etapa síncrona simplificada. “8+2+1” suele separar dominios Vcore/SoC/otros; no prueba por sí solo calidad.' },
      { type: 'formula', span: 5, title: 'Corriente y pérdida', expression: 'I ≈ P_core ÷ V_core; P_loss ≈ P_out × (1/η − 1)', explanation: 'Ejemplo derivado: 90 W a 1,1 V ≈ 82 A. Con η=90 %, pérdida ≈10 W distribuida. No mide tu placa: ilustra escala.' },
      prose('Por qué el disipador forma parte del VRM', [
        'El controlador PWM sincroniza conmutación; power stages/MOSFET conmutan; inductores alisan corriente; capacitores amortiguan transitorios. Varias fases reparten rizado y calor, pero un power stage moderno de una fase puede superar a diseños antiguos de varias. Componentes, frecuencia, PCB, airflow y firmware importan juntos.',
        'Si el VRM supera su límite, puede reducir boost aunque la CPU parezca fresca. En placas que no exponen temperatura VR, un flujo de aire superior y una comparación sostenida dan indicios, no una lectura certificada. No toques el disipador para “sentir” temperatura.',
      ], 6),
      table('Cómo evaluar sin caer en marketing', ['Dato', 'Útil para', 'Insuficiente para'], [
        ['Esquema de bloques', 'Dominios y alimentación', 'Temperatura bajo tu CPU/case'],
        ['Corriente nominal de power stage', 'Escala teórica por componente', 'Suma ingenua sin duty, térmica ni configuración'],
        ['Ensayo térmico independiente', 'Conducta con CPU/cooling definidos', 'Generalizar a otro case sin flujo'],
      ], 6),
      callout('red', 'SEGURIDAD', 'No puentes pines ni midas con punta suelta energizado', 'Un corto cerca del socket puede destruir CPU y placa. Para este tomo alcanzan documentación, sensores soportados y observación no invasiva.', 12),
    ],
  }),

  expansionPage('t01-b05-uefi-post', {
    navTitle: 'UEFI, POST y compatibilidad', eyebrow: 'BLOQUE 05 · ANTES DE WINDOWS', title: 'Si falla antes del logo del SO, el Registro todavía no participa.', subtitle: 'SEC/PEI/DXE/BDS conceptuales, entrenamiento, LEDs de POST, BIOS y CMOS.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'steps', span: 6, title: 'Secuencia funcional de arranque', items: [
        { title: 'Inicialización temprana', text: 'Reset, firmware y memoria mínima; comprobaciones de plataforma.' },
        { title: 'Memoria y dispositivos', text: 'Entrena DDR, descubre PCIe/almacenamiento y carga drivers DXE.' },
        { title: 'Boot Manager', text: 'Selecciona entrada UEFI, transfiere control al loader y mantiene runtime services.' },
        { title: 'Windows loader/kernel', text: 'Aquí comienza la parte del arranque que WPR puede atribuir con mayor detalle.' },
      ] },
      prose('Actualizar BIOS: beneficio y riesgo', [
        'Actualizá por soporte de CPU, corrección de seguridad, estabilidad de memoria o bug documentado en release notes. Usá archivo para modelo y revisión exactos, alimentación estable y el método del fabricante. Una interrupción puede dejar la placa sin arranque si no tiene recuperación.',
        'Clear CMOS restaura parámetros guardados, no “baja de versión” el firmware. Puede borrar perfiles de arranque, fecha y OC. Anotá antes modo SATA/RAID, Secure Boot, fTPM y configuración de red/virtualización. No uses objetos metálicos con la placa energizada.',
      ], 6),
      table('LED o síntoma POST', ['Indicador', 'Qué revisar primero', 'Qué no concluir'], [
        ['CPU / DRAM', 'Socket, alimentación EPS, asiento, ranuras y training prolongado', 'CPU muerta sin prueba cruzada'],
        ['VGA', 'GPU en slot primario, PCIe power, monitor y salida iGPU', 'Driver Windows corrupto antes del POST'],
        ['BOOT', 'Dispositivo visible UEFI, partición EFI y Boot Order', 'SSD roto por una entrada BCD ausente'],
      ]),
      callout('yellow', 'TRAZABILIDAD', 'BIOS forma parte del baseline', 'Anotá marca, revisión de PCB, versión y fecha BIOS, AGESA/microcode si se expone y cambios respecto de defaults. Dos capturas con BIOS distinta no son el mismo A.', 12),
    ],
  }),

  expansionPage('t01-b05-lanes', {
    navTitle: 'Lanes PCIe y bifurcación', eyebrow: 'BLOQUE 05 · MAPA DE RECURSOS', title: 'Todos los puertos pueden funcionar. No todos tienen una autopista propia.', subtitle: 'Rutas directas a CPU, enlace al chipset y switches que cambian al poblar slots.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'pcie-lane-map', caption: 'Topología ilustrativa, no un modelo específico: verificá manual. El enlace CPU↔chipset es compartido por dispositivos PCH activos.' },
      prose('Largo mecánico, ancho eléctrico y bifurcación', [
        'Un slot x16 físico puede cablearse x16, x8 o x4. Algunas placas dividen x16 de CPU en x8/x8 al instalar una segunda placa; otras soportan x8/x4/x4 para adaptadores específicos. Eso es bifurcación: requiere soporte CPU/UEFI/routing, no un splitter pasivo cualquiera.',
        'Un M.2 puede compartir lanes con un slot PCIe o desactivar puertos SATA. Las condiciones dependen de la generación de CPU instalada. El enlace al chipset suele tener ancho limitado: SSD NVMe + red 10GbE + capturadora concurrentes pueden saturarlo aunque cada dispositivo funcione rápido por separado.',
      ], 6),
      table('Ejemplo derivado de suma concurrente', ['Flujo detrás del PCH', 'Ideal unidireccional', 'Lectura'], [
        ['SSD a Gen4 x4', '7,88 GB/s brutos PHY', 'Ya consume el equivalente teórico de un enlace Gen4 x4 antes del overhead'],
        ['Red 10 Gb/s', '1,25 GB/s brutos', 'Suma tráfico; protocolo y payload reducen útil'],
        ['USB 10 Gbps', '1,25 GB/s brutos', 'Host/controller y hub pueden añadir otra compartición'],
      ], 6),
      callout('blue', 'PRÁCTICA', 'Dibujá tu placa con flechas y condiciones', 'EVO‑L13 transforma el diagrama del manual en un inventario poblado: qué hay instalado, a qué Gen/xN negocia y qué puerto cambia al moverlo.', 12),
    ],
  }),

  expansionPage('t01-b05-io-connectors', {
    navTitle: 'M.2, SATA, USB, red y audio', eyebrow: 'BLOQUE 05 · CONECTIVIDAD SIN AMBIGÜEDAD', title: 'La forma del conector nunca cuenta toda la especificación.', subtitle: 'Claves M.2, tasas USB‑IF, cabeceras internas y capacidades opcionales.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      table('Conector y capacidad son ejes separados', ['Interfaz', 'Lo que la forma sí dice', 'Lo que debés verificar'], [
        ['M.2 Key M / B+M', 'Perfil de ranura y tamaño 2230/2242/2260/2280/22110', 'NVMe PCIe vs SATA, Gen/xN y disipador compatible'],
        ['SATA 6 Gb/s', 'Conector datos + alimentación separados', 'AHCI/RAID, cable/puerto y ~600 MB/s techo bruto'],
        ['USB‑C', 'Conector reversible', 'USB 5/10/20/40/80Gbps, PD watts, DisplayPort/Thunderbolt y cable'],
        ['USB‑A', 'Forma clásica, color no normativo fiable', 'Tasa real del puerto y host; cable y dispositivo'],
        ['2,5 GbE / Wi‑Fi', 'Tecnología de enlace', 'Módulo/antena/router, negociación y throughput útil'],
      ]),
      cards('Cabeceras internas que no deben improvisarse', [
        { title: 'USB 2.0 / 3.x / Type‑E', text: 'Pines, orientación y pinout distintos. Consultá manual antes de adaptar.' },
        { title: 'ARGB 5 V vs RGB 12 V', text: 'Conectar 5 V direccionable a 12 V puede destruir LEDs.' },
        { title: 'Front panel / audio', text: 'HD Audio y AC’97 no se fuerzan; power/reset sí requieren mapa de pines.' },
      ]),
      prose('Ejemplo USB: cuatro preguntas antes de comprar', [
        '¿Qué tasa soporta el host? ¿Qué tasa soporta el dispositivo? ¿El cable está certificado para esa tasa y longitud? ¿Necesitás además video o carga PD? “USB‑C 100 W” describe una capacidad de alimentación del sistema, no 100 W entregados por cualquier puerto ni 40 Gbps de datos.',
        'La nomenclatura actual de USB‑IF prioriza USB 5Gbps, 10Gbps, 20Gbps, 40Gbps y 80Gbps. Los nombres históricos “3.2 Gen 1/2/2x2” dificultaban comparar: convertilos a tasa explícita al registrar hardware.',
      ], 7),
      callout('yellow', 'MEDICIÓN', 'Tasa de señalización ≠ velocidad de copia', 'Un SSD externo USB 10Gbps comparte protocolo, controlador, cable, filesystem y caché del destino. Medí extremo a extremo y registrá los cuatro eslabones.', 5),
    ],
  }),

  expansionPage('t01-b05-manual-compatibility', {
    navTitle: 'Manual, QVL y compatibilidad total', eyebrow: 'BLOQUE 05 · INGENIERÍA DE COMPRA', title: '“Es compatible” es una tabla, no una palabra.', subtitle: 'Diez restricciones que deben cumplirse a la vez antes de actualizar una pieza.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      table('Matriz previa a comprar o actualizar', ['Restricción', 'Documento canónico', 'Pregunta de aceptación'], [
        ['CPU / BIOS', 'CPU Support List + revisión PCB', '¿La versión mínima ya está instalada o hay Flashback?'],
        ['RAM', 'Manual + QVL + HDS CPU', '¿Capacidad/ranks/slots soportan el MT/s deseado?'],
        ['Cooler', 'Socket + keep-out + altura case', '¿Tapa RAM/VRM y entra con el panel cerrado?'],
        ['GPU', 'Largo/alto/slots + PSU', '¿Cabe con cable doblado sin radio excesivo?'],
        ['PSU', 'Conectores ATX/EPS/12V‑2x6 y potencia', '¿Tiene conector nativo correcto, margen y protecciones?'],
        ['Almacenamiento', 'Mapa M.2/SATA del manual', '¿Qué puertos se desactivan o comparten?'],
        ['Case / airflow', 'Especificaciones placa+case', '¿Hay montaje, intake despejado y presión de cable?'],
        ['SO / licencias', 'Requisitos Windows + política', '¿TPM/Secure Boot/driver y activación quedan cubiertos?'],
      ]),
      prose('QVL es evidencia de combinaciones probadas, no lista exclusiva', [
        'Que un kit no figure en QVL no demuestra incompatibilidad; que figure valida una configuración y revisión concretas, no todos los voltajes o cuatro módulos mezclados. Para servidores/estaciones o datos críticos, elevá el peso de validación oficial.',
        'Antes de desarmar, fotografiá conectores, exportá firmware/configuración, medí baseline y prepará retorno. Una actualización de placa puede cambiar audio, red, suspend/resume, controladores y enumeración: el proyecto no termina cuando Windows bootea.',
      ], 7),
      callout('green', 'ENTREGABLE', 'EVO‑L13 cierra el circuito', 'Tu hoja debe contener modelo exacto, revisión, BIOS, diagrama de lanes, matriz de puertos y lista de compatibilidades pendientes. Lo desconocido se marca UNKNOWN, nunca “seguro compatible”.', 5),
    ],
  }),
];
