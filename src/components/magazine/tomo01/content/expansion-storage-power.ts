import type { Tomo01PageDefinition } from '../types';
import { callout, cards, expansionPage, prose, table } from './helpers';

export const TOMO01_STORAGE_POWER_EXPANSION: Tomo01PageDefinition[] = [
  expansionPage('t01-b06-opening', {
    navTitle: 'Cap. VII · Almacenamiento', eyebrow: 'CAPÍTULO 07 · PERSISTENCIA Y COLAS', title: 'Guardar un byte es fácil. Responder millones sin perder régimen es ingeniería.',
    kind: 'chapter', theme: 'dark',
    chapter: {
      number: '07', question: '¿Tu carga pide MB/s, IOPS, baja latencia o consistencia sostenida?', visual: 'hdd',
      stats: [
        { label: 'SECUENCIAL', value: 'THROUGHPUT', note: 'bloques grandes, MB/s' },
        { label: 'ALEATORIO', value: 'IOPS + p99', note: 'bloque, patrón y cola declarados' },
        { label: 'RÉGIMEN', value: 'STEADY STATE', note: 'caché y temperatura separadas' },
      ],
      paragraphs: [
        'Un HDD mueve cabezas sobre platos giratorios: la física añade seek y rotación. Un SSD elimina movimiento mecánico, pero introduce controlador, FTL, NAND, caché, garbage collection y límites térmicos.',
        'La macro muestra un HDD de 2,5 pulgadas abierto en condiciones documentales. Nunca abras uno fuera de una sala limpia: una partícula o huella puede destruir la superficie y los datos.',
      ],
    },
  }),

  expansionPage('t01-b06-media-interfaces', {
    navTitle: 'HDD, SATA SSD y NVMe', eyebrow: 'BLOQUE 06 · MEDIO, BUS Y PROTOCOLO', title: 'M.2 es una forma. NVMe es un protocolo. PCIe es el transporte.', subtitle: 'Tres ejes independientes que las etiquetas de venta suelen comprimir.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'photo-grid', span: 6, title: 'Dos tecnologías, dos límites dominantes', assets: [
        { id: 'hdd', caption: 'HDD: brazo y cabeza sobre plato; seek + latencia rotacional.' },
        { id: 'nvme', caption: 'M.2 2280: formato físico; hay que verificar si el puerto acepta NVMe o SATA.' },
      ] },
      table('Elegí por la pregunta correcta', ['Tecnología', 'Fortaleza', 'Techo / cuello típico a declarar'], [
        ['HDD SATA', 'Costo por TB, archivos secuenciales y respaldo con otra copia', 'Seek/rotación; vibración, cola y SMR si aplica al modelo'],
        ['SATA SSD / AHCI', 'Baja latencia frente a HDD en puertos existentes', 'Enlace 6 Gb/s y cola/protocolo SATA; no confundir con NVMe'],
        ['NVMe PCIe', 'Múltiples colas, paralelismo y enlaces escalables', 'Gen/xN, controlador, NAND, caché y temperatura'],
        ['USB / red', 'Movilidad o almacenamiento compartido', 'Bridge, cable, host, protocolo y red antes de la NAND'],
      ], 6),
      prose('Para qué sirve cada uno en una PC real', [
        'El arranque y las aplicaciones con muchas lecturas pequeñas agradecen baja latencia; una captura de video secuencial prioriza escritura sostenida y capacidad; una librería fría puede vivir en HDD si aceptás tiempos de acceso. “NVMe carga Windows diez veces más rápido” no es una ley: boot incluye firmware, CPU, red, servicios y patrón de I/O.',
        'En Windows, Win32_DiskDrive.MediaType no distingue de forma fiable HDD/SSD/NVMe. MSFT_PhysicalDisk aporta MediaType y BusType, pero Unspecified en virtualización/RAID debe permanecer desconocido. El modelo y la consulta al sistema se complementan.',
      ], 7),
      callout('yellow', 'COMPRA SEGURA', 'Leé el part number completo', 'Dentro de una misma familia comercial pueden cambiar NAND, DRAM, controlador o firmware entre revisiones/capacidades. Registrá modelo exacto, firmware y fecha si comparás resultados.', 5),
    ],
  }),

  expansionPage('t01-b06-nand-controller', {
    navTitle: 'NAND, FTL y caché dinámica', eyebrow: 'BLOQUE 06 · POR DENTRO DEL SSD', title: 'El pico de caja suele describir el primer tramo, no todo el disco.', subtitle: 'Páginas, bloques, program/erase, SLC cache, DRAM/HMB y garbage collection.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'ssd-architecture', caption: 'La FTL traduce direcciones lógicas a páginas físicas. NAND se programa por página y borra por bloque: reescribir exige mover/reciclar.' },
      prose('SLC, MLC, TLC, QLC y PLC', [
        'El nombre indica bits almacenados por celda: 1, 2, 3, 4 y 5 respectivamente. Más bits elevan densidad y reducen costo, pero exigen distinguir más niveles de voltaje y suelen aumentar latencia/complejidad de programación y corrección. La calidad real depende también de generación, controlador, ECC, firmware y capacidad.',
        'Muchos SSD escriben primero en una región operada como SLC (un bit por celda). Si el archivo cabe y hay reposo, se ve el pico. En una escritura mayor o sostenida se agota la caché y aparece la tasa nativa de NAND + garbage collection. El tamaño dinámico cambia con ocupación y modelo.',
      ], 7),
      table('Componente', ['Recurso', 'Función', 'Qué ocurre bajo presión'], [
        ['DRAM / HMB', 'Tablas de traducción y metadatos', 'HMB usa memoria host vía PCIe; DRAM-less no significa “sin caché de escritura”'],
        ['ECC / LDPC', 'Corrige errores de lectura dentro de capacidad', 'Más correcciones pueden elevar latencia; media corruption se reporta'],
        ['Over‑provisioning', 'Área no visible para reciclaje', 'Ayuda a GC/write amplification; no es espacio libre del volumen'],
        ['Controlador + firmware', 'Colas, wear leveling, TRIM, thermal management', 'Puede reducir tasa para proteger temperatura/integridad'],
      ], 5),
      callout('blue', 'MÉTODO SNIA', 'Fresh out of box ≠ steady state', 'Un disco recién desempaquetado no representa meses de uso. SNIA PTS exige preacondicionamiento y estabilidad dentro de ventana. En tu PC de trabajo no apliques acondicionamiento destructivo: usá archivo temporal y declará ocupación/historial.', 12),
    ],
  }),

  expansionPage('t01-b06-iops-latency-qd', {
    navTitle: 'Secuencial, aleatorio, IOPS y colas', eyebrow: 'BLOQUE 06 · METROLOGÍA DE I/O', title: '7.000 MB/s no responde cuánto tarda una lectura de 4 KiB a QD1.', subtitle: 'Tamaño de bloque, R/W, aleatoriedad, profundidad de cola y ley de Little.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'diagram', span: 7, diagram: 'storage-qd-latency', caption: 'Escenarios derivados, no benchmark: subir QD aumenta concurrencia hasta saturar; la cola también eleva latencia de cola.' },
      { type: 'formula', span: 5, title: 'Identidades que deben cerrar', expression: 'MB/s = IOPS × bloque_bytes ÷ 10⁶\nL = IOPS × latencia_s', explanation: '4 KiB, 20.000 IOPS → ~81,92 MB/s decimales. A 50 µs, L≈1 solicitud en vuelo. Usá MiB/s sólo si dividís por 2²⁰.' },
      prose('QD y threads no son intercambiables', [
        'Queue Depth es solicitudes pendientes hacia una cola/dispositivo; threads de trabajo son contextos que emiten I/O. Con E/S sincrónica, varios threads generan concurrencia; con E/S asíncrona, uno puede mantener varias solicitudes. NVMe admite muchas colas, pero tu aplicación puede usar una sola a QD1.',
        'Latencia promedio esconde outliers. Para arranque, motor de base de datos o streaming de juego importan percentiles y máximos dentro de una ventana. “0,02 ms” promedio no describe un pico de 300 ms causado por GC, driver, antivirus o enlace.',
      ], 6),
      table('Perfil de prueba reproducible', ['Parámetro', 'Ejemplo de declaración', 'Por qué cambia el resultado'], [
        ['Patrón y bloque', '100 % lectura aleatoria, 4 KiB', 'No comparable con 1 MiB secuencial'],
        ['QD / threads', 'QD1 / 1 hilo y QD32 / 4 hilos', 'Mide respuesta aislada vs throughput paralelo'],
        ['Archivo / tamaño / caché', 'Archivo temporal 32 GiB, caché y write-through explícitos', 'Un archivo que cabe en RAM no mide el medio'],
        ['Duración / régimen', 'Warm-up + ≥60 s; ocupación y temperatura anotadas', 'Distingue caché y régimen térmico'],
      ], 6),
      callout('red', 'DISKSPD · PELIGRO', 'Nunca escribas sobre un disco físico/raw', 'DiskSpd con -c crea/recrea archivo y -w>0 destruye su contenido sin advertir. Usá sólo un archivo temporal desechable en un volumen con respaldo y espacio suficiente. EVO‑L14 fija esa guarda.', 12),
    ],
  }),

  expansionPage('t01-b06-smart-trim-endurance', {
    navTitle: 'SMART, TRIM, TBW y temperatura', eyebrow: 'BLOQUE 06 · SALUD Y FIN DE VIDA', title: '“Salud 98 %” es una estimación de desgaste, no una fecha de defunción.', subtitle: 'Leé atributos con contexto y hacé backup antes de interpretar cualquier semáforo.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'NORMA / FUENTE',
    blocks: [
      table('NVMe SMART / Health Information', ['Campo', 'Qué aporta', 'Límite de interpretación'], [
        ['Critical Warning', 'Bits de condición crítica del controlador/medio', 'Cero no prueba ausencia de todo fallo'],
        ['Percentage Used', 'Estimación de vida usada según fabricante', 'Puede superar 100 sin predicción de fecha; no es % de capacidad ocupada'],
        ['Media & Data Integrity Errors', 'Errores no recuperados detectados', 'Requiere tendencia y contexto; backup inmediato si crece'],
        ['Error Information Log Entries', 'Entradas de error registradas', 'Puede incluir errores de comando, no sólo NAND'],
        ['Unsafe Shutdowns', 'Cortes sin notificación de apagado', 'Un evento no prueba daño; una subida sostenida pide revisar energía/cuelgues'],
        ['Data Units Written', 'Unidades definidas por spec hacia host', 'No incluye toda write amplification interna'],
      ]),
      prose('TRIM, desfragmentación y espacio libre', [
        'TRIM/Deallocate informa al SSD qué bloques lógicos ya no contienen datos válidos, facilitando garbage collection. No “limpia RAM” ni debe ejecutarse manualmente cada hora. Windows optimiza según tipo de medio: retrim en SSD, desfragmentación cuando corresponde en HDD. Forzar defrag tradicional en SSD añade escrituras sin beneficio mecánico.',
        'TBW es una condición de resistencia/garantía definida por fabricante y capacidad, no un contador exacto de muerte. DWPD lo normaliza por capacidad/días en productos que lo declaran. Compará escritura del host con TBW sólo con unidades coherentes y reconociendo write amplification.',
      ], 7),
      callout('red', 'DATOS PRIMERO', 'SMART nunca reemplaza 3‑2‑1', 'Tres copias, dos medios, una fuera de sitio/desconectada y restauración probada. Si el disco desaparece o hay errores de integridad, dejá de ejecutar benchmarks: cada escritura puede empeorar recuperación.', 5),
      table('Tendencia que sí amerita acción', ['Serie', 'Lectura prudente', 'Acción'], [
        ['Temp sube + escritura sostenida cae, luego se recupera al enfriar', 'Throttling térmico candidato', 'Mejorar disipación sin superar spec; no borrar SMART'],
        ['Media errors aumenta entre dos días', 'Degradación o falla en progreso', 'Backup/verificación y reemplazo; no estrés adicional'],
        ['Power-on hours cambia, Percentage Used no', 'Tiempo y desgaste son ejes distintos', 'Normal; revisar patrón de escritura si preocupa'],
      ], 12),
    ],
  }),

  expansionPage('t01-b06-partitions-filesystems', {
    navTitle: 'GPT, particiones y sistemas de archivos', eyebrow: 'BLOQUE 06 · ORGANIZACIÓN LÓGICA', title: 'Una partición delimita espacio. Un filesystem administra objetos y consistencia.', subtitle: 'ESP, MSR, volúmenes, NTFS/ReFS/exFAT y capacidad disponible.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'steps', span: 6, title: 'Del dispositivo al archivo', items: [
        { title: 'Dispositivo / sector', text: 'Bloques físicos/lógicos expuestos por controlador. Sector lógico 512 B o 4 KiB según dispositivo/emulación.' },
        { title: 'Tabla GPT', text: 'GUID Partition Table con cabeceras/copias y entradas. ESP contiene loaders UEFI; MSR es reserva Windows sin datos de usuario.' },
        { title: 'Volumen / filesystem', text: 'NTFS/ReFS/exFAT organizan namespaces, metadatos, permisos, journaling y recuperación con alcances distintos.' },
        { title: 'Archivo / VSS', text: 'Clusters/asignación, atributos y snapshots. Archivos pequeños desperdician slack si el allocation unit es grande.' },
      ] },
      prose('Por qué el espacio libre afecta y cuánto dejar', [
        'Un volumen casi lleno fragmenta asignaciones, reduce espacio temporal y limita el margen del SSD para actualizaciones, paging y snapshots. No existe un porcentaje mágico universal: depende de capacidad, OP interno, carga y crecimiento. Definí un umbral operativo —por ejemplo, alerta antes de que actualizaciones y working set no quepan— y validá tu régimen.',
        'Cambiar tamaño de clúster o convertir filesystem no es un tweak de FPS. Exige patrón de archivos, compatibilidad y backup. NTFS comprimido/deduplicado puede ahorrar capacidad a cambio de CPU/latencia según datos.',
      ], 6),
      { type: 'command', span: 12, command: {
        title: 'Mapa lógico y físico sin modificar particiones', privilege: 'Administrador', mode: 'Solo lectura',
        code: "Get-Disk | Select-Object Number,FriendlyName,PartitionStyle,LogicalSectorSize,Size\nGet-Partition | Select-Object DiskNumber,PartitionNumber,DriveLetter,Type,Size\nGet-Volume | Select-Object DriveLetter,FileSystemLabel,FileSystem,Size,SizeRemaining",
        explanation: 'Relaciona disco, estilo GPT/MBR, particiones y volúmenes. No borra ni formatea. Nunca ejecutes Clear-Disk/Format-Volume para “probar velocidad”.',
      } },
      callout('yellow', 'CONVERSIÓN DE CAPACIDAD', 'Tres restas, tres causas', 'Bytes anunciados → GiB visibles (cambio de unidad); disco → volúmenes (particiones/reservas); tamaño de volumen → libre (filesystem, archivos, VSS). Documentá cuál estás midiendo.', 12),
    ],
  }),

  expansionPage('t01-b07-psu-fundamentals', {
    navTitle: 'PSU: eficiencia no es calidad total', eyebrow: 'BLOQUE 07 · ENERGÍA DE LA PLATAFORMA', title: 'La fuente convierte red alterna en raíles DC estables y protegidos.', subtitle: '80 PLUS, ATX 3.1, regulación, ripple, hold‑up y conectores: dimensiones que no se sustituyen.',
    kind: 'article', theme: 'light', layout: 'editorial', evidence: 'NORMA / FUENTE',
    blocks: [
      { type: 'photo', span: 5, asset: 'psu', ratio: '16 / 10', caption: 'Unidad ATX real con carcasa cerrada. Documenta formato y cableado; jamás abras una PSU para una práctica escolar o doméstica.' },
      { type: 'diagram', span: 7, diagram: 'psu-power-chain', caption: 'Cadena funcional AC→DC y salidas. La potencia útil DC es menor que la tomada de AC por pérdidas de conversión.' },
      table('Cinco preguntas independientes', ['Criterio', 'Qué responde', 'Evidencia válida'], [
        ['Eficiencia / 80 PLUS', '¿Cuánta energía se pierde en puntos de carga definidos?', 'Certificación vigente del modelo exacto; no calcula acústica'],
        ['Regulación / ripple', '¿Los raíles permanecen dentro de tolerancia bajo carga/transitorios?', 'Ensayo con carga electrónica y osciloscopio según ATX'],
        ['Excursión / hold‑up', '¿Tolera picos breves y cortes de red dentro del diseño?', 'Protocolo ATX aplicable; no wattímetro doméstico lento'],
        ['Protecciones', '¿OCP/OVP/UVP/SCP/OPP/OTP actúan correctamente?', 'Diseño + ensayo; no sólo logos en caja'],
        ['Conectores / cableado', '¿EPS, PCIe y 12V‑2x6 son nativos, asentados y con radio seguro?', 'Manual PSU/GPU e inspección desenergizada'],
      ]),
      { type: 'formula', span: 6, title: 'Pérdida desde la pared', expression: 'P_AC = P_DC ÷ η  →  P_loss = P_AC − P_DC', explanation: 'Si DC=400 W y η=0,90, AC≈444 W y pérdida≈44 W. La etiqueta “650 W” suele indicar capacidad de salida DC, no consumo fijo.' },
      callout('red', '12V‑2x6 / ALTA POTENCIA', 'Inserción completa, cable nativo y sin doblar junto al conector', 'Seguí manual de GPU/PSU. No mezcles cables modulares entre fuentes aunque entren: el pinout del lado PSU puede diferir. Desenchufá y esperá antes de manipular.', 6),
    ],
  }),

  expansionPage('t01-b07-power-measurement-vrm', {
    navTitle: 'Potencia nominal, real y medición', eyebrow: 'BLOQUE 07 · DEL DATASHEET AL WATTÍMETRO', title: 'Un watt en la pared, un watt en el sensor y un watt TDP no son el mismo watt.', subtitle: 'Puntos de medida, ventana temporal, factor de potencia y picos fuera de escala.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      table('Instrumento y alcance', ['Medición', 'Incluye', 'No puede probar solo'], [
        ['Wattímetro AC en enchufe', 'Toda la PC + pérdidas PSU + periféricos conectados a esa regleta', 'Reparto CPU/GPU, transitorios de microsegundos o calidad DC'],
        ['Telemetría CPU/GPU', 'Dominio estimado/sensado por chip y placa', 'Consumo total, calibración universal o VRAM/VRM completo'],
        ['Riel 12 V con instrumento', 'Corriente/tensión en arnés con método adecuado', 'Seguridad sin equipos/entrenamiento; fuera del alcance doméstico'],
        ['TDP / PBP / PPT / TGP', 'Definición de diseño o límite según fabricante', 'Consumo constante ni equivalencia entre proveedores'],
      ]),
      { type: 'diagram', span: 6, diagram: 'motherboard-vrm', caption: 'Entre el raíl de 12 V y el die hay conversión y pérdidas; el sensor de salida no incluye necesariamente la entrada.' },
      prose('Dimensioná por carga y transitorios, no por suma ingenua', [
        'Sumar “TDP CPU + TDP GPU” mezcla definiciones y puede omitir drives, bombas, USB, pérdidas y excursiones. Para elegir PSU usá recomendación del fabricante de la GPU/sistema, consumo medido de configuraciones comparables y margen para conectores, edad y cargas futuras.',
        'Al medir, declará resolución temporal. Un wattímetro con muestras por segundo captura promedio/energía, no un pico de decenas de microsegundos. Para energía de una sesión usá Wh = potencia media × horas; para comparar fluidez, correlacioná ventana con frame y carga.',
      ], 6),
      table('Ejemplo derivado de balance', ['Elemento', 'Dato hipotético rotulado', 'Lectura'], [
        ['Pared', '440 W AC promedio', 'Incluye todo el sistema y eficiencia PSU'],
        ['PSU estimada', 'η = 90 % en esa región', '≈396 W DC; estimación, no medición de salida'],
        ['CPU package + GPU', '85 W + 260 W reportados', 'Quedan otros dominios/pérdidas; no obligar al resto a un número exacto'],
      ], 6),
      callout('green', 'CONSERVACIÓN', 'Las diferencias deben explicarse, no ocultarse', 'Si los subtotales no coinciden con la pared, revisá punto de medida, eficiencia, componentes omitidos y error instrumental antes de declarar “sensor bugueado”.', 12),
    ],
  }),

  expansionPage('t01-b07-cooling-physics-sensors', {
    navTitle: 'Calor, heatpipes y sensores', eyebrow: 'BLOQUE 07 · TRANSFERENCIA TÉRMICA', title: 'El cooler no “crea frío”: transporta calor hacia el aire ambiente.', subtitle: 'Resistencia térmica, base/TIM, cambio de fase, aletas, ventilador y lectura del sensor correcto.',
    kind: 'article', theme: 'light', layout: 'technical', evidence: 'CÁLCULO DERIVADO',
    blocks: [
      { type: 'photo', span: 6, asset: 'heatpipe', ratio: '16 / 10', caption: 'Heatpipe y aletas de notebook: el tubo transporta calor por evaporación/condensación; el paquete de aletas lo entrega al flujo forzado.' },
      { type: 'diagram', span: 6, diagram: 'thermal-chain', caption: 'Cada interfaz suma resistencia. Una CPU fría en reposo no valida contacto bajo potencia sostenida.' },
      { type: 'formula', span: 6, title: 'Modelo térmico de primer orden', expression: 'ΔT = P × Rθ  →  T_componente ≈ T_ambiente + P·Rθ', explanation: 'Ejemplo: P=65 W y Rθ efectiva=0,55 °C/W → ΔT≈35,8 °C. Con ambiente 25 °C, ~60,8 °C idealizado. Rθ cambia con montaje, RPM y flujo.' },
      prose('Qué sensor estás leyendo', [
        'Tctl/Tdie, CPU Package, CCD, hotspot GPU y temperatura de memoria no son equivalentes. Hotspot suele ser el punto más caliente de varios sensores; package puede resumir otra función. Compará el mismo sensor y margen al límite del fabricante, no “80 °C” como alarma universal.',
        'La respuesta tiene inercia: el die cambia rápido; el disipador tarda minutos en alcanzar equilibrio. Un pico instantáneo al abrir una app puede ser normal. En cambio, una rampa sostenida con frecuencia decreciente y flag térmico es evidencia de saturación del conjunto.',
      ], 6),
      table('Intervención y riesgo', ['Sospecha', 'Prueba reversible', 'No hacer primero'], [
        ['Contacto/TIM deficiente', 'Comparar rampa y montaje con procedimiento del fabricante', 'Agregar “más pasta” sin limpiar ni controlar presión'],
        ['Filtro/aletas obstruidas', 'Inspección desenergizada y limpieza adecuada', 'Aire comprimido que haga girar fan sin control'],
        ['Fan curve / rodamiento', 'Rampa RPM vs ruido/temperatura, mismo ambiente', 'Fijar 100 % permanente sin medir ganancia'],
      ], 12),
    ],
  }),

  expansionPage('t01-b07-airflow-mobile', {
    navTitle: 'Airflow, presión y equipos compactos', eyebrow: 'BLOQUE 07 · EL GABINETE COMO SISTEMA', title: 'Más ventiladores pueden mover menos aire útil si luchan entre sí.', subtitle: 'Restricción, presión estática, recirculación, radiadores, notebook y Mini PC.',
    kind: 'article', theme: 'dark', layout: 'technical', evidence: 'RECOMENDACIÓN EVO',
    blocks: [
      { type: 'diagram', span: 12, diagram: 'case-airflow', caption: 'Ruta deseada: aire fresco entra, atraviesa fuentes de calor y sale sin atajos. La presión resultante es efecto de curvas y filtros, no objetivo aislado.' },
      prose('Curva P‑Q, no sólo CFM máximo', [
        'CFM en aire libre no describe un fan detrás de filtro denso o radiador. La curva presión‑caudal cruza la impedancia del sistema en un punto de operación. Fans orientados a presión estática ayudan frente a restricción; los de alto flujo favorecen paso abierto. Verificá orientación del marco/aspas antes de montar.',
        'Presión positiva —más entrada neta que salida— puede dirigir infiltraciones por filtros; negativa puede traer polvo por rendijas. Ninguna elimina mantenimiento. “Configuración ideal” depende de case, RPM y fuentes: medí temperaturas y ruido con panel cerrado.',
      ], 6),
      table('Formato', ['Desktop torre', 'Notebook / Mini PC'], [
        ['Ruta', 'Frontal/inferior → GPU/CPU → trasera/superior; separar intake de exhaust caliente', 'Tubería corta y aletas densas; mantener rejillas y superficie despejadas'],
        ['AIO', 'Tubos sin tensión; evitar que la bomba sea el punto más alto con aire atrapado', 'Vapor chamber/heatpipe: no aplicar presión ni modificar montaje sin servicio'],
        ['Ajuste', 'Una curva o un fan por ensayo; conservar ruido como variable', 'Modo fabricante/Balanced/Turbo; anotar AC vs batería y carga de batería'],
        ['Aceptación', 'Temperatura sostenida + frecuencia + dBA a distancia fija', 'Mismo criterio + potencia sostenida; más RPM sin rendimiento no mejora'],
      ], 6),
      callout('yellow', 'RUIDO TAMBIÉN ES MÉTRICA', 'Un grado menos a cualquier costo no es optimización', 'Definí objetivo: por ejemplo, sostener carga sin límite térmico bajo un umbral acústico elegido. Sin sonómetro, al menos fijá distancia/posición y registrá RPM como proxy cualitativo.', 12),
    ],
  }),
];
