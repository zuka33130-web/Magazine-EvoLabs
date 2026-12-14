import type { ExamBank, ExamCompetencyArea, ExamQuestion, ExamQuestionType } from '../../components/exam/types';
import { TOMO_01_MODULES, TOMO_01_PACK_VERSION } from './tomo01Pack';

type OptionTuple = [label: string, explanation: string, correct?: boolean];
const chapterByModule: Record<string, string> = { A: '01', B: '04', C: '02', D: '07', E: '06', F: '05', G: '05', H: '07', I: '07' };

function choice(
  moduleCode: string,
  number: number,
  type: ExamQuestionType,
  area: ExamCompetencyArea,
  prompt: string,
  tuples: OptionTuple[],
  rationale: string,
  application: string,
  contextNote?: string,
): ExamQuestion {
  const module = TOMO_01_MODULES.find(item => item.code === moduleCode)!;
  return {
    id: `t01v2_${moduleCode.toLowerCase()}${String(number).padStart(2, '0')}`,
    tomoId: 'tomo-01', questionNumber: (moduleCode.charCodeAt(0) - 65) * 5 + number,
    type, category: `${moduleCode} · ${module.title}`, competencyArea: area, prompt, contextNote,
    relatedChapterNumber: chapterByModule[moduleCode], relatedChapterTitle: `${moduleCode} · ${module.title}`,
    relatedModuleId: moduleCode, relatedModuleIndex: moduleCode.charCodeAt(0) - 65,
    ...(type === 'VISUAL_ANALYSIS' ? { visualResource: 'frametime_stutter_graph' as const, visualCaption: 'Serie conceptual de frametimes; el pico localiza un evento, no identifica por sí solo la causa.' } : {}),
    options: tuples.map(([label, explanation, correct], index) => ({ id: String.fromCharCode(97 + index), label, explanation, isCorrect: Boolean(correct) })),
    technicalRationale: rationale, practicalApplication: application,
  };
}

function sequence(moduleCode: string, number: number, prompt: string, steps: string[], rationale: string, application: string): ExamQuestion {
  const module = TOMO_01_MODULES.find(item => item.code === moduleCode)!;
  return {
    id: `t01v2_${moduleCode.toLowerCase()}${String(number).padStart(2, '0')}`,
    tomoId: 'tomo-01', questionNumber: (moduleCode.charCodeAt(0) - 65) * 5 + number,
    type: 'SEQUENCE', category: `${moduleCode} · ${module.title}`, competencyArea: 'VALIDACION_CONCLUSION', prompt,
    relatedChapterNumber: chapterByModule[moduleCode], relatedChapterTitle: `${moduleCode} · ${module.title}`,
    relatedModuleId: moduleCode, relatedModuleIndex: moduleCode.charCodeAt(0) - 65,
    sequenceSteps: steps.map((text, correctIndex) => ({ id: `s${correctIndex + 1}`, text, correctIndex })),
    technicalRationale: rationale, practicalApplication: application,
  };
}

const A: ExamQuestion[] = [
  choice('A', 1, 'SINGLE_CHOICE', 'FUNDAMENTOS', 'Una unidad declara 750 GB. ¿Cuál es su capacidad decimal en bytes?', [
    ['750.000.000.000 bytes', 'Giga decimal equivale a 10⁹: 750×10⁹ bytes.', true],
    ['750×2³⁰ bytes', 'Eso serían 750 GiB, no 750 GB.'],
    ['750.000.000 bits', 'Confunde bytes con bits y omite el factor ocho.'],
    ['Siempre 750 GiB visibles en Windows', 'La herramienta puede usar GiB y además descuenta formato/particiones.'],
  ], 'SI usa prefijos decimales; IEC/NIST distinguen los prefijos binarios.', 'Conservá la unidad original en el Pasaporte y mostrá la conversión por separado.'),
  choice('A', 2, 'OUTPUT_INTERPRETATION', 'INTERPRETACION', 'Un disco de 1 TB aparece como ≈0,9095 TiB antes de particiones. ¿Qué conclusión es correcta?', [
    ['La diferencia de base 10¹² frente a 2⁴⁰ explica la conversión; no prueba pérdida ni falla', '10¹²/2⁴⁰ ≈0,9095.', true],
    ['El firmware oculta exactamente 9,05% dañado', 'La diferencia es de unidades, no un diagnóstico de bloques.'],
    ['El disco es 0,9095 veces más lento', 'Capacidad y rendimiento son magnitudes distintas.'],
    ['Faltan drivers de memoria RAM', 'RAM y capacidad lógica del disco no se relacionan así.'],
  ], 'La conversión compara la misma cantidad de bytes en dos unidades.', 'Convertí primero antes de iniciar un diagnóstico de almacenamiento.'),
  choice('A', 3, 'MULTIPLE_CHOICE', 'FUNDAMENTOS', 'Seleccioná las afirmaciones válidas sobre representación digital.', [
    ['Una codificación define cómo interpretar un patrón de bits', 'Sin formato/tipo, los bits no traen semántica de aplicación.', true],
    ['Todo 0 lógico es exactamente 0,000 V en cualquier tecnología', 'Los contratos eléctricos usan rangos y márgenes propios.'],
    ['Little-endian describe el orden de serialización de bytes', 'No altera el valor abstracto, sí la disposición de bytes.', true],
    ['1 Gb/s Ethernet equivale a 1 GiB/s útil garantizado', 'Mezcla bits/bytes, base y overhead.'],
  ], 'Representación física, codificación y endianness son capas distintas.', 'Al inspeccionar un dump, documentá formato y orden de bytes.'),
  choice('A', 4, 'EVIDENCE', 'VALIDACION_CONCLUSION', 'El Twin muestra 78 °C y el agente no entrega temperatura. ¿Cómo se registra?', [
    ['SIMULATED=78 °C para el escenario; temperatura física=UNKNOWN', 'Conserva procedencia y no fabrica una lectura del host.', true],
    ['MEASURED=78 °C porque el motor usa física', 'Un modelo físico sigue siendo simulación sin sensor.'],
    ['PHYSICAL=0 °C por ausencia de sensor', 'UNKNOWN no equivale a cero.'],
    ['Se promedian 78 °C y 0 °C', 'No se promedian estados epistémicos incompatibles.'],
  ], 'La validez de una afirmación está limitada por su fuente y machine binding.', 'Auditá `mode`, `provenance` y `machineId` antes de exportar.'),
  sequence('A', 5, 'Ordená las capas desde el fenómeno hasta el dato para el usuario.', [
    'Estado físico discriminado según un contrato eléctrico/magnético',
    'Símbolo binario agrupado en bytes',
    'Codificación/tipo interpretado por software',
    'Significado presentado a la aplicación o usuario',
  ], 'Primero existe una señal/estado; luego una convención digital, un formato y una semántica.', 'Usá esta secuencia para explicar por qué cambiar decodificador cambia el texto sin cambiar los bytes.'),
];

