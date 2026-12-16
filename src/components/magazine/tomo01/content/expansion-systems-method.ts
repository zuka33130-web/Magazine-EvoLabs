import { TOMO01_PAGE_BY_ID } from '../curriculum';
import type { Tomo01PageDefinition } from '../types';
import { callout, cards, expansionPage, prose, table } from './helpers';

const f = (id: string) => String(TOMO01_PAGE_BY_ID.get(id) ?? '—').padStart(2, '0');

export const TOMO01_SYSTEMS_METHOD_EXPANSION: Tomo01PageDefinition[] = [
  expansionPage('t01-b08-architecture', {
    navTitle: 'Arquitectura interna de Windows', eyebrow: 'BLOQUE 08 · DEL PROCESO AL HARDWARE', title: 'Windows separa privilegios para que una app no tenga el poder del kernel.', subtitle: 'Procesos, hilos, servicios, DWM, ejecutivo, HAL y drivers en una sola ruta.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'windows-architecture', caption: 'Mapa conceptual, no lista exhaustiva: las aplicaciones cruzan a kernel mediante interfaces controladas; drivers comparten ese nivel de privilegio.' },
      prose('Proceso es contenedor; hilo es ejecución', [
        'Un proceso posee espacio de direcciones virtual, handles, token de seguridad y recursos. Un hilo es la unidad que el planificador ejecuta en una CPU lógica. Un servicio puede correr dentro de un proceso dedicado o compartido como `svchost`; Task Manager puede agruparlo hasta que consuma recursos según política.',
        'DWM compone ventanas usando el stack gráfico; Explorer es shell, no el kernel. Cerrar Explorer cambia el escritorio, no “desactiva Windows”. Matar un proceso de sistema o elevar una app a Realtime puede degradar precisamente entrada, audio y presentación.',
      ], 6),
      table('Síntoma y capa de atribución', ['Vista', 'Qué permite ver', 'Siguiente instrumento'], [
        ['Task Manager', 'Uso agregado por proceso, GPU engine, startup e historial', 'Resource Monitor o contadores para disco/memoria'],
        ['Resource Monitor', 'Handles, discos/archivos, red y memoria por proceso', 'WPR/WPA si la ventana o causa no alcanza'],
        ['WPA (ETW)', 'CPU sampling, context switches, DPC/ISR, disk y presentación', 'Call stacks + símbolos + hipótesis temporal'],
        ['Event Log', 'Transiciones y errores publicados por proveedores', 'Correlación con carga/traza; no árbol de culpables'],
      ], 6),
      callout('blue', 'PRIVILEGIOS', 'Administrador no significa modo kernel', 'Elevar PowerShell cambia el token y acceso del proceso; el código sigue en user mode. Un driver firmado, en cambio, ejecuta en kernel y exige procedencia y estabilidad mucho más estrictas.', 12),
    ],
  }),

  expansionPage('t01-b08-virtual-memory', {
    navTitle: 'Memoria virtual, commit y pagefile', eyebrow: 'BLOQUE 08 · MEMORIA WINDOWS EN PROFUNDIDAD', title: 'RAM libre no es desperdicio. Pagefile usado tampoco prueba falta de RAM.', subtitle: 'Working set, private bytes, standby, hard faults y commit limit.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'virtual-memory', caption: 'Las páginas privadas modificadas necesitan respaldo si son desalojadas. El pagefile amplía commit backing; no convierte HDD/SSD en la misma latencia que DRAM.' },
      table('Contadores que no son sinónimos', ['Métrica', 'Definición práctica', 'Lectura errónea'], [
        ['In use / Working Set', 'Páginas físicas actualmente asignadas/residentes', '“Todo lo que la app pidió al sistema”'],
        ['Available', 'Standby + Free + Zeroed disponible sin paginar según estado', 'Sólo la fila “Free” de RAMMap'],
        ['Committed A / B', 'Cargo de commit privado respaldado / límite actual', 'No es RAM física ni tamaño real del pagefile'],
        ['Private Bytes', 'Memoria privada comprometida del proceso', 'Working Set compartido o consumo físico exacto'],
        ['Hard faults / s', 'Faltas resueltas leyendo almacenamiento backing', 'Todo page fault requiere disco (soft faults no)'],
      ]),
      prose('Cuándo la presión de memoria duele', [
        'Windows usa standby/caché para evitar releer y reclama páginas cuando otra carga las necesita. Hay presión si el working set activo no cabe y el sistema recicla con frecuencia: Available bajo sostenido + hard faults con I/O real + latencia o fallos de asignación en la misma ventana.',
        'El límite de commit depende de RAM y pagefiles. Desactivarlo puede causar errores de commit aun con RAM disponible y limitar crash dumps. “System managed” es el punto de partida defendible salvo requisito técnico documentado.',
      ], 7),
      callout('yellow', 'PRUEBA', 'EVO‑L16 observa antes de tocar', 'Reproducí tu carga máxima y capturá Available, Committed, hard faults, disk active time y eventos Resource‑Exhaustion/WHEA. Sólo después decidí capacidad o configuración.', 5),
      table('Decisión condicionada', ['Hallazgo', 'Decisión razonable', 'No hacer'], [
        ['Commit cerca del límite, sin presión física alta', 'Revisar pagefile administrado y leak de commit', 'Comprar RAM sin identificar proceso'],
        ['Working set alto + hard faults + espera disco', 'Cerrar carga o ampliar RAM tras identificar consumidor', 'Vaciar standby con “RAM cleaner”'],
        ['Sin presión y pagefile >0', 'Comportamiento posible; mantener observación', 'Forzar pagefile=0 por estética'],
      ], 12),
    ],
  }),

  expansionPage('t01-b08-drivers-registry-events', {
    navTitle: 'Drivers, Registro y Event Viewer', eyebrow: 'BLOQUE 08 · CONFIGURACIÓN Y FORENSE', title: 'Una clave no explica su intención. Un Event ID no explica su causa.', subtitle: 'Driver Store, exportación selectiva, proveedores, canales y WHEA/CPER.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      prose('Driver Store y reversión', [
        'Windows mantiene paquetes de drivers en Driver Store y los instala cuando un dispositivo los requiere. Un paquete contiene INF, binarios, catálogo y archivos asociados. Actualizar desde el fabricante corrige problemas documentados; borrar paquetes “viejos” sin mapear dispositivos puede quitar retorno.',
        '`pnputil /enum-drivers` inventaría paquetes de terceros; no los elimina. Para quitar uno se exige identificar el oemXX.inf, dispositivo asociado, retorno y consecuencias. En este tomo se enseña inventario, no limpieza indiscriminada.',
      ], 6),
      { type: 'command', span: 6, command: {
        title: 'Inventario de paquetes y exportación de una rama', privilege: 'Administrador', mode: 'Escribe sólo evidencia local',
        code: "pnputil /enum-drivers | Out-File .\\evidence\\driver-store.txt\nreg export \"HKCU\\Software\\MiApp\" .\\evidence\\miapp-backup.reg /y",
        explanation: 'El primer comando sólo enumera y guarda texto. El segundo exporta una clave concreta de ejemplo: sustituí MiApp por la rama que vas a tocar; no es backup completo del Registro.',
      } },
      table('Jerarquía de un evento útil', ['Campo', 'Pregunta'], [
        ['Provider + Channel', '¿Quién publica y en qué canal: System, Application o Microsoft‑Windows‑…/Operational?'],
        ['Event ID + Level', '¿Qué transición representa en esa versión? Information no es fallo; Warning no prueba daño'],
        ['Timestamp + boot/session', '¿Coincide con el síntoma, suspend/resume o cambio?'],
        ['Payload / CPER / stack', '¿Qué dispositivo, error, status o contexto aporta más allá del texto genérico?'],
      ]),
      prose('WHEA: error de hardware reportado con alcance', [
        'Windows Hardware Error Architecture recibe errores de plataforma y publica eventos; ciertos registros incluyen Common Platform Error Record (CPER). Un WHEA corregido indica que mecanismos RAS corrigieron una condición; uno fatal puede asociarse a bugcheck. No todo WHEA es “CPU rota” ni todo OC estable se define por ausencia de WHEA.',
        'Abrí el canal `Microsoft-Windows-Kernel-WHEA/Errors` y System, guardá XML/texto con timestamp y relacioná PCIe, caché, memoria o fabric según estructura real. EVO‑L18 empaqueta esos datos sin modificar el sistema.',
      ], 12),
    ],
  }),

  expansionPage('t01-b08-scheduler-priorities', {
    navTitle: 'Planificador, prioridades y energía', eyebrow: 'BLOQUE 08 · TIEMPO DE CPU Y CALIDAD DE SERVICIO', title: 'Dar prioridad a un hilo significa quitársela potencialmente a otro.', subtitle: 'Quantum, boost dinámico, afinidad, EcoQoS, planes y topología híbrida.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      table('Control y efecto colateral', ['Mecanismo', 'Cuándo tiene sentido', 'Riesgo si se usa como tweak'], [
        ['Priority class / base priority', 'Diferenciar trabajo interactivo de fondo en un caso medido', 'High/Realtime puede inanición de audio, DWM, storage o input'],
        ['Affinity / CPU Sets', 'Aislar VM, benchmark o troubleshooting temporal', 'Concentrar hilos, cruzar CCD o impedir equilibrio del scheduler'],
        ['Power mode / plan', 'Elegir equilibrio rendimiento-energía para la sesión', 'Máximo rendimiento eleva consumo/calor y puede reducir boost sostenido'],
        ['EcoQoS / Power Throttling', 'Reducir trabajo de fondo en procesos compatibles', 'No aplicarlo a captura, audio o benchmark sin etiquetarlo'],
        ['Thread Director / CPPC', 'Informar clases/capacidades al SO soportado', 'Suponer que firmware viejo o SO legacy decide igual'],
      ]),
      prose('Qué observar durante un pico', [
        'CPU % resume tiempo no idle, no latencia de despacho. Un hilo listo puede esperar porque otro de mayor prioridad ocupa el procesador, porque su quantum terminó, por resolución de timer o por un viaje entre núcleos. WPA muestra Ready time, context switches, call stacks y DPC/ISR en la misma línea temporal.',
        'Antes de cambiar afinidad o plan, medí la escena con la política estándar. Si B mejora el 1 % low pero empeora consumo, ruido o un proceso crítico, la conclusión debe incluir ese trade‑off. El beneficio práctico se declara antes del experimento.',
      ], 7),
      { type: 'command', span: 5, command: {
        title: 'Inventario de planes activos', privilege: 'Usuario estándar', mode: 'Solo lectura',
        code: "powercfg /getactivescheme\npowercfg /list\nGet-CimInstance Win32_Processor | Select-Object Name,NumberOfCores,NumberOfLogicalProcessors",
        explanation: 'Muestra esquema activo, esquemas disponibles y topología básica. No cambia plan, afinidad ni estados. En Modern Standby la lista puede variar según plataforma.',
      } },
      callout('red', 'PROHIBIDO EN EL TOMO', 'Timer resolution, HPET y “GPU priority” no son palancas universales', 'No copies valores de Registro para `SystemResponsiveness`, `Win32PrioritySeparation` o HPET sin una traza que demuestre el mecanismo en tu versión. Muchos tutoriales repiten claves fuera de contexto.', 12),
    ],
  }),

  expansionPage('t01-b08-toolbox', {
    navTitle: 'Caja de herramientas y límites metrológicos', eyebrow: 'BLOQUE 08 · SELECCIÓN DE INSTRUMENTOS', title: 'Gratis, freeware y open source no son sinónimos. Telemetría no es calibración.', subtitle: 'Elegí la herramienta por la pregunta y declará licencia, alcance y límite.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      table('Inventario de herramientas · Windows salvo indicación', ['Herramienta · costo / licencia', 'Pregunta que responde', 'Límite metrológico / guarda'], [
        ['Task Manager / Resource Monitor · incluidos, propietarios MS', 'Qué proceso consume CPU, memoria, disco, red o GPU ahora', 'Muestreo agregado; no nanosegundos, wattímetro ni causa raíz'],
        ['PowerShell 7 / CIM · $0, MIT; Windows PowerShell incluido', 'Inventario y contadores repetibles/exportables', 'Nombres de contadores localizados; CIM depende de proveedor/OEM'],
        ['Sysinternals Autoruns · $0, propietario Microsoft', 'Qué puntos de autoejecución existen', 'Presencia ≠ impacto en boot; ocultar/eliminar puede romper software'],
        ['WPR / WPA (ADK) · $0, propietario Microsoft', 'Dónde se gastó CPU/espera en ETW con stacks', 'Símbolos, overhead y aprendizaje; no mide click‑to‑photon'],
        ['PresentMon · $0, open source MIT (Intel/GameTechDev)', 'Frame pacing, presentación, GPU Busy y latencias de cadena soportadas', 'No mide clic físico; versiones definen métricas FG/backends'],
        ['DiskSpd · $0, open source MIT (Microsoft)', 'Carga I/O sintética controlada en archivo', 'Escritura -w destruye target; cachés/SO; no benchmark universal del SSD'],
        ['CrystalDiskInfo / smartmontools · $0, MIT / GPL OSS', 'Identidad, firmware y atributos SMART', 'Semáforo no predice fallo ni sustituye backup'],
        ['HWiNFO64 · $0 no comercial, freeware propietario', 'Sensores y relojes por dominio con logging', 'Polling, sensores OEM y lecturas estimadas; no instrumento calibrado'],
        ['LatencyMon · edición hogar $0, propietaria Resplendence', 'Estadísticas ISR/DPC y timers del sistema Windows', 'No atribuye solo un stutter de juego ni FPS; texto del veredicto no es diagnóstico'],
        ['MemTest86 / TM5/OCCT · edición/gratis según versión, propietarios', 'Estrés y patrones de memoria/CPU bajo condiciones distintas', 'Pasar N horas no prueba eternidad; calor/OC pueden dañar datos/hardware'],
      ]),
      callout('yellow', 'DESCARGA Y PROCEDENCIA', 'Sólo sitio oficial, hash/firma y versión anotada', 'Evitá mirrors y “driver boosters”. Herramientas de estrés elevan potencia y temperatura: supervisá límites y detené ante comportamiento anormal. Un programa portable también puede cargar drivers en kernel.', 6),
      callout('green', 'REGLA DE INTERPRETACIÓN', 'Dos herramientas no crean dos verdades independientes si leen el mismo contador', 'Task Manager, HWiNFO y un overlay pueden consumir la misma fuente WDDM/PDH. La concordancia valida presentación, no calibración física. Para potencia/temperatura externa hace falta otro canal instrumental.', 6),
    ],
  }),

  expansionPage('t01-b09-metrics-percentiles', {
    navTitle: 'Promedios, percentiles y lows', eyebrow: 'BLOQUE 09 · ESTADÍSTICA DEL FRAME', title: 'El promedio comprime miles de experiencias en un solo número.', subtitle: 'FPS medios, mínimos/máximos, frametime p95/p99 y definiciones explícitas de 1 % / 0,1 % low.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'diagram', span: 7, diagram: 'percentile-distribution', caption: 'Escenario ilustrativo: dos capturas con el mismo FPS medio pueden tener colas de frametime distintas.' },
      { type: 'formula', span: 5, title: 'Definición EVO de low', expression: 'Low_x% = 1000 ÷ media(frametimes del x% más lento)', explanation: 'Ordená frametimes de mayor a menor, tomá k=ceil(N·x/100) y promediá esos ms. No confundir con percentil 99 de FPS ni con media de FPS instantáneos.' },
      prose('FPS mínimo y máximo: una muestra frágil', [
        'Un solo frame mínimo/max depende de duración, carga inicial y resolución temporal. Sirve para detectar un evento extremo si conservás timestamp y contexto; no para rankear dos PCs por una diferencia de un frame. Mediana (p50) describe el centro; p95/p99 en ms describen cuánto tardó el umbral que sólo el 5 %/1 % supera.',
        'El tamaño importa: con 1.800 frames (30 s a 60 FPS), el 0,1 % más lento son apenas 2 frames. Repetí corridas, aumentá duración útil y reportá N. Frames consecutivos están autocorrelacionados: miles de frames no equivalen a miles de experimentos independientes.',
      ], 6),
      table('Presupuesto temporal por refresco', ['Cadencia', 'ms por frame ideal', 'Uso correcto'], [
        ['60 Hz / 60 FPS', '16,67 ms', 'Referencia de cadencia; no implica que cada frame real sea igual'],
        ['120 Hz / 120 FPS', '8,33 ms', 'Mitad de tiempo para CPU/GPU/cola en el mismo ritmo'],
        ['144 Hz / 144 FPS', '6,94 ms', 'Hz del panel y FPS presentados pueden diferir con VRR'],
        ['240 Hz / 240 FPS', '4,17 ms', 'Un pico de +10 ms pesa más de dos presupuestos completos'],
      ], 6),
      callout('yellow', 'FORMATO DE REPORTE', 'Siempre entregá la definición junto al número', 'Ejemplo: “Mediana 8,2 ms; p99 14,7 ms; 1 % low EVO=61 FPS; N=18.432; 5 corridas; FG off”. Sin N y método, dos “1 % lows” pueden no ser comparables.', 12),
    ],
  }),

  expansionPage('t01-b09-latency-chain', {
    navTitle: 'Input lag, cola, V‑Sync y VRR', eyebrow: 'BLOQUE 09 · DE LA MANO AL FOTÓN', title: 'La fluidez se ve. La latencia se siente. No son el mismo eje.', subtitle: 'Muestreo, simulación, cola render, GPU, presentación, scanout y respuesta del panel.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'render-queue', caption: 'Una cola evita burbujas pero almacena trabajo viejo. Modos de baja latencia buscan entregar “just in time” sin vaciar la GPU.' },
      { type: 'steps', span: 6, title: 'Cadena completa de latencia', items: [
        { title: 'Dispositivo + USB + SO', text: 'Polling/intervalo, filtrado, driver y entrega de mensaje a la aplicación.' },
        { title: 'Simulación + CPU render', text: 'El juego consume input en su tick y prepara comandos; una cola profunda retrasa su efecto visible.' },
        { title: 'GPU + composición', text: 'Render, postproceso, FG opcional y DWM según modo de presentación.' },
        { title: 'Present + scanout + panel', text: 'Flip/vblank, transmisión, procesado del display y tiempo de respuesta de píxel.' },
      ] },
      table('Modo de sincronización', ['Modo', 'Ventaja', 'Costo / condición'], [
        ['V‑Sync off', 'Menor espera de vblank en ciertos regímenes', 'Tearing; FPS puede superar refresco sin reducir todos los tramos'],
        ['V‑Sync on', 'Alinea presentación al refresco; evita tearing tradicional', 'Si no llega al vblank puede repetir frame/aumentar espera'],
        ['VRR + cap', 'Varía refresco dentro de rango y controla cola al acercarse al techo', 'Monitor/GPU/conexión compatibles; cap específico se valida por cadena'],
        ['FG + low latency', 'Más suavidad presentada y control de pacing', 'No confundir FPS interpolado con input lag; soporte por título'],
      ], 6),
      prose('Cómo medir sin prometer de más', [
        'PresentMon aporta tiempos de aplicación/GPU/presentación y métricas de latencia cuando la instrumentación de la cadena lo permite. No sabe cuándo apretaste físicamente el mouse ni cuándo el cristal del panel terminó de cambiar.',
        'Click‑to‑photon exige sensor óptico/LDAT o cámara de alta velocidad con LED/flash sincronizado y muchas muestras. Si no tenés ese equipo, escribí “latencia de presentación estimada por PresentMon”, no “input lag total de 12 ms”.',
      ], 12),
    ],
  }),

  expansionPage('t01-b09-benchmark-design', {
    navTitle: 'Benchmark reproducible y sostenido', eyebrow: 'BLOQUE 09 · DISEÑO DEL ENSAYO', title: 'Un benchmark es un instrumento construido con decisiones explícitas.', subtitle: 'Escena, calentamiento, ventana, orden de corridas y archivo crudo.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      table('Protocolo de captura mínimo', ['Elemento', 'Especificación EVO', 'Motivo'], [
        ['Unidad experimental', 'Una corrida completa tras reinicio/estado definido; ≥3 por condición', 'Frames internos están correlacionados; la corrida permite dispersión entre ensayos'],
        ['Escena', 'Ruta/replay fija, cámara, NPC/seed si existen y versión/build', 'Una partida “parecida” cambia draw calls y física'],
        ['Calentamiento', 'Precargar shaders y recorrer escena antes de registrar; registrar frío aparte', 'Primera compilación/streaming es otra pregunta'],
        ['Régimen', '≥5 min a configuración estable; anotar temp/clock al inicio y final', 'Detecta caída sostenida que un run de 20 s oculta'],
        ['Orden', 'A–B–B–A o aleatorizado, con misma pausa de recuperación', 'Controla deriva térmica y actualizaciones en segundo plano'],
        ['Artefactos', 'CSV original + resumen calculado + JSON de entorno + screenshots de settings', 'Permite recalcular y auditar sin creer en una captura'],
      ]),
      prose('Sostenido no es sólo “más largo”', [
        'Dividí la captura en ventanas de 30 o 60 s y compará medianas, p99, reloj, potencia y temperatura. Si la primera ventana mejora y la quinta converge entre A y B, la ganancia era transitoria. Si B degrada progresivamente, buscá acumulación térmica, memoria o fragmentación de la escena.',
        'Overlay, grabación y captura agregan carga. Hacé una corrida con captura mínima y otra con tu overlay habitual para cuantificar overhead; desactivá sólo lo que declaraste. No uses network matches como escena controlada salvo replay determinista.',
      ], 7),
      callout('green', 'REPRODUCIBILIDAD', 'EVO‑L17 recalcula tus CSV, no inventa resultados', 'El archivo entregable conserva columnas originales y un diccionario de métricas. Si falta una columna, el análisis marca no disponible: nunca imputa valores.', 5),
      callout('blue', 'CHECKPOINT', 'Definí el umbral práctico antes de mirar B', 'Ejemplo: “mejora útil ≥5 % en p99 y ninguna corrida peor >2 %”. Evita celebrar ruido de 0,3 ms o cambiar la métrica elegida después del ensayo.', 12),
    ],
  }),

  expansionPage('t01-b10-symptom-matrix', {
    navTitle: 'Matriz de anomalías', eyebrow: 'BLOQUE 10 · DEL SÍNTOMA A LA HIPÓTESIS', title: 'El mismo “anda mal” exige caminos distintos.', subtitle: 'Priorizá por impacto, reversibilidad y poder de discriminación.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      table('Síntoma → primera evidencia → siguiente discriminante', ['Síntoma preciso', 'Primera captura', 'Si / entonces'], [
        ['Reinicio/cuelgue sin BSOD', 'Hora exacta, Kernel‑Power + WHEA, temp/AC/OC', 'WHEA creciente → plataforma/CPU/RAM/PCIe; sólo bajo carga → añadir potencia/térmica'],
        ['PC lenta 10 min al iniciar', 'WPR boot + Task Manager startup + disco active/latencia', 'Disco 100 % con pocos MB/s → cola/latencia; CPU alta → stack proceso'],
        ['Stutter al entrar en zonas', 'CSV frame + Disk + shader compilation + VRAM', 'Coincide I/O/PSO → streaming/compilación; coincide evicción → memoria'],
        ['Audio corta / mouse salta', 'WPA DPC/ISR + USB + red + energía', 'Driver con ejecución larga → versión/dispositivo; no subir prioridad juego'],
        ['App cierra sólo con OC', 'Evento aplicación + WHEA + kit/perfil BIOS', 'Volver a JEDEC/stock: si desaparece de forma repetible, margen/config candidato'],
        ['Copia empieza rápida y cae', 'Tamaño archivo vs caché + temp SSD + espacio libre', 'Cae al superar caché → régimen NAND; cae con temp → throttling'],
        ['Pantalla negra y vuelve', 'Eventos Display/TDR + driver + reloj/VRAM/PSU', 'Reproducir stock y driver previo; TDR es síntoma de timeout'],
        ['FPS decae tras 20 min', 'Ventanas 60 s: T/P/reloj + memoria', 'Temp/límite sube y clock baja → pared sostenida; commit crece → leak'],
      ]),
      callout('red', 'PRIORIDAD CERO', 'Primero preservá datos y seguridad', 'Olor, calor anormal, conector decolorado, ruido mecánico nuevo o errores de medio crecientes: apagá/desconectá cuando corresponda y no ejecutes estrés. La curiosidad nunca vale más que el equipo o los datos.', 6),
      callout('yellow', 'PUNTAJE DE HIPÓTESIS', 'Buscá la prueba que puede refutarte', 'Si tanto “RAM mala” como “driver malo” predicen lo mismo, ese test no discrimina. Elegí una observación que ocurra en una hipótesis y no en la otra: otro SO, perfil JEDEC, puerto o componente conocido bueno.', 6),
    ],
  }),

  expansionPage('t01-b10-optimization-playbooks', {
    navTitle: 'Playbooks de optimización segura', eyebrow: 'BLOQUE 10 · INTERVENIR CON EVIDENCIA', title: 'Optimizar es mejorar una métrica objetivo sin romper otra restricción.', subtitle: 'Cuatro dossiers reversibles para equipos de pocos recursos y cargas reales.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      cards('Elegí el dossier por el límite demostrado', [
        { title: 'A · Poca RAM', meta: 'AVAILABLE + COMMIT + HARD FAULTS', tone: 'yellow', text: 'Cerrá consumidores no necesarios, revisá leaks y pagefile administrado. Ampliá RAM si working set real supera capacidad. No uses RAM cleaners.' },
        { title: 'B · Disco / espacio', meta: 'LATENCIA + ACTIVE TIME + LIBRE', tone: 'blue', text: 'Liberá temporales seguros, desinstalá cargas, revisá OneDrive/Index/antimalware en ventana y espacio para updates. No borres WinSxS manual.' },
        { title: 'C · CPU / arranque', meta: 'WPA + STARTUP IMPACT', tone: 'green', text: 'Quitá launchers/auto-updaters redundantes desde su ajuste o Task Manager; respetá audio, seguridad, touchpad y sincronización necesaria.' },
        { title: 'D · Térmica / potencia', meta: 'P + T + CLOCK SOSTENIDOS', tone: 'red', text: 'Restaurá stock, limpiá ruta de aire, ajustá modo/curva con ruido aceptable. Undervolt/OC son Nivel 3: guarda y estabilidad completa.' },
      ]),
      table('Plantilla de cambio y cierre', ['Paso', 'Registro obligatorio', 'Criterio de parada'], [
        ['01 · Estado A', 'Fecha, build, firmware, energía, carga y tres métricas objetivo', 'Si no hay síntoma medible, no optimizar'],
        ['02 · Retorno', 'Valor previo, exportación/instalador y responsable de volver', 'Si no hay retorno seguro, elegir otra prueba'],
        ['03 · Cambio B', 'Una sola variable y misma secuencia térmica', 'Abortar ante error, pérdida funcional o dato en riesgo'],
        ['04 · Evaluación', 'Δ métrica, dispersión, efecto práctico y efectos colaterales', 'Revertir si mejora no supera ruido/costo'],
        ['05 · Mantenimiento', 'Snapshot final, evidencia y fecha de revisión', 'Un update invalida la garantía del resultado previo'],
      ]),
      prose('Cuándo no optimizar', [
        'Cuando el sistema cumple el trabajo dentro del presupuesto y el cambio busca un número estético; cuando no hay backup; en un equipo administrado por organización sin autorización; o cuando la “ganancia” exige desactivar seguridad, updates o estabilidad. Menos procesos y más GB libres no son objetivos si no mejoran tu tarea.',
        'El cierre honesto puede ser: “No había cuello corregible por software; el límite es la capacidad de la plataforma para esta carga”. Ese resultado evita gastos y horas de tweaks.',
      ], 12),
    ],
  }),

  expansionPage('t01-b11-experimental-statistics', {
    navTitle: 'Estadística experimental y efecto práctico', eyebrow: 'BLOQUE 11 · DEL NÚMERO A LA INFERENCIA', title: 'Diferente no siempre significa mejor. Y mejor en una corrida no significa reproducible.', subtitle: 'Unidad experimental, mediana/IQR, repetición, incertidumbre y umbral predeclarado.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      prose('La corrida es la unidad; los frames son submuestras', [
        'Dentro de una captura, frames vecinos comparten escena, temperatura y estado del motor: no son independientes. Para estimar variabilidad del cambio A→B necesitás varias corridas completas por condición, idealmente intercaladas. Tres corridas describen exploración; más corridas mejoran incertidumbre si el sistema permanece estable.',
        'Resumí cada corrida con la métrica predeclarada (por ejemplo p99 frametime), luego compará distribuciones de corridas. Mediana e IQR resisten outliers; MAD acompaña a mediana; media y desvío son útiles si la distribución lo justifica. CV = s/media pierde sentido cerca de cero y depende de escala.',
      ], 6),
      table('Escenario ilustrativo A–B–B–A · p99 en ms', ['Orden', 'Condición', 'p99 corrida', 'Temp. final'], [
        ['01', 'A', '14,40 ms', '76 °C'], ['02', 'B', '14,34 ms', '78 °C'],
        ['03', 'B', '14,31 ms', '79 °C'], ['04', 'A', '14,46 ms', '79 °C'],
      ], 6),
      { type: 'formula', span: 5, title: 'Efecto relativo con signo explícito', expression: 'Δ% = (B − A) ÷ A × 100', explanation: 'Medianas: A=14,43; B=14,325 ms → Δ≈−0,73 %. Menor ms favorece B, pero la magnitud es menor que muchos umbrales prácticos y N=2/condición es exploratorio.' },
      callout('yellow', 'LECTURA CORRECTA', '“Sin evidencia de mejora práctica”', 'Este escenario no prueba que B sea idéntico para siempre: con cuatro corridas no podemos separar bien un efecto pequeño de deriva. Ampliar réplicas y controlar temperatura es la próxima acción.', 7),
      table('Antes de publicar una conclusión', ['Chequeo', 'Pregunta'], [
        ['Falsabilidad', '¿Qué resultado me haría aceptar H0 o revertir?'],
        ['Poder / N', '¿El efecto buscado es mayor que la variación entre corridas?'],
        ['Confusores', '¿Cambió escena, ambiente, shader cache, red o actualización?'],
        ['Intervalo / réplicas', '¿Reporto rango/IC de corridas o sólo el mejor run?'],
        ['Costo', '¿La ganancia compensa ruido, watts, riesgo o funcionalidad perdida?'],
      ]),
    ],
  }),

  expansionPage('t01-b11-capstone', {
    navTitle: 'Proyecto integrador y rúbrica', eyebrow: 'BLOQUE 11 · TRABAJO FINAL DEL TOMO', title: 'Tu informe final debe sobrevivir a alguien que intente refutarlo.', subtitle: 'Proyecto de 60–90 minutos: de una pregunta propia a un paquete reproducible.',
    kind: 'worksheet', theme: 'light', layout: 'worksheet', evidence: 'MEDICIÓN DEL LECTOR',
    blocks: [
      { type: 'steps', span: 6, title: 'Entregables del proyecto', items: [
        { title: 'Pregunta y umbral', text: 'Una variable B, métrica principal y mejora práctica mínima definidas antes de capturar.' },
        { title: 'Condición A y entorno', text: 'Ficha de hardware, Windows/BIOS/driver, energía, ambiente, escena y respaldo.' },
        { title: 'Secuencia y datos', text: '≥3 corridas A y B (ABBA si es posible), CSV crudos, hash/nombres y bitácora de incidentes.' },
        { title: 'Conclusión acotada', text: 'Δ con unidad, dispersión, alternativas, efectos colaterales y decisión: mantener/revertir/seguir.' },
      ] },
      { type: 'fields', span: 6, title: 'Carátula del proyecto', columns: 2, fields: [
        { id: 't01.capstone.title', label: 'Pregunta experimental', wide: true, placeholder: '¿Qué cambia si…?' },
        { id: 't01.capstone.metric', label: 'Métrica principal + unidad' },
        { id: 't01.capstone.threshold', label: 'Umbral práctico predeclarado' },
        { id: 't01.capstone.environment', label: 'Hash/archivo del entorno', wide: true },
        { id: 't01.capstone.result', label: 'Resultado A→B + dispersión', wide: true },
        { id: 't01.capstone.decision', label: 'Decisión y alcance', wide: true, placeholder: 'Mantener / revertir / replicar porque…' },
      ] },
      table('Rúbrica de 100 puntos', ['Dimensión', 'Puntos', 'Excelencia'], [
        ['Trazabilidad', '20', 'Versiones, comandos, fotos/settings y fuentes permiten reconstruir A'],
        ['Diseño experimental', '25', 'Variable única, escena fija, régimen y orden controlan confusores'],
        ['Análisis', '25', 'Fórmulas visibles, datos crudos, dispersión y definición de lows'],
        ['Seguridad / reversión', '15', 'Backup, permisos mínimos, criterio de aborto y retorno ejecutado'],
        ['Comunicación', '15', 'Etiqueta epistémica, límites, resultado negativo aceptado y gráfico legible'],
      ]),
      callout('green', 'CERTIFICACIÓN INTERNA EVO', 'Aprobado ≥80 y ninguna guarda crítica violada', 'Un resultado negativo puede obtener 100/100 si el método es sólido. Inventar una medición, ocultar CSV o ejecutar escritura destructiva invalida el proyecto.', 12),
    ],
  }),

  expansionPage('t01-b11-glossary-1', {
    navTitle: 'Glosario técnico A–L', eyebrow: 'APARATO DE CONSULTA · GLOSARIO I / II', title: 'Palabras precisas para no discutir con etiquetas.', subtitle: 'Definiciones operativas y remisión a la primera explicación principal.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      table('A–F', ['Término', 'Definición operativa', 'Ver p.'], [
        ['ACPI', 'Interfaz mediante la cual firmware describe configuración, energía y eventos al SO.', f('t01-b01-layers')],
        ['AHCI / NVMe', 'Interfaz de controlador SATA / protocolo de colas para NVM sobre PCIe.', f('t01-b06-media-interfaces')],
        ['ALU', 'Unidad que ejecuta operaciones aritméticas y lógicas enteras dentro del núcleo.', f('t01-b02-cpu-pipeline')],
        ['Ancho de banda', 'Tasa máxima o sostenida de transferencia; debe declarar unidad, dirección y overhead.', f('t01-b01-latency-bandwidth')],
        ['Baseline A', 'Estado de referencia congelado antes de aplicar la única variable B.', f('t01-method')],
        ['Bifurcación PCIe', 'División soportada de un enlace xN en varios enlaces menores.', f('t01-b05-lanes')],
        ['Caché / línea', 'Memoria cercana que conserva bloques —habitualmente 64 B en x86— por localidad.', f('t01-b02-cache-ipc')],
        ['Commit charge / limit', 'Memoria privada respaldada comprometida / máximo actual respaldable por RAM+pagefile.', f('t01-b08-virtual-memory')],
        ['CPER / WHEA', 'Registro común de error de plataforma / arquitectura Windows que lo procesa y publica.', f('t01-b08-drivers-registry-events')],
        ['DPC / ISR', 'Rutina diferida de driver / rutina que atiende inicialmente una interrupción hardware.', f('evo-l04-a')],
        ['DWM', 'Desktop Window Manager: composición del escritorio mediante el stack gráfico.', f('t01-b08-architecture')],
        ['ECC on-die / sistema', 'Corrección interna del chip DRAM / protección extremo a extremo de plataforma.', f('t01-b03-generations')],
        ['EXPO / XMP', 'Perfiles de memoria overclock de AMD/Intel; soporte condicionado por plataforma.', f('t01-b03-profiles-stability')],
        ['FLIT / PAM4', 'Unidad de control de flujo / señalización de cuatro niveles usadas por PCIe 6.0+.', f('t01-b04-pcie-resbar')],
        ['Frametime', 'Duración de un frame o intervalo definido de presentación, expresado en ms.', f('t01-b09-opening')],
        ['FTL', 'Flash Translation Layer: traduce bloques lógicos a páginas físicas NAND.', f('t01-b06-nand-controller')],
      ]),
    ],
  }),

  expansionPage('t01-b11-glossary-2', {
    navTitle: 'Glosario técnico G–Z', eyebrow: 'APARATO DE CONSULTA · GLOSARIO II / II', title: 'Una sigla sin alcance es el comienzo de un mito.', subtitle: 'Glosario operativo con remisiones físicas calculadas desde la matriz curricular.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      table('G–Z', ['Término', 'Definición operativa', 'Ver p.'], [
        ['GPU Busy', 'Tiempo en que GPU estuvo ocupada para la app dentro del intervalo medido por PresentMon.', f('t01-b04-pipeline')],
        ['GT/s vs MT/s', 'Transferencias PHY serie / transferencias de memoria; ninguna equivale sin más a GB/s.', f('t01-b01-units')],
        ['Hard fault', 'Falta de página que requiere leer backing store; soft fault se resuelve sin esa lectura.', f('t01-b08-virtual-memory')],
        ['IOPS', 'Operaciones de I/O por segundo bajo bloque, patrón, R/W, QD y régimen declarados.', f('t01-b06-iops-latency-qd')],
        ['IPC', 'Instrucciones retiradas por ciclo para una mezcla y condición determinadas.', f('t01-b02-opening')],
        ['JEDEC', 'Organismo y perfiles estándar de memoria; punto base distinto de perfiles OC.', f('t01-b03-profiles-stability')],
        ['Latencia', 'Tiempo entre dos eventos definidos; promedio, mediana y percentiles cuentan cosas distintas.', f('t01-b09-metrics-percentiles')],
        ['P-core / E-core', 'Clases de núcleos en determinados SKU Intel híbridos, no conmutación de un mismo núcleo.', f('t01-b02-smt-hybrid')],
        ['Pagefile', 'Archivo de respaldo para páginas privadas modificadas y funciones como dumps.', f('t01-b08-virtual-memory')],
        ['PBP / PPT / TDP', 'Presupuestos/clases definidas por fabricante; no consumo universal en la pared.', f('t01-b02-frequency-power')],
        ['QD', 'Solicitudes de I/O pendientes; concurrencia L≈IOPS×latencia_s.', f('t01-b06-iops-latency-qd')],
        ['Rank / canal', 'Conjunto de chips seleccionado como unidad / ruta independiente del controlador.', f('t01-b03-channels-ranks')],
        ['ReBAR / SAM', 'Acceso CPU a ventana amplia del BAR de GPU con soporte de toda la cadena.', f('evo-m03-a')],
        ['SMART / TBW', 'Telemetría de salud / resistencia nominal de escritura bajo condiciones de garantía.', f('t01-b06-smart-trim-endurance')],
        ['SMT', 'Varios hilos arquitecturales por núcleo compartiendo recursos de ejecución.', f('t01-b02-smt-hybrid')],
        ['VRM', 'Convertidor DC‑DC y etapa asociada que regula potencia hacia CPU/GPU/otros dominios.', f('t01-b05-vrm-anatomy')],
        ['VRR', 'Refresco variable dentro de un rango para alinear display y presentación.', f('t01-b09-latency-chain')],
        ['Working set', 'Conjunto de páginas del proceso actualmente residentes en RAM física.', f('t01-b08-virtual-memory')],
      ]),
    ],
  }),
];
