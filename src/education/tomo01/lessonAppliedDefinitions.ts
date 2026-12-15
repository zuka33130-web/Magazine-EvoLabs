import type { Tomo01ModuleCode } from './packTypes';

export interface AppliedChoice {
  prompt: string;
  options: Array<{ id: string; label: string; feedback: string }>;
  correctOptionId: string;
}
export type LessonAppliedExercise =
  | { kind: 'NUMERIC'; prompt: string; unit: string; expected: number; tolerance: number; formula: string }
  | { kind: 'MULTI'; prompt: string; options: Array<{ id: string; label: string }>; correctOptionIds: string[]; rule: string };

export interface LessonAppliedDefinition {
  version: '1.0.0';
  lessonSlug: string;
  moduleCode: Tomo01ModuleCode;
  title: string;
  scenario: string;
  observation: AppliedChoice;
  exercise: LessonAppliedExercise;
  transfer: AppliedChoice;
  evidenceCriteria: [string, string, string];
  remediation: string;
}

const choice = (prompt: string, correctOptionId: string, options: Array<[string, string, string]>): AppliedChoice => ({
  prompt, correctOptionId, options: options.map(([id, label, feedback]) => ({ id, label, feedback })),
});
const numeric = (prompt: string, unit: string, expected: number, tolerance: number, formula: string): LessonAppliedExercise => ({ kind: 'NUMERIC', prompt, unit, expected, tolerance, formula });
const multi = (prompt: string, correctOptionIds: string[], options: Array<[string, string]>, rule: string): LessonAppliedExercise => ({
  kind: 'MULTI', prompt, correctOptionIds, rule, options: options.map(([id, label]) => ({ id, label })),
});