const B: ExamQuestion[] = [
  choice('B', 1, 'SINGLE_CHOICE', 'FUNDAMENTOS', '¿Qué diferencia ISA de microarquitectura?', [
    ['La ISA es el contrato software-visible; la microarquitectura implementa cómo ejecutarlo', 'Dos microarquitecturas pueden compartir ISA y tener distinto IPC.', true],
    ['La ISA es el número de heatpipes; la microarquitectura es el socket', 'Ambos términos pertenecen a ejecución, no a refrigeración/montaje.'],
    ['La ISA mide watts; la microarquitectura mide Hz', 'Ninguna definición es correcta.'],
    ['Son sinónimos exactos de x86-64', 'x86-64 es una ISA/familia, no una implementación única.'],
  ], 'El modelo de programación y la organización interna son niveles distintos.', 'No compares CPU sólo por compatibilidad x86-64 o frecuencia.'),
  choice('B', 2, 'OUTPUT_INTERPRETATION', 'INTERPRETACION', 'Un programa ejecuta 2×10⁹ instrucciones con CPI 1,5 a un reloj efectivo estable de 3 GHz. Tiempo ideal ≈…', [
    ['1,0 s', '2×10⁹×1,5 / 3×10⁹ = 1 s.', true],
    ['0,33 s', 'Omite el CPI.'],
    ['4,5 s', 'Multiplica en vez de dividir por frecuencia.'],
    ['No se puede estimar ni con el modelo declarado', 'Con instrucciones, CPI y reloj efectivo constante sí hay estimación ideal.'],
  ], 'Tiempo = instrucciones×CPI/frecuencia bajo supuestos constantes.', 'Usá el modelo para ordenar hipótesis, no como benchmark completo.'),
  choice('B', 3, 'DIAGNOSTIC_CASE', 'DIAGNOSTICO_APLICACION', 'Juego con CPU total 28%, un thread principal saturado y GPU al 55%. ¿Cuál es la hipótesis mejor sustentada?', [
    ['Posible límite serial de CPU; contrastar frametime y reducir carga CPU como control', 'El promedio total diluye el recurso crítico.', true],
    ['Falta de capacidad RAM demostrada', 'No hay Available ni page faults en los datos.'],
    ['PSU defectuosa demostrada', 'No hay apagados, rizado ni límites eléctricos reportados.'],
    ['El juego usa exactamente el 28% de cada núcleo', 'La planificación no distribuye necesariamente así.'],
  ], 'La utilización agregada no revela saturación de un hilo serial.', 'Observá por procesador/hilo y hacé una prueba de sensibilidad.'),
  choice('B', 4, 'EVIDENCE', 'VALIDACION_CONCLUSION', '¿Qué afirmación sobre Intel PBP/TDP es válida?', [
    ['Es un objetivo de disipación bajo condiciones especificadas; turbo puede superar la base', 'La documentación Intel diferencia base y Maximum Turbo Power.', true],
    ['Es siempre el consumo máximo instantáneo en pared', 'No mide el sistema completo ni todo pico.'],
    ['100% CPU garantiza funcionar al TDP exacto', 'Ocupación y potencia no son equivalentes.'],
    ['Se puede sumar TDP de cualquier GPU con la misma definición Intel', 'Cada fabricante/componente tiene su propia especificación.'],
  ], 'Las especificaciones de potencia dependen de SKU y plataforma.', 'Dimensioná disipación y fuente con hojas de datos, no con una sola sigla.'),
  choice('B', 5, 'CAUSE_EFFECT', 'DIAGNOSTICO_APLICACION', 'Carga constante: caen reloj efectivo y throughput, sube temperatura y aparece flag térmico, con ocupación aún alta. ¿Qué concluir?', [
    ['Evidencia compatible con thermal throttling en esa ventana y plataforma', 'Coinciden mecanismo, métrica intermedia y resultado.', true],
    ['No hay throttling porque uso=100%', 'Uso temporal no mide ritmo de ciclos.'],
    ['La RAM perdió canales físicamente', 'No se observó topología de memoria.'],
    ['El SSD está necesariamente dañado', 'No hay log de almacenamiento en el caso.'],
  ], 'La cadena térmica queda sustentada por señales concurrentes bajo carga controlada.', 'Reportá burst y sostenido como fases separadas.'),
];

