// ============================================================================
// EVO LABS DIGITAL COMPUTER LAB — BASELINE & PERFORMANCE MONITOR
// Principle: "NO SE ADIVINA. SE MIDE."
// ============================================================================

import { Machine, EpistemicProvenance, TechnicalEvidence } from '../types';

export interface BaselineMetricReading {
  subsystem: 'cpu' | 'ram' | 'gpu' | 'storage' | 'network' | 'kernel' | 'thermal';
  label: string;
  value: string | number;
  unit: string;
  provenance: EpistemicProvenance;
  source: string;
  confidencePct: number;
  status: 'OBSERVED' | 'OPTIMAL' | 'ELEVATED' | 'LIMITING' | 'UNKNOWN';
  notes: string;
}

export interface BaselineSnapshot {
  machineId: string;
  alias: string;
  timestamp: string;
  overallHealthStatus: 'READY' | 'ATTENTION' | 'INVESTIGATION_RECOMMENDED';
  readings: BaselineMetricReading[];
  primaryLimiterCandidate?: string;
  summaryEs: string;
}

export class BaselineEngine {
  /**
   * Automatically compiles a Baseline Snapshot from the active Machine
   * Strictly respects epistemological provenance (MEASURED vs ESTIMATED vs UNKNOWN)
   */
  static captureBaseline(machine: Machine): BaselineSnapshot {
    const readings: BaselineMetricReading[] = [];
    const timestamp = new Date().toISOString();

    const isCpuKnown =
      machine.cpu.provenance !== 'UNKNOWN' &&
      Boolean(machine.cpu.model) &&
      machine.cpu.model !== 'UNKNOWN';
    const hasCpuTopology = isCpuKnown && machine.cpu.cores > 0 && machine.cpu.threads > 0;
    const hasCpuTdp = isCpuKnown && machine.cpu.tdpW > 0;

    // 1. CPU Reading
    readings.push({
      subsystem: 'cpu',
      label: 'Frecuencia y Topología de Silicio',
      value: hasCpuTopology ? `${machine.cpu.cores} Cores / ${machine.cpu.threads} Threads` : isCpuKnown ? machine.cpu.model.split('@')[0].trim() : 'UNKNOWN',
      unit: hasCpuTopology ? 'Cores' : '',
      provenance: isCpuKnown ? machine.cpu.provenance : 'UNKNOWN',
      source: machine.isDetected ? 'WMI Win32_Processor' : isCpuKnown ? 'Ficha Técnica Declarada' : 'Sin telemetría',
      confidencePct: !isCpuKnown ? 0 : machine.isDetected ? 100 : 90,
      status: isCpuKnown ? 'OBSERVED' : 'UNKNOWN',
      notes: isCpuKnown
        ? `Modelo: ${machine.cpu.model.split('@')[0].trim()} (TDP: ${hasCpuTdp ? `${machine.cpu.tdpW}W` : 'UNKNOWN'})`
        : 'Procesador no detectado (UNKNOWN).',
    });

    // 2. RAM Reading
    const isRamKnown = machine.ram.provenance !== 'UNKNOWN' && machine.ram.sizeGb > 0;
    const isSingleChannel = isRamKnown && machine.ram.channels === 1;
    const isDualOrMultiChannel = isRamKnown && machine.ram.channels >= 2;
    const speedLabel = machine.ram.configuredSpeedMts > 0 ? `@ ${machine.ram.configuredSpeedMts} MT/s` : '(Frecuencia UNKNOWN)';
    readings.push({
      subsystem: 'ram',
      label: 'Capacidad y Ancho de Banda de Memoria',
      value: isRamKnown ? `${machine.ram.sizeGb} GB ${speedLabel}` : 'UNKNOWN',
      unit: isRamKnown ? 'GB + MT/s' : '',
      provenance: isRamKnown ? machine.ram.provenance : 'UNKNOWN',
      source: machine.isDetected ? 'WMI Win32_PhysicalMemory' : isRamKnown ? 'Configuración de Silicio' : 'Sin telemetría',
      confidencePct: !isRamKnown ? 0 : machine.isDetected ? 100 : 90,
      status: !isRamKnown ? 'UNKNOWN' : isSingleChannel ? 'ELEVATED' : 'OBSERVED',
      notes: !isRamKnown
        ? 'Memoria RAM no detectada (UNKNOWN).'
        : isSingleChannel
        ? 'Canal único (Single Channel): El ancho de banda de memoria está reducido a la mitad (64-bit).'
        : isDualOrMultiChannel
        ? `Multicanal (${machine.ram.channels}CH): Interfaz de ${machine.ram.channels * 64}-bit activa.`
        : 'Topología de canales: UNKNOWN (WMI/navegador no expone la configuración de canales sin asumir Dual Channel).',
    });

    // 3. GPU Reading
    const isGpuKnown =
      machine.gpu.provenance !== 'UNKNOWN' &&
      Boolean(machine.gpu.model) &&
      machine.gpu.model !== 'UNKNOWN';
    const hasGpuVram = isGpuKnown && machine.gpu.vramGb > 0;
    readings.push({
      subsystem: 'gpu',
      label: 'Adaptador de Video y Memoria VRAM',
      value: !isGpuKnown ? 'UNKNOWN' : hasGpuVram ? `${machine.gpu.vramGb} GB VRAM` : 'VRAM UNKNOWN',
      unit: hasGpuVram ? 'GB' : '',
      provenance: isGpuKnown ? machine.gpu.provenance : 'UNKNOWN',
      source: machine.isDetected ? 'WMI Win32_VideoController' : isGpuKnown ? 'Especificación de Video' : 'Sin telemetría',
      confidencePct: !isGpuKnown ? 0 : hasGpuVram ? (machine.isDetected ? 95 : 90) : 70,
      status: !isGpuKnown ? 'UNKNOWN' : 'OBSERVED',
      notes: !isGpuKnown
        ? 'Adaptador gráfico no detectado (UNKNOWN).'
        : `${machine.gpu.model} (${machine.gpu.isDedicated === true ? 'GPU Dedicada' : machine.gpu.isDedicated === false ? 'Gráficos Integrados' : 'Dedicación GPU UNKNOWN'}${hasGpuVram ? '' : ' • VRAM dedicada UNKNOWN'})`,
    });

    // 4. STORAGE Reading
    const isStorageKnown =
      machine.storage.provenance !== 'UNKNOWN' &&
      machine.storage.capacityGb > 0;
    readings.push({
      subsystem: 'storage',
      label: 'Subsistema de Almacenamiento Principal',
      value: isStorageKnown ? `${machine.storage.capacityGb} GB` : 'UNKNOWN',
      unit: isStorageKnown ? 'GB' : '',
      provenance: isStorageKnown ? machine.storage.provenance : 'UNKNOWN',
      source: isStorageKnown ? (machine.storage.model || 'Unidad de Almacenamiento') : 'Sin telemetría',
      confidencePct: isStorageKnown ? 85 : 0,
      status: isStorageKnown ? 'OBSERVED' : 'UNKNOWN',
      notes: isStorageKnown
        ? `Interfaz: ${machine.storage.type}`
        : 'Almacenamiento no detectado (UNKNOWN).',
    });

    // 5. THERMAL / COOLING Reading (strictly avoid calculating margin over UNKNOWN values)
    const coolerCap = machine.cooling.provenance !== 'UNKNOWN' && machine.cooling.tdpCapacityW > 0
      ? machine.cooling.tdpCapacityW
      : null;
    const cpuTdp = hasCpuTdp ? machine.cpu.tdpW : null;
    const canComputeThermalMargin = coolerCap !== null && cpuTdp !== null;
    const thermalTight = canComputeThermalMargin && coolerCap < cpuTdp * 1.15;

    readings.push({
      subsystem: 'thermal',
      label: 'Margen de Refrigeración Térmica (Cooler vs TDP)',
      value: canComputeThermalMargin ? `${coolerCap}W vs ${cpuTdp}W` : 'UNKNOWN',
      unit: canComputeThermalMargin ? 'Watts TDP' : '',
      provenance: canComputeThermalMargin ? machine.cooling.provenance : 'UNKNOWN',
      source: canComputeThermalMargin ? 'Balance Térmico Conductor/IHS' : 'No detectable por software',
      confidencePct: canComputeThermalMargin ? 88 : 0,
      status: !canComputeThermalMargin ? 'UNKNOWN' : thermalTight ? 'ELEVATED' : 'OPTIMAL',
      notes: !canComputeThermalMargin
        ? 'Capacidad de disipador o TDP de CPU en estado UNKNOWN. No se calcula margen térmico sobre valores inexistentes.'
        : thermalTight
        ? 'El cooler está ajustado para el TDP máximo de la CPU. Puede alcanzar TjMax bajo cargas pesadas prolongadas.'
        : 'Margen térmico adecuado para disipar la carga continua del silicio.',
    });

    // 6. POWER / PSU Margin (strictly avoid calculating margin when PSU, CPU TDP, or dedicated GPU power is UNKNOWN)
    const psuW = machine.psu.provenance !== 'UNKNOWN' && machine.psu.wattageW > 0 ? machine.psu.wattageW : null;
    const gpuPowerKnown = machine.gpu.isDedicated === null || !isGpuKnown
      ? null
      : machine.gpu.powerW > 0
      ? machine.gpu.powerW
      : null;
    const canComputePsuMargin = psuW !== null && cpuTdp !== null && gpuPowerKnown !== null;
    const estPwrDraw = canComputePsuMargin ? cpuTdp + gpuPowerKnown + 75 : null;
    const psuMargin = canComputePsuMargin && estPwrDraw !== null ? psuW - estPwrDraw : null;

    readings.push({
      subsystem: 'storage', // electric / power
      label: 'Holgura de Fuente de Poder (PSU Margin)',
      value: canComputePsuMargin && psuMargin !== null && estPwrDraw !== null
        ? `${psuMargin}W Margen (${psuW}W PSU / ~${estPwrDraw}W Pico)`
        : 'UNKNOWN',
      unit: canComputePsuMargin ? 'Watts' : '',
      provenance: canComputePsuMargin ? 'ESTIMATED' : 'UNKNOWN',
      source: canComputePsuMargin ? 'Cálculo de Consumo Estimado de Rieles' : 'No detectable por software',
      confidencePct: canComputePsuMargin ? 60 : 0,
      status: !canComputePsuMargin || psuMargin === null ? 'UNKNOWN' : psuMargin < 50 ? 'ELEVATED' : 'OPTIMAL',
      notes: !canComputePsuMargin || psuMargin === null
        ? 'Fuente (PSU) o consumos TDP/TGP marcados como UNKNOWN. No se estima holgura eléctrica sin datos declarados o medidos.'
        : psuMargin < 50
        ? 'Holgura eléctrica reducida. Transitorios de corriente podrían disparar OCP.'
        : `Margen estimado de ${psuMargin}W usando +75W para placa/periféricos; verificar consumo real y transitorios con instrumental.`,
    });

    // Evaluate summary and limiter candidate
    let primaryLimiterCandidate: string | undefined = undefined;
    let overallHealthStatus: BaselineSnapshot['overallHealthStatus'] = 'READY';

    if (isSingleChannel) {
      primaryLimiterCandidate = 'RAM_SINGLE_CHANNEL';
      overallHealthStatus = 'ATTENTION';
    } else if (thermalTight) {
      primaryLimiterCandidate = 'COOLING_HEADROOM';
      overallHealthStatus = 'ATTENTION';
    } else if (isGpuKnown && !machine.gpu.isDedicated && machine.gpu.vramGb > 0 && machine.gpu.vramGb <= 2) {
      primaryLimiterCandidate = 'IGPU_SHARED_VRAM';
    } else if (!canComputeThermalMargin || !canComputePsuMargin || !isCpuKnown || !isRamKnown) {
      overallHealthStatus = 'INVESTIGATION_RECOMMENDED';
    }

    const summaryEs =
      overallHealthStatus === 'READY'
        ? 'La máquina se encuentra en condiciones eléctricas, de memoria y de silicio óptimas para ser sometida a diagnóstico o pruebas de carga.'
        : overallHealthStatus === 'INVESTIGATION_RECOMMENDED'
        ? 'Hardware parcialmente detectado: los subsistemas sin medición directa (PSU, refrigeración o TDP) permanecen en UNKNOWN hasta ser completados manualmente.'
        : 'Se detectaron factores de atención en el silicio (memoria o refrigeración) que condicionarán los resultados de las pruebas.';

    return {
      machineId: machine.id,
      alias: machine.alias,
      timestamp,
      overallHealthStatus,
      readings,
      primaryLimiterCandidate,
      summaryEs,
    };
  }
}
