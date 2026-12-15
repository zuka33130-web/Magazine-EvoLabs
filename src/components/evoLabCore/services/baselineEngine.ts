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
  /** Statistical confidence is UNKNOWN for isolated inventory/telemetry reads. */
  confidencePct: number | null;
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

function inventorySource(field: { provenance: EpistemicProvenance; source?: string }, userFallback: string): string {
  if (field.source && field.source.trim() && !/^UNKNOWN$/i.test(field.source.trim())) return field.source;
  if (field.provenance === 'MEASURED' || field.provenance === 'SYSTEM_REPORTED' || field.provenance === 'DETECTED') {
    return 'Registro físico en Machine; clase CIM/método exacto no especificado en el campo';
  }
  return userFallback;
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
      source: isCpuKnown ? inventorySource(machine.cpu, 'Ficha técnica declarada por usuario/catálogo') : 'Sin dato',
      confidencePct: null,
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
      source: isRamKnown ? inventorySource(machine.ram, 'Configuración RAM declarada por usuario/catálogo') : 'Sin dato',
      confidencePct: null,
      status: isRamKnown ? 'OBSERVED' : 'UNKNOWN',
      notes: !isRamKnown
        ? 'Memoria RAM no detectada (UNKNOWN).'
        : isSingleChannel
        ? 'Canal único declarado: PHY teórico de 64 bits (la mitad del techo bruto de 2 canales a igual MT/s, antes de protocolo/eficiencia). No es una reducción efectiva medida ni prueba de cuello de botella.'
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
      source: isGpuKnown ? inventorySource(machine.gpu, 'Especificación de video declarada por usuario/catálogo') : 'Sin dato',
      confidencePct: null,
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
      source: isStorageKnown ? inventorySource(machine.storage, machine.storage.model || 'Unidad declarada') : 'Sin dato',
      confidencePct: null,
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

    readings.push({
      subsystem: 'thermal',
      label: 'Referencia Nominal de Refrigeración (no es margen medido)',
      value: canComputeThermalMargin ? `${coolerCap}W cooler / ${cpuTdp}W CPU` : 'UNKNOWN',
      unit: canComputeThermalMargin ? 'ratings W no normalizados' : '',
      provenance: canComputeThermalMargin ? machine.cooling.provenance : 'UNKNOWN',
      source: canComputeThermalMargin ? `${inventorySource(machine.cooling, 'Cooler declarado')} + ${inventorySource(machine.cpu, 'Referencia CPU declarada')}` : 'Sin ensayo térmico/instrumentación asociada',
      confidencePct: null,
      status: canComputeThermalMargin ? 'OBSERVED' : 'UNKNOWN',
      notes: !canComputeThermalMargin
        ? 'Rating de cooler o referencia CPU UNKNOWN; temperatura, consumo sostenido y headroom térmico no se calculan.'
        : 'Ratings mostrados sólo como referencias declaradas; las escalas W no están normalizadas entre marcas. Desempeño, throttling y headroom permanecen UNKNOWN sin ensayo con ambiente, montaje y potencia sostenida.',
    });

    // 6. PSU: declared rating may be observed, operating load/headroom remains UNKNOWN.
    const psuW = machine.psu.provenance !== 'UNKNOWN' && machine.psu.wattageW > 0 ? machine.psu.wattageW : null;
    readings.push({
      subsystem: 'storage', // legacy schema key for electric/power panel
      label: 'Fuente de Poder · rating declarado / operación UNKNOWN',
      value: psuW !== null ? `${psuW}W nominal · carga/margen UNKNOWN` : 'UNKNOWN',
      unit: psuW !== null ? 'W rating' : '',
      provenance: psuW !== null ? machine.psu.provenance : 'UNKNOWN',
      source: psuW !== null ? `${inventorySource(machine.psu, 'Rating PSU declarado por usuario/catálogo')}; inventario OS no mide raíles ATX` : 'Sin rating PSU/instrumentación eléctrica',
      confidencePct: null,
      status: 'UNKNOWN',
      notes: 'TDP/TGP + overhead no determinan consumo DC, pico, transitorios, eficiencia, riel +12 V ni OCP/OPP. No se emite OPTIMAL ni margen eléctrico desde inventario.',
    });

    // Evaluate summary and limiter candidate
    let primaryLimiterCandidate: string | undefined = undefined;
    let overallHealthStatus: BaselineSnapshot['overallHealthStatus'] = 'READY';

    if (isSingleChannel) {
      primaryLimiterCandidate = 'HYPOTHESIS_RAM_SINGLE_CHANNEL_VERIFY_UNDER_LOAD';
      overallHealthStatus = 'ATTENTION';
    }
    // Cooler marketing W and WMI/iGPU AdapterRAM are not limiter evidence.
    // Keep the legacy enum for API compatibility: READY means inventory-ready only,
    // never electrically/thermally healthy or certified for physical ignition.
    if (overallHealthStatus !== 'ATTENTION' && (!canComputeThermalMargin || psuW === null || !isCpuKnown || !isRamKnown)) {
      overallHealthStatus = 'INVESTIGATION_RECOMMENDED';
    }

    const summaryEs =
      overallHealthStatus === 'READY'
        ? 'Inventario base completo para iniciar diagnóstico; no certifica condiciones eléctricas/térmicas ni resultados bajo carga.'
        : overallHealthStatus === 'INVESTIGATION_RECOMMENDED'
        ? 'Baseline de inventario con límites explícitos: PSU/cooling/temperaturas y efectos bajo carga permanecen UNKNOWN hasta capturar telemetría o ejecutar un ensayo instrumentado; ingresar watts manualmente no los mide.'
        : 'Criterios nominales/de topología sugieren factores a investigar antes de la carga; son hipótesis de trabajo, no diagnóstico físico confirmado.';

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