const C: ExamQuestion[] = [
  choice('C', 1, 'SINGLE_CHOICE', 'FUNDAMENTOS', 'Techo teórico de DDR5-5600 en dos canales efectivos de 64 bits:', [
    ['89,6 GB/s decimal', '5600×10⁶×8×2 = 89,6×10⁹ B/s.', true],
    ['44,8 GB/s medidos', 'Es un canal teórico y no una medición.'],
    ['179,2 GiB/s garantizados', 'Duplica otra vez y cambia la base.'],
    ['5,6 GB/s', 'Omite el ancho de datos.'],
  ], 'BW = MT/s × bytes/canal × canales efectivos; es un techo.', 'Anotá siempre si hablás de GB/s o GiB/s.'),
  choice('C', 2, 'OUTPUT_INTERPRETATION', 'INTERPRETACION', 'Kit DDR5-6400 CL32: tCAS teórico ≈…', [
    ['10 ns de CAS nominal, no latencia total', '32×2000/6400=10 ns; quedan fuera otras etapas.', true],
    ['20 ns de latencia total garantizada', 'Usa 1000 en vez de 2000 y sobreinterpreta.'],
    ['32 ns porque CL ya está en ns', 'CL se expresa en ciclos.'],
    ['5 ns exactos para todo juego', 'Convierte un parámetro parcial en resultado de aplicación.'],
  ], 'La fórmula convierte ciclos CAS bajo tasa DDR nominal.', 'Compará también otros timings y ancho de banda.'),
  choice('C', 3, 'MULTIPLE_CHOICE', 'FUNDAMENTOS', '¿Qué es correcto sobre DDR5 y canales?', [
    ['Un DIMM DDR5 organiza dos subcanales independientes de 32 bits de datos (40 con ECC)', 'Es parte de la arquitectura descrita por JEDEC.', true],
    ['Dos módulos instalados prueban siempre dual-channel activo', 'Slots, CPU y firmware determinan el modo efectivo.'],
    ['On-die ECC equivale a ECC de plataforma extremo a extremo', 'La corrección interna no cubre todo el enlace/controlador.'],
    ['El techo de ancho de banda no equivale a duplicar FPS', 'El workload debe demandar y aprovechar ese recurso.', true],
  ], 'Organización del DIMM, canales del controlador y rendimiento de aplicación son niveles distintos.', 'Verificá el manual de slots y una prueba controlada.'),
  choice('C', 4, 'DIAGNOSTIC_CASE', 'DIAGNOSTICO_APLICACION', 'Committed=27/30 GiB, Available bajo y un proceso aumenta Private Bytes. ¿Qué significa?', [
    ['Riesgo de presión/agotamiento de commit; investigar el proceso y memoria disponible', 'La evidencia apunta a compromiso virtual y asignación del proceso.', true],
    ['Exactamente 27 GiB están escritos en pagefile.sys', 'Commit charge no es ubicación física exacta.'],
    ['Cached es memoria perdida para siempre', 'Standby/caché puede ser reutilizable.'],
    ['La única solución es borrar pagefile', 'Podría reducir commit limit y empeorar asignaciones.'],
  ], 'Commit, Available, Working Set y Private Bytes responden preguntas distintas.', 'Tomá una serie temporal y atribuí el crecimiento por proceso.'),
  choice('C', 5, 'CAUSE_EFFECT', 'INTERPRETACION', 'Se duplica RAM de 16 a 32 GB y no cambian FPS con 9 GiB Available y GPU saturada. ¿Por qué?', [
    ['No había presión de capacidad; el recurso limitante observado está en otro subsistema', 'Más capacidad no acelera si el working set ya cabía.', true],
    ['La RAM nueva está necesariamente rota', 'Falta evidencia de errores.'],
    ['Duplicar GB siempre duplica MT/s', 'Capacidad y tasa son independientes.'],
    ['El pagefile dejó de existir', 'Windows puede mantenerlo aunque haya más RAM.'],
  ], 'Una mejora de recurso sólo impacta si ese recurso limitaba la carga.', 'Medí presión antes de prometer ganancia.'),
];

