import type { EvoMethodStage } from '../contracts';
import type { Tomo01ModuleCode } from './packTypes';

export type Tomo01LabResponse = number | string | string[] | null;
export type LabTaskPhase = 'WORKBENCH' | 'DIAGNOSIS' | 'SYNTHESIS';

interface TaskBase {
  id: string;
  phase: LabTaskPhase;
  prompt: string;
  instruction: string;
  explanation: string;
  points: number;
  critical?: boolean;
}
export interface NumericLabTask extends TaskBase {
  kind: 'NUMERIC'; unit: string; expected?: number; tolerance: number; formulaKey?: string;
}
export interface ChoiceLabTask extends TaskBase {
  kind: 'CHOICE'; options: Array<{ id: string; label: string }>; correctOptionId: string;
}
export interface MultiLabTask extends TaskBase {
  kind: 'MULTI'; options: Array<{ id: string; label: string }>; correctOptionIds: string[];
}
export interface TextLabTask extends TaskBase {
  kind: 'TEXT'; minLength: number; requiredConcepts: Array<{ label: string; patterns: RegExp[] }>; placeholder: string;
}
export type Tomo01LabTask = NumericLabTask | ChoiceLabTask | MultiLabTask | TextLabTask;

export interface Tomo01LabTable {
  title: string;
  columns: string[];
  rows: Array<Array<string | number | null>>;
}

export interface Tomo01LabScenario {
  scenarioId: string;
  title: string;
  context: string;
  mode: 'SIMULATED' | 'REAL';
  provenance: 'SIMULATED' | 'AGENT_REPORTED';
  source: string;
  capturedAtUtc: string;
  machineId: string | null;
  sessionId: string | null;
  snapshotId: string | null;
  values: Record<string, number | string | boolean | null>;
  facts: Array<{ label: string; value: string; provenance?: string }>;
  tables: Tomo01LabTable[];
  command?: { title: string; code: string; output: string };
  series?: { label: string; unit: string; values: number[] };
  limits: string[];
}

export interface Tomo01LabDefinition {
  id: string;
  moduleCode: Tomo01ModuleCode;
  version: '1.0.0';
  title: string;
  objective: string;
  methodStage: EvoMethodStage;
  estimatedMinutes: number;
  passingScorePct: 80;
  includesDiagnostic: boolean;
  supportsRealSnapshot: boolean;
  competencyIds: string[];
  tools: Array<{ id: string; label: string; action: 'RAM_CALCULATOR' | 'LATENCY_CALCULATOR' | 'DIGITAL_TWIN' | 'PC_BUILDER' | 'PASSPORT' | 'CLASSIC_CHAPTER' }>;
  scenario: Omit<Tomo01LabScenario, 'mode' | 'provenance' | 'source' | 'capturedAtUtc' | 'machineId' | 'sessionId' | 'snapshotId'>;
  tasks: [Tomo01LabTask, Tomo01LabTask, Tomo01LabTask, Tomo01LabTask, TextLabTask];
  recovery: string;
}

const num = (id: string, phase: LabTaskPhase, prompt: string, unit: string, expected: number | undefined, tolerance: number, explanation: string, critical = false, formulaKey?: string): NumericLabTask => ({
  id, kind: 'NUMERIC', phase, prompt, instruction: `Ingresá el valor en ${unit}. Se admite ±${tolerance} ${unit} por redondeo.`, unit, expected, tolerance, explanation, points: 20, critical, formulaKey,
});
const choice = (id: string, phase: LabTaskPhase, prompt: string, options: Array<[string, string]>, correctOptionId: string, explanation: string, critical = false): ChoiceLabTask => ({
  id, kind: 'CHOICE', phase, prompt, instruction: 'Elegí la interpretación que respete los datos y su alcance.', options: options.map(([id, label]) => ({ id, label })), correctOptionId, explanation, points: 20, critical,
});
const multi = (id: string, phase: LabTaskPhase, prompt: string, options: Array<[string, string]>, correctOptionIds: string[], explanation: string, critical = false): MultiLabTask => ({
  id, kind: 'MULTI', phase, prompt, instruction: 'Seleccioná todas las condiciones necesarias; la corrección es por conjunto completo.', options: options.map(([id, label]) => ({ id, label })), correctOptionIds, explanation, points: 20, critical,
});
const text = (id: string, prompt: string, requiredConcepts: TextLabTask['requiredConcepts'], placeholder: string): TextLabTask => ({
  id, kind: 'TEXT', phase: 'SYNTHESIS', prompt, instruction: `Escribí al menos 90 caracteres e incluí: ${requiredConcepts.map(item => item.label).join(', ')}.`, minLength: 90, requiredConcepts, placeholder, explanation: 'La síntesis se verifica por presencia de conceptos explícitos y longitud; no usa IA ni evalúa estilo.', points: 20, critical: true,
});
const simulated = (scenario: Tomo01LabDefinition['scenario']): Tomo01LabScenario => ({
  ...scenario, mode: 'SIMULATED', provenance: 'SIMULATED', source: 'EVO_TOMO01_SCENARIO_ENGINE@1.0.0', capturedAtUtc: '2026-12-12T00:00:00.000Z', machineId: null, sessionId: null, snapshotId: null,
});

