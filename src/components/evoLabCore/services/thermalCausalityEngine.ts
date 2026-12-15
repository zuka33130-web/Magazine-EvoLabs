// Thermal investigation planner. Inventory ratings and questionnaires are not a
// physical thermal test and must never manufacture a diagnosis or health score.

import {
  BuildComponentItem,
  DirectedThermalTest,
  EpistemicProvenance,
  GuidedThermalQuestion,
  Machine,
  ThermalCausalNode,
  ThermalCausalReport,
} from '../types';

export interface PreBuildThermalRisk {
  /** Tri-state: null means that physical risk was not evaluated. */
  isRisky: boolean | null;
  severity: 'CRITICAL_RISK' | 'HIGH_RISK' | 'MODERATE_WARNING' | 'BALANCED_SAFE' | 'UNKNOWN_INSUFFICIENT_DATA';
  title: string;
  summary: string;
  /** Cooler marketing W minus CPU TDP is not a physical headroom. Always null here. */
  coolingHeadroomW: number | null;
  airflowIndex: number | null;
  bottlenecks: string[];
  recommendations: string[];
}

type ObservedThermalResult = NonNullable<DirectedThermalTest['observedResult']>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function finiteOrNull(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function booleanOrNull(value: unknown): boolean | null {
  return typeof value === 'boolean' ? value : null;
}

function explicitPositive(value: number | null | undefined, provenance: EpistemicProvenance | undefined): number | null {
  return provenance && provenance !== 'UNKNOWN' && typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

function display(value: number | null, unit = ''): string {
  return value === null ? 'UNKNOWN' : `${value}${unit}`;
}

/**
 * Accepts only attributed measurements. A bare object in completedTests (or a
 * truthy flag) is not evidence and leaves the protocol PENDING.
 */
function parseMeasuredResult(input: unknown): ObservedThermalResult | null {
  if (!isRecord(input)) return null;
  const nested = isRecord(input.observedResult) ? input.observedResult : input;
  const provenance = input.provenance ?? nested.provenance;
  const source = input.source ?? nested.source;
  if ((provenance !== 'MEASURED' && provenance !== 'CALIBRATED') || typeof source !== 'string' || !source.trim() || /^UNKNOWN$/i.test(source.trim())) {
    return null;
  }
  const result: ObservedThermalResult = {
    peakTempC: finiteOrNull(nested.peakTempC),
    ambientTempC: finiteOrNull(nested.ambientTempC),
    throttlingDetected: booleanOrNull(nested.throttlingDetected),
    fanSaturationPct: finiteOrNull(nested.fanSaturationPct),
    clockRetentionPct: finiteOrNull(nested.clockRetentionPct),
    vrmTempC: finiteOrNull(nested.vrmTempC),
    provenance,
    source: source.trim(),
    recordedAt: typeof input.recordedAt === 'string' ? input.recordedAt : undefined,
  };
  const hasObservation = result.peakTempC !== null || result.throttlingDetected !== null || result.clockRetentionPct !== null || result.fanSaturationPct !== null;
  return hasObservation ? result : null;
}

function question(
  id: string,
  text: string,
  factorId: string,
  options: { label: string; value: string; note: string }[],
  answers: Record<string, string>,
): GuidedThermalQuestion {
  return {
    id,
    question: text,
    selectedAnswer: answers[id],
    options: options.map(option => ({
      label: option.label,
      value: option.value,
      // Kept for schema compatibility; subjective answers carry no numeric probability.
      causalWeight: { factorId, certaintyDelta: 0, note: option.note },
    })),
  };
}

export class ThermalCausalityEngine {
  static analyzeMachineThermalCausality(
    machine: Machine,
    answers: Record<string, string> = {},
    completedTests: Record<string, unknown> = {},
  ): ThermalCausalReport {
    const cpuTdpW = explicitPositive(machine.cpu?.tdpW, machine.cpu?.provenance);
    const coolerCapW = explicitPositive(machine.cooling?.tdpCapacityW, machine.cooling?.provenance);
    const gpuPowerW = explicitPositive(machine.gpu?.powerW, machine.gpu?.provenance);
    const psuWattageW = explicitPositive(machine.psu?.wattageW, machine.psu?.provenance);
    const fanCount = machine.fans?.provenance !== 'UNKNOWN' && Number.isInteger(machine.fans?.count) && (machine.fans?.count ?? -1) >= 0
      ? machine.fans!.count
      : null;

    const guidedInquiry: GuidedThermalQuestion[] = [
      question('inq_instability_time', '¿Cuándo aparece el síntoma respecto del inicio de la carga?', 'rc-thermal-unknown', [
        { label: 'Después de un periodo bajo carga sostenida', value: 'yes_after_time', note: 'Dato temporal para investigar; compatible con varias causas térmicas y no térmicas.' },
        { label: 'Inmediatamente al iniciar carga o encender', value: 'instant', note: 'No descarta temperatura; requiere registrar logs, potencia y secuencia de arranque.' },
        { label: 'También en reposo o sin patrón', value: 'idle_random', note: 'Ampliar investigación a memoria, drivers, energía y almacenamiento.' },
      ], answers),
      question('inq_fan_saturation', '¿Qué comportamiento acústico se observa? (el ruido no equivale a % PWM/RPM)', 'cf-fan-observation', [
        { label: 'Ruido alto sostenido, sin tacómetro', value: 'always_loud_unmeasured', note: 'Observación subjetiva; medir PWM y RPM antes de atribuir saturación.' },
        { label: 'Varía con la carga', value: 'normal_curve', note: 'No certifica caudal ni ausencia de límite térmico.' },
        { label: 'No se percibe cambio / UNKNOWN', value: 'unknown', note: 'Registrar RPM/PWM reales con instrumentación compatible.' },
      ], answers),
      question('dust_buildup', '¿Se inspeccionaron visualmente filtros y aletas?', 'cf-dust-observed', [
        { label: 'Obstrucción visible importante', value: 'heavy', note: 'Confirma presencia reportada de residuo, no su delta térmico ni causalidad.' },
        { label: 'Polvo superficial leve', value: 'light', note: 'Documentar con foto; no asignar porcentaje de pérdida.' },
        { label: 'Sin obstrucción visible', value: 'clean', note: 'Una inspección visual no descarta montaje, pasta o sensores.' },
      ], answers),
      question('thermal_paste_age', '¿Existe registro de instalación del cooler/interfaz térmica?', 'cf-mount-unknown', [
        { label: 'Fecha o historial desconocido / más de 2 años', value: 'over_2_years', note: 'La edad sola no demuestra pump-out, resecamiento ni mala resistencia térmica.' },
        { label: 'Instalación reciente documentada', value: 'fresh', note: 'Conservar compuesto, presión de montaje y resultado del ensayo.' },
      ], answers),
      question('case_panel_type', '¿Qué construcción frontal tiene el gabinete (por observación/ficha, no por su nombre)?', 'cf-case-front-observed', [
        { label: 'Panel mayormente cerrado con aberturas laterales', value: 'closed_glass', note: 'Candidato para ensayo A/B; la geometría sola no cuantifica restricción.' },
        { label: 'Malla perforada / abierto', value: 'mesh_front', note: 'No garantiza caudal: filtros, fans y presión siguen UNKNOWN.' },
        { label: 'Banco abierto', value: 'open_bench', note: 'Contexto del ensayo; no equivale a un gabinete cerrado.' },
      ], answers),
      question('cabinet_placement', '¿Dónde está ubicada la PC durante el síntoma?', 'cf-placement-observed', [
        { label: 'Cavidad cerrada o escape obstruido', value: 'enclosed_furniture', note: 'Medir aire de admisión y comparar en espacio libre; no asumir 38 °C.' },
        { label: 'Espacio ventilado documentado', value: 'open_space', note: 'Registrar temperatura ambiente real junto a la admisión.' },
        { label: 'Junto a fuente de calor / sol directo', value: 'near_heat_source', note: 'Controlar esta variable antes del A/B.' },
      ], answers),
    ];

    const testInputs: { id: string; title: string; targetSubsystem: DirectedThermalTest['targetSubsystem']; durationSeconds: number; instructions: string; expectedMetric: string; targetNodeId: string }[] = [
      {
        id: 'test_cpu_sustained_stress',
        title: 'Protocolo externo: carga sostenida de CPU con sensores y reloj efectivo',
        targetSubsystem: 'cooling',
        durationSeconds: 900,
        instructions: 'Fuera de la web: registrar ambiente, carga, potencia de CPU, temperatura por sensor identificado, reloj efectivo y flags de límite hasta estabilizar. La web no aplica AVX ni lee PROCHOT.',
        expectedMetric: 'Serie temporal con fuente/unidades y criterio específico del SKU; no existe un delta °C universal de aprobado.',
        targetNodeId: 'rc-thermal-unknown',
      },
      {
        id: 'test_airflow_delta_panel',
        title: 'Protocolo A/B: panel cerrado vs abierto con una sola variable',
        targetSubsystem: 'case',
        durationSeconds: 900,
        instructions: 'Repetir la misma carga y ambiente comparable con panel cerrado y abierto; guardar ambas series de CPU/GPU y RPM. Un único pico no constituye A/B.',
        expectedMetric: 'Dos series atribuidas, mediana/plateaus y dispersión; el efecto depende del diseño y la carga.',
        targetNodeId: 'cf-case-front-observed',
      },
      {
        id: 'test_fan_saturation_curve',
        title: 'Protocolo: correspondencia PWM ordenado vs RPM de tacómetro',
        targetSubsystem: 'fans',
        durationSeconds: 300,
        instructions: 'Registrar PWM solicitado y RPM reales en varios puntos, identificando cada fan. El ruido percibido no reemplaza el tacómetro.',
        expectedMetric: 'Pares PWM/RPM con fuente y tolerancias del ventilador; no se deduce desgaste de rodamientos.',
        targetNodeId: 'cf-fan-observation',
      },
    ];

    const directedTests: DirectedThermalTest[] = testInputs.map(definition => {
      const observedResult = parseMeasuredResult(completedTests[definition.id]);
      const confirmsThermalEvent = definition.id === 'test_cpu_sustained_stress'
        && observedResult?.peakTempC !== null
        && observedResult?.ambientTempC !== null
        && observedResult?.clockRetentionPct !== null
        && observedResult?.throttlingDetected === true;
      return {
        id: definition.id,
        title: definition.title,
        targetSubsystem: definition.targetSubsystem,
        durationSeconds: definition.durationSeconds,
        instructions: definition.instructions,
        expectedMetric: definition.expectedMetric,
        observedResult: observedResult ?? undefined,
        status: observedResult ? 'COMPLETED' : 'PENDING',
        hypothesisImpact: {
          targetNodeId: definition.targetNodeId,
          newCertainty: confirmsThermalEvent ? 'CONFIRMED' : 'POSSIBLE',
          verdict: confirmsThermalEvent
            ? 'La medición adjunta acredita un evento de throttling en esa ejecución; todavía debe aislarse cooler, montaje, ambiente, airflow, límite de potencia o sensor.'
            : 'Resultado ausente o sin procedencia MEASURED/CALIBRATED + fuente: no modifica la certeza ni confirma una causa física.',
        },
      };
    });

    const cpuTest = directedTests[0];
    const measuredCpu = cpuTest.observedResult;
    const thermalEventConfirmed = cpuTest.hypothesisImpact.newCertainty === 'CONFIRMED' && Boolean(measuredCpu);
    const metricsMeasured: Record<string, string | number> = {};
    if (measuredCpu) {
      if (measuredCpu.peakTempC !== null) metricsMeasured.peakTempC = measuredCpu.peakTempC;
      if (measuredCpu.ambientTempC !== null) metricsMeasured.ambientTempC = measuredCpu.ambientTempC;
      if (measuredCpu.clockRetentionPct !== null) metricsMeasured.clockRetentionPct = measuredCpu.clockRetentionPct;
      if (measuredCpu.fanSaturationPct !== null) metricsMeasured.fanSaturationPct = measuredCpu.fanSaturationPct;
    }

    const primaryRootCause: ThermalCausalNode = thermalEventConfirmed && measuredCpu
      ? {
          id: 'rc-thermal-event-observed',
          kind: 'ROOT_CAUSE',
          subsystem: 'cooling',
          title: 'Evento de throttling térmico observado; mecanismo físico aún no aislado',
          description: `El ensayo atribuido reporta throttling con pico ${measuredCpu.peakTempC} °C y ambiente ${measuredCpu.ambientTempC} °C. Acredita el evento en esa corrida, no que el cooler esté subdimensionado ni una degradación histórica.`,
          certainty: 'CONFIRMED',
          evidence: [`${measuredCpu.source} · ${measuredCpu.provenance}`, 'Causalidad específica pendiente de ensayos A/B de montaje, potencia y airflow.'],
          metricsMeasured,
        }
      : {
          id: 'rc-thermal-unknown',
          kind: 'ROOT_CAUSE',
          subsystem: 'cooling',
          title: 'Causa térmica primaria NO DETERMINADA',
          description: 'No hay un ensayo térmico atribuido que confirme un evento y aísle su causa. TDP, watts comerciales del cooler, cantidad de fans y nombre del gabinete no se restan ni se convierten en diagnóstico.',
          certainty: 'POSSIBLE',
          evidence: [
            `Referencia CPU declarada: ${display(cpuTdpW, ' W')}; capacidad comercial cooler: ${display(coolerCapW, ' W')} (escalas no normalizadas).`,
            `GPU power declarado: ${display(gpuPowerW, ' W')}; fans: ${fanCount ?? 'UNKNOWN'}; PSU rating: ${display(psuWattageW, ' W')}. Ninguno acredita temperatura ni causa.`,
          ],
        };

    const contributingFactors: ThermalCausalNode[] = [];
    const addObservation = (condition: boolean, id: string, subsystem: ThermalCausalNode['subsystem'], title: string, description: string, evidence: string) => {
      if (condition) contributingFactors.push({ id, kind: 'CONTRIBUTING_FACTOR', subsystem, title, description, certainty: 'POSSIBLE', evidence: [evidence, 'Observación declarada; magnitud y contribución causal requieren ensayo.'] });
    };
    addObservation(answers.dust_buildup === 'heavy' || answers.dust_buildup === 'light', 'cf-dust-observed', 'cooling', 'Residuo visible declarado en filtros/aletas', 'Candidato a intervenir y volver a medir; no se asigna porcentaje de aislamiento.', `Respuesta dust_buildup=${answers.dust_buildup}.`);
    addObservation(answers.cabinet_placement === 'enclosed_furniture' || answers.cabinet_placement === 'near_heat_source', 'cf-placement-observed', 'case', 'Ubicación/admisión a controlar', 'La recirculación o fuente externa debe comprobarse midiendo aire de admisión y un A/B de ubicación.', `Respuesta cabinet_placement=${answers.cabinet_placement}.`);
    addObservation(answers.case_panel_type === 'closed_glass', 'cf-case-front-observed', 'case', 'Panel frontal cerrado declarado', 'Hipótesis de restricción para el A/B de panel; no se infiere por modelo comercial.', 'Respuesta case_panel_type=closed_glass.');
    addObservation(answers.thermal_paste_age === 'over_2_years', 'cf-mount-unknown', 'cooling', 'Historial de interfaz/montaje antiguo o desconocido', 'La antigüedad no demuestra degradación; inspeccionar montaje y comparar antes/después.', 'Respuesta thermal_paste_age=over_2_years.');

    const consequences: ThermalCausalNode[] = thermalEventConfirmed && measuredCpu ? [{
      id: 'cq-observed-throttling',
      kind: 'CONSEQUENCE',
      subsystem: 'cpu',
      title: 'Reducción de reloj/límite térmico reportado en la corrida',
      description: `Retención de reloj registrada: ${display(measuredCpu.clockRetentionPct, ' %')}. No se extrapola a FPS, PWM, VRM, apagados ni daño BGA sin sus propias mediciones.`,
      certainty: 'CONFIRMED',
      evidence: [`${measuredCpu.source} · flag throttlingDetected=true`],
      metricsMeasured,
    }] : [];

    return {
      machineId: machine.id,
      overallVerdict: thermalEventConfirmed
        ? 'Evento térmico acreditado en una corrida; causa física primaria todavía NO AISLADA.'
        : 'INCONCLUSO: sin ensayo térmico atribuido no se emite causa primaria, temperatura histórica ni estado de salud.',
      overallCertainty: thermalEventConfirmed ? 'CONFIRMED' : 'POSSIBLE',
      primaryRootCause,
      contributingFactors,
      consequences,
      causalChain: [
        { step: 1, stage: 'INVENTARIO Y SÍNTOMA DECLARADO', description: primaryRootCause.description, nodeKind: 'ROOT_CAUSE' },
        { step: 2, stage: 'ENSAYO BASE INSTRUMENTADO', description: 'Capturar series de ambiente, temperatura, potencia, reloj efectivo y flags con fuente identificada.', nodeKind: 'CONTRIBUTING_FACTOR' },
        { step: 3, stage: 'AISLAMIENTO DE UNA VARIABLE', description: 'Comparar montaje, límite de potencia, panel o fans por separado bajo carga reproducible.', nodeKind: 'CONTRIBUTING_FACTOR' },
        { step: 4, stage: 'ATRIBUCIÓN ACOTADA', description: 'Sólo reportar como CONFIRMED el evento/cambio efectivamente medido; no extrapolar a degradación o salud global.', nodeKind: 'CONSEQUENCE' },
      ],
      historicalTelemetryStatus: 'NOT_AVAILABLE',
      reconstructionBasis: [
        'No se reconstruye historial térmico a partir de inventario.',
        `Referencias declaradas: CPU ${display(cpuTdpW, ' W')}; cooler ${display(coolerCapW, ' W')}; GPU ${display(gpuPowerW, ' W')}; PSU ${display(psuWattageW, ' W')}. No se calcula headroom con estas escalas.`,
      ],
      guidedInquiry,
      directedTests,
      preventionRoadmap: [
        { action: 'Documentar ambiente, montaje, carga y capturar baseline térmico con sensores identificados.', priority: 'HIGH', expectedDeltaC: 'UNKNOWN', estimatedCostUsd: null, rationale: 'Sin baseline reproducible no puede cuantificarse beneficio ni riesgo.' },
        { action: 'Si hay residuo u obstrucción declarada, corregir sólo esa condición y repetir el mismo protocolo.', priority: 'RECOMMENDED', expectedDeltaC: 'UNKNOWN', estimatedCostUsd: null, rationale: 'El delta y el costo dependen de la unidad; no se prometen °C genéricos.' },
        { action: 'Evaluar cooler/fans/límites de potencia sólo después de aislar la variable y consultar especificaciones del SKU.', priority: 'RECOMMENDED', expectedDeltaC: 'UNKNOWN', estimatedCostUsd: null, rationale: 'Evita compras o curvas PWM universales sin evidencia.' },
      ],
      healthModel: {
        currentHealthScore: null,
        thermalHealthScore: null,
        powerHealthScore: null,
        coolingHeadroomW: null,
        upgradeHeadroom: 'UNKNOWN',
        workloadSuitability: 'UNKNOWN',
        longTermRisk: 'UNKNOWN',
        riskAnalysisNote: 'No existe un score de salud/headroom validado a partir de ratings o cuestionario. Una corrida con throttling tampoco cuantifica envejecimiento BGA/VRM ni margen seguro.',
      },
    };
  }

  static assessPreBuildThermalRisk(components: {
    cpu?: BuildComponentItem;
    cooling?: BuildComponentItem;
    case?: BuildComponentItem;
    fans?: BuildComponentItem;
    gpu?: BuildComponentItem;
  }): PreBuildThermalRisk {
    const recommendations = [
      'Verificar especificación oficial del cooler para el socket, altura del gabinete y límites de potencia del SKU concreto; no comparar W comerciales con TDP como si fueran la misma magnitud.',
      'Documentar ventilación incluida, filtros, GPU y ambiente previsto; planificar un ensayo sostenido posterior al armado.',
    ];
    if (!components.cooling || !components.cpu) recommendations.unshift('Seleccionar CPU y cooler con fichas completas; faltan componentes para revisar siquiera el montaje mecánico.');
    return {
      isRisky: null,
      severity: 'UNKNOWN_INSUFFICIENT_DATA',
      title: 'DESEMPEÑO TÉRMICO NO EVALUADO (UNKNOWN)',
      summary: 'El inventario/pre-build no ejecuta un ensayo térmico. No se declara equilibrio, riesgo, throttling ni apagados restando watts comerciales, por cantidad de fans o por el nombre del gabinete.',
      coolingHeadroomW: null,
      airflowIndex: null,
      bottlenecks: [],
      recommendations,
    };
  }
}