const D: ExamQuestion[] = [
  choice('D', 1, 'SINGLE_CHOICE', 'FUNDAMENTOS', '¿Qué afirmación describe mejor WDDM 2.0?', [
    ['Puede hacer residentes asignaciones en memoria local o del sistema según segmentos/GpuMmu/IoMmu', 'Refleja el modelo de memoria virtual de GPU.', true],
    ['Shared GPU memory es otro banco físico de VRAM igual de rápido', 'Usa memoria del sistema con otra ruta/costo.'],
    ['AdapterRAM uint32 representa cualquier VRAM actual sin límite', 'No es adecuado para >4 GiB.'],
    ['La CPU prepara cada píxel manualmente en toda API', 'La GPU ejecuta etapas paralelas del pipeline.'],
  ], 'La residencia y contabilidad de memoria dependen de segmentos y arquitectura.', 'No sumes Dedicated+Shared como VRAM homogénea.'),
  choice('D', 2, 'OUTPUT_INTERPRETATION', 'INTERPRETACION', 'Diez intervalos: nueve de 20 ms y uno de 80 ms. FPS promedio de la ventana:', [
    ['38,46 FPS', '10 / (9×0,020+0,080)=10/0,260≈38,46.', true],
    ['50 FPS porque la mediana es 20 ms', 'La mediana no reemplaza la suma temporal.'],
    ['12,5 FPS porque el máximo es 80 ms', 'El máximo no es el promedio.'],
    ['45 FPS por promediar 50 y 12,5 sin ponderar', 'Los FPS instantáneos no se promedian así.'],
  ], 'FPS promedio = N / tiempo total.', 'Conservá la serie para explicar pacing.'),
  choice('D', 3, 'VISUAL_ANALYSIS', 'INTERPRETACION', 'En un gráfico de frametime con base 16 ms y picos a 90 ms al entrar a zonas nuevas, ¿qué falta para diagnosticar?', [
    ['Correlacionar picos con IO, shader compilation, CPU/GPU y streaming en la misma línea temporal', 'La forma localiza el evento, no prueba el mecanismo.', true],
    ['Nada: todo pico prueba SSD defectuoso', 'Podría ser compilación, streaming u otro recurso.'],
    ['Cambiar el monitor por uno de más Hz', 'Más Hz no elimina una pausa de producción de 90 ms.'],
    ['Promediar todo hasta ocultar los picos', 'Ocultar el fenómeno no es diagnosticarlo.'],
  ], 'Un frametime graph es evidencia de síntoma temporal; exige correlación.', 'Repetí recorrido frío/caliente con una variable controlada.', 'Visual conceptual de referencia: frametime_stutter_graph.'),
  choice('D', 4, 'MULTIPLE_CHOICE', 'FUNDAMENTOS', 'Seleccioná afirmaciones válidas sobre percentiles y VRR.', [
    ['p99=25 ms implica aproximadamente 99% de intervalos ≤25 ms bajo la convención usada', 'Es una descripción de la muestra, no un mínimo.', true],
    ['VRR garantiza latencia clic-a-píxel cero', 'Input, simulación, render, cola y panel siguen existiendo.'],
    ['VRR requiere una cadena/modo compatibles y opera dentro de un rango', 'Panel, adaptador, conexión y presentación deben soportarlo.', true],
    ['rAF del navegador mide FPS de cualquier juego externo', 'Sólo observa callbacks del contexto web.'],
  ], 'La métrica y la tecnología tienen alcances específicos.', 'Publicá N, ventana, algoritmo y capa de captura.'),
  choice('D', 5, 'DIAGNOSTIC_CASE', 'DIAGNOSTICO_APLICACION', 'Bajar sólo texturas elimina stutter y reduce migraciones; bajar resolución sin tocar texturas apenas ayuda. ¿Qué hipótesis gana peso?', [
    ['Presión/residencia de recursos de textura en memoria local', 'La prueba discriminante apunta a capacidad/migración más que a pixel shading.', true],
    ['Núcleos CPU insuficientes demostrados', 'La intervención no cambió carga de CPU.'],
    ['Panel sin VRR como causa única', 'VRR no crea migraciones de VRAM.'],
    ['Falta de GB decimales en el SSD', 'No se relaciona con el control aplicado.'],
  ], 'El efecto diferencial entre dos controles orienta el recurso limitante.', 'Usá cambios de calidad como experimentos, no como recetas fijas.'),
];