export const TOMO01_LABS: Tomo01LabDefinition[] = [
  {
    id: 'practice:tomo-01:system-units-evidence', moduleCode: 'A', version: '1.0.0', methodStage: 'PRACTICAR', estimatedMinutes: 24,
    title: 'Lab A · Unidades, flujo y evidencia', objective: 'Normalizar un expediente inicial sin mezclar unidades ni promover simulación.', passingScorePct: 80, includesDiagnostic: false, supportsRealSnapshot: false,
    competencyIds: ['comp-t01-representation', 'comp-hardware-topology', 'comp-t01-hardware-identification', 'comp-method-evidence'],
    tools: [{ id: 'chapter-01', label: 'Estaciones clásicas de representación', action: 'CLASSIC_CHAPTER' }, { id: 'passport', label: 'Abrir Pasaporte', action: 'PASSPORT' }],
    scenario: {
      scenarioId: 't01-a-workstation-500gb-v1', title: 'Workstation recién recibida', context: 'La caja declara 500 GB, la red es 2,5 GbE y una estación virtual informa 81 °C. El agente todavía no entrega temperatura.',
      values: { decimalGb: 500, networkGbps: 2.5 },
      facts: [{ label: 'Capacidad de etiqueta', value: '500 GB (decimal)', provenance: 'USER_ENTERED' }, { label: 'Enlace NIC', value: '2,5 Gb/s', provenance: 'SYSTEM_REPORTED' }, { label: 'Twin CPU', value: '81 °C · SIMULATED' }, { label: 'Agente CPU temperatura', value: 'null · UNKNOWN' }],
      tables: [{ title: 'Registro de entrada', columns: ['Campo', 'Valor crudo', 'Procedencia'], rows: [['disk.capacity', '500000000000 B', 'USER_ENTERED'], ['nic.link', '2500000000 b/s', 'AGENT_REPORTED'], ['cpu.temperature.twin', '81 °C', 'SIMULATED'], ['cpu.temperature.agent', 'null', 'UNKNOWN']] }],
      limits: ['La conversión no audita salud del disco.', 'La NIC negociada no garantiza throughput de aplicación.', 'El Twin no es un sensor del host.'],
    },
    tasks: [
      num('a-gib', 'WORKBENCH', 'Convertí 500 GB decimales a GiB.', 'GiB', 465.6612873, 0.02, '500×10⁹ / 2³⁰ = 465,661… GiB.', true),
      num('a-network', 'WORKBENCH', 'Calculá el techo bruto de 2,5 Gb/s en MB/s decimales antes de overhead.', 'MB/s', 312.5, 0.1, '2500 Mb/s ÷ 8 = 312,5 MB/s.'),
      multi('a-provenance', 'DIAGNOSIS', '¿Qué afirmaciones pueden entrar al informe sin corrección?', [
        ['a', '465,66 GiB es una conversión DERIVED desde 500 GB'], ['b', 'La CPU física está a 81 °C'], ['c', 'La temperatura física permanece UNKNOWN'], ['d', 'La descarga sostenida será siempre 312,5 MB/s'],
      ], ['a', 'c'], 'La conversión es válida y la ausencia del agente queda UNKNOWN; Twin y tasa PHY no garantizan host/payload.', true),
      choice('a-next', 'DIAGNOSIS', '¿Cuál es la siguiente acción proporcional para conocer temperatura física?', [['a', 'Reiniciar tres veces hasta que aparezca'], ['b', 'Usar un proveedor/sensor compatible o instrumental y conservar UNKNOWN mientras tanto'], ['c', 'Copiar 81 °C al Pasaporte como MEASURED']], 'b', 'Se necesita una fuente física admisible; no se fabrica ni se fuerza estrés sin margen.'),
      text('a-synthesis', 'Redactá la entrada de expediente con la conversión, la procedencia de 81 °C y el estado del sensor real.', [
        { label: 'GB y GiB', patterns: [/500\s*gb/i, /465[.,]\d+\s*gib/i] }, { label: 'simulación', patterns: [/simulad|twin|modelo/i] }, { label: 'UNKNOWN / dato desconocido', patterns: [/unknown|desconocid|null/i] },
      ], 'Ej.: 500 GB equivalen a 465,66 GiB; los 81 °C pertenecen al Twin simulado y la temperatura física queda UNKNOWN…'),
    ],
    recovery: 'Repasá A1 para bases/unidades y A2 para procedencia; rehacé sólo los cálculos fallados con las unidades escritas.',
  },
  {
    id: 'practice:tomo-01:cpu-power-thermal', moduleCode: 'B', version: '1.0.0', methodStage: 'OBSERVAR', estimatedMinutes: 28,
    title: 'Lab B · CPU y régimen sostenido', objective: 'Separar trabajo, ocupación, reloj efectivo y límite térmico/energético.', passingScorePct: 80, includesDiagnostic: true, supportsRealSnapshot: false,
    competencyIds: ['comp-t01-cpu-execution', 'comp-thermal-causal-diagnosis', 'comp-method-evidence'],
    tools: [{ id: 'digital-twin', label: 'Abrir clon térmico en Twin', action: 'DIGITAL_TWIN' }],
    scenario: {
      scenarioId: 't01-b-render-sustained-v1', title: 'Exportación CPU: burst vs sostenido', context: 'Mismo proyecto, 8 threads, AC conectado y build fija. Se comparan la primera ventana y el régimen sostenido de un escenario.',
      values: { instructionsBillions: 1.2, cpi: 1.4, clockGhz: 3.5, burstThroughput: 120, sustainedThroughput: 96 },
      facts: [{ label: 'Programa', value: '1,2×10⁹ instrucciones · CPI 1,4 · 3,5 GHz efectivos' }, { label: 'Modo', value: 'SIMULATED · seed thermal-lock-04' }],
      tables: [{ title: 'Ventanas de 60 s después del criterio de estabilidad', columns: ['Fase', 'Uso CPU', 'Reloj efectivo', 'T° reportada', 'Flag térmico', 'Throughput'], rows: [['Burst inicial', '99%', '4,0 GHz', '74 °C', 'false', '120 unid./s'], ['Sostenido A', '99%', '3,2 GHz', '96 °C', 'true', '96 unid./s'], ['Sostenido B · flujo restaurado', '99%', '3,9 GHz', '81 °C', 'false', '117 unid./s']] }],
      command: { title: 'Contadores que sí / no están en el agente actual', code: 'Get-Counter \\Processor Information(*)\\% Processor Performance',
        output: 'El agente EVO actual entrega uso/reloj CIM cuando el proveedor es válido; temperatura puede ser UNKNOWN. Esta serie térmica es SIMULATED.' },
      limits: ['No se mide potencia en pared.', 'El escalado reloj→throughput es aproximado; el throughput observado manda.', 'La estabilidad se definió por ventana/pendiente, no por un ritual fijo.'],
    },
    tasks: [
      num('b-time', 'WORKBENCH', 'Estimá el tiempo ideal del programa con instrucciones, CPI y reloj efectivo declarados.', 's', 0.48, 0.005, '1,2×10⁹×1,4/(3,5×10⁹)=0,48 s.'),
      num('b-loss', 'WORKBENCH', 'Calculá la pérdida porcentual de throughput de Burst a Sostenido A.', '%', 20, 0.1, '(120−96)/120×100=20%.', true),
      choice('b-cause', 'DIAGNOSIS', '¿Qué conclusión sostiene mejor Sostenido A?', [['a', 'No hay límite porque uso=99%'], ['b', 'Compatible con thermal throttling: coinciden flag, temperatura, menor reloj y menor throughput'], ['c', 'PBP demuestra que consumió exactamente 65 W']], 'b', 'La cadena causal térmica tiene mecanismo y resultado; el uso alto no excluye frecuencia reducida.', true),
      multi('b-protocol', 'DIAGNOSIS', '¿Qué debe conservar el retest B para atribuir la recuperación al flujo de aire?', [['a', 'Misma build/carga/threads y alimentación AC'], ['b', 'Cambiar también driver y ambiente sin anotarlo'], ['c', 'Varias muestras con dispersión y flag/reloj/throughput'], ['d', 'Ocultar la fase burst para mejorar el promedio']], ['a', 'c'], 'Se controlan confusores y se publican ambas fases con distribución.'),
      text('b-synthesis', 'Explicá por qué 99% de uso coexistió con 20% menos throughput y qué cambió en el retest.', [
        { label: 'ocupación ≠ reloj/rendimiento', patterns: [/uso|ocupaci/i, /reloj|frecuencia|ghz/i] }, { label: 'límite térmico', patterns: [/t[eé]rmic|throttl/i] }, { label: 'retest / flujo restaurado', patterns: [/retest|flujo|refriger|ventil/i] },
      ], 'La ocupación mide tiempo ocupado, no GHz efectivos…'),
    ],
    recovery: 'Volvé a B2 y separá las cuatro señales: uso, reloj efectivo, temperatura/flag y throughput.',
  },
  {
    id: 'practice:tomo-01:memory-bandwidth-pressure', moduleCode: 'C', version: '1.0.0', methodStage: 'PRACTICAR', estimatedMinutes: 28,
    title: 'Lab C · Memoria: techo, CAS y commit', objective: 'Resolver un caso de selección de kits y presión de Windows.', passingScorePct: 80, includesDiagnostic: false, supportsRealSnapshot: false,
    competencyIds: ['comp-memory-latency', 'comp-method-evidence'],
    tools: [{ id: 'med-latency-calc', label: 'Calculadora teórica RAM', action: 'RAM_CALCULATOR' }, { id: 'ram-ab', label: 'Ciclo vertical A/B RAM', action: 'LATENCY_CALCULATOR' }],
    scenario: {
      scenarioId: 't01-c-kits-commit-v1', title: 'Dos kits y una estación con commit alto', context: 'La placa tiene dos canales efectivos verificados. Kit X=DDR5-6000 CL36; Kit Y=DDR5-6400 CL40. Luego se observa Windows durante compilación.',
      values: { mtsX: 6000, clX: 36, mtsY: 6400, clY: 40, channels: 2 },
      facts: [{ label: 'Topología', value: '2 canales efectivos × 64 bits · manual + controlador' }, { label: 'Kit X', value: '6000 MT/s · CL36' }, { label: 'Kit Y', value: '6400 MT/s · CL40' }],
      tables: [{ title: 'Contadores Windows de la misma ventana', columns: ['Métrica', 'Valor', 'Lectura permitida'], rows: [['Installed RAM', '32 GiB', 'Capacidad física reportada'], ['Available', '1,1 GiB', 'Bajo sostenido'], ['Committed', '30,2 / 31,5 GiB', 'Cerca del límite virtual'], ['Cached', '6,4 GiB', 'Incluye páginas reutilizables'], ['Hard faults / E/S', 'Ráfagas correlacionadas con linker', 'Investigar backing file y proceso']] }],
      limits: ['tCAS no incluye TLB/caché/colas/row misses.', 'Dos DIMMs por sí solos no habrían probado canales; aquí se declara verificación adicional.', 'Committed no equivale a bytes en pagefile.'],
    },
    tasks: [
      num('c-bw', 'WORKBENCH', 'Techo teórico agregado del Kit X con los dos canales efectivos, en GB/s decimal.', 'GB/s', 96, 0.05, '6000×10⁶×8×2=96 GB/s.'),
      num('c-cas-y', 'WORKBENCH', 'tCAS teórico del Kit Y (6400 MT/s CL40).', 'ns', 12.5, 0.02, '40×2000/6400=12,5 ns.', true),
      choice('c-kit', 'DIAGNOSIS', 'X tiene 12,0 ns tCAS y Y 12,5 ns; Y tiene más MT/s. ¿Qué conclusión es válida?', [['a', 'X gana todo por 4% menos tCAS'], ['b', 'Y gana todo por 6,67% más tasa'], ['c', 'Hay un trade-off; decidir con otros timings, estabilidad y benchmark de la carga']], 'c', 'CAS y ancho de banda son dimensiones parciales; ningún porcentaje se traslada linealmente a toda aplicación.', true),
      choice('c-commit', 'DIAGNOSIS', '¿Qué diagnóstico inicial corresponde a los contadores?', [['a', 'Hay 30,2 GiB escritos físicamente en pagefile'], ['b', 'Riesgo de agotamiento de commit y presión; identificar proceso/backing storage antes de ampliar RAM o commit limit'], ['c', 'Restar Cached como memoria dañada']], 'b', 'Committed/Limit y Available bajos justifican investigar asignaciones; Cached no es pérdida.'),
      text('c-synthesis', 'Compará X/Y y proponé la verificación del caso Windows sin llamar a tCAS “latencia total”.', [
        { label: 'tCAS parcial', patterns: [/tcas|cas/i, /total|parcial|te[óo]ric/i] }, { label: 'trade-off MT/s / CL', patterns: [/6400|mt\/s|ancho de banda/i, /cl|latencia/i] }, { label: 'commit/proceso', patterns: [/commit|committed/i, /proceso|pagefile|available/i] },
      ], 'X logra menor tCAS teórico mientras Y ofrece mayor tasa…'),
    ],
    recovery: 'Usá la calculadora con X e Y y revisá C2: fórmula CAS versus contadores de memoria virtual.',
  },
  {
    id: 'practice:tomo-01:gpu-frametime-pacing', moduleCode: 'D', version: '1.0.0', methodStage: 'EXPERIMENTAR', estimatedMinutes: 28,
    title: 'Lab D · Frametimes y residencia GPU', objective: 'Calcular distribución y discriminar una pausa de presentación.', passingScorePct: 80, includesDiagnostic: true, supportsRealSnapshot: false,
    competencyIds: ['comp-t01-gpu-presentation', 'comp-method-evidence'],
    tools: [{ id: 'chapter-07', label: 'Estación clásica A/B', action: 'CLASSIC_CHAPTER' }],
    scenario: {
      scenarioId: 't01-d-frame-capture-v1', title: 'Recorrido controlado con dos eventos', context: 'Escenario SIMULATED de 20 intervalos en ms. En el frame 19 se registran 36 ms de shader compilation; en el 20, una lectura de zona de 62 ms.',
      values: { dedicatedGiB: 8, sharedGiB: 16 },
      facts: [{ label: 'Captura', value: 'Presentación del escenario · N=20 · nearest-rank' }, { label: 'Memoria', value: '8 GiB Dedicated + 16 GiB Shared (WDDM)' }],
      series: { label: 'Frametime por intervalo', unit: 'ms', values: [16, 17, 16, 18, 16, 17, 19, 16, 17, 16, 18, 16, 17, 16, 20, 16, 17, 18, 40, 80] },
      tables: [{ title: 'Eventos coincidentes', columns: ['Intervalo', 'Frametime', 'Shader compile', 'Storage wait', 'Hipótesis asociada'], rows: [[19, '40 ms', '36 ms', '1 ms', 'Compilación'], [20, '80 ms', '0 ms', '62 ms', 'Streaming / E/S'], ['Resto', '16–20 ms', '0 ms', '<1 ms', 'Pacing base']] }],
      limits: ['N=20 sirve para entrenar el cálculo; no certifica un juego.', 'El agente actual no captura PresentMon/ETW/LDAT.', 'VRR no elimina pausas de producción.'],
    },
    tasks: [
      num('d-fps', 'WORKBENCH', 'Calculá FPS promedio = 1000·N / suma(frametimes).', 'FPS', 46.9483568, 0.03, 'La suma es 426 ms: 20.000/426≈46,948 FPS.', true),
      num('d-p95', 'WORKBENCH', 'Con nearest-rank sobre los 20 valores ordenados, ¿cuál es p95 de frametime?', 'ms', 40, 0, 'ceil(0,95×20)=19; el valor 19 ordenado es 40 ms.'),
      choice('d-meaning', 'DIAGNOSIS', '¿Qué conclusión sobre fluidez es correcta?', [['a', 'La mediana de 17 ms prueba ausencia de tirones'], ['b', 'Hay dos mecanismos de pausa distintos que el promedio/mediana ocultan; repetir frío/caliente e IO controlada'], ['c', 'VRR reduce los 80 ms a 0 ms']], 'b', 'Los eventos asociados discriminan compilación y streaming; VRR sólo coordina refresh.', true),
      choice('d-memory', 'DIAGNOSIS', '¿Cómo documentás 8 GiB Dedicated + 16 GiB Shared?', [['a', '24 GiB de VRAM local equivalente'], ['b', '8 GiB locales y hasta 16 GiB de memoria del sistema bajo contabilidad WDDM, con costos distintos'], ['c', 'AdapterRAM siempre confirma 8 GiB']], 'b', 'WDDM separa segmentos locales y compartidos; AdapterRAM uint32 no es fuente válida para VRAM moderna.'),
      text('d-synthesis', 'Describí promedio, p95 y las dos causas candidatas sin prometer mínimo FPS ni latencia cero.', [
        { label: 'FPS / ventana', patterns: [/46[.,]9|fps/i, /promedio|ventana|muestra/i] }, { label: 'p95 / percentil', patterns: [/p95|percentil/i, /40\s*ms/i] }, { label: 'shader + streaming', patterns: [/shader|compil/i, /stream|e\/s|io|disco/i] },
      ], 'El promedio de la ventana es 46,95 FPS, pero p95=40 ms…'),
    ],
    recovery: 'Ordená manualmente los 20 frametimes y revisá D2: suma temporal, nearest-rank y cadena de presentación.',
  },
  {
    id: 'practice:tomo-01:storage-queues-health', moduleCode: 'E', version: '1.0.0', methodStage: 'OBSERVAR', estimatedMinutes: 26,
    title: 'Lab E · Colas NVMe y riesgo de datos', objective: 'Convertir un patrón 4K y actuar ante salud/caché sin recetas destructivas.', passingScorePct: 80, includesDiagnostic: true, supportsRealSnapshot: false,
    competencyIds: ['comp-t01-storage-systems', 'comp-method-evidence'],
    tools: [{ id: 'chapter-06', label: 'Casos clásicos de diagnóstico', action: 'CLASSIC_CHAPTER' }],
    scenario: {
      scenarioId: 't01-e-nvme-curve-v1', title: 'SSD de proyecto: benchmark y alerta', context: 'M.2 NVMe con prueba 4K aleatoria QD1 y copia sostenida. En otra captura aparece Critical Warning bit 0 (spare bajo umbral) y proyectos sin copia reciente.',
      values: { iops: 25000, blockKiB: 4, queueDepth: 1 },
      facts: [{ label: 'Patrón', value: '25.000 IOPS · 4 KiB · QD1' }, { label: 'SMART', value: 'Critical Warning=0x01 · Percentage Used=94%' }],
      tables: [{ title: 'Curva de copia de 300 GB', columns: ['Tramo', 'Throughput', 'Temperatura', 'Lectura'], rows: [['0–35 GB', '3.100 MB/s', '54→61 °C', 'Región rápida/caché'], ['35–300 GB', '820–900 MB/s', '66 °C estable', 'Régimen sostenido posible fuera de caché SLC'], ['SMART posterior', '—', '66 °C', 'Warning bit 0: verificar disponibilidad de spare']] }],
      command: { title: 'Consulta de medio físico en Windows', code: 'Get-PhysicalDisk | Select FriendlyName, MediaType, BusType, Size, HealthStatus', output: 'MediaType: SSD · BusType: NVMe (si Unspecified, conservar UNKNOWN; Win32_DiskDrive.MediaType no lo reemplaza).' },
      limits: ['El modelo de caché SLC es una hipótesis a contrastar con diseño del SSD.', 'Critical Warning exige preservar datos antes de nuevas escrituras.', 'Percentage Used no predice fecha de fallo.'],
    },
    tasks: [
      num('e-throughput', 'WORKBENCH', 'Throughput de 25.000 IOPS × 4 KiB en MB/s decimal.', 'MB/s', 102.4, 0.05, '25.000×4096/10⁶=102,4 MB/s.'),
      num('e-latency', 'WORKBENCH', 'Latencia media ideal a QD1 sostenido.', 'µs', 40, 0.1, '1/25.000 s = 40 µs bajo estado estable.', true),
      choice('e-curve', 'DIAGNOSIS', 'Sin warning en la primera copia, ¿cómo interpretar la caída 3.100→850 MB/s?', [['a', 'NAND rota confirmada'], ['b', 'Compatible con salida de caché SLC; reportar fases y contrastar llenado/temperatura/modelo'], ['c', 'M.2 implica 7.000 MB/s en cualquier patrón']], 'b', 'El cambio de fase no prueba daño; el patrón secuencial grande tampoco se compara directamente con 4K QD1.'),
      choice('e-warning', 'DIAGNOSIS', 'Con Critical Warning=0x01 y datos sin respaldo, ¿qué acción va primero?', [['a', 'Repetir benchmark de escritura para confirmar'], ['b', 'Respaldar y verificar datos críticos; revisar spare/log del fabricante y planificar reemplazo'], ['c', 'Formatear para reiniciar contadores']], 'b', 'La pérdida irreversible de datos domina la prioridad; SMART orienta riesgo.', true),
      text('e-synthesis', 'Uní cálculo 4K, interpretación de la curva y respuesta segura ante SMART.', [
        { label: '4K / throughput', patterns: [/102[.,]4|4\s*kib|iops/i] }, { label: 'caché / fases', patterns: [/cach[eé]|slc|sostenid/i] }, { label: 'backup ante warning', patterns: [/backup|respaldo|copiar/i, /warning|alerta|smart/i] },
      ], 'El patrón 4K equivale a 102,4 MB/s; la copia muestra una fase de caché…'),
    ],
    recovery: 'Repasá E1 para unidades/QD y E2 para Critical Warning, resistencia y prioridad de respaldo.',
  },
  {
    id: 'practice:tomo-01:uefi-pcie-topology', moduleCode: 'F', version: '1.0.0', methodStage: 'RESOLVER', estimatedMinutes: 26,
    title: 'Lab F · Firmware y matriz PCIe', objective: 'Validar enlace y arranque sin cambios BIOS innecesarios.', passingScorePct: 80, includesDiagnostic: false, supportsRealSnapshot: false,
    competencyIds: ['comp-hardware-topology', 'comp-assembly-compatibility'],
    tools: [{ id: 'pc-builder', label: 'Verificar en Constructor', action: 'PC_BUILDER' }],
    scenario: {
      scenarioId: 't01-f-am5-topology-v1', title: 'Placa con bifurcación y NVMe Gen5', context: 'El manual declara slot 1/2 CPU x16 o x8/x8; M.2_1 CPU PCIe 5.0 x4. Al poblar el segundo slot, GPU queda Gen4 x8. Firmware: UEFI, Secure Boot capable=Yes, state=Off.',
      values: { pcie5Gts: 32, lanesNvme: 4 },
      facts: [{ label: 'Modo de arranque', value: 'UEFI · GPT · ESP presente' }, { label: 'Secure Boot', value: 'Capable=Yes · Enabled=false' }],
      tables: [{ title: 'Matriz del manual', columns: ['Población', 'Slot 1', 'Slot 2', 'M.2_1', 'SATA 5/6'], rows: [['Sólo GPU', 'CPU x16', '—', 'CPU Gen5 x4', 'Activos'], ['GPU + adaptador', 'CPU x8', 'CPU x8', 'CPU Gen5 x4', 'Desactivados si M.2_2 SATA'], ['Chipset M.2_3', '—', '—', 'Comparte uplink', 'Según tabla OEM']] }],
      limits: ['GT/s no es payload GB/s.', 'x8 no implica 50% menos FPS.', 'Capable no equivale a Enabled; Secure Boot no cifra discos.'],
    },
    tasks: [
      num('f-gen5', 'WORKBENCH', 'Techo codificado por dirección de M.2_1: PCIe 5.0 x4, 32 GT/s y 128b/130b.', 'GB/s', 15.75384615, 0.02, '32×128/130÷8×4≈15,754 GB/s antes de overhead.', true),
      choice('f-bifurcation', 'DIAGNOSIS', 'GPU Gen4 x16→Gen4 x8 tras poblar slot 2, sin errores WHEA. ¿Qué harías?', [['a', 'Flashear BIOS de inmediato'], ['b', 'Documentar bifurcación esperada x8/x8 y medir si la carga pierde rendimiento de forma relevante'], ['c', 'Asumir GPU defectuosa']], 'b', 'El estado negociado coincide con la matriz del fabricante; el impacto depende de saturación del enlace.', true),
      multi('f-standards', 'DIAGNOSIS', 'Asociá correctamente las funciones de plataforma.', [['a', 'UEFI Boot Manager selecciona/carga el loader desde ESP'], ['b', 'ACPI aporta tablas de configuración/energía al SO'], ['c', 'SMBIOS garantiza sensores térmicos vivos'], ['d', 'EPS12V y PCIe 8-pin son intercambiables']], ['a', 'b'], 'UEFI y ACPI son complementarios; SMBIOS no es telemetría universal y los conectores difieren.'),
      choice('f-secure', 'DIAGNOSIS', 'Para documentar Secure Boot se debe escribir…', [['a', 'Activo y disco cifrado'], ['b', 'Firmware UEFI con capacidad declarada, estado actual deshabilitado; verificar requisito según objetivo'], ['c', 'Legacy MBR confirmado']], 'b', 'Los campos de capacidad, estado y modo no deben colapsarse ni confundirse con cifrado.'),
      text('f-synthesis', 'Redactá el hallazgo de enlace y el estado Secure Boot con una acción segura.', [
        { label: 'PCIe / x8 documentado', patterns: [/x8\/x8|bifurc|pcie/i] }, { label: 'sin flash innecesario / medir', patterns: [/medir|benchmark|manual/i] }, { label: 'capable ≠ enabled', patterns: [/capable|capacidad|soport/i, /off|deshabilit|inactiv/i] },
      ], 'La bifurcación x8/x8 coincide con el manual; mediré la carga antes de modificar…'),
    ],
    recovery: 'Revisá F1 para UEFI/ACPI/SMBIOS y F2 para codificación/lanes; consultá la tabla antes de cambiar BIOS.',
  },
  {
    id: 'practice:tomo-01:cim-powershell-inventory', moduleCode: 'G', version: '1.0.0', methodStage: 'DIAGNOSTICAR', estimatedMinutes: 32,
    title: 'Lab G · Normalización CIM/PowerShell', objective: 'Convertir una captura Windows en Pasaporte sin falsos ceros ni VRAM inválida.', passingScorePct: 80, includesDiagnostic: true, supportsRealSnapshot: true,
    competencyIds: ['comp-t01-windows-foundations', 'comp-t01-hardware-identification', 'comp-method-evidence'],
    tools: [{ id: 'passport', label: 'Abrir Pasaporte V2', action: 'PASSPORT' }],
    scenario: {
      scenarioId: 't01-g-cim-fixture-v1', title: 'Salida CIM de estación Windows (escenario)', context: 'Instancias de sólo lectura entregadas por un proveedor WMI. En modo REAL, esta mesa se reemplaza por el snapshot DataCore elegible.',
      values: { ramTotalBytes: 17179869184, cpuThreads: 16, cpuCores: 8, gpuAdapterRamRaw: 4294967295, windowsBuild: '22631' },
      facts: [{ label: 'Fuente simulada', value: 'Fixture CIM explícito · no es tu PC' }, { label: 'Clase RAM', value: 'Win32_PhysicalMemory · Capacity en bytes' }],
      tables: [
        { title: 'CPU y sistema operativo', columns: ['Clase', 'Propiedades'], rows: [['Win32_Processor', 'Name=EVO 8-Core · Cores=8 · Logical=16 · MaxClock=4500'], ['Win32_OperatingSystem', 'Caption=Windows 11 Pro · BuildNumber=22631 · OSArchitecture=64-bit']] },
        { title: 'Módulos, GPU y disco', columns: ['Objeto', 'Salida cruda', 'Advertencia'], rows: [['DIMM A1', 'Capacity=8589934592 · ConfiguredClockSpeed=5600', 'Convertir bytes; MT/s reportados'], ['DIMM B1', 'Capacity=8589934592 · ConfiguredClockSpeed=0', '0 = desconocido'], ['Win32_VideoController', 'Name=Modern GPU · AdapterRAM=4294967295', 'uint32 no válido para VRAM'], ['MSFT_PhysicalDisk', 'MediaType=SSD · BusType=NVMe · Size=1000204886016', 'Medio y bus separados']] },
      ],
      command: { title: 'Consultas reproducibles de sólo lectura', code: "Get-CimInstance Win32_PhysicalMemory | Select DeviceLocator,Capacity,ConfiguredClockSpeed\nGet-CimInstance Win32_VideoController | Select Name,DriverVersion,PNPDeviceID\nGet-PhysicalDisk | Select FriendlyName,MediaType,BusType,Size", output: 'El agente conserva clase/propiedad, timestamp, validez y máquina; no ejecuta estos comandos desde el navegador.' },
      limits: ['Fixture SIMULATED salvo importación DataCore REAL elegible.', 'ConfiguredClockSpeed=0 → UNKNOWN.', 'AdapterRAM no fija VRAM; canales activos requieren otra fuente.'],
    },
    tasks: [
      num('g-ram', 'WORKBENCH', 'Capacidad total RAM desde Capacity/totalBytes de la captura.', 'GiB', undefined, 0.02, 'Suma de bytes / 2³⁰; en el fixture, 17.179.869.184 B = 16 GiB.', true, 'ramTotalGiB'),
      num('g-threads', 'WORKBENCH', 'Cantidad de procesadores lógicos reportados (no núcleos físicos).', 'threads', undefined, 0, 'Se usa NumberOfLogicalProcessors/threads, no MaxClockSpeed.', false, 'cpuThreads'),
      choice('g-zero', 'DIAGNOSIS', 'DIMM B1 devuelve ConfiguredClockSpeed=0. ¿Cómo normalizar?', [['a', '0 MT/s reales'], ['b', 'Velocidad UNKNOWN para ese módulo; conservar sus 8 GiB y no asumir que todo el canal corre a 5600'], ['c', '6000 MT/s por defecto']], 'b', 'Microsoft define 0 como desconocido; la validez se evalúa por campo.', true),
      multi('g-gpu-disk', 'DIAGNOSIS', '¿Qué decisiones de Pasaporte son correctas?', [['a', 'Guardar nombre/driver GPU y dejar VRAM UNKNOWN sin otra fuente admisible'], ['b', 'Afirmar 4 GiB exactos desde 0xFFFFFFFF'], ['c', 'Guardar MediaType=SSD y BusType=NVMe como campos separados'], ['d', 'Usar Win32_DiskDrive.MediaType para confirmar SSD']], ['a', 'c'], 'AdapterRAM uint32 se descarta para VRAM moderna; MSFT_PhysicalDisk aporta medio/bus cuando son conocidos.', true),
      text('g-synthesis', 'Escribí la entrada normalizada: RAM, clock desconocido, GPU/VRAM y origen de la captura.', [
        { label: 'RAM en GiB', patterns: [/\d+\s*gib/i] }, { label: 'clock UNKNOWN', patterns: [/configuredclockspeed|clock|velocidad/i, /unknown|desconocid|null/i] }, { label: 'AdapterRAM / VRAM y procedencia', patterns: [/adapterram|vram/i, /simulad|agent_reported|agente|procedencia/i] },
      ], 'La captura suma 16 GiB; el clock de B1 es UNKNOWN; AdapterRAM no certifica VRAM…'),
    ],
    recovery: 'Repasá G2 y ejecutá mentalmente cada conversión por campo; no descartes una instancia completa por una propiedad inválida.',
  },
  {
    id: 'practice:tomo-01:causal-ab-recovery', moduleCode: 'H', version: '1.0.0', methodStage: 'EVALUAR', estimatedMinutes: 30,
    title: 'Lab H · Diagnóstico causal y retest', objective: 'Analizar réplicas, controlar confusores y cerrar/declarar INCONCLUSO.', passingScorePct: 80, includesDiagnostic: true, supportsRealSnapshot: false,
    competencyIds: ['comp-method-evidence', 'comp-thermal-causal-diagnosis', 'comp-t01-windows-foundations'],
    tools: [{ id: 'digital-twin', label: 'Reproducir en clon Twin', action: 'DIGITAL_TWIN' }],
    scenario: {
      scenarioId: 't01-h-export-abab-v1', title: 'Exportación con flujo de aire degradado', context: 'Clon SIMULATED. A=filtro obstruido; B=flujo restaurado. Cuatro corridas por condición en orden A/B/A/B, misma escena/build/AC y ambiente 24±0,5 °C.',
      values: { medianA: 111.5, medianB: 96 },
      facts: [{ label: 'Variable', value: 'Únicamente estado del flujo de aire del clon' }, { label: 'Rollback', value: 'Snapshot previo + retorno al control A disponible' }],
      tables: [{ title: 'Réplicas y mecanismo', columns: ['Serie', 'Tiempos (s)', 'Mediana T°', 'Reloj efectivo', 'Flag térmico'], rows: [['A1/A2/A3/A4', '112 · 110 · 114 · 111', '95 °C', '3,4 GHz', 'true en todas'], ['B1/B2/B3/B4', '96 · 95 · 97 · 96', '81 °C', '4,0 GHz', 'false en todas'], ['Control A5', '113 s', '95 °C', '3,4 GHz', 'true']] }],
      limits: ['Resultado válido para este clon/versión; no mide un gabinete físico.', 'IQR pequeño en el escenario no reemplaza potencia estadística en cualquier benchmark.', 'Si build/driver cambian junto con B, la atribución pasa a INCONCLUSO.'],
    },
    tasks: [
      num('h-median-a', 'WORKBENCH', 'Mediana de los cuatro tiempos A.', 's', 111.5, 0.01, 'Ordenados 110,111,112,114: (111+112)/2=111,5 s.'),
      num('h-improvement', 'WORKBENCH', 'Reducción porcentual de tiempo desde mediana A a mediana B=96 s.', '%', 13.9013453, 0.03, '(111,5−96)/111,5×100≈13,90%.', true),
      choice('h-conclusion', 'DIAGNOSIS', '¿Qué cierre es defendible con A/B/A/B, mecanismo y retorno A5?', [['a', 'REPRODUCIDO en este escenario: restaurar flujo se asocia al mecanismo térmico/reloj esperado y al retest'], ['b', 'La fuente física del usuario está reparada'], ['c', 'B es 13,9% mejor en todo software y hardware']], 'a', 'El efecto y mecanismo se reproducen bajo condiciones acotadas; no se extrapola al host ni a otras cargas.', true),
      choice('h-confounder', 'DIAGNOSIS', 'Si además de limpiar el flujo se hubiera actualizado el driver sin control, ¿qué corresponde?', [['a', 'Mantener causalidad exclusiva del filtro'], ['b', 'Marcar atribución INCONCLUSO y aislar versiones/variables en otra serie'], ['c', 'Elegir la mejor corrida y descartar las demás']], 'b', 'El confusor impide atribuir exclusivamente; no se arregla seleccionando outliers.'),
      text('h-synthesis', 'Cerrá el expediente con medianas, efecto, mecanismo, alcance SIMULATED y qué harías ante un confusor.', [
        { label: 'efecto cuantificado', patterns: [/111[.,]5|96\s*s/i, /13[.,]9|14\s*%/i] }, { label: 'mecanismo + retest', patterns: [/temperatura|t[eé]rmic|reloj/i, /retest|a5|control|reproduc/i] }, { label: 'límite / confusor', patterns: [/simulad|clon|escenario/i, /confusor|inconclus|driver|build/i] },
      ], 'La mediana baja de 111,5 s a 96 s (13,9%); en el clon simulado…'),
    ],
    recovery: 'Rehacé H1: mediana/tamaño de efecto y cadena intervención→mecanismo→resultado→rollback.',
  },
  {
    id: 'practice:tomo-01:integral-4k-handoff', moduleCode: 'I', version: '1.0.0', methodStage: 'DOMINAR', estimatedMinutes: 30,
    title: 'Lab I · Ensayo integral y handoff auditable', objective: 'Ensayar una decisión 4K de punta a punta antes de defender el capstone.', passingScorePct: 80, includesDiagnostic: true, supportsRealSnapshot: false,
    competencyIds: ['comp-t01-integration', 'comp-method-evidence'],
    tools: [{ id: 'passport', label: 'Revisar Pasaporte V2', action: 'PASSPORT' }, { id: 'digital-twin', label: 'Ensayar carga en Twin', action: 'DIGITAL_TWIN' }],
    scenario: {
      scenarioId: 't01-i-editing-4k-ab-v1', title: 'Timeline 4K: proxy compatible vs ampliación RAM', context: 'Estación SIMULATED de 16 GiB con 30,2/31,5 GiB committed durante edición. Se probaron dos intervenciones por separado, cinco réplicas cada una, misma escena y build.',
      values: { committedGiB: 30.2, commitLimitGiB: 31.5, baselineP95Ms: 4200, proxyP95Ms: 1450, ramUpgradeP95Ms: 1780 },
      facts: [{ label: 'Criterio de aceptación', value: 'p95 de respuesta del timeline ≤ 2000 ms en ≥5 retests' }, { label: 'GPU', value: '55% ocupación · sin error de driver' }, { label: 'Alcance', value: 'SIMULATED · no certifica la PC física del alumno' }],
      tables: [{ title: 'Resultados A/B controlados', columns: ['Condición', 'Réplicas p95 (ms)', 'Committed', 'Espera de almacenamiento'], rows: [['Baseline A', '4180 · 4250 · 4200 · 4160 · 4210', '30,2 / 31,5 GiB', 'Alta durante scrub'], ['B1 · proxy H.264 intraframe', '1460 · 1430 · 1450 · 1470 · 1440', '22,4 / 31,5 GiB', 'Baja'], ['B2 · 32 GiB compatibles', '1810 · 1760 · 1780 · 1790 · 1770', '24,1 / 47,5 GiB', 'Moderada']] }],
      series: { label: 'p95 por condición', unit: 'ms', values: [4200, 1450, 1780] },
      limits: ['El escenario no mide consumo en pared ni salud SSD.', 'Proxy y upgrade no se aplicaron juntos: se comparan por separado.', 'Pasaporte listo para handoff SIMULATED no equivale a captura física viva.'],
    },
    tasks: [
      num('i-headroom', 'WORKBENCH', 'Calculá el margen de commit del baseline antes de alcanzar el límite.', 'GiB', 1.3, 0.01, '31,5−30,2=1,3 GiB de margen virtual declarado.', true),
      num('i-proxy-gain', 'WORKBENCH', 'Reducción porcentual del p95 al usar proxy (4200→1450 ms).', '%', 65.4761905, 0.03, '(4200−1450)/4200×100≈65,48%.'),
      multi('i-options', 'DIAGNOSIS', '¿Qué afirmaciones sostienen los datos?', [
        ['a', 'Proxy y ampliación RAM cumplen el criterio p95≤2000 ms en este escenario'], ['b', 'GPU al 55% demuestra cuello de botella de cómputo GPU'], ['c', 'Presión de commit y espera de almacenamiento son recursos contribuyentes coherentes'], ['d', 'Desactivar pagefile es la primera intervención recomendada'],
      ], ['a', 'c'], 'Ambas opciones controladas cumplen; el límite observado es memoria/commit con espera asociada, no cómputo GPU ni una orden riesgosa.', true),
      choice('i-handoff', 'DIAGNOSIS', '¿Qué cierre habilita una transferencia honesta al Tomo 02?', [['a', 'Ocultar UNKNOWN porque el score es alto'], ['b', 'Adjuntar Pasaporte, cadena de labs con replay, retest y alcance SIMULATED; iniciar Tomo 02 por diagnóstico Windows'], ['c', 'Declarar PHYSICAL_VALIDATED porque Windows aparece en la tabla']], 'b', 'El handoff conserva artefactos, discrepancias, criterio y alcance; Tomo 02 continúa desde recursos/kernel/drivers.', true),
      text('i-synthesis', 'Redactá la recomendación inicial, una alternativa, el criterio de retest, el alcance y el puente al Tomo 02.', [
        { label: 'proxy + alternativa RAM', patterns: [/proxy/i, /ram|32\s*gib/i] }, { label: 'retest p95', patterns: [/p95|2000\s*ms/i, /retest|r[eé]plica|5\s*(veces|muestras)/i] }, { label: 'alcance + Tomo 02', patterns: [/simulad|escenario/i, /tomo\s*0?2|windows|kernel/i] },
      ], 'Comenzaría con flujo proxy y evaluaría 32 GiB como alternativa; exijo p95≤2000 ms en 5 retests…'),
    ],
    recovery: 'Repasá I1 para integrar el caso e I2 para handoff; luego rehacé sólo el cálculo o la cadena de evidencia fallida.',
  },
];

export const TOMO01_LAB_MAP = new Map(TOMO01_LABS.map(lab => [lab.id, lab]));
export function getTomo01Lab(id: string): Tomo01LabDefinition | null { return TOMO01_LAB_MAP.get(id) || null; }
export function createSimulatedLabScenario(lab: Tomo01LabDefinition): Tomo01LabScenario { return simulated(lab.scenario); }