/** Eighteen authored applications. Correctness is deterministic; no length, keyword or AI scoring. */
export const TOMO01_LESSON_APPLIED: LessonAppliedDefinition[] = [
  {
    version: '1.0.0', lessonSlug: 'a-information-units', moduleCode: 'A', title: 'Normalizar etiqueta, enlace y archivo',
    scenario: 'Un SSD declara 750 GB, la NIC negocia 2,5 Gb/s y un informe mezcla GiB con GB.',
    observation: choice('¿Qué dato debe corregirse antes de comparar capacidades?', 'b', [
      ['a', 'El SSD perdió capacidad física porque 750 GB no son 750 GiB', 'La diferencia de prefijos no demuestra pérdida ni falla.'],
      ['b', 'Las magnitudes deben expresarse en una misma base y unidad antes de comparar', 'Correcto: GB es decimal y GiB binario; la conversión conserva bytes.'],
      ['c', '2,5 Gb/s equivalen a 2,5 GiB/s de descarga garantizada', 'Confunde bits/bytes, base y tasa PHY con payload.'],
    ]),
    exercise: numeric('Convertí la etiqueta de 750 GB decimales a GiB.', 'GiB', 698.4919306, 0.02, '750×10⁹ / 2³⁰ = 698,4919… GiB.'),
    transfer: choice('¿Cómo entra el resultado al expediente?', 'a', [
      ['a', 'DERIVED desde 750 GB USER_ENTERED, con fórmula y sin afirmar salud SMART', 'Conserva entrada, método y límite epistémico.'],
      ['b', 'AGENT_REPORTED porque la conversión ocurrió en una PC', 'Un cálculo local no es una observación del agente.'],
      ['c', 'REAL · SSD saludable al 100%', 'La unidad no mide salud del medio.'],
    ]),
    evidenceCriteria: ['Unidades y bases explícitas', 'Conversión reproducible', 'Procedencia DERIVED y límite'],
    remediation: 'Repasá A1 §2 y el ejemplo de capacidad comercial vs binaria.',
  },
  {
    version: '1.0.0', lessonSlug: 'a-system-evidence', moduleCode: 'A', title: 'Trazar un dato desde la fuente hasta la afirmación',
    scenario: 'Un Twin muestra CPU=82 °C; el agente emparejado informa 16 GiB RAM y temperatura=null; el alumno escribe “SSD Samsung”.',
    observation: choice('¿Cuál es la lectura válida del conjunto?', 'c', [
      ['a', 'La CPU física está a 82 °C', 'El Twin es SIMULATED y no mide el host.'],
      ['b', 'Temperatura=null significa 0 °C', 'La ausencia no es un cero medido.'],
      ['c', 'RAM es AGENT_REPORTED, SSD es USER_ENTERED, Twin es SIMULATED y temperatura física es UNKNOWN', 'Cada campo conserva su propia procedencia y alcance.'],
    ]),
    exercise: multi('¿Qué elementos exige una afirmación auditable de inventario?', ['a', 'c', 'd'], [
      ['a', 'Clase/propiedad o fuente y timestamp'], ['b', 'Un cero para todo campo ausente'], ['c', 'Máquina/sesión o contexto del artefacto'], ['d', 'Discrepancias y UNKNOWN visibles'], ['e', 'Promover importación a detección viva'],
    ], 'Conjunto completo: origen, contexto y ausencias; sin promociones.'),
    transfer: choice('¿Qué siguiente acción es proporcional para la temperatura?', 'b', [
      ['a', 'Copiar 82 °C y marcar validación física', 'Fabricaría evidencia física.'],
      ['b', 'Conservar UNKNOWN y buscar un proveedor de sensor válido o instrumental antes de estrés', 'Agrega una fuente admisible sin arriesgar el equipo.'],
      ['c', 'Desinstalar WMI porque falta un sensor OEM', 'La ausencia de sensor no prueba corrupción de WMI.'],
    ]),
    evidenceCriteria: ['Modelo funcional separado de telemetría', 'Procedencia por campo', 'Siguiente prueba segura'],
    remediation: 'Repasá A2 §3 y la tabla del contrato epistémico.',
  },
  {
    version: '1.0.0', lessonSlug: 'b-cpu-execution', moduleCode: 'B', title: 'Separar ISA, CPI y reloj en tiempo de ejecución',
    scenario: 'Una carga ejecuta 2,4×10⁹ instrucciones con CPI=1,25 sobre un núcleo a 3,0 GHz efectivos; la comparación usa la misma ISA y build.',
    observation: choice('¿Por qué no basta comparar “3 GHz vs 3 GHz” entre cargas?', 'a', [
      ['a', 'El número de instrucciones y los ciclos por instrucción también determinan el tiempo', 'CPU time = instrucciones × CPI / reloj efectivo.'],
      ['b', 'GHz mide instrucciones retiradas por segundo en cualquier ISA', 'GHz mide ciclos por segundo, no instrucciones retiradas.'],
      ['c', 'Más threads siempre reducen el tiempo a la mitad', 'El paralelismo depende de la fracción paralelizable y overhead.'],
    ]),
    exercise: numeric('Calculá el tiempo ideal monohilo declarado.', 's', 1, 0.005, '2,4×10⁹ × 1,25 / (3,0×10⁹) = 1,00 s.'),
    transfer: choice('Si otra CPU termina en 0,80 s con la misma carga, ¿qué conclusión es defendible?', 'c', [
      ['a', 'Tiene exactamente 25% más GHz', 'Puede cambiar IPC/CPI, reloj sostenido o ambos.'],
      ['b', 'Tiene el doble de IPC necesariamente', 'El tiempo solo no descompone IPC y reloj.'],
      ['c', 'Es 20% menos tiempo en esta carga; hay que medir reloj/CPI para explicar el mecanismo', 'Separa resultado observado del mecanismo por verificar.'],
    ]),
    evidenceCriteria: ['Modelo de ejecución correcto', 'Cálculo dimensional', 'Resultado sin mecanismo inventado'],
    remediation: 'Repasá B1: ecuación de CPU, IPC/CPI y límites de Amdahl.',
  },
  {
    version: '1.0.0', lessonSlug: 'b-clock-power-thermal', moduleCode: 'B', title: 'Diagnosticar pérdida entre burst y régimen sostenido',
    scenario: 'La misma exportación produce 140 unid./s en burst y 112 unid./s sostenidos. Uso=100%, reloj cae de 4,4 a 3,6 GHz y el flag térmico pasa a true.',
    observation: choice('¿Qué hipótesis tiene cadena de evidencia completa?', 'b', [
      ['a', 'No hay límite porque CPU=100%', 'Ocupación alta no informa reloj efectivo ni trabajo útil.'],
      ['b', 'Límite térmico compatible: flag + menor reloj + menor throughput en la misma carga', 'Coinciden condición, mecanismo y resultado funcional.'],
      ['c', 'La RAM está rota porque bajó el throughput', 'No hay evidencia de error ni prueba de memoria.'],
    ]),
    exercise: numeric('Calculá la pérdida porcentual de throughput respecto del burst.', '%', 20, 0.05, '(140−112)/140 × 100 = 20%.'),
    transfer: choice('¿Qué retest permite atribuir recuperación al flujo de aire?', 'a', [
      ['a', 'Restaurar sólo flujo, conservar build/AC/ambiente y repetir A/B/A con reloj, flag y throughput', 'Controla confusores y verifica retorno al baseline.'],
      ['b', 'Actualizar BIOS y drivers al mismo tiempo que limpiar el filtro', 'Introduce confusores simultáneos.'],
      ['c', 'Elegir la mejor corrida de B y descartar A', 'Seleccionar extremos destruye la comparación.'],
    ]),
    evidenceCriteria: ['Ocupación separada de frecuencia', 'Delta de throughput', 'Retest controlado y reversible'],
    remediation: 'Repasá B2: PPT/TDC/EDC, reloj efectivo y estabilidad por ventanas.',
  },
  {
    version: '1.0.0', lessonSlug: 'c-memory-architecture', moduleCode: 'C', title: 'Dimensionar canales y jerarquía sin extrapolar el PHY',
    scenario: 'Un controlador y el manual confirman dos canales efectivos de 64 bits con DDR5-5600. La aplicación usa una working set mayor que L3.',
    observation: choice('¿Qué demuestra “dos módulos instalados” por sí solo?', 'c', [
      ['a', 'Dual channel efectivo garantizado', 'La población debe respetar slots y controlador/topología.'],
      ['b', 'El doble de FPS garantizado', 'El techo PHY no escala linealmente toda aplicación.'],
      ['c', 'Hay dos dispositivos reportados; los canales efectivos requieren verificación adicional', 'Cantidad de DIMMs y canales activos son hechos distintos.'],
    ]),
    exercise: numeric('Calculá el techo PHY agregado decimal para DDR5-5600 en dos canales.', 'GB/s', 89.6, 0.05, '5600×10⁶ transferencias/s × 8 B × 2 = 89,6 GB/s.'),
    transfer: choice('Si el benchmark no se acerca a 89,6 GB/s, ¿qué hacés?', 'b', [
      ['a', 'Declarar memoria defectuosa', 'El PHY teórico no es throughput garantizado de toda carga.'],
      ['b', 'Revisar patrón de acceso, cachés, timings, Gear/IMC y topología antes de concluir', 'Investiga las capas entre el techo y la carga.'],
      ['c', 'Sumar L1+L2+L3 como RAM utilizable', 'Las cachés no son capacidad DIMM direccionable equivalente.'],
    ]),
    evidenceCriteria: ['Canal efectivo verificado', 'Ancho PHY dimensional', 'Límite del modelo reconocido'],
    remediation: 'Repasá C1: jerarquía, canales y diferencia entre MT/s y MHz.',
  },
  {
    version: '1.0.0', lessonSlug: 'c-timings-pressure', moduleCode: 'C', title: 'Comparar tCAS y responder a presión de commit',
    scenario: 'Kit A=DDR5-6200 CL34. En otra ventana Windows informa Committed 33,6/36,0 GiB, Available=0,9 GiB y hard faults durante linking.',
    observation: choice('¿Qué lectura de Windows es correcta?', 'a', [
      ['a', 'Quedan 2,4 GiB de commit lógico y hay presión que requiere identificar asignaciones/backing', 'Commit charge/limit es presupuesto virtual; Available y faults aportan contexto.'],
      ['b', 'Hay exactamente 33,6 GiB escritos en pagefile.sys', 'Commit no equivale a bytes materializados en pagefile.'],
      ['c', 'Cached es memoria dañada que debe vaciarse', 'Caché/standby es reutilizable y no una pérdida.'],
    ]),
    exercise: numeric('Calculá el tCAS teórico del kit DDR5-6200 CL34.', 'ns', 10.96774194, 0.01, '34 × 2000 / 6200 = 10,9677… ns; no es latencia total.'),
    transfer: choice('¿Cuál es una respuesta técnica segura?', 'c', [
      ['a', 'Desactivar pagefile para forzar todo en RAM', 'Puede provocar fallos de asignación al acercarse al commit limit.'],
      ['b', 'Elegir el kit sólo por menor tCAS y prometer FPS', 'tCAS es una dimensión parcial y no mide la aplicación.'],
      ['c', 'Identificar procesos/commit, revisar pagefile y capacidad, y validar estabilidad/timings con A/B', 'Trata presión y selección de kit con pruebas separadas.'],
    ]),
    evidenceCriteria: ['Contadores virtuales interpretados', 'tCAS calculado y acotado', 'Acción reversible y específica'],
    remediation: 'Repasá C2: fórmula CAS, Available, Committed/Limit y hard faults.',
  },
  {
    version: '1.0.0', lessonSlug: 'd-gpu-pipeline-memory', moduleCode: 'D', title: 'Presupuestar buffers y residencia WDDM',
    scenario: 'Una salida 2560×1440 RGBA8 usa triple buffer sin MSAA. La GPU tiene 8 GiB locales y el sistema muestra 16 GiB shared.',
    observation: choice('¿Cómo documentás la memoria del adaptador?', 'b', [
      ['a', '24 GiB de VRAM local equivalente', 'Shared es memoria del sistema con ruta y costo distintos.'],
      ['b', '8 GiB dedicados + hasta 16 GiB compartidos bajo WDDM, reportados por segmento', 'Conserva ubicación y semántica de cada segmento.'],
      ['c', 'AdapterRAM=0xFFFFFFFF confirma 8 GiB', 'Ese uint32 saturado no es fuente válida de VRAM moderna.'],
    ]),
    exercise: numeric('Calculá sólo los tres buffers RGBA8 en MiB.', 'MiB', 42.1875, 0.02, '2560×1440×4 B×3 / 2²⁰ = 42,1875 MiB; sin depth/texturas/RT.'),
    transfer: choice('Hay stutter al superar el presupuesto local. ¿Qué prueba discrimina mejor?', 'a', [
      ['a', 'Bajar sólo texturas y observar residencia/migraciones + frametime, manteniendo escena y resolución', 'Cambia el working set de recursos sin mezclar carga de píxeles.'],
      ['b', 'Subir resolución y mirar sólo FPS promedio', 'Añade carga y oculta la distribución.'],
      ['c', 'Comprar RAM sin revisar segmentos WDDM', 'La memoria del sistema no reemplaza la local equivalente.'],
    ]),
    evidenceCriteria: ['Segmentos WDDM separados', 'Presupuesto de buffer reproducible', 'Prueba de residencia aislada'],
    remediation: 'Repasá D1 §2 y el caso “8 dedicados + 16 compartidos”.',
  },
  {
    version: '1.0.0', lessonSlug: 'd-frametime-display', moduleCode: 'D', title: 'Auditar una ventana de presentación con VRR activo',
    scenario: 'Diez intervalos: ocho de 16 ms, uno de 40 ms y uno de 80 ms. Panel VRR 48–144 Hz; frame 10 coincide con espera de almacenamiento.',
    observation: choice('¿Qué conclusión resiste la distribución?', 'c', [
      ['a', 'La mediana de 16 ms demuestra ausencia de tirones', 'Oculta la cola de pausas.'],
      ['b', 'VRR elimina los 80 ms de producción/espera', 'VRR coordina refresh, no elimina trabajo ni E/S.'],
      ['c', 'La ventana suma 208 ms y concentra pausas que promedio/mediana no explican; se correlacionan eventos', 'Usa tiempo total y mecanismo coincidente.'],
    ]),
    exercise: numeric('Calculá FPS promedio ponderado de los 10 intervalos.', 'FPS', 48.07692308, 0.03, '1000×10 / (8×16+40+80) = 10000/208 = 48,0769 FPS.'),
    transfer: choice('¿Qué protocolo mejora la evidencia?', 'a', [
      ['a', 'Captura fría/caliente con N, percentil declarado, eventos shader/E/S y repetición de la misma ruta', 'Hace reproducible la ventana y separa mecanismos.'],
      ['b', 'Promediar 1000/ft de cada frame sin ponderar', 'Sobrepondera intervalos cortos y no equivale a N/tiempo total.'],
      ['c', 'Llamar “1% low garantizado” al peor frame de N=10', 'Una muestra mínima no sostiene esa garantía.'],
    ]),
    evidenceCriteria: ['FPS ponderado correcto', 'Distribución y VRR interpretadas', 'Captura repetible con eventos'],
    remediation: 'Repasá D2 §1–3: suma temporal, nearest-rank y scanout/VRR.',
  },
  {
    version: '1.0.0', lessonSlug: 'e-storage-stack', moduleCode: 'E', title: 'Convertir un patrón NVMe 4K sin mezclar capas',
    scenario: 'Un SSD M.2 NVMe entrega 18.000 IOPS en lectura aleatoria de 4 KiB con QD=1 sostenido. Otro test secuencial alcanza una tasa mayor.',
    observation: choice('¿Qué afirmación de arquitectura es válida?', 'b', [
      ['a', 'M.2 garantiza protocolo NVMe y cuatro lanes', 'M.2 es formato/conector; hay ranuras SATA y distinto cableado.'],
      ['b', 'NVMe es protocolo sobre PCIe; NAND/controlador y patrón/QD condicionan el resultado', 'Separa forma, bus, protocolo, medio y carga.'],
      ['c', 'AHCI y NVMe son dos nombres del mismo protocolo', 'Son control/interfaces distintos.'],
    ]),
    exercise: numeric('Convertí 18.000 IOPS × 4 KiB a MB/s decimales.', 'MB/s', 73.728, 0.01, '18.000 × 4096 B / 10⁶ = 73,728 MB/s.'),
    transfer: choice('A QD1 ideal sostenido, ¿qué latencia media y lectura corresponden?', 'a', [
      ['a', '≈55,6 µs por Little Law; comparar sólo con igual patrón/QD y revisar dispersión', '1/18.000 s = 55,56 µs bajo estado estable.'],
      ['b', '4 µs porque el bloque es 4 KiB', 'Tamaño de bloque no divide así la latencia.'],
      ['c', 'La tasa secuencial demuestra que QD1 está dañado', 'Patrones distintos ejercen rutas y paralelismo distintos.'],
    ]),
    evidenceCriteria: ['Capas de almacenamiento separadas', 'IOPS→throughput correcto', 'Cola/latencia acotadas'],
    remediation: 'Repasá E1: SATA/AHCI frente a PCIe/NVMe, Little Law y patrones.',
  },
  {
    version: '1.0.0', lessonSlug: 'e-smart-endurance', moduleCode: 'E', title: 'Priorizar continuidad ante SMART y salida de caché',
    scenario: 'Una copia de 200 GB baja de 3.000 a 800 MB/s después de la región rápida. Luego NVMe reporta Critical Warning bit 0 y proyectos sin backup verificado.',
    observation: choice('¿Qué cambia la prioridad del trabajo?', 'c', [
      ['a', 'La caída a 800 MB/s obliga a formatear', 'Puede ser salida de caché SLC y no prueba daño.'],
      ['b', 'Hay que lanzar cinco benchmarks de escritura antes de copiar', 'Añade desgaste/riesgo antes de preservar datos.'],
      ['c', 'El warning con datos sin respaldo vuelve prioritaria la preservación/verificación antes de más escritura', 'La irreversibilidad domina la decisión.'],
    ]),
    exercise: numeric('Estimá el tiempo ideal del tramo sostenido de 200 GB a 800 MB/s decimales.', 's', 250, 0.1, '200.000 MB / 800 MB/s = 250 s; sin overhead ni pausas.'),
    transfer: choice('¿Cómo cerrar el hallazgo sin adivinar fecha de fallo?', 'b', [
      ['a', 'Percentage Used predice el día exacto de fallo', 'Es un indicador de desgaste del fabricante, no un reloj de fallo.'],
      ['b', 'Respaldar y verificar, revisar log/spare del fabricante, documentar fases y planificar reemplazo', 'Actúa sobre riesgo y conserva los límites del indicador.'],
      ['c', 'Resetear SMART para limpiar la alerta', 'No revierte desgaste ni elimina riesgo.'],
    ]),
    evidenceCriteria: ['Fases de copia distinguidas', 'Cálculo de régimen sostenido', 'Backup antes de pruebas destructivas'],
    remediation: 'Repasá E2: caché SLC, Critical Warning, spare y TBW.',
  },
  {
    version: '1.0.0', lessonSlug: 'f-board-uefi', moduleCode: 'F', title: 'Presupuestar VRM y documentar arranque UEFI',
    scenario: 'Un VRM entrega idealmente 120 A a 1,10 V en la salida. Firmware UEFI, Secure Boot capable=yes/enabled=no y eventos ACPI en suspensión.',
    observation: choice('¿Qué asociación plataforma→función es correcta?', 'a', [
      ['a', 'UEFI Boot Manager carga loader desde ESP; ACPI describe configuración/energía al SO', 'Son contratos complementarios de plataforma.'],
      ['b', 'SMBIOS garantiza temperatura viva de todos los sensores', 'SMBIOS describe estructuras estáticas/inventario, no telemetría universal.'],
      ['c', 'Secure Boot capable=yes demuestra BitLocker activo', 'Capacidad, estado de Secure Boot y cifrado son hechos distintos.'],
    ]),
    exercise: numeric('Calculá la potencia eléctrica de salida ideal del VRM.', 'W', 132, 0.1, 'P=V×I = 1,10 V × 120 A = 132 W de salida; la entrada es mayor por pérdidas.'),
    transfer: choice('La PC no entra en suspensión tras un cambio. ¿Qué acción es proporcional?', 'c', [
      ['a', 'Flashear BIOS sin registrar versión ni alimentación', 'Es una intervención de riesgo sin hipótesis ni rollback.'],
      ['b', 'Intercambiar EPS12V con PCIe 8-pin', 'Son conectores/cableados no intercambiables: riesgo físico.'],
      ['c', 'Registrar UEFI/ACPI, dispositivos wake y cambios; revertir el cambio antes de evaluar firmware', 'Aísla causa y conserva recuperación.'],
    ]),
    evidenceCriteria: ['Funciones firmware/SO correctas', 'Potencia y pérdidas diferenciadas', 'Intervención segura'],
    remediation: 'Repasá F1: VRM, conectores EPS/PCIe, UEFI/GPT/ESP y ACPI.',
  },
  {
    version: '1.0.0', lessonSlug: 'f-pcie-topology', moduleCode: 'F', title: 'Validar bifurcación y techo codificado PCIe',
    scenario: 'El manual AM5 indica slot 1/2=x8/x8 al poblar ambos. La GPU negocia Gen4 x8 (16 GT/s, 128b/130b) sin errores WHEA.',
    observation: choice('¿Cuál es el primer diagnóstico?', 'b', [
      ['a', 'GPU defectuosa porque no figura x16', 'El enlace negociado coincide con bifurcación documentada.'],
      ['b', 'Topología esperada x8/x8; medir impacto en la carga antes de intervenir', 'Contrasta estado con manual y luego mide saturación real.'],
      ['c', 'x8 implica exactamente 50% menos FPS', 'Sólo importa si la carga satura el enlace.'],
    ]),
    exercise: numeric('Calculá el techo codificado por dirección de PCIe 4.0 x8 en GB/s.', 'GB/s', 15.75384615, 0.02, '16 GT/s × 128/130 ÷ 8 × 8 = 15,7538 GB/s antes de overhead de protocolo.'),
    transfer: choice('¿Qué evidencia completaría el expediente?', 'a', [
      ['a', 'Manual/revisión placa, población, generación/lanes negociados, errores y benchmark A/B', 'Vincula especificación, estado observado y efecto funcional.'],
      ['b', 'Sólo una captura de GPU-Z sin manual ni carga', 'No basta para explicar topología ni impacto.'],
      ['c', 'Actualización BIOS automática para “recuperar” x16', 'Violaría la matriz de lanes sin necesidad.'],
    ]),
    evidenceCriteria: ['Matriz OEM aplicada', 'Codificación y lanes calculadas', 'Impacto medido en vez de asumido'],
    remediation: 'Repasá F2: root complexes, bifurcación, GT/s y 128b/130b.',
  },
  {
    version: '1.0.0', lessonSlug: 'g-windows-mental-model', moduleCode: 'G', title: 'Ubicar una espera en proceso, VMM, driver o dispositivo',
    scenario: 'Una edición informa Committed 27,4/31,8 GiB. Sumar Working Sets da más que la RAM instalada; hay cortes de audio y DPC altos en otra máquina.',
    observation: choice('¿Por qué la suma de Working Sets puede superar la RAM física?', 'c', [
      ['a', 'Windows fabrica RAM desde pagefile', 'Working Set cuenta páginas residentes, no pagefile como RAM.'],
      ['b', 'Todos los procesos están dañados', 'No hay evidencia de corrupción.'],
      ['c', 'Incluye páginas compartidas atribuidas a varios procesos y no es un despiece global sin duplicación', 'Se deben usar contadores globales/RAMMap para reconciliar.'],
    ]),
    exercise: numeric('Calculá el margen hasta el commit limit.', 'GiB', 4.4, 0.01, '31,8 − 27,4 = 4,4 GiB de compromiso lógico restante.'),
    transfer: choice('Para cortes de audio con DPC alto, ¿cuál es la ruta inicial?', 'a', [
      ['a', 'Muestrear ISR/DPC por driver y energía; correlacionar con el corte sin deshabilitar servicios al azar', 'Investiga la capa kernel/driver responsable de la latencia.'],
      ['b', 'Sumar FPS promedio del escritorio', 'No identifica ejecución diferida de drivers.'],
      ['c', 'Interpretar Kernel-Power 41 como prueba automática de PSU', 'Event 41 registra apagado no limpio, no causa única.'],
    ]),
    evidenceCriteria: ['Working set/commit separados', 'Margen virtual calculado', 'Prueba elegida por capa'],
    remediation: 'Repasá G1: procesos/threads, VMM, ISR/DPC y límites de Event Viewer.',
  },
  {
    version: '1.0.0', lessonSlug: 'g-cim-powershell', moduleCode: 'G', title: 'Normalizar tres módulos CIM con campos inválidos',
    scenario: 'CIM devuelve tres DIMMs de 8.589.934.592 B cada uno; uno tiene ConfiguredClockSpeed=0. Win32_VideoController devuelve AdapterRAM=4294967295.',
    observation: choice('¿Cómo se normaliza el módulo con clock=0?', 'b', [
      ['a', 'Se descarta su capacidad y se cuentan sólo dos módulos', 'La invalidez es por propiedad, no por toda la instancia.'],
      ['b', 'Se conservan sus 8 GiB y configuredMTs queda UNKNOWN', 'Microsoft define 0 como desconocido para esa propiedad.'],
      ['c', 'Se copia la velocidad del primer DIMM como medida', 'Inferir no convierte el dato en observado.'],
    ]),
    exercise: numeric('Calculá la RAM total de los tres módulos en GiB.', 'GiB', 24, 0.001, '3 × 8.589.934.592 B = 25.769.803.776 B = 24 GiB.'),
    transfer: choice('¿Qué entrega el Pasaporte para GPU y fuente?', 'a', [
      ['a', 'Nombre/driver/PNPID con su fuente; VRAM UNKNOWN salvo proveedor admisible; snapshot con timestamp/máquina', 'Evita uint32 saturado y conserva trazabilidad.'],
      ['b', '4 GiB exactos AGENT_REPORTED desde 0xFFFFFFFF', 'Repite el valor centinela como capacidad física.'],
      ['c', 'Cero GiB de VRAM para completar el formulario', 'Un cero espurio también falsea el inventario.'],
    ]),
    evidenceCriteria: ['Null-safety por propiedad', 'Suma binaria exacta', 'VRAM y snapshot sin falsos ceros'],
    remediation: 'Repasá G2 §2–3 y la tarjeta de consultas null-safe.',
  },
  {
    version: '1.0.0', lessonSlug: 'h-measurement-causality', moduleCode: 'H', title: 'Analizar réplicas antes de atribuir una causa',
    scenario: 'Cuatro corridas A tardan 102, 100, 104 y 101 s. Tras cambiar una variable, B tarda 90 s de mediana, pero una corrida también cambió el driver.',
    observation: choice('¿Qué estado causal corresponde al conjunto con driver mezclado?', 'c', [
      ['a', 'Causalidad exclusiva demostrada por B=90 s', 'El cambio simultáneo impide atribución exclusiva.'],
      ['b', 'No pasó nada porque A tiene dispersión', 'La dispersión no anula el efecto; exige análisis y control.'],
      ['c', 'INCONCLUSO hasta repetir con versiones congeladas y orden A/B/A/B', 'Declara el confusor y la prueba necesaria.'],
    ]),
    exercise: numeric('Calculá la mediana de los cuatro tiempos A.', 's', 101.5, 0.001, 'Ordenados 100,101,102,104: (101+102)/2 = 101,5 s.'),
    transfer: choice('¿Qué debe acompañar el tamaño del efecto?', 'a', [
      ['a', 'Réplicas, dispersión, condiciones, mecanismo esperado y retorno al control', 'Un delta aislado no basta para causalidad.'],
      ['b', 'Sólo el mejor valor de cada condición', 'Sesga la comparación y elimina incertidumbre.'],
      ['c', 'Una promesa universal para cualquier PC', 'El alcance queda limitado a máquina/build/carga.'],
    ]),
    evidenceCriteria: ['Confusor reconocido', 'Robustez por mediana', 'Causalidad condicionada a control'],
    remediation: 'Repasá H1: baseline, réplicas, dispersión y diferencia correlación/causa.',
  },
  {
    version: '1.0.0', lessonSlug: 'h-diagnostic-recovery', moduleCode: 'H', title: 'Elegir prueba, intervención reversible y cierre',
    scenario: 'Una estación se apaga bajo carga. Hay tres hipótesis: temperatura, energía y driver. Temperatura física está UNKNOWN y los datos no tienen snapshot reciente.',
    observation: choice('¿Qué secuencia inicial es segura y diagnóstica?', 'b', [
      ['a', 'Estrés máximo inmediato de CPU+GPU y reemplazo de fuente', 'Arriesga datos/equipo sin margen ni aislamiento.'],
      ['b', 'Preservar trabajo, registrar eventos/WHEA/sensores admisibles y acotar la carga antes de intervenir', 'Reduce riesgo y recoge evidencia antes de cambiar variables.'],
      ['c', 'Reinstalar Windows para borrar todas las hipótesis', 'Destruye contexto y cambia múltiples variables.'],
    ]),
    exercise: multi('¿Qué condiciones debe cumplir el retest de una sola intervención?', ['a', 'b', 'e'], [
      ['a', 'Misma carga/build y variables congeladas'], ['b', 'Rollback y criterio de aceptación previos'], ['c', 'Actualizar driver junto con refrigeración'], ['d', 'Ocultar UNKNOWN del informe'], ['e', 'Repetir y volver al control A'],
    ], 'Control + reversibilidad + retorno; sin confusores ni borrado de ausencias.'),
    transfer: choice('Si el síntoma no reaparece pero tampoco hay control suficiente, ¿cómo cerrás?', 'c', [
      ['a', 'REPARADO FÍSICO CERTIFICADO', 'Ausencia temporal del síntoma no acredita reparación.'],
      ['b', 'Elegir la hipótesis favorita sin prueba', 'La preferencia no sustituye evidencia.'],
      ['c', 'INCONCLUSO / NO REPRODUCIDO con protocolo pendiente y límites explícitos', 'Un cierre honesto puede ser no concluyente.'],
    ]),
    evidenceCriteria: ['Seguridad y preservación primero', 'Protocolo de retest completo', 'Cierre proporcional a evidencia'],
    remediation: 'Repasá H2: árbol diferencial, matriz de riesgo y estados de cierre.',
  },
  {
    version: '1.0.0', lessonSlug: 'i-passport-architecture', moduleCode: 'I', title: 'Fusionar Pasaporte por autoridad sin perder discrepancias',
    scenario: 'Un archivo importado dice “32 GB”; CIM suma dos módulos de 16 GiB (34.359.738.368 B) y declara velocidad=0 en uno. El archivo no incluye máquina emparejada.',
    observation: choice('¿Qué procedencia corresponde al archivo importado?', 'a', [
      ['a', 'IMPORTED_RECORD; nunca AGENT_REPORTED ni detección viva por haber leído un JSON', 'La importación conserva su origen documental.'],
      ['b', 'PHYSICAL_VALIDATED porque contiene números', 'Un payload no prueba máquina, sesión ni frescura física.'],
      ['c', 'UNKNOWN para todo el archivo, incluso su existencia', 'Se conserva como registro importado con alcance limitado.'],
    ]),
    exercise: numeric('Convertí la suma CIM de 34.359.738.368 B a GiB.', 'GiB', 32, 0.001, '34.359.738.368 / 2³⁰ = 32 GiB; compatible con “32 GB” coloquial.'),
    transfer: choice('¿Cómo se fusionan declaración y CIM?', 'b', [
      ['a', 'Se borra la declaración y todo rastro del archivo', 'Se pierde procedencia e historial.'],
      ['b', 'Capacidad CIM con mayor autoridad, declaración conservada y conciliación explícita; clock=0 sigue UNKNOWN', 'Resuelve por campo sin borrar ni inventar.'],
      ['c', 'Se completan canales=2 y 6000 MT/s por sentido común', 'Ni DIMMs ni capacidad prueban esos campos.'],
    ]),
    evidenceCriteria: ['Importación diferenciada de detección', 'Conversión/conciliación GB↔GiB', 'Fusión por campo auditable'],
    remediation: 'Repasá I1: autoridad, discrepancias, revisiones y readiness del Pasaporte.',
  },
  {
    version: '1.0.0', lessonSlug: 'i-capstone-handoff', moduleCode: 'I', title: 'Defender una recomendación 4K y transferirla',
    scenario: 'Timeline 4K: baseline p95=4200 ms; proxy p95=1450 ms; 32 GiB p95=1780 ms. Cada condición tiene cinco réplicas y el criterio era p95≤2000 ms.',
    observation: choice('¿Qué opción recomienda primero el balance costo/riesgo?', 'a', [
      ['a', 'Flujo proxy compatible, conservando upgrade de 32 GiB como alternativa medida por separado', 'Ambas cumplen; proxy suele ser reversible y de menor costo inicial.'],
      ['b', 'GPU nueva porque su ocupación era 55%', '55% no sostiene saturación de cómputo GPU.'],
      ['c', 'Proxy + RAM aplicados juntos para atribuir mejora a ambos', 'Combinar intervenciones impide separar sus efectos.'],
    ]),
    exercise: numeric('Calculá la reducción porcentual de p95 con proxy.', '%', 65.47619048, 0.03, '(4200−1450)/4200 × 100 = 65,476%.'),
    transfer: choice('¿Qué hace auditable el handoff al Tomo 02?', 'c', [
      ['a', 'Ocultar UNKNOWN para que el Pasaporte parezca completo', 'Elimina límites necesarios para el siguiente diagnóstico.'],
      ['b', 'Declarar PHYSICAL_VALIDATED porque el caso usa Windows', 'El ensayo SIMULATED no mide ni repara el host.'],
      ['c', 'Adjuntar Pasaporte/revisiones, evidencias y replay, criterio/retests, alcance SIMULATED y siguiente ruta proceso→VMM→driver', 'Transfiere artefactos y una pregunta Windows concreta.'],
    ]),
    evidenceCriteria: ['Decisión comparada por criterio', 'Efecto cuantificado', 'Handoff con alcance y próxima prueba'],
    remediation: 'Repasá I2: matriz de alternativas, criterio de aceptación y paquete de handoff.',
  },
];

export const TOMO01_LESSON_APPLIED_MAP = new Map(TOMO01_LESSON_APPLIED.map(item => [item.lessonSlug, item]));
export function getTomo01LessonApplied(lessonId: string): LessonAppliedDefinition | null {
  if (!lessonId.startsWith('lesson:tomo-01:')) return null;
  return TOMO01_LESSON_APPLIED_MAP.get(lessonId.slice('lesson:tomo-01:'.length)) || null;
}
export const tomo01AppliedActivityId = (lessonId: string) => `${lessonId}:applied`;