const E: ExamQuestion[] = [
  choice('E', 1, 'SINGLE_CHOICE', 'FUNDAMENTOS', '¿Qué describe correctamente M.2 y NVMe?', [
    ['M.2 es forma/conector; NVMe es protocolo y puede coexistir en una unidad compatible', 'Un M.2 también puede ser SATA según keying/placa.', true],
    ['Todo M.2 es necesariamente NVMe x4', 'La interfaz y lanes dependen del slot/dispositivo.'],
    ['NVMe es un tipo de NAND como TLC', 'Protocolo y medio son capas distintas.'],
    ['SATA y NVMe son tamaños de bloque', 'Son interfaces/protocolos, no tamaños de I/O.'],
  ], 'Factor de forma, enlace, protocolo y medio se documentan por separado.', 'Consultá el manual del slot antes de comprar.'),
  choice('E', 2, 'OUTPUT_INTERPRETATION', 'INTERPRETACION', '50.000 IOPS de 4 KiB equivalen a…', [
    ['204,8 MB/s = 195,3125 MiB/s', '50.000×4096=204.800.000 B/s.', true],
    ['7.000 MB/s garantizados', 'No depende del número de caja secuencial.'],
    ['50 GB/s', 'Ignora bytes por operación.'],
    ['0,05 MB/s', 'Divide en dirección incorrecta.'],
  ], 'Throughput = IOPS × bytes/operación.', 'Declará patrón y tamaño de bloque junto al resultado.'),
  choice('E', 3, 'CAUSE_EFFECT', 'INTERPRETACION', 'Prueba QD1 ideal sostiene 10.000 IOPS. Latencia media aproximada:', [
    ['100 µs bajo la relación de Little y estado estable', '1/10.000 s = 0,0001 s = 100 µs.', true],
    ['10 ms', 'Serían 100 IOPS a QD1 ideal.'],
    ['1 ns', 'Confunde escala de memoria con storage.'],
    ['No existe relación entre concurrencia, tasa y espera', 'L=λW sí las relaciona en estado estable.'],
  ], 'QD ≈ IOPS × latencia en segundos para una cola sostenida.', 'Si el dispositivo está saturado o hay caché, revisá los supuestos.'),
  choice('E', 4, 'SAFETY', 'SEGURIDAD', 'NVMe con Critical Warning≠0 y trabajo sin respaldo. Primera acción:', [
    ['Respaldar y verificar lo crítico; luego interpretar bits/modelo y evaluar reemplazo', 'Minimiza pérdida irreversible antes de estresar.', true],
    ['Benchmark de escritura de 2 horas', 'Añade estrés antes de proteger.'],
    ['Formatear para reiniciar SMART', 'Borra datos y no repara el medio.'],
    ['Deshabilitar el log SMART', 'Ocultar evidencia no mitiga el fallo.'],
  ], 'La criticidad de los datos determina la prioridad operativa.', 'Un backup se considera útil cuando su restauración fue verificada.'),
  choice('E', 5, 'EVIDENCE', 'VALIDACION_CONCLUSION', 'Percentage Used=100 y sin media errors. ¿Qué conclusión es defendible?', [
    ['Alcanzó la referencia de desgaste del fabricante; planificar según criticidad sin predecir fecha exacta', '100% no significa fallo instantáneo ni vida restante en días.', true],
    ['Falla garantizada en 24 horas', 'SMART no provee esa fecha.'],
    ['Queda exactamente 0% de bytes legibles', 'Desgaste de referencia y legibilidad no son lo mismo.'],
    ['Unsafe Shutdowns mide lo mismo que Percentage Used', 'Uno cuenta apagados; otro estima resistencia usada.'],
  ], 'NVMe estandariza campos de salud, no una profecía de fallo.', 'Compará deltas, temperatura, spare y errores.'),
];

const F: ExamQuestion[] = [
  choice('F', 1, 'SINGLE_CHOICE', 'FUNDAMENTOS', '¿Qué distinción UEFI/ACPI es correcta?', [
    ['UEFI define servicios/boot; ACPI describe configuración, energía y control dirigido por SO', 'Son especificaciones complementarias.', true],
    ['ACPI es otro nombre del conector EPS12V', 'EPS es alimentación física.'],
    ['UEFI es el filesystem del pagefile', 'No tiene relación con esa estructura de Windows.'],
    ['SMBIOS mide temperatura en tiempo real obligatoriamente', 'SMBIOS expone estructuras de gestión, no telemetría universal.'],
  ], 'Cada estándar responde a una capa de plataforma.', 'Ubicá un problema de boot antes de cambiar firmware.'),
  choice('F', 2, 'EVIDENCE', 'INTERPRETACION', 'Secure Boot capable=Yes y Secure Boot state=Off significa…', [
    ['La plataforma declara soporte, pero la función está deshabilitada actualmente', 'Capacidad y estado son propiedades separadas.', true],
    ['El disco está cifrado con BitLocker', 'Secure Boot no es cifrado.'],
    ['El equipo arrancó necesariamente en CSM', 'Puede estar en UEFI con Secure Boot off.'],
    ['TPM 2.0 está ausente', 'No se deduce de esos dos campos.'],
  ], 'Se registran modo firmware, capacidad y estado efectivo.', 'Para Windows 11 verificá requisitos por separado.'),
  choice('F', 3, 'OUTPUT_INTERPRETATION', 'INTERPRETACION', 'Techo codificado por dirección de PCIe 4.0 x8 (128b/130b):', [
    ['≈15,75 GB/s antes de overhead', '16×128/130÷8×8≈15,754 GB/s.', true],
    ['≈31,51 GB/s útiles garantizados', 'Ese orden es x16 codificado y no garantiza payload.'],
    ['128 GB/s', 'Confunde GT/s agregados con bytes.'],
    ['8 GB/s exactos en toda aplicación', 'Ignora codificación, protocolo y carga.'],
  ], 'GT/s se convierte con codificación y lanes; el payload es menor.', 'Indicá generación, xN y dirección.'),
  choice('F', 4, 'DIAGNOSTIC_CASE', 'DIAGNOSTICO_APLICACION', 'GPU pasa de x16 a x8 al instalar una segunda placa; el manual declara bifurcación x8/x8. ¿Qué hacer?', [
    ['Registrarlo como topología documentada y medir impacto en la carga antes de cambiar', 'x8 no implica automáticamente mitad de FPS.', true],
    ['Flashear BIOS inmediatamente', 'No hay falla demostrada que lo justifique.'],
    ['Asumir 50% menos rendimiento en todo', 'Ancho de enlace y utilización del enlace difieren.'],
    ['Forzar un adaptador sin verificar lanes', 'Puede empeorar compatibilidad/señal.'],
  ], 'La configuración negociada puede ser el resultado esperado del routing.', 'Consultá diagrama de bloques y probá el workload.'),
  choice('F', 5, 'SAFETY', 'SEGURIDAD', '¿Qué secuencia previa a un cambio de BIOS es correcta?', [
    ['Motivo/changelog → modelo/revisión exacta → respaldo y energía/recuperación → cambio y verificación', 'Reduce cambios innecesarios y deja vía de salida.', true],
    ['Cambiar varias opciones → buscar el modelo después → reiniciar', 'Carece de trazabilidad y recuperación.'],
    ['Descargar cualquier BIOS del mismo nombre comercial → flashear', 'Las revisiones de PCB pueden requerir archivos distintos.'],
    ['Intercambiar EPS y PCIe si entran a presión', 'Pinout y propósito difieren; riesgo de daño.'],
  ], 'Firmware y conectores de potencia exigen identificación exacta.', 'Nunca uses una actualización como experimento sin motivo.'),
];

const G: ExamQuestion[] = [
  choice('G', 1, 'OUTPUT_INTERPRETATION', 'INTERPRETACION', '`Win32_PhysicalMemory.ConfiguredClockSpeed` devuelve 0. ¿Qué hacés?', [
    ['Normalizar velocidad=UNKNOWN y conservar los demás campos válidos', 'Microsoft documenta 0 como desconocido.', true],
    ['Guardar 0 MHz físicos', 'La DRAM no estaría funcionando a 0 MHz si entrega datos activos.'],
    ['Inventar 4800 MT/s por ser DDR5', 'Una capacidad típica no es observación.'],
    ['Descartar también Capacity válido', 'La validez se evalúa por campo.'],
  ], 'La normalización respeta la semántica de cada propiedad.', 'Probá tus parsers con null, cero desconocido y múltiples DIMMs.'),
  choice('G', 2, 'EVIDENCE', 'VALIDACION_CONCLUSION', '¿Qué límite de `Get-CimInstance Win32_VideoController` debés recordar?', [
    ['AdapterRAM es uint32 y no sirve para afirmar VRAM moderna; nombre/driver sí pueden ser útiles', 'Se conserva lo válido sin sobreinterpretar lo inválido.', true],
    ['Mide frametime p99 del juego activo', 'Es una clase de inventario, no captura PresentMon.'],
    ['Lee directamente cualquier registro de VRAM del chip', 'Depende del proveedor WMI/driver.'],
    ['AdapterRAM negativo prueba VRAM de 16 GiB', 'Un valor recortado no se decodifica así.'],
  ], 'El tipo y la documentación de la propiedad limitan su uso.', 'Usá DXGI/fabricante para VRAM o declará UNKNOWN.'),
  choice('G', 3, 'MULTIPLE_CHOICE', 'FUNDAMENTOS', '¿Qué consultas son apropiadas para un inventario Windows inicial de sólo lectura?', [
    ['Get-CimInstance Win32_Processor para modelo/cores/lógicos reportados', 'Aporta identidad y topología lógica básica.', true],
    ['Get-PhysicalDisk para MediaType/BusType/Size cuando están disponibles', 'Es más apropiado que Win32_DiskDrive.MediaType para SSD/HDD.', true],
    ['Win32_DiskDrive.MediaType como prueba infalible de SSD', 'Esa propiedad indica fijo/extraíble en la práctica documentada.'],
    ['Un snapshot CIM como serie de temperatura de 30 minutos', 'No es un sensor ni una serie temporal.'],
  ], 'Cada clase tiene un propósito y límites de fabricante.', 'Registrá namespace, clase, propiedades y timestamp.'),
  choice('G', 4, 'DIAGNOSTIC_CASE', 'DIAGNOSTICO_APLICACION', 'Evento Kernel-Power 41 sin dump tras un apagado brusco. ¿Qué afirmación es válida?', [
    ['El apagado anterior no fue limpio; hacen falta WHEA, térmica, energía y eventos previos para discriminar', 'El evento registra consecuencia, no una única causa.', true],
    ['La fuente está confirmada como defectuosa', 'También puede haber corte, placa, GPU, hang o reset.'],
    ['La RAM está confirmada como defectuosa', 'No hay prueba de memoria.'],
    ['Windows Update es siempre responsable', 'No hay correlación temporal ofrecida.'],
  ], 'La causalidad exige evidencia más allá del Event ID.', 'Construí una línea temporal antes de reemplazar componentes.'),
  choice('G', 5, 'SINGLE_CHOICE', 'FUNDAMENTOS', '¿Qué afirmación sobre Working Set y Committed es correcta?', [
    ['Working Set incluye páginas residentes también compartidas; Committed mide compromiso virtual', 'Por eso no se suman working sets como RAM exacta ni commit como pagefile escrito.', true],
    ['Son dos nombres del mismo contador', 'Describen dominios distintos.'],
    ['Committed siempre es menor que Working Set', 'No existe esa relación universal.'],
    ['Cached nunca puede reutilizarse', 'Standby/caché es parte de la gestión disponible.'],
  ], 'Windows distingue residencia física y compromiso virtual.', 'Leé memoria con varios contadores coherentes.'),
];

const H: ExamQuestion[] = [
  choice('H', 1, 'EVIDENCE', 'VALIDACION_CONCLUSION', 'A=100 s (IQR 5) y B=99 s (IQR 6), cuatro corridas cada uno. Resultado profesional:', [
    ['INCONCLUSO para una mejora de 1%; aumentar precisión/muestras y controlar confusores', 'La señal es pequeña frente a dispersión y N.', true],
    ['B ganó con certeza estadística del 99%', 'El porcentaje de mejora no es nivel de confianza.'],
    ['A y B son idénticos con certeza', 'Falta evidencia de diferencia no prueba igualdad exacta.'],
    ['Repetir hasta elegir la mejor corrida de B', 'Seleccionar el máximo introduce sesgo.'],
  ], 'Se informa efecto, dispersión, N y límites del diseño.', 'INCONCLUSO evita decisiones con ruido.'),
  choice('H', 2, 'MULTIPLE_CHOICE', 'VALIDACION_CONCLUSION', '¿Qué elementos hacen replayable un experimento?', [
    ['Versión/seed del escenario, configuración y entorno', 'Permiten reconstruir condiciones e identidad.', true],
    ['Serie temporal o respuestas y ventana de análisis', 'Permiten recomputar los resúmenes.', true],
    ['Sólo una captura recortada del mejor número', 'No permite auditar distribución ni protocolo.'],
    ['Cambiar simultáneamente driver, disipador y ambiente sin registro', 'Introduce confusores no identificables.'],
  ], 'El expediente debe permitir recomputar y contrastar condiciones.', 'Guardá JSON canónico con hash de entradas.'),
  choice('H', 3, 'CAUSE_EFFECT', 'DIAGNOSTICO_APLICACION', 'Sube 6% el benchmark tras actualizar driver y Windows el mismo día. ¿Qué puede afirmarse?', [
    ['Mejoró el sistema completo observado; la atribución exclusiva al driver queda sin aislar', 'Hay un confusor de build del SO.', true],
    ['El driver causó exactamente 6%', 'No se separaron variables.'],
    ['Windows nunca influye en benchmarks', 'Scheduler, seguridad y drivers del SO pueden influir.'],
    ['La mejora es inválida como observación', 'La observación existe; lo no concluyente es el mecanismo exclusivo.'],
  ], 'Se distingue resultado sistémico de causa atribuida.', 'Alterná versiones cuando sea seguro o declará el límite.'),
  choice('H', 4, 'SAFETY', 'SEGURIDAD', '¿Cuál es la mejor primera prueba ante cuelgues sólo con XMP/EXPO?', [
    ['Preservar trabajo y probar perfil JEDEC conocido con el mismo protocolo, con rollback', 'Discrimina estabilidad OC frente a fallo persistente con bajo riesgo.', true],
    ['Subir voltajes al máximo', 'Aumenta riesgo sin diagnóstico inicial.'],
    ['Reinstalar Windows y borrar dumps', 'Destruye contexto y no aísla memoria.'],
    ['Comprar cuatro componentes a la vez', 'No discrimina causa y complica retest.'],
  ], 'La prueba debe discriminar hipótesis con mínimo riesgo.', 'Estabilidad en una prueba no prueba ausencia absoluta de defectos.'),
  sequence('H', 5, 'Ordená el cierre de una intervención causal.', [
    'Preservar baseline, datos y configuración reversible',
    'Aplicar una sola intervención justificada',
    'Repetir el workload original y comparar dispersión/mecanismo',
    'Documentar conclusión, límites y rollback o escalamiento',
  ], 'Sin baseline, control y retest no hay cierre verificable.', 'Usá esta secuencia en laboratorios físicos y simulados.'),
];

const I: ExamQuestion[] = [
  choice('I', 1, 'EVIDENCE', 'VALIDACION_CONCLUSION', 'Una captura AGENT_REPORTED de CPU tiene 48 h y no hay sesión viva. Estado correcto:', [
    ['Inventario histórico conservado STALE; modo REAL no elegible hasta captura/sesión fresca', 'Persistencia y frescura son dimensiones distintas.', true],
    ['Borrar CPU del Pasaporte', 'Se perdería historia útil sin necesidad.'],
    ['Telemetría física viva válida por 48 h', 'La ventana viva es estricta y depende de sesión.'],
    ['Promoverlo a MEASURED por antigüedad', 'El tiempo nunca eleva procedencia.'],
  ], 'Pasaporte V2 separa identidad/inventario durable de observaciones vivas.', 'Mostrá timestamp y elegibilidad por separado.'),
  choice('I', 2, 'DIAGNOSTIC_CASE', 'DIAGNOSTICO_APLICACION', 'Formulario declara 16 GB y agente reportó 2×8 GiB ayer. ¿Cómo fusionar?', [
    ['Conservar ambas entradas con procedencia/unidad/fecha y revisar discrepancia sin sobrescritura silenciosa', 'La fusión auditable evita borrar contexto.', true],
    ['El último string reemplaza todo sin historial', 'Pierde evidencia y puede mezclar GB/GiB.'],
    ['Sumar 16+16=32 GB', 'Son observaciones alternativas del mismo recurso.'],
    ['Promover el formulario a AGENT_REPORTED', 'El usuario no se convierte en agente por coincidir.'],
  ], 'La resolución es por campo y conserva revisiones.', 'Auditá el evidence map antes del handoff.'),
  choice('I', 3, 'SINGLE_CHOICE', 'VALIDACION_CONCLUSION', '¿Qué habilita exactamente `PASSED · SIMULATION_VALIDATED`?', [
    ['Dominio demostrado en escenarios y continuidad teórica/simulada a Tomo 02; no certificación física Windows', 'Nombra el alcance real de la evidencia.', true],
    ['Cualquier reparación eléctrica del host', 'Eso requiere instrumentación y competencia física.'],
    ['Un equipo sin cuellos de botella para siempre', 'Todo sistema depende de carga y recursos.'],
    ['Telemetría PresentMon/ETW que el agente no implementa', 'No se inventan capacidades.'],
  ], 'El estado final distingue simulación de validación nativa.', 'El Preview puede acreditar recorrido simulado sin afirmar hardware físico.'),
  choice('I', 4, 'MULTIPLE_CHOICE', 'DIAGNOSTICO_APLICACION', 'Un capstone de edición 4K debe incluir…', [
    ['Carga objetivo, restricciones y criterio de aceptación', 'Sin ello no se puede evaluar la decisión.', true],
    ['Dos alternativas con trade-offs y protocolo de retest', 'Hace explícita la decisión y su verificación.', true],
    ['Promesa de “cero latencia absoluta”', 'Es técnicamente falsa y no verificable.'],
    ['UNKNOWN reemplazados por valores típicos de catálogo', 'El catálogo no es observación del host.'],
  ], 'La rúbrica evalúa método, procedencia y transferencia, no marcas.', 'Vinculá cada afirmación con evidencia o fuente.'),
  sequence('I', 5, 'Ordená la transferencia del Tomo 01 al diagnóstico Windows del Tomo 02.', [
    'Identificar plataforma, firmware/UEFI y recursos físicos reportados',
    'Comprender handoff a bootloader/kernel y drivers',
    'Observar memoria, CPU, GPU y almacenamiento bajo la carga Windows',
    'Diagnosticar con procedencia, retest y límites documentados',
  ], 'El hardware y el arranque anteceden a la interpretación de servicios/recursos del SO.', 'El Pasaporte V2 acompaña todo este recorrido.'),
];

export const TOMO_01_EXAM_BANK_V2: ExamBank = {
  tomoId: 'tomo-01', tomoNumber: '01', tomoTitle: 'ARQUITECTURA DE COMPUTADORAS',
  tomoTagline: 'Comprender, medir, diagnosticar y transferir: de los bits a Windows.',
  accentColor: '#EAB308', secondaryColor: '#38BDF8', passingScorePercent: 80, questionsPerAttempt: 18,
  isUnderDevelopment: false, version: TOMO_01_PACK_VERSION, assessmentScope: 'COMPREHENSION_ONLY',
  competencyIds: TOMO_01_MODULES.flatMap(module => module.competencyIds),
  questions: [...A, ...B, ...C, ...D, ...E, ...F, ...G, ...H, ...I],
};
